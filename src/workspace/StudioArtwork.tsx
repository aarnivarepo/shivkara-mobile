import { Image, StyleSheet, View } from 'react-native';
import { color } from './theme';

export const studioPhotos = {
  product: require('../../assets/workspace-art/bedding-detail.webp'),
  service: require('../../assets/workspace-art/dental.webp'),
  studio: require('../../assets/workspace-art/marketing-studio.webp'),
  brand: require('../../assets/workspace-art/creative-workspace.webp'),
} as const;

export function StudioArtwork({ compact = false }: { compact?: boolean }) {
  return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.stage, compact && styles.compact]}>
    <Image source={studioPhotos.product} resizeMode="cover" fadeDuration={0} style={[styles.image, styles.left]}/>
    <Image source={studioPhotos.brand} resizeMode="cover" fadeDuration={0} style={[styles.image, styles.right]}/>
    <Image source={studioPhotos.studio} resizeMode="cover" fadeDuration={0} style={[styles.image, styles.center]}/>
  </View>;
}

const styles = StyleSheet.create({
  stage: { height: 224, backgroundColor: color.lavender, borderRadius: 22, overflow: 'hidden', borderWidth: 1, borderColor: color.border },
  compact: { height: 136, borderRadius: 18 },
  image: { position: 'absolute', backgroundColor: color.peach, borderColor: color.white, borderWidth: 2, borderRadius: 16 },
  left: { width: '34%', height: '78%', top: '11%', left: '6%', transform: [{ rotate: '-8deg' }] },
  right: { width: '34%', height: '78%', top: '11%', right: '6%', transform: [{ rotate: '8deg' }] },
  center: { width: '53%', height: '88%', top: '6%', left: '23.5%' },
});
