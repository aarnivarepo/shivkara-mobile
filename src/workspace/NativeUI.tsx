import { LinearGradient } from 'expo-linear-gradient';
import { ArrowLeft, ArrowRight, ChevronRight, Search, X } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, View, type ImageSourcePropType, type TextInputProps, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { errorMessage, type NativeApi } from './native-api';
import { actionGradient, color, font, tones, typeSize, type Tone } from './theme';

export const artwork = {
  mascot: require('../../assets/workspace-art/mascot.png'),
  picture: require('../../assets/workspace-art/social.png'),
  message: require('../../assets/workspace-art/messages.png'),
  envelope: require('../../assets/workspace-art/email.png'),
  document: require('../../assets/workspace-art/seo.png'),
  manage: require('../../assets/workspace-art/manage.png'),
} as const;

export function useRemote<T>(api: NativeApi, path: string | null) {
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision(value => value + 1), []);
  const [state, setState] = useState<{ path: string | null; data?: T; error?: string }>({ path: null });
  useEffect(() => {
    if (!path) return;
    let active = true;
    void api<T>({ path }).then(data => {
      if (active) setState({ path, data });
    }).catch(error => {
      if (active) setState(prior => ({ path, data: prior.path === path ? prior.data : undefined, error: errorMessage(error) }));
    });
    return () => { active = false; };
  }, [api, path, revision]);
  const current = state.path === path ? state : undefined;
  return { data: current?.data, error: current?.error, loading: !!path && !current, refresh };
}

export function useAction() {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function run(work: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try { await work(); }
    catch (failure) { setError(errorMessage(failure)); }
    finally { lock.current = false; setBusy(false); }
  }
  return { busy, error, run };
}

export function Page({ children, title, detail, art, onBack, action, tone = 'violet', compact }: {
  children: ReactNode; title?: string; detail?: string; art?: ImageSourcePropType; onBack?: () => void; action?: ReactNode; tone?: Tone; compact?: boolean;
}) {
  const palette = art ? tones[tone] : undefined;
  return <ScrollView style={styles.fill} contentContainerStyle={[styles.page, compact && styles.compactPage]} keyboardShouldPersistTaps="handled">
    {title && <View style={[styles.headingRow, compact && styles.compactHeadingRow, palette && styles.hero]}>
      {onBack && <IconButton label="Back" onPress={onBack}><ArrowLeft size={20} color={color.indigo}/></IconButton>}
      <View style={styles.grow}><Text accessibilityRole="header" style={[styles.title, compact && styles.compactTitle]}>{title}</Text>
        {detail && <Text style={styles.muted}>{detail}</Text>}</View>
      {art && palette && <View style={[styles.heroArt, { backgroundColor: palette.fill }]}>
        <Image source={art} style={[styles.art, art === artwork.mascot && styles.mascotArt]} resizeMode="contain" accessible={false}/>
      </View>}
      {action}
    </View>}
    {children}
  </ScrollView>;
}

export function Sheet({ title, onClose, children, footer, busy, tone = 'violet', scrollKey }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; busy?: boolean; tone?: Tone; scrollKey?: string }) {
  const palette = tones[tone];
  return <Modal animationType="slide" presentationStyle="fullScreen" onRequestClose={() => { if (!busy) onClose(); }}>
    <SafeAreaView style={styles.sheet}>
      <StatusBar barStyle="dark-content"/>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.sheetHeader, { borderBottomColor: palette.border }]}><Text accessibilityRole="header" style={[styles.heading, styles.grow]}>{title}</Text>
          <IconButton label={`Close ${title}`} onPress={onClose} disabled={busy}><X size={20} color={color.ink}/></IconButton>
        </View>
        <ScrollView key={scrollKey} style={styles.fill} contentContainerStyle={styles.sheetContent} keyboardShouldPersistTaps="handled">{children}</ScrollView>
        {footer && <View style={styles.sheetFooter}>{footer}</View>}
      </KeyboardAvoidingView>
    </SafeAreaView>
  </Modal>;
}

