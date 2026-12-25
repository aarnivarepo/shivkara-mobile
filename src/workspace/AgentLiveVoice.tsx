import { requestRecordingPermissionsAsync, setAudioModeAsync } from 'expo-audio';
import { Mic } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { AppState, Platform, View } from 'react-native';
import { IconButton, Note } from './NativeUI';
import type { AgentVoiceControl, AgentVoiceState } from './AgentVoice';
import { errorMessage, type NativeApi } from './native-api';
import { color } from './theme';

type Peer = import('react-native-webrtc').RTCPeerConnection;
type Channel = ReturnType<Peer['createDataChannel']>;
type Stream = import('react-native-webrtc').MediaStream;
type InCall = typeof import('react-native-incall-manager').default;
type TranscriptFragment = { delta: string; startMs: number; endMs: number };
type LiveEvent = {
  type?: string; delta?: string; start_ms?: number; end_ms?: number; offset_ms?: number;
  delegation?: { id?: string; target?: string }; error?: { message?: string; code?: string };
};
type LiveSessionReply = { session?: { id?: string }; transport?: { type?: string; sdp?: string }; balance?: number };
type LiveStatusReply = { status?: string; seconds?: number; chargedCredits?: number; balance?: number };

const liveEndpoint = '/api/ai/workspace-agent/live';
const consumedWakeRequests = new Set<string>();

function send(channel: Channel | null, message: Record<string, unknown>) {
  if (channel?.readyState === 'open') channel.send(JSON.stringify(message));
}

async function waitForIce(peer: Peer) {
  if (peer.iceGatheringState === 'complete') return;
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => { peer.onicegatheringstatechange = null; reject(Error('The voice connection timed out.')); }, 12_000);
    peer.onicegatheringstatechange = () => {
      if (peer.iceGatheringState !== 'complete') return;
      clearTimeout(timer);
      peer.onicegatheringstatechange = null;
      resolve();
    };
  });
}

