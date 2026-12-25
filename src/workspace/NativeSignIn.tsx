import { Eye, EyeOff, Pause, Play } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Action, artwork, Field, Note, Page, Result, Sheet, styles as ui, useAction } from './NativeUI';
import { MobileHeader } from './Shell';
import type { NativeApi } from './native-api';
import { color, font } from './theme';

const campaignBanner = require('../../assets/workspace-art/shivkara-sign-in-campaign-banner.webp');
const bannerSize = { width: 1440, height: 488 };
// Render the four panels independently from the shared campaign asset.
const campaignFrames = [
  { id: 'bakery', x: 32, width: 349 },
  { id: 'getaway', x: 398, width: 326 },
  { id: 'digest', x: 740, width: 328 },
  { id: 'skillet', x: 1086, width: 324 },
] as const;
const frameTop = 78;
const frameHeight = 330;
const tileSize = 49;
const tileGap = 6;
const trackLength = campaignFrames.length * (tileSize + tileGap);

function CampaignStrip({ mascotSize, paused, onToggle }: { mascotSize: number; paused: boolean; onToggle: () => void }) {
  const [reduceMotion, setReduceMotion] = useState(true);
  const position = useRef(new Animated.Value(-trackLength)).current;
  const playing = !paused && !reduceMotion;

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => {
      if (active) setReduceMotion(value);
    }).catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => {
      active = false;
      subscription?.remove();
    };
  }, []);

  useEffect(() => {
    if (!playing) return;
    position.setValue(-trackLength);
    const loop = Animated.loop(Animated.timing(position, {
      toValue: 0,
      duration: 14000,
      easing: Easing.linear,
      isInteraction: false,
      useNativeDriver: Platform.OS !== 'web',
    }));
    loop.start();
    return () => loop.stop();
  }, [playing, position]);

  return <View style={styles.preview}>
    <Image source={artwork.mascot} style={{ width: mascotSize, height: mascotSize }} resizeMode="contain" fadeDuration={0} accessible={false}/>
    <View style={styles.campaignRail}>
      <View style={[styles.campaignWindow, !playing && styles.staticWindow]} aria-hidden>
        <Animated.View style={[styles.campaignTrack, playing && { transform: [{ translateX: position }] }]}>
          {(playing ? [0, 1, 2] : [0]).map(copy => (
            <View key={copy} style={[styles.campaignGroup, playing && styles.loopGroup]}>
              {campaignFrames.map(frame => {
                const scale = Math.min(tileSize / frame.width, tileSize / frameHeight);
                return <View key={frame.id} style={styles.campaignTile}>
                  <Image source={campaignBanner} style={{
                    width: bannerSize.width * scale,
                    height: bannerSize.height * scale,
                    position: 'absolute',
                    left: (tileSize - frame.width * scale) / 2 - frame.x * scale,
                    top: (tileSize - frameHeight * scale) / 2 - frameTop * scale,
                  }} resizeMode="stretch" fadeDuration={0} accessible={false}/>
                </View>;
              })}
            </View>
          ))}
        </Animated.View>
      </View>
      {!reduceMotion && <Pressable accessibilityRole="button" accessibilityLabel={playing ? 'Pause campaign previews' : 'Play campaign previews'}
        onPress={onToggle} style={({ pressed }) => [styles.campaignControl, pressed && ui.pressed]}>
        {playing ? <Pause size={14} color={color.indigo} aria-hidden/> : <Play size={14} color={color.indigo} aria-hidden/>}
      </Pressable>}
    </View>
  </View>;
}

