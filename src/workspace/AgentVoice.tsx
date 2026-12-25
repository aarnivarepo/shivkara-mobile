import * as Speech from 'expo-speech';
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder } from 'expo-audio';
import { File } from 'expo-file-system';
import { Mic, Square, VolumeX, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { AppState, Platform, View } from 'react-native';
import { Action, IconButton, Note, styles } from './NativeUI';
import { advanceVoiceMeter, transcriptAlreadyReady } from './agent-voice-detection';
import { nandiSpeechLanguage } from './agent-voice-language';
import { errorMessage } from './native-api';
import { color } from './theme';

export type AgentVoiceState = 'idle' | 'starting' | 'recording' | 'stopping' | 'ready' | 'uploading' | 'speaking' | 'muted';
export type AgentVoiceControl = { id: number; action: 'mute' | 'resume' | 'end' | 'type' | 'interrupt' | 'retry' };

const maximumDuration = 40_000;
const maximumSize = 512 * 1024;
const noSpeechDuration = 9_000;
const recordingOptions = { ...RecordingPresets.HIGH_QUALITY, numberOfChannels: 1, bitRate: 64000, isMeteringEnabled: true };
const playbackMode = { allowsRecording: false, playsInSilentMode: false };
const consumedWakeRequests = new Set<string>();

function discard(uri: string | null) {
  if (!uri) return;
  try { new File(uri).delete(); } catch { /* Temporary audio may already be gone. */ }
}

export function AgentVoice({ active, disabled, onTranscribe, wakeRequest = 0, onStateChange, onErrorChange, onLevelChange, controlRequest, hideControls = false, speechLanguage }: {
  active: boolean;
  disabled: boolean;
  onTranscribe: (audio: string, handsFree?: boolean) => Promise<string | void>;
  wakeRequest?: number | string;
  onStateChange?: (state: AgentVoiceState) => void;
  onErrorChange?: (error: string) => void;
  onLevelChange?: (level: number) => void;
  controlRequest?: AgentVoiceControl;
  hideControls?: boolean;
  speechLanguage?: string;
}) {
  const recorder = useAudioRecorder(recordingOptions);
  const [state, setState] = useState<AgentVoiceState>('idle');
  const [error, setError] = useState('');
  const liveState = useRef<AgentVoiceState>('idle');
  const mounted = useRef(true);
  const available = useRef(active);
  const blocked = useRef(disabled);
  const operation = useRef(0);
  const session = useRef(false);
  const muted = useRef(false);
  const pendingWake = useRef(false);
  const clipUri = useRef<string | null>(null);
  const startedAt = useRef(0);
  const lastSpeechAt = useRef(0);
  const heardSpeech = useRef(false);
  const meterSeen = useRef(false);
  const maximumTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const noSpeechTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const speechTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const relistenTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const meterTimer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const finishSpeech = useRef<(() => void) | null>(null);
  const transcribeCallback = useRef(onTranscribe);
  const stateCallback = useRef(onStateChange);
  const errorCallback = useRef(onErrorChange);
  const levelCallback = useRef(onLevelChange);
  const language = useRef(speechLanguage);
  const startRef = useRef<() => Promise<void>>(async () => undefined);
  const stopRef = useRef<(keep: boolean) => Promise<void>>(async () => undefined);
  const submitRef = useRef<() => Promise<void>>(async () => undefined);
  const cancelRef = useRef<(next: 'idle' | 'muted') => Promise<void>>(async () => undefined);
  const relistenRef = useRef<() => void>(() => undefined);
  const interruptRef = useRef<() => void>(() => undefined);
  const lastControl = useRef(controlRequest?.id ?? 0);

  useEffect(() => {
    available.current = active;
    blocked.current = disabled;
    transcribeCallback.current = onTranscribe;
    stateCallback.current = onStateChange;
    errorCallback.current = onErrorChange;
    levelCallback.current = onLevelChange;
    language.current = speechLanguage;
  }, [active, disabled, onTranscribe, onStateChange, onErrorChange, onLevelChange, speechLanguage]);

  function reportError(next: string) { setError(next); errorCallback.current?.(next); }
  function resetLevel() { levelCallback.current?.(0); }

  function change(next: AgentVoiceState) {
    liveState.current = next;
    if (mounted.current) { setState(next); stateCallback.current?.(next); }
  }

  function clearTimers() {
    clearTimeout(maximumTimer.current);
    clearTimeout(noSpeechTimer.current);
    clearTimeout(relistenTimer.current);
    clearTimeout(speechTimer.current);
    clearInterval(meterTimer.current);
  }

  async function cancel(next: 'idle' | 'muted') {
    const id = ++operation.current;
    session.current = next === 'muted';
    muted.current = next === 'muted';
    pendingWake.current = false;
    finishSpeech.current?.();
    clearTimers();
    resetLevel();
    if (liveState.current === 'speaking') await Speech.stop().catch(() => undefined);
    if (liveState.current === 'recording' || recorder.isRecording) {
      await recorder.stop().then(() => discard(recorder.uri)).catch(() => undefined);
    }
    discard(clipUri.current);
    clipUri.current = null;
    await setAudioModeAsync(playbackMode).catch(() => undefined);
    if (operation.current === id) change(next);
  }

  function checkMeter() {
    if (liveState.current !== 'recording') return;
    let status;
    try { status = recorder.getStatus(); } catch { return; }
    if (!status.isRecording || !Number.isFinite(status.metering)) return;
    meterSeen.current = true;
    levelCallback.current?.(Math.max(0, Math.min(1, (status.metering! + 60) / 60)));
    const sample = advanceVoiceMeter({ level: status.metering!, now: Date.now(), startedAt: startedAt.current,
      heardSpeech: heardSpeech.current, lastSpeechAt: lastSpeechAt.current });
    heardSpeech.current = sample.heardSpeech;
    lastSpeechAt.current = sample.lastSpeechAt;
    if (sample.shouldStop) void stopRef.current(true);
  }

  async function start() {
    if (!available.current || blocked.current || muted.current || liveState.current !== 'idle') return;
    const id = ++operation.current;
    session.current = true;
    change('starting');
    reportError('');
    let recording = false;
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (operation.current !== id || !available.current) return;
      if (!permission.granted) {
        reportError('Enable microphone access in your phone settings, or type your request.');
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true, allowsBackgroundRecording: false });
      if (operation.current !== id || !available.current) return;
      await recorder.prepareToRecordAsync();
      if (operation.current !== id || !available.current) {
        await recorder.stop().catch(() => undefined);
        discard(recorder.uri);
        return;
      }
      recorder.record();
      if (operation.current !== id || !available.current || muted.current) {
        await recorder.stop().catch(() => undefined);
        discard(recorder.uri);
        return;
      }
      recording = true;
      startedAt.current = Date.now();
      lastSpeechAt.current = 0;
      heardSpeech.current = false;
      meterSeen.current = false;
      change('recording');
      resetLevel();
      meterTimer.current = setInterval(checkMeter, 250);
      maximumTimer.current = setTimeout(() => void stopRef.current(true), maximumDuration);
      noSpeechTimer.current = setTimeout(() => {
        if (liveState.current !== 'recording' || heardSpeech.current) return;
        if (!meterSeen.current) void stopRef.current(true);
        else { reportError('I did not hear a request. Say Hello Nandi to try again.'); void cancel('idle'); }
      }, noSpeechDuration);
    } catch {
      if (operation.current === id) {
        await recorder.stop().then(() => discard(recorder.uri)).catch(() => undefined);
        reportError('Could not start listening. Try again or type your request.');
      }
    } finally {
      if (!recording) {
        resetLevel();
        await setAudioModeAsync(playbackMode).catch(() => undefined);
        if (operation.current === id) { session.current = false; change('idle'); }
      }
    }
  }

  async function stop(keep: boolean) {
    if (liveState.current !== 'recording' && !recorder.isRecording) return;
    const id = ++operation.current;
    clearTimers();
    resetLevel();
    change('stopping');
    let recorded: string | null = null;
    try { await recorder.stop(); recorded = recorder.uri; }
    catch { if (keep) reportError('Could not finish recording. Please try again.'); }
    await setAudioModeAsync(playbackMode).catch(() => undefined);
    if (operation.current !== id || !available.current) { discard(recorded); return; }
    if (keep && recorded && session.current && !muted.current) {
      clipUri.current = recorded;
      change('ready');
      void submitRef.current();
    } else {
      discard(recorded);
      session.current = false;
      change('idle');
    }
  }

  function relisten() {
    if (!session.current || muted.current || !available.current) return;
    change('starting');
    const deadline = Date.now() + 3_000;
    const attempt = () => {
      if (!session.current || muted.current || !available.current) return;
      if (blocked.current) {
        if (Date.now() < deadline) relistenTimer.current = setTimeout(attempt, 200);
        else { session.current = false; change('idle'); }
        return;
      }
      change('idle');
      void startRef.current();
    };
    relistenTimer.current = setTimeout(attempt, 250);
  }

  async function speakReply(reply: string, id: number) {
    change('speaking');
    await setAudioModeAsync(playbackMode).catch(() => undefined);
    if (operation.current !== id || !session.current || muted.current || !available.current) return;
    await new Promise<void>(resolve => {
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        clearTimeout(speechTimer.current);
        finishSpeech.current = null;
        resolve();
      };
      finishSpeech.current = finish;
      speechTimer.current = setTimeout(finish, 120_000);
      try { Speech.speak(reply, { language: nandiSpeechLanguage(reply, language.current), onDone: finish, onError: finish, onStopped: finish }); }
      catch { finish(); }
    });
    if (operation.current === id && session.current && available.current) {
      if (muted.current) change('muted');
      else relisten();
    }
  }

  async function submit() {
    if (!clipUri.current || liveState.current !== 'ready' || blocked.current) return;
    const id = ++operation.current;
    const clip = clipUri.current;
    change('uploading');
    reportError('');
    try {
      const file = new File(clip);
      if (!file.size || file.size > maximumSize) throw Error('Record a shorter voice command and try again.');
      const audio = await file.base64();
      if (operation.current !== id || !available.current) { discard(clip); return; }
      const reply = await transcribeCallback.current(audio, true);
      if (operation.current !== id || !available.current) { discard(clip); return; }
      discard(clip);
      clipUri.current = null;
      if (!session.current || muted.current) { change(muted.current ? 'muted' : 'idle'); return; }
      if (typeof reply === 'string' && reply.trim()) await speakReply(reply.trim(), id);
      else { session.current = false; change('idle'); }
    } catch (failure) {
      if (operation.current === id) {
        reportError(errorMessage(failure));
        if (transcriptAlreadyReady(failure)) {
          discard(clip);
          clipUri.current = null;
          session.current = false;
          change('idle');
        } else change('ready');
      }
    }
  }

  function interrupt() {
    if (liveState.current !== 'speaking') return;
    ++operation.current;
    finishSpeech.current?.();
    void Speech.stop().catch(() => undefined);
    relisten();
  }

  function handleMicPress() {
    if (state === 'recording') void stopRef.current(true);
    else if (state === 'speaking') interruptRef.current();
    else if (state === 'muted') { muted.current = false; session.current = true; relistenRef.current(); }
    else void startRef.current();
  }

  useEffect(() => {
    startRef.current = start;
    stopRef.current = stop;
    submitRef.current = submit;
    cancelRef.current = cancel;
    relistenRef.current = relisten;
    interruptRef.current = interrupt;
  });

  useEffect(() => {
    const key = String(wakeRequest);
    if (!wakeRequest || consumedWakeRequests.has(key)) return;
    consumedWakeRequests.add(key);
    if (consumedWakeRequests.size > 100) consumedWakeRequests.delete(consumedWakeRequests.values().next().value!);
    if (!active || disabled) { pendingWake.current = true; return; }
    if (liveState.current === 'idle') void startRef.current();
  }, [wakeRequest, active, disabled]);
  useEffect(() => {
    if (pendingWake.current && active && !disabled && liveState.current === 'idle') {
      pendingWake.current = false;
      void startRef.current();
    }
  }, [active, disabled, state]);
  useEffect(() => {
    if (!active && liveState.current !== 'idle') void cancelRef.current('idle');
    const listener = AppState.addEventListener('change', status => {
      if (status !== 'active' && liveState.current !== 'idle') void cancelRef.current('idle');
    });
    return () => listener.remove();
  }, [active]);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      // Cleanup must invalidate the latest in-flight voice request.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      ++operation.current;
      session.current = false;
      finishSpeech.current?.();
      clearTimers();
      resetLevel();
      if (liveState.current === 'speaking') void Speech.stop().catch(() => undefined);
      discard(clipUri.current);
      clipUri.current = null;
      if (liveState.current === 'recording' || recorder.isRecording) {
        void recorder.stop().then(() => discard(recorder.uri)).catch(() => undefined)
          .finally(() => setAudioModeAsync(playbackMode).catch(() => undefined));
      }
    };
  }, [recorder]);

  useEffect(() => {
    if (!controlRequest || controlRequest.id <= lastControl.current) return;
    lastControl.current = controlRequest.id;
    if (controlRequest.action === 'end' || controlRequest.action === 'type') void cancelRef.current('idle');
    if (controlRequest.action === 'mute' && liveState.current !== 'idle') void cancelRef.current('muted');
    if (controlRequest.action === 'resume' && liveState.current === 'muted') { muted.current = false; session.current = true; relistenRef.current(); }
    if (controlRequest.action === 'retry' && liveState.current === 'ready') void submitRef.current();
    if (controlRequest.action === 'interrupt') interruptRef.current();
  }, [controlRequest]);

  if (Platform.OS === 'web') return null;
  if (hideControls) return error ? <Note error>{error}</Note> : null;
  return <View>
    <View style={styles.wrap}>
      {state === 'ready' || state === 'uploading' ? <>
        <Action label={state === 'uploading' ? 'Transcribing…' : 'Retry voice request'} compact variant="primary" disabled={disabled || state === 'uploading'} onPress={() => void submit()}/>
        <IconButton label="Discard recording" disabled={state === 'uploading'} onPress={() => { void cancel('idle'); reportError(''); }}><X size={18} color={color.purple}/></IconButton>
      </> : <IconButton label={state === 'recording' ? 'Finish voice request' : state === 'speaking' ? 'Interrupt Nandi and speak' : state === 'muted' ? 'Resume listening' : 'Start voice conversation'}
        disabled={state === 'recording' || state === 'speaking' || state === 'muted' ? false : disabled || state === 'starting' || state === 'stopping'}
        selected={state === 'recording'} tone={state === 'recording' ? 'rose' : undefined}
        onPress={handleMicPress}>
        {state === 'recording' ? <Square size={17} color={color.danger}/> : state === 'muted' ? <VolumeX size={20} color={color.purple}/> : <Mic size={20} color={color.purple}/>}
      </IconButton>}
      {state === 'recording' && <Note>Listening · pauses after you finish speaking</Note>}
      {state === 'speaking' && <Note>Nandi is speaking</Note>}
      {state === 'muted' && <Note>Microphone muted</Note>}
    </View>
    {!!error && <Note error>{error}</Note>}
  </View>;
}
