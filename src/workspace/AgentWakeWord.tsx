import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AppState, Platform, View } from 'react-native';
import { Action, Note } from './NativeUI';

type Recognition = typeof import('expo-speech-recognition').ExpoSpeechRecognitionModule;
type WakePreference = { enabled: boolean; loaded: boolean; status: string; listening: boolean };
const wakePhrases = ['hello nandi', 'hi nandi', 'bonjour nandi', 'hola nandi', 'नमस्ते नंदी', 'हेलो नंदी',
  'હેલો નંદી', 'வணக்கம் நந்தி', 'ஹலோ நந்தி', 'హలో నంది', 'నమస్తే నంది', '你好南迪', '你好 南迪', 'こんにちはナンディ', 'مرحبا ناندي'];
const locales: Record<string, string> = { en: 'en-US', fr: 'fr-FR', hi: 'hi-IN', gu: 'gu-IN', ta: 'ta-IN', te: 'te-IN',
  zh: 'zh-CN', ja: 'ja-JP', es: 'es-ES', ar: 'ar-SA' };
function heardWake(text: string) {
  const normalized = text.toLocaleLowerCase().replace(/[,.!?،。！]/g, ' ').replace(/\s+/g, ' ');
  return wakePhrases.some(phrase => normalized.includes(phrase));
}
const preferenceKey = 'shivkara.agent-hello-nandi';
const listeners = new Set<() => void>();
let preference: WakePreference = { enabled: false, loaded: false, status: '', listening: false };
let loading: Promise<void> | undefined;
let changing = false;

function publish(next: WakePreference) {
  if (next.enabled === preference.enabled && next.loaded === preference.loaded && next.status === preference.status && next.listening === preference.listening) return;
  preference = next;
  listeners.forEach(listener => listener());
}
function setWakeStatus(status: string) { publish({ ...preference, status }); }
function setWakeListening(listening: boolean) { publish({ ...preference, listening }); }
function subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
function snapshot() { return preference; }
function loadPreference() {
  if (!loading) loading = (Platform.OS === 'web' ? Promise.resolve(null) : AsyncStorage.getItem(preferenceKey))
    .then(value => publish({ enabled: value === 'on', loaded: true, status: '', listening: false }))
    .catch(() => publish({ ...preference, loaded: true, status: 'Wake listening preference could not be loaded.' }));
  return loading;
}

async function togglePreference() {
  await loadPreference();
  if (changing) return;
  changing = true;
  try {
    if (preference.enabled) {
      await AsyncStorage.removeItem(preferenceKey);
      publish({ enabled: false, loaded: true, status: '', listening: false });
      return;
    }
    const speechPackage = await import('expo-speech-recognition');
    if (!speechPackage.ExpoSpeechRecognitionModule.isRecognitionAvailable()) throw Error('Speech recognition is unavailable on this device.');
    const permission = await speechPackage.ExpoSpeechRecognitionModule.requestPermissionsAsync();
    if (!permission.granted) throw Error('Allow microphone and speech recognition access in your device settings.');
    await AsyncStorage.setItem(preferenceKey, 'on');
    publish({ enabled: true, loaded: true, status: '', listening: false });
  } catch (failure) {
    publish({ ...preference, status: failure instanceof Error ? failure.message : 'Wake listening is unavailable on this device.' });
  } finally { changing = false; }
}

/** Shared opt-in state for Home and the Agent screen. */
export function useNandiWakePreference() {
  const state = useSyncExternalStore(subscribe, snapshot, snapshot);
  useEffect(() => { void loadPreference(); }, []);
  return { ...state, toggle: togglePreference };
}