export function ActionGradient() {
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <LinearGradient colors={actionGradient.colors} locations={actionGradient.locations} start={{ x: 0, y: .5 }} end={{ x: 1, y: .5 }} style={StyleSheet.absoluteFill}/>
    <LinearGradient colors={actionGradient.edgeGlow} locations={actionGradient.edgeLocations} start={{ x: 0, y: .5 }} end={{ x: 1, y: .5 }} style={StyleSheet.absoluteFill}/>
    <LinearGradient colors={actionGradient.sheen} locations={actionGradient.sheenLocations} style={StyleSheet.absoluteFill}/>
  </View>;
}

export function Action({ label, onPress, variant = 'outline', icon, trailingIcon, disabled, busy, flex, tone, compact, large }: {
  label: string; onPress: () => void; variant?: 'outline' | 'primary' | 'danger'; icon?: ReactNode; trailingIcon?: ReactNode;
  disabled?: boolean; busy?: boolean; flex?: boolean; tone?: Tone; compact?: boolean; large?: boolean;
}) {
  const palette = tone ? tones[tone] : undefined;
  const primary = variant === 'primary';
  const unavailable = Boolean(disabled || busy);
  const endIcon = trailingIcon ?? (primary && !icon ? <ArrowRight size={large ? 19 : 16} color={color.white}/> : null);
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled: unavailable, busy }} disabled={unavailable} onPress={onPress}
    style={({ pressed }) => [styles.action, compact && styles.compactAction, large && styles.largeAction, palette && { backgroundColor: palette.surface, borderColor: palette.border }, primary && styles.primary, flex && styles.flexButton, unavailable ? styles.dim : pressed && styles.pressed]}>
    {primary && <ActionGradient/>}
    {busy ? <ActivityIndicator size="small" color={primary ? color.white : color.indigo} accessible={false}/> : icon && <View style={styles.actionIcon} aria-hidden>{icon}</View>}
    <Text style={[styles.actionText, compact && styles.compactActionText, large && styles.largeActionText, palette && { color: palette.ink }, primary && styles.primaryText, variant === 'danger' && styles.danger]}>{label}</Text>
    {endIcon && !busy && <View style={styles.actionIcon} aria-hidden>{endIcon}</View>}
  </Pressable>;
}

export function IconButton({ label, onPress, children, disabled, tone, chrome, selected }: { label: string; onPress: () => void; children: ReactNode; disabled?: boolean; tone?: Tone; chrome?: boolean; selected?: boolean }) {
  const palette = tone ? tones[tone] : undefined;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled, selected }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.iconButton, palette && { backgroundColor: palette.fill, borderColor: palette.border }, chrome && styles.primary, (pressed || disabled) && styles.dim]}>
    {chrome && <ActionGradient/>}<View style={styles.actionIcon}>{children}</View>
  </Pressable>;
}

export function Card({ children, style, tone }: { children: ReactNode; style?: ViewStyle; tone?: Tone }) {
  return <View style={[styles.card, tone && { backgroundColor: tones[tone].surface, borderColor: tones[tone].border }, style]}>{children}</View>;
}
export function Heading({ children }: { children: ReactNode }) { return <Text accessibilityRole="header" style={styles.heading}>{children}</Text>; }
export function SectionTitle({ children }: { children: ReactNode }) { return <Text accessibilityRole="header" style={[styles.title, styles.compactTitle]}>{children}</Text>; }
export function Note({ children, error }: { children: ReactNode; error?: boolean }) { return <Text accessibilityRole={error ? 'alert' : undefined} style={[styles.muted, error && styles.danger]}>{children}</Text>; }
export function Row({ title, detail, icon, art, onPress, tone }: { title: string; detail?: string; icon?: ReactNode; art?: ImageSourcePropType; onPress: () => void; tone?: Tone }) {
  const palette = tone ? tones[tone] : undefined;
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.tile, palette && { backgroundColor: palette.surface, borderColor: palette.border }, pressed && styles.dim]}>
    {art ? <Image source={art} style={styles.rowArt} accessible={false} resizeMode="contain"/> : icon && <View style={[styles.iconTile, palette && { backgroundColor: palette.fill }]}>{icon}</View>}
    <View style={styles.grow}><Text style={styles.rowTitle}>{title}</Text>{detail && <Text style={styles.muted}>{detail}</Text>}</View>
    <ChevronRight size={17} color={color.muted}/>
  </Pressable>;
}