export function NativeSignIn({ onBack, authenticate, api, checking }: {
  onBack: () => void; authenticate: (email: string, password: string) => Promise<void>; api: NativeApi; checking: boolean;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [campaignPaused, setCampaignPaused] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [sent, setSent] = useState(false);
  const [availableHeight, setAvailableHeight] = useState(0);
  const signIn = useAction();
  const reset = useAction();
  const busy = checking || signIn.busy;
  const missingCredentials = !email.trim() || !password;
  const spacing = Math.max(0, Math.min(1, (availableHeight - 410) / 285));
  const topPadding = 2 + Math.round(18 * spacing);
  const mascotSize = 92 + Math.round(112 * spacing);
  function pauseCampaigns() { setCampaignPaused(true); }

  function submit() {
    if (busy || missingCredentials) return;
    void signIn.run(async () => {
      await authenticate(email.trim(), password);
      setPassword('');
      setShowPassword(false);
    });
  }
  return <>
    <MobileHeader title="Shivkara AI" compactBrand onBack={onBack}/>
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={ui.fill} onLayout={event => setAvailableHeight(event.nativeEvent.layout.height)}>
        <Page>
          <View style={[styles.content, { paddingTop: topPadding }]}>
            <CampaignStrip mascotSize={mascotSize} paused={campaignPaused} onToggle={() => setCampaignPaused(value => !value)}/>
            <Text accessibilityRole="header" style={styles.title}>Sign in</Text>
            <View style={styles.form}>
              <Field label="Email" placeholder="you@example.com" value={email} onChangeText={setEmail} onFocus={pauseCampaigns}
                keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="username"/>
              <View>
                <Field label="Password" placeholder="Your password" value={password} onChangeText={setPassword} onFocus={pauseCampaigns}
                  secureTextEntry={!showPassword} autoCapitalize="none" autoCorrect={false} spellCheck={false}
                  autoComplete="current-password" textContentType="password" returnKeyType="go" onSubmitEditing={submit}
                  style={styles.passwordInput}/>
                <Pressable accessibilityRole="button" accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                  onPress={() => setShowPassword(value => !value)} style={({ pressed }) => [styles.passwordToggle, pressed && ui.pressed]}>
                  {showPassword ? <EyeOff size={19} color={color.muted} aria-hidden/> : <Eye size={19} color={color.muted} aria-hidden/>}
                </Pressable>
              </View>
              {signIn.error ? <Note error>{signIn.error}</Note> : null}
              <Action label="Sign in" variant="primary" large busy={busy} disabled={missingCredentials} onPress={submit}/>
            </View>
            <Pressable accessibilityRole="button" onPress={() => { pauseCampaigns(); setSent(false); setForgot(true); }}
              style={({ pressed }) => [styles.forgot, pressed && styles.pressed]}>
              <Text style={styles.forgotText}>Forgot password?</Text>
            </Pressable>
          </View>
        </Page>
      </View>
    </KeyboardAvoidingView>
    {forgot && <Sheet title="Reset password" onClose={() => setForgot(false)} busy={reset.busy} footer={<Action label={sent ? 'Done' : 'Send reset link'} variant="primary" flex
      disabled={!sent && (!email.trim() || reset.busy)} onPress={() => sent ? setForgot(false) : void reset.run(async () => {
        await api({ path: '/api/auth/forgot-password', method: 'POST', body: { email: email.trim() } }); setSent(true);
      })}/>}>
      {sent ? <Note>If an account matches this address, check your email for the reset link.</Note>
        : <Field label="Sign-in email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none"/>}
      <Result loading={reset.busy} error={reset.error}/>
    </Sheet>}
  </>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.white },
  content: { width: '100%', maxWidth: 400, alignSelf: 'center', paddingHorizontal: 4 },
  preview: { alignItems: 'center', gap: 5, marginBottom: 10 },
  campaignRail: { width: '100%', minHeight: 55, flexDirection: 'row', alignItems: 'center', gap: 3 },
  campaignWindow: { flex: 1, minWidth: 0, height: tileSize, borderRadius: 8, overflow: 'hidden' },
  staticWindow: { alignItems: 'center', justifyContent: 'center' },
  campaignTrack: { flexDirection: 'row', flexShrink: 0 },
  campaignGroup: { flexDirection: 'row', flexShrink: 0, gap: tileGap },
  loopGroup: { paddingRight: tileGap },
  campaignTile: { width: tileSize, height: tileSize, borderRadius: 7, overflow: 'hidden', backgroundColor: color.night },
  campaignControl: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: color.lavender },
  title: { color: color.ink, fontFamily: font.bold, fontSize: 26, letterSpacing: -.55, marginBottom: 14 },
  form: { gap: 12 },
  passwordInput: { paddingRight: 50 },
  passwordToggle: { position: 'absolute', right: 1, bottom: 1, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  forgot: { minHeight: 44, marginTop: 6, paddingHorizontal: 12, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  forgotText: { color: color.indigo, fontFamily: font.semibold, fontSize: 14 },
  pressed: { opacity: .74 },
});
