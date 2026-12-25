import { StyleSheet, Text, View } from 'react-native';
import { BrandIcon } from '../components/BrandIcon';
import { color } from './theme';

export function BrandWordmark({ onDark = false, compact = false }: { onDark?: boolean; compact?: boolean }) {
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Shivkara AI" style={[styles.wordmark, onDark && styles.launchWordmark, compact && styles.compact]}>
      <BrandIcon size={compact ? 25 : onDark ? 48 : 36} />
      <Text maxFontSizeMultiplier={1.2} numberOfLines={compact ? 1 : undefined} style={[styles.name, onDark && styles.launchName, compact && styles.compactName]}>
        shivkara<Text style={[styles.ai, onDark && styles.launchAi, compact && styles.compactAi]}> ai</Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wordmark: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  launchWordmark: { gap: 12 },
  name: { color: color.ink, fontSize: 25, fontWeight: '700', letterSpacing: -1.25 },
  launchName: { color: color.white, fontSize: 36, letterSpacing: -1.75 },
  ai: { color: color.muted, fontSize: 16, fontWeight: '500', letterSpacing: -0.5 },
  launchAi: { color: '#C9C2DB', fontSize: 22 },
  compact: { gap: 6 },
  compactName: { flexShrink: 1, fontSize: 17, letterSpacing: -.6 },
  compactAi: { fontSize: 12, letterSpacing: -.2 },
});