export function AgentLiveVoice({ api, active, disabled, workspaceId, consent, month, language, wakeRequest = 0,
  controlRequest, speakerOn, hideControls = false, onStateChange, onErrorChange, onTranscriptChange,
  onSpokenChange, onDelegate, onBalance, onUsage, onUnavailable }: {
  api: NativeApi; active: boolean; disabled: boolean; workspaceId: string; consent: string; month: string;
  language: string; wakeRequest?: number | string; controlRequest?: AgentVoiceControl; speakerOn: boolean;
  hideControls?: boolean; onStateChange?: (state: AgentVoiceState) => void; onErrorChange?: (error: string) => void;
  onTranscriptChange?: (text: string) => void; onSpokenChange?: (text: string) => void;
  onDelegate: (text: string, isCurrent: () => boolean) => Promise<string>;
  onBalance?: (balance: number) => void; onUsage?: (seconds: number, credits: number) => void;
  onUnavailable?: (error: string) => void;
}) {
  const [state, setState] = useState<AgentVoiceState>('idle');
  const [error, setError] = useState('');
  const stateRef = useRef<AgentVoiceState>('idle');
  const mounted = useRef(true);
  const closing = useRef(false);
  const closedSeen = useRef(false);
  const closedWaiter = useRef<(() => void) | null>(null);
  const operation = useRef(0);
  const delegationVersion = useRef(0);
  const fragments = useRef<TranscriptFragment[]>([]);
  const committedMs = useRef(0);
  const spokenText = useRef('');
  const peer = useRef<Peer | null>(null);
  const channel = useRef<Channel | null>(null);
  const stream = useRef<Stream | null>(null);
  const inCall = useRef<InCall | null>(null);
  const sessionId = useRef<string | null>(null);
  const sessionWorkspaceId = useRef<string | null>(null);
  const statusTimer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const statusPending = useRef(false);
  const sessionScope = useRef(`${workspaceId}:${consent}`);
  const lastControl = useRef(controlRequest?.id ?? 0);
  const lastLanguage = useRef(language);
  const speaker = useRef(speakerOn);
  const latest = useRef({ api, active, disabled, workspaceId, consent, month, language, onStateChange, onErrorChange,
    onTranscriptChange, onSpokenChange, onDelegate, onBalance, onUsage, onUnavailable });
  latest.current = { api, active, disabled, workspaceId, consent, month, language, onStateChange, onErrorChange,
    onTranscriptChange, onSpokenChange, onDelegate, onBalance, onUsage, onUnavailable };

  function change(next: AgentVoiceState) {
    stateRef.current = next;
    if (mounted.current) { setState(next); latest.current.onStateChange?.(next); }
  }

  function report(next: string) {
    if (mounted.current) { setError(next); latest.current.onErrorChange?.(next); }
  }

  async function closeOnServer(id: string, ownerWorkspaceId: string) {
    await latest.current.api({ path: `${liveEndpoint}/close`, method: 'POST', body: {
      workspaceId: ownerWorkspaceId, sessionId: id,
    } }).catch(() => undefined);
  }

  async function stop(next: 'idle' | 'muted' = 'idle') {
    if (closing.current) return;
    closing.current = true;
    ++operation.current;
    ++delegationVersion.current;
    clearInterval(statusTimer.current);
    statusTimer.current = undefined;
    statusPending.current = false;
    const closingSessionId = sessionId.current;
    const closingWorkspaceId = sessionWorkspaceId.current;
    sessionId.current = null;
    sessionWorkspaceId.current = null;
    const openChannel = channel.current;
    if (openChannel?.readyState === 'open' && !closedSeen.current) {
      const closed = new Promise<void>(resolve => { closedWaiter.current = resolve; });
      send(openChannel, { type: 'session.close', event_id: `close_${Date.now()}` });
      await Promise.race([closed, new Promise<void>(resolve => setTimeout(resolve, 1_800))]);
      closedWaiter.current = null;
    }
    if (!closedSeen.current && closingSessionId && closingWorkspaceId) void closeOnServer(closingSessionId, closingWorkspaceId);
    channel.current = null;
    openChannel?.close();
    peer.current?.close();
    peer.current = null;
    stream.current?.getTracks().forEach(track => track.stop());
    stream.current = null;
    try { inCall.current?.stop(); } catch { /* Route may already be released. */ }
    inCall.current = null;
    void setAudioModeAsync({ allowsRecording: false, playsInSilentMode: false }).catch(() => undefined);
    if (stateRef.current !== next) change(next);
    closing.current = false;
  }

  async function delegate(id: string, offsetMs: number, runningOperation: number) {
    const version = ++delegationVersion.current;
    send(channel.current, { type: 'session.thinking.append', event_id: `started_${version}_${Date.now()}`, delegation_id: id, content: '' });
    // Transcript packets are not turn-delimited and may arrive after delegation.
    await new Promise(resolve => setTimeout(resolve, 420));
    if (runningOperation !== operation.current || version !== delegationVersion.current) return;
    const selected = fragments.current.filter(fragment => fragment.endMs > committedMs.current && (offsetMs <= 0 || fragment.startMs <= offsetMs + 750));
    const prompt = selected.map(fragment => fragment.delta).join('').trim();
    if (!prompt) {
      send(channel.current, { type: 'session.commentary.append', event_id: `empty_${version}_${Date.now()}`, delegation_id: id,
        content: 'I did not catch the request. Please say it again.' });
      return;
    }
    const current = () => runningOperation === operation.current && version === delegationVersion.current && stateRef.current !== 'idle';
    change('uploading');
    const progressTimer = setTimeout(() => {
      if (current()) send(channel.current, { type: 'session.commentary.append', event_id: `progress_${version}_${Date.now()}`,
        delegation_id: id, content: 'I’m working on that request now.' });
    }, 1_400);
    try {
      const reply = await latest.current.onDelegate(prompt, current);
      if (!current()) return;
      committedMs.current = Math.max(committedMs.current, ...selected.map(fragment => fragment.endMs));
      fragments.current = fragments.current.filter(fragment => fragment.endMs > committedMs.current);
      send(channel.current, { type: 'session.commentary.append', event_id: `result_${version}_${Date.now()}`, delegation_id: id,
        content: reply || 'I have finished the request. Please review the result on screen.' });
      change('recording');
    } catch (failure) {
      if (!current()) return;
      const detail = errorMessage(failure);
      report(detail);
      send(channel.current, { type: 'session.commentary.append', event_id: `failed_${version}_${Date.now()}`, delegation_id: id,
        content: `I could not complete that request: ${detail}` });
      change('recording');
    } finally {
      clearTimeout(progressTimer);
    }
  }

  async function start() {
    const config = latest.current;
    if (!config.active || config.disabled || stateRef.current !== 'idle' || Platform.OS === 'web') return;
    const runningOperation = ++operation.current;
    closedSeen.current = false;
    sessionId.current = null;
    sessionWorkspaceId.current = null;
    statusPending.current = false;
    fragments.current = [];
    committedMs.current = 0;
    spokenText.current = '';
    change('starting');
    report('');
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) throw Error('Allow microphone access in Settings, or type your request.');
      if (runningOperation !== operation.current || !latest.current.active) return;
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true, shouldRouteThroughEarpiece: !speaker.current,
        allowsBackgroundRecording: false });
      const rtc = await import('react-native-webrtc');
      const audioRoute = (await import('react-native-incall-manager')).default;
      if (runningOperation !== operation.current || !latest.current.active) return;
      inCall.current = audioRoute;
      audioRoute.start({ media: 'video', auto: true });
      audioRoute.setSpeakerphoneOn(speaker.current);
      const local = await rtc.mediaDevices.getUserMedia({ audio: true, video: false });
      if (runningOperation !== operation.current || !latest.current.active) { local.getTracks().forEach(track => track.stop()); return; }
      stream.current = local;
      const connection = new rtc.RTCPeerConnection({ iceServers: [] });
      peer.current = connection;
      local.getAudioTracks().forEach(track => connection.addTrack(track, local));
      const events = connection.createDataChannel('oai-events');
      channel.current = events;
      let started = false;
      let acceptStart: (() => void) | undefined;
      const startedPromise = new Promise<void>(resolve => { acceptStart = resolve; });
      events.onmessage = message => {
        const payload = (message as unknown as { data?: unknown }).data;
        if (typeof payload !== 'string') return;
        let event: LiveEvent;
        try { event = JSON.parse(payload) as LiveEvent; } catch { return; }
        if (event.type === 'session.closed') {
          closedSeen.current = true;
          closedWaiter.current?.();
          if (!closing.current && runningOperation === operation.current) void stop();
          return;
        }
        if (runningOperation !== operation.current) return;
        if (event.type === 'session.started') {
          started = true;
          acceptStart?.();
          change('recording');
          clearInterval(statusTimer.current);
          statusTimer.current = setInterval(() => {
            const id = sessionId.current;
            if (!id || runningOperation !== operation.current || statusPending.current) return;
            statusPending.current = true;
            void latest.current.api<LiveStatusReply>({ path: `${liveEndpoint}?sessionId=${encodeURIComponent(id)}` })
              .then(status => {
                if (runningOperation !== operation.current) return;
                if (typeof status.balance === 'number') latest.current.onBalance?.(status.balance);
                if (typeof status.seconds === 'number' && typeof status.chargedCredits === 'number')
                  latest.current.onUsage?.(status.seconds, status.chargedCredits);
                if (status.status !== 'active' && status.status !== 'starting') {
                  report('The live voice session ended. Tap the microphone to reconnect.');
                  void stop();
                }
              })
              .catch(() => {
                if (runningOperation !== operation.current) return;
                report('Could not verify the live voice session. It has been stopped.');
                void stop();
              }).finally(() => { if (runningOperation === operation.current) statusPending.current = false; });
          }, 10_000);
          return;
        }
        if (event.type === 'session.input_transcript.delta' && typeof event.delta === 'string') {
          const startMs = Number(event.start_ms) || 0;
          const endMs = Number(event.end_ms) || startMs;
          fragments.current.push({ delta: event.delta, startMs, endMs });
          const currentText = fragments.current.filter(fragment => fragment.endMs > committedMs.current).map(fragment => fragment.delta).join('');
          latest.current.onTranscriptChange?.(currentText);
          spokenText.current = '';
          if (stateRef.current === 'speaking') change('recording');
          return;
        }
        if (event.type === 'session.output_transcript.delta' && typeof event.delta === 'string') {
          spokenText.current += event.delta;
          latest.current.onSpokenChange?.(spokenText.current);
          if (stateRef.current !== 'uploading') change('speaking');
          return;
        }
        if (event.type === 'session.delegation.created' && event.delegation?.target === 'client' && event.delegation.id) {
          void delegate(event.delegation.id, Number(event.offset_ms) || 0, runningOperation);
          return;
        }
        if (event.type === 'error' && event.error?.message) report(event.error.message);
      };
      connection.onconnectionstatechange = () => {
        if (runningOperation !== operation.current) return;
        if (connection.connectionState === 'failed' || connection.connectionState === 'closed') {
          report('The live voice connection ended. Tap the microphone to reconnect.');
          void stop();
        }
      };
      const offer = await connection.createOffer();
      await connection.setLocalDescription(offer);
      await waitForIce(connection);
      const sdp = connection.localDescription?.sdp;
      if (!sdp) throw Error('Could not prepare a voice connection.');
      const reply = await latest.current.api<LiveSessionReply>({ path: liveEndpoint, method: 'POST', body: {
        workspaceId: config.workspaceId, consent: config.consent, sdp, month: config.month,
        ...(config.language !== 'auto' ? { language: config.language } : {}),
      } });
      if (runningOperation !== operation.current || !latest.current.active) {
        if (reply.session?.id) void closeOnServer(reply.session.id, config.workspaceId);
        return;
      }
      if (reply.transport?.type !== 'webrtc' || !reply.transport.sdp) throw Error('The live voice server did not return a connection.');
      if (reply.session?.id) { sessionId.current = reply.session.id; sessionWorkspaceId.current = config.workspaceId; }
      if (typeof reply.balance === 'number') latest.current.onBalance?.(reply.balance);
      await connection.setRemoteDescription({ type: 'answer', sdp: reply.transport.sdp });
      await Promise.race([startedPromise, new Promise<never>((_, reject) => setTimeout(() => reject(Error('Nandi did not connect. Try again.')), 14_000))]);
      if (!started || runningOperation !== operation.current) return;
      send(events, { type: 'session.commentary.append', event_id: `hello_${Date.now()}`, delegation_id: null,
        content: 'I’m ready. How can I help?' });
    } catch (failure) {
      if (runningOperation !== operation.current) return;
      const detail = errorMessage(failure);
      report(detail);
      await stop();
      if (/native module|not available|unavailable|503/i.test(detail)) latest.current.onUnavailable?.(detail);
    }
  }

  useEffect(() => { speaker.current = speakerOn; if (stateRef.current === 'idle') return;
    try { inCall.current?.setSpeakerphoneOn(speakerOn); } catch { /* The device route may have changed. */ }
    void setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true, shouldRouteThroughEarpiece: !speakerOn }).catch(() => undefined);
  }, [speakerOn]);
  useEffect(() => {
    if (lastLanguage.current === language) return;
    lastLanguage.current = language;
    send(channel.current, { type: 'session.instructions.append', event_id: `language_${Date.now()}`, delegation_id: null,
      content: language === 'auto' ? 'Follow the language the user is currently speaking.'
        : `Speak and understand the user in language ${language}. Keep brand names unchanged.` });
  }, [language]);
  useEffect(() => {
    if (!wakeRequest) return;
    const key = String(wakeRequest);
    if (consumedWakeRequests.has(key)) return;
    consumedWakeRequests.add(key);
    if (consumedWakeRequests.size > 100) consumedWakeRequests.delete(consumedWakeRequests.values().next().value!);
    if (active && !disabled && stateRef.current === 'idle') void start();
  }, [wakeRequest, active, disabled]);
  useEffect(() => {
    if (!controlRequest || controlRequest.id <= lastControl.current) return;
    lastControl.current = controlRequest.id;
    if (controlRequest.action === 'end' || controlRequest.action === 'type') void stop();
    if (controlRequest.action === 'mute' && stateRef.current !== 'idle') {
      stream.current?.getAudioTracks().forEach(track => { track.enabled = false; });
      change('muted');
    }
    if (controlRequest.action === 'resume' && stateRef.current === 'muted') {
      stream.current?.getAudioTracks().forEach(track => { track.enabled = true; });
      change('recording');
    }
    // GPT-Live accepts user speech while it is speaking; the microphone stays on.
  }, [controlRequest]);
  useEffect(() => {
    if (!active && stateRef.current !== 'idle') void stop();
    const listener = AppState.addEventListener('change', status => { if (status !== 'active' && stateRef.current !== 'idle') void stop(); });
    return () => listener.remove();
  }, [active]);
  useEffect(() => {
    const nextScope = `${workspaceId}:${consent}`;
    if (sessionScope.current === nextScope) return;
    sessionScope.current = nextScope;
    if (stateRef.current !== 'idle') void stop();
  }, [workspaceId, consent]);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; void stop(); }; }, []);

  if (Platform.OS === 'web') return null;
  if (hideControls) return error ? <Note error>{error}</Note> : null;
  return <View>
    <IconButton label="Start live voice conversation" disabled={disabled || state === 'starting'} onPress={() => void start()}>
      <Mic size={20} color={color.purple}/>
    </IconButton>
    {!!error && <Note error>{error}</Note>}
  </View>;
}