export function AgentWakeWord({ active, onWake, hideControls = false, compact = false, language, workspaceId }: {
  active: boolean; onWake: () => void; hideControls?: boolean; compact?: boolean; language?: string; workspaceId?: string;
}) {
  const { enabled, loaded, status, listening, toggle } = useNandiWakePreference();
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const [storedLanguage, setStoredLanguage] = useState('auto');
  const selectedLanguage = language || storedLanguage;
  const selectedLocale = locales[selectedLanguage] || (/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(selectedLanguage) ? selectedLanguage : 'en-US');
  const activeRef = useRef(active);
  const onWakeRef = useRef(onWake);
  useEffect(() => { activeRef.current = active; onWakeRef.current = onWake; }, [active, onWake]);
  useEffect(() => {
    if (!workspaceId || language) return;
    let mounted = true;
    void AsyncStorage.getItem(`shivkara.agent-language:${workspaceId}`).then(value => { if (mounted && value) setStoredLanguage(value); });
    return () => { mounted = false; };
  }, [workspaceId, language, active]);

  useEffect(() => {
    const listener = AppState.addEventListener('change', state => setForeground(state === 'active'));
    return () => listener.remove();
  }, []);

  useEffect(() => {
    if (!loaded || !enabled || !active || !foreground || Platform.OS === 'web') return;
    let disposed = false;
    let recognition: Recognition | undefined;
    let restart: ReturnType<typeof setTimeout> | undefined;
    let wakeFallback: ReturnType<typeof setTimeout> | undefined;
    let wakeStarted = false;
    let triggered = false;
    let fatal = false;
    const subscriptions: Array<{ remove: () => void }> = [];

    function begin() {
      if (disposed || fatal || !activeRef.current || !recognition || triggered) return;
      try {
        recognition.start({ lang: selectedLocale, continuous: Platform.OS !== 'android' || Number(Platform.Version) >= 33,
          interimResults: true, contextualStrings: wakePhrases });
        setWakeStatus('Say “Hello Nandi”');
      } catch { setWakeStatus('Wake listening is unavailable. Use the microphone button.'); fatal = true; }
    }

    function launchWake() {
      if (wakeStarted || disposed || !activeRef.current) return;
      wakeStarted = true;
      clearTimeout(wakeFallback);
      setWakeStatus('Connecting to Nandi…');
      onWakeRef.current();
    }

    void import('expo-speech-recognition').then(speechPackage => {
      if (disposed) return;
      recognition = speechPackage.ExpoSpeechRecognitionModule;
      if (!recognition.isRecognitionAvailable()) { setWakeStatus('Wake listening is unavailable. Use the microphone button.'); return; }
      subscriptions.push(recognition.addListener('start', () => { if (!disposed) setWakeListening(true); }));
      subscriptions.push(recognition.addListener('result', event => {
        if (disposed || triggered || !event.results.some(result => heardWake(result.transcript))) return;
        triggered = true;
        setWakeStatus('Hello Nandi heard');
        try { recognition?.abort(); } catch { /* The end fallback still releases the cue. */ }
        wakeFallback = setTimeout(launchWake, 900);
      }));
      subscriptions.push(recognition.addListener('error', event => {
        if (disposed || triggered || event.error === 'aborted') return;
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          fatal = true;
          setWakeStatus('Speech recognition needs permission. Use the microphone button.');
        }
      }));
      subscriptions.push(recognition.addListener('end', () => {
        if (disposed) return;
        setWakeListening(false);
        if (triggered) { launchWake(); return; }
        if (!fatal && activeRef.current) restart = setTimeout(begin, 600);
      }));
      begin();
    }).catch(() => { if (!disposed) setWakeStatus('Wake listening needs a new mobile app build. Use the microphone button.'); });

    return () => {
      disposed = true;
      clearTimeout(restart);
      clearTimeout(wakeFallback);
      subscriptions.forEach(subscription => subscription.remove());
      recognition?.abort();
      setWakeListening(false);
    };
  }, [active, enabled, loaded, foreground, selectedLanguage, selectedLocale]);

  if (Platform.OS === 'web' || !loaded || hideControls) return null;
  return <View>
    <Action compact label={enabled ? 'Turn off Hello Nandi' : 'Enable Hello Nandi'} onPress={() => void toggle()}/>
    {enabled && <Note>{active && foreground ? listening ? 'Listening for “Hello Nandi”' : status || 'Starting wake listening…' : 'Wake listening pauses while the app is in the background or the Agent is busy.'}</Note>}
    {!enabled && !!status && <Note error>{status}</Note>}
    {!enabled && !compact && <Note>Wake listening uses your device’s speech service while AI Agent is open. You can always use the microphone button.</Note>}
  </View>;
}