export function Field({ label, multiline, ...props }: TextInputProps & { label: string }) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text>
    <TextInput accessibilityLabel={label} placeholderTextColor={color.muted} multiline={multiline} {...props} style={[styles.input, multiline && styles.textarea, props.style]}/>
  </View>;
}

export function SearchField({ label, compact, ...props }: Omit<TextInputProps, 'multiline'> & { label: string; compact?: boolean }) {
  return <View style={styles.search}>
    <Search size={19} color={color.indigo} accessible={false}/>
    <TextInput accessibilityLabel={label} placeholder={label} placeholderTextColor={color.muted} returnKeyType="search" autoCapitalize="none" autoCorrect={false} {...props}
      style={[styles.searchText, compact && styles.compactSearchText, props.style]}/>
  </View>;
}

export function Segmented<T extends string>({ options, value, onChange, compact }: { options: readonly { id: T; label: string; icon?: ReactNode; tone?: Tone }[]; value: T; onChange: (value: T) => void; compact?: boolean }) {
  return <View accessibilityRole="tablist" style={[styles.segments, compact && styles.compactSegments]}>{options.map(({ id, label, icon, tone = 'violet' }) => <Pressable key={id} accessibilityRole="tab"
    accessibilityState={{ selected: value === id }} onPress={() => onChange(id)} style={[styles.segment, value === id && { backgroundColor: tones[tone].fill }]}>
    {icon}<Text style={[styles.actionText, compact && styles.compactActionText]}>{label}</Text></Pressable>)}</View>;
}

export function Choices<T extends string>({ options, value, onChange, compact }: { options: readonly { id: T; label: string; tone?: Tone }[]; value: T; onChange: (value: T) => void; compact?: boolean }) {
  return <View style={styles.wrap}>{options.map(({ id, label, tone }) => {
    const palette = tones[tone ?? 'violet'];
    return <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: value === id }}
      style={[styles.chip, compact && styles.compactAction, { backgroundColor: value === id ? palette.fill : tone ? palette.surface : color.white, borderColor: palette.border }]}
      onPress={() => onChange(id)}><Text style={[styles.actionText, compact && styles.compactActionText, { color: palette.ink }]}>{label}</Text></Pressable>;
  })}</View>;
}

export function Result({ loading, error, onRetry }: { loading?: boolean; error?: string; onRetry?: () => void }) {
  if (loading) return <ActivityIndicator accessibilityLabel="Loading" color={color.indigo} style={styles.loader}/>;
  if (!error) return null;
  return <Card><Note error>{error}</Note>{onRetry && <Action label="Retry" onPress={onRetry}/>}</Card>;
}

