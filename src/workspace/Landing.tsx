import { ArrowRight } from 'lucide-react-native';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { BrandWordmark } from './BrandWordmark';
import { Action, artwork } from './NativeUI';
import { color, font } from './theme';

type Props = { onSignIn: () => void; onSignUp: () => void; onExplore: () => void };

export default function Landing({ onSignIn, onSignUp, onExplore }: Props) {
  const { width, height } = useWindowDimensions();
  const compact = height < 640;
  const mascotSize = Math.min(width - 40, compact ? 174 : 278);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={[styles.brand, compact && styles.compactBrand]}><BrandWordmark /></View>
      <View style={styles.hero}>
        <Image source={artwork.mascot} style={{ width: mascotSize, height: mascotSize }}
          resizeMode="contain" fadeDuration={0} accessibilityLabel="Nandi, Shivkara AI’s mascot" accessible/>
        <View style={[styles.intro, compact && styles.compactIntro]}>
          <Text accessibilityRole="header" style={[styles.title, compact && styles.compactTitle]}>Welcome to Shivkara AI</Text>
          <Text style={[styles.subtitle, compact && styles.compactSubtitle]}>Create, approve and schedule marketing in one place.</Text>
        </View>
      </View>
      <View style={[styles.actions, compact && styles.compactActions]}>
        <Action label="Create an account" variant="primary" large onPress={onSignUp}/>
        <Action label="Sign in" variant="primary" large onPress={onSignIn}/>
        <Pressable accessibilityRole="button" onPress={onExplore} style={({ pressed }) => [styles.explore, pressed && styles.pressed]}>
          <Text style={styles.exploreText}>Explore the app</Text><ArrowRight size={16} color={color.indigo} aria-hidden />
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.white },
  content: { flexGrow: 1, alignSelf: 'center', width: '100%', maxWidth: 500, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 10 },
  brand: { alignSelf: 'flex-start', marginBottom: 18 },
  compactBrand: { marginBottom: 12 },
  hero: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  intro: { alignItems: 'center', gap: 9, paddingHorizontal: 3, marginTop: 15 },
  compactIntro: { gap: 7, marginTop: 10 },
  title: { maxWidth: 340, color: color.ink, fontFamily: font.bold, fontSize: 28, lineHeight: 34, letterSpacing: -.7, textAlign: 'center' },
  compactTitle: { fontSize: 24, lineHeight: 30, letterSpacing: -.55 },
  subtitle: { maxWidth: 326, color: color.muted, fontFamily: font.regular, fontSize: 15, lineHeight: 22, textAlign: 'center' },
  compactSubtitle: { fontSize: 14, lineHeight: 20 },
  actions: { width: '100%', maxWidth: 400, alignSelf: 'center', paddingTop: 23, gap: 9 },
  compactActions: { paddingTop: 16, gap: 7 },
  explore: { minHeight: 44, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, gap: 6 },
  exploreText: { color: color.indigo, fontFamily: font.semibold, fontSize: 14 },
  pressed: { opacity: 0.74 },
});
