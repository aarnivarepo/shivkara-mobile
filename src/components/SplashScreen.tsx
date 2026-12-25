import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Dimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../lib/constants';
import { BrandIcon } from './BrandIcon';

const { width, height } = Dimensions.get('window');

// Mini post card shown on splash to show what the app generates
function MiniPost({ caption, platform, color, delay }: { caption: string; platform: string; color: string; delay: number }) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 500, delay, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: 0, duration: 500, delay, useNativeDriver: true }),
    ]).start();
  }, []);

  return (
    <Animated.View style={[styles.miniPost, { borderColor: color + '30', opacity, transform: [{ translateY }] }]}>
      <LinearGradient colors={[color + '15', 'transparent']} style={StyleSheet.absoluteFill} />
      <View style={[styles.miniPostDot, { backgroundColor: color }]} />
      <Text style={styles.miniPostText} numberOfLines={2}>{caption}</Text>
      <Text style={[styles.miniPostPlatform, { color }]}>{platform}</Text>
    </Animated.View>
  );
}

export function SplashScreenView() {
  const logoScale = useRef(new Animated.Value(0.8)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const taglineOpacity = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.spring(logoScale, { toValue: 1, tension: 60, friction: 8, useNativeDriver: true }),
        Animated.timing(logoOpacity, { toValue: 1, duration: 400, useNativeDriver: true }),
      ]),
      Animated.timing(taglineOpacity, { toValue: 1, duration: 400, delay: 100, useNativeDriver: true }),
    ]).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.08, duration: 1200, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 1200, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  return (
    <View style={styles.container}>
      <LinearGradient colors={['#1a0533', '#0D0A1E', '#0D0A1E']} style={StyleSheet.absoluteFill} />

      {/* Glow */}
      <Animated.View style={[styles.glowRing, { transform: [{ scale: pulseAnim }] }]} />
      <View style={styles.glow} />

      {/* Logo + name */}
      <Animated.View style={[styles.logoSection, { opacity: logoOpacity, transform: [{ scale: logoScale }] }]}>
        <BrandIcon size={72} />
        <Text style={styles.logoText}>shivkaraai</Text>
      </Animated.View>

      <Animated.Text style={[styles.tagline, { opacity: taglineOpacity }]}>
        Your ambition. A little AI.{'\n'}
        <Text style={styles.taglineItalic}>A lot of possibility.</Text>
      </Animated.Text>

      {/* Example post cards arranged around center */}
      <View style={styles.postsContainer}>
        <MiniPost caption="✨ A healthy smile is a gift — our team makes every visit count." platform="Instagram" color="#E1306C" delay={600} />
        <MiniPost caption="🤖 Summer STEM camps open! Ages 6–14. Register today." platform="Facebook" color="#1877F2" delay={800} />
        <MiniPost caption="Subject: Spring is here — time for a fence upgrade! Get your free estimate." platform="Email" color="#7C3AED" delay={1000} />
      </View>

      {/* Loading dots */}
      <View style={styles.dots}>
        {[0, 1, 2].map((i) => <LoadingDot key={i} delay={i * 200} />)}
      </View>
    </View>
  );
}

function LoadingDot({ delay }: { delay: number }) {
  const scale = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(scale, { toValue: 1, duration: 400, delay, useNativeDriver: true }),
        Animated.timing(scale, { toValue: 0.5, duration: 400, useNativeDriver: true }),
      ])
    ).start();
  }, []);
  return <Animated.View style={[styles.dot, { transform: [{ scale }] }]} />;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg, alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute', top: height * 0.15, width: 300, height: 300, borderRadius: 150, backgroundColor: 'rgba(124,58,237,0.18)' },
  glowRing: { position: 'absolute', top: height * 0.15 - 30, width: 360, height: 360, borderRadius: 180, borderWidth: 1, borderColor: 'rgba(124,58,237,0.15)' },
  logoSection: { alignItems: 'center', gap: 14 },
  logoText: { color: COLORS.text, fontSize: 28, fontWeight: '800', letterSpacing: -0.5 },
  tagline: { color: COLORS.textSecondary, fontSize: 16, textAlign: 'center', lineHeight: 24, marginTop: 16, paddingHorizontal: 40 },
  taglineItalic: { fontStyle: 'italic', color: COLORS.primaryLight },
  postsContainer: { width: width - 40, gap: 10, marginTop: 40 },
  miniPost: { borderRadius: 12, padding: 12, borderWidth: 1, backgroundColor: COLORS.surface, flexDirection: 'row', alignItems: 'flex-start', gap: 10, overflow: 'hidden' },
  miniPostDot: { width: 8, height: 8, borderRadius: 4, marginTop: 4, flexShrink: 0 },
  miniPostText: { flex: 1, color: COLORS.text, fontSize: 12, lineHeight: 17 },
  miniPostPlatform: { fontSize: 10, fontWeight: '700', marginTop: 4, flexShrink: 0 },
  dots: { flexDirection: 'row', gap: 8, marginTop: 48 },
  dot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: COLORS.primaryLight },
});