export const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { width: '100%', maxWidth: 660, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 14, paddingBottom: 24, gap: 12 },
  compactPage: { paddingHorizontal: 12, paddingTop: 8, paddingBottom: 12, gap: 6 },
  sheet: { flex: 1, backgroundColor: color.paper },
  sheetHeader: { minHeight: 60, paddingHorizontal: 16, borderBottomWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: color.white },
  sheetContent: { width: '100%', maxWidth: 640, alignSelf: 'center', padding: 16, gap: 12 },
  sheetFooter: { paddingHorizontal: 16, paddingVertical: 10, backgroundColor: color.white, borderTopWidth: 1, borderTopColor: color.border, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 58 },
  compactHeadingRow: { minHeight: 24 },
  hero: { minHeight: 70, paddingLeft: 12, paddingRight: 10, paddingVertical: 6, borderRadius: 18, borderWidth: 1, borderColor: color.border, backgroundColor: color.lavender },
  heroArt: { width: 58, height: 56, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  title: { color: color.ink, fontFamily: font.bold, fontSize: typeSize.title, letterSpacing: -.35, flexShrink: 1 },
  compactTitle: { fontSize: typeSize.section, lineHeight: 22, letterSpacing: -.3 },
  heading: { color: color.ink, fontFamily: font.bold, fontSize: typeSize.section, letterSpacing: -.2 },
  grow: { flex: 1, minWidth: 0 },
  art: { width: 52, height: 52 },
  mascotArt: { borderRadius: 11 },
  rowArt: { width: 38, height: 38 },
  muted: { color: color.muted, fontFamily: font.regular, fontSize: typeSize.body, lineHeight: 18 },
  action: { minHeight: 46, flexDirection: 'row', gap: 7, alignItems: 'center', justifyContent: 'center', borderRadius: 16, paddingHorizontal: 13, paddingVertical: 9, borderWidth: 1, borderColor: color.border, backgroundColor: color.white },
  compactAction: { minHeight: 44, paddingHorizontal: 10, paddingVertical: 6 },
  largeAction: { minHeight: 52, borderRadius: 999, gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  primary: { borderWidth: 0, borderRadius: 999, overflow: 'hidden', backgroundColor: color.purple },
  actionIcon: { position: 'relative', zIndex: 1 },
  actionText: { fontFamily: font.semibold, fontSize: 13, color: color.ink, textAlign: 'center', flexShrink: 1 },
  compactActionText: { fontSize: 12 },
  largeActionText: { fontSize: 16 },
  primaryText: { color: color.white, fontFamily: font.bold },
  flexButton: { flex: 1 },
  danger: { color: color.danger },
  dim: { opacity: .58 },
  pressed: { opacity: .82 },
  iconButton: { width: 44, minHeight: 44, borderRadius: 14, borderWidth: 1, borderColor: color.border, backgroundColor: color.white, alignItems: 'center', justifyContent: 'center' },
  iconTile: { width: 38, height: 38, borderRadius: 12, backgroundColor: color.sky, alignItems: 'center', justifyContent: 'center' },
  card: { padding: 13, gap: 10, borderWidth: 1, borderColor: color.border, backgroundColor: color.white, borderRadius: 17 },
  tile: { flexDirection: 'row', alignItems: 'center', minHeight: 62, padding: 10, gap: 10, borderRadius: 15, borderWidth: 1, borderColor: color.border, backgroundColor: color.white },
  rowTitle: { color: color.ink, fontFamily: font.semibold, fontSize: typeSize.body, lineHeight: 18, flexShrink: 1 },
  field: { gap: 5 },
  label: { color: color.ink, fontFamily: font.semibold, fontSize: typeSize.body },
  input: { minHeight: 46, paddingVertical: 9, paddingHorizontal: 11, borderRadius: 13, borderWidth: 1, borderColor: color.border, backgroundColor: color.white, color: color.ink, fontSize: typeSize.field, fontFamily: font.regular },
  search: { minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, borderRadius: 15, borderWidth: 1, borderColor: tones.violet.border, backgroundColor: color.white },
  searchText: { flex: 1, minWidth: 0, minHeight: 44, paddingVertical: 8, fontFamily: font.regular, fontSize: 16, color: color.ink },
  compactSearchText: { fontSize: 14 },
  textarea: { minHeight: 97, textAlignVertical: 'top' },
  segments: { flexDirection: 'row', padding: 3, gap: 3, backgroundColor: color.white, borderRadius: 16, borderColor: color.border, borderWidth: 1 },
  compactSegments: { padding: 1, gap: 1, borderRadius: 13 },
  segment: { flex: 1, minHeight: 44, flexDirection: 'row', gap: 5, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  chip: { minWidth: 44, minHeight: 44, borderRadius: 23, justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: color.border, backgroundColor: color.white },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, alignItems: 'center' },
  loader: { marginVertical: 12 },
});
