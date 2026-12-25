import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Modal, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandWordmark } from './BrandWordmark';
import { color, font } from './theme';

const nandi = require('../../assets/workspace-art/mascot.png');

export function AmbassadorWelcome({ onComplete, onLayout }: { onComplete: () => void; onLayout: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onComplete, 850);
    return () => clearTimeout(timer);
  }, [onComplete]);

  return <View style={styles.launch} onLayout={onLayout}>
    <StatusBar style="dark" />
    <SafeAreaView style={styles.welcome}>
      <BrandWordmark />
      <View style={styles.brandPlate}>
        <Image source={nandi} accessible={false} resizeMode="contain" fadeDuration={0} style={styles.welcomeImage} />
      </View>
    </SafeAreaView>
  </View>;
}

export function GeneratingAmbassador({ title, detail }: { title: string; detail: string }) {
  const phase = useRef(new Animated.Value(0)).current;
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => { if (mounted) setReducedMotion(enabled); }).catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReducedMotion);
    return () => { mounted = false; subscription.remove(); };
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    const animation = Animated.loop(Animated.timing(phase, { toValue: 1, duration: 1100, easing: Easing.linear, useNativeDriver: true }));
    animation.start();
    return () => { animation.stop(); phase.setValue(0); };
  }, [phase, reducedMotion]);

  return <Modal animationType="fade" transparent onRequestClose={() => undefined}>
    <View style={styles.scrim}>
      <View accessibilityViewIsModal style={styles.card}>
        <View style={styles.mascotArea} aria-hidden>
          <View style={styles.mascotHalo} />
          <Animated.View style={[styles.mascotArt, { transform: [{ translateY: phase.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, -1.5, 0, -1, 0] }) }] }]}>
            <Image source={nandi} resizeMode="contain" fadeDuration={0} style={styles.fill} />
          </Animated.View>
        </View>
        <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.title}>{title}</Text>
        <Text style={styles.detail}>{detail}</Text>
        <View aria-hidden style={styles.dots}>{[0, 1, 2].map((index) => <Animated.View key={index} style={[styles.dot, {
          opacity: reducedMotion ? 0.7 : phase.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: index === 0 ? [0.35, 1, 0.35, 0.35, 0.35] : index === 1 ? [0.35, 0.35, 1, 0.35, 0.35] : [0.35, 0.35, 0.35, 1, 0.35] }),
        }]} />)}</View>
      </View>
    </View>
  </Modal>;
}

const styles = StyleSheet.create({
  fill: { flex: 1, width: '100%' },
  launch: { flex: 1, backgroundColor: color.paper, overflow: 'hidden' },
  welcome: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18, paddingHorizontal: 20 },
  brandPlate: { width: '78%', maxWidth: 218, aspectRatio: 1, borderRadius: 24, overflow: 'hidden', backgroundColor: color.white },
  welcomeImage: { width: '100%', height: '100%' },
  scrim: { flex: 1, backgroundColor: '#1C122CC2', alignItems: 'center', justifyContent: 'center', padding: 22 },
  card: { width: '100%', maxWidth: 388, alignItems: 'center', padding: 22, paddingBottom: 26, borderRadius: 28, backgroundColor: color.white, gap: 8 },
  mascotArea: { width: 178, height: 178, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  mascotHalo: { position: 'absolute', width: 148, height: 148, borderRadius: 74, backgroundColor: color.lavender },
  mascotArt: { width: 178, height: 178 },
  title: { color: color.ink, fontFamily: font.bold, fontSize: 22, textAlign: 'center' },
  detail: { color: color.muted, fontFamily: font.regular, fontSize: 14, lineHeight: 21, textAlign: 'center' },
  dots: { flexDirection: 'row', gap: 6, paddingTop: 8 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: color.indigo },
});
