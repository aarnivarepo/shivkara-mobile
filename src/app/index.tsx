import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Dimensions, Animated } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../lib/constants';
import { BrandIcon } from '../components/BrandIcon';

const { width } = Dimensions.get('window');

// Example posts that show what Shivkara AI generates
const EXAMPLE_POSTS = [
  {
    platform: 'Instagram',
    icon: 'logo-instagram' as const,
    color: '#E1306C',
    business: 'Dentistry at Kemptville',
    caption: '✨ A healthy smile is a gift you give yourself every day. Our team is here to make sure every visit feels comfortable and rewarding.',
    tag: '#DentalCare #SmileMore',
    bg: 'rgba(225,48,108,0.08)',
  },
  {
    platform: 'Facebook',
    icon: 'logo-facebook' as const,
    color: '#1877F2',
    business: 'RoboThink Ottawa',
    caption: '🤖 Exciting news! Summer STEM camps are now open for registration. Kids ages 6-14 learn coding, robotics and critical thinking.',
    tag: '#STEMEducation #Ottawa',
    bg: 'rgba(24,119,242,0.08)',
  },
  {
    platform: 'Email',
    icon: 'mail' as const,
    color: '#7C3AED',
    business: 'True Boundary Fence',
    caption: 'Subject: Spring is here — time to upgrade your fence!\n\nHi [Name], protect your property in style this season with a free estimate from True Boundary.',
    tag: 'Email Campaign',
    bg: 'rgba(124,58,237,0.08)',
  },
];

const FEATURES = [
  { icon: 'sparkles' as const, label: 'Social Studio', desc: 'On-brand posts for Facebook & Instagram in one click', color: '#7C3AED' },
  { icon: 'mail' as const, label: 'Email Marketing', desc: 'A conversation worth opening — AI writes, you approve', color: '#06B6D4' },
  { icon: 'megaphone' as const, label: 'Ad Creatives', desc: 'New angles to explore for Google & Meta ads', color: '#F59E0B' },
  { icon: 'newspaper' as const, label: 'SEO & Articles', desc: 'Helpful ideas, ready to grow your search presence', color: '#10B981' },
  { icon: 'business' as const, label: 'Brand DNA', desc: 'Your voice, audience & style — taught to AI once', color: '#EC4899' },
  { icon: 'bar-chart' as const, label: 'Insights', desc: 'From ad click to booked customer, in one dashboard', color: '#8B5CF6' },
];

const PLANS = [
  { name: 'Free', price: '$0', credits: '500 AI credits', cta: 'Start free' },
  { name: 'Starter', price: '$49', credits: '2,000 AI credits', cta: 'Get started', highlight: false },
  { name: 'Growth', price: '$99', credits: '5,000 AI credits', cta: 'Grow now', highlight: true },
];

export default function LandingScreen() {
  const router = useRouter();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 700, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 700, useNativeDriver: true }),
    ]).start();
  }, []);

  return (
    <View style={styles.container}>
      <LinearGradient colors={['#1a0533', '#0D0A1E', '#0D0A1E']} style={StyleSheet.absoluteFill} />
      <View style={styles.glow1} />
      <View style={styles.glow2} />

      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

          {/* Nav */}
          <View style={styles.nav}>
            <View style={styles.logoRow}>
              <BrandIcon size={30} />
              <Text style={styles.logoText}>shivkaraai</Text>
            </View>
            <TouchableOpacity onPress={() => router.push('/(auth)/login')} style={styles.navBtn}>
              <Text style={styles.navBtnText}>Sign in</Text>
            </TouchableOpacity>
          </View>

          {/* Hero */}
          <Animated.View style={[styles.hero, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
            <View style={styles.heroBadge}>
              <Ionicons name="flash" size={11} color={COLORS.primaryLight} />
              <Text style={styles.heroBadgeText}>YOUR NEXT CREATIVE CHAPTER</Text>
            </View>

            <Text style={styles.heroTitle}>
              {'Your ambition.\nA little AI.\n'}
              <Text style={styles.heroTitleItalic}>A lot of possibility.</Text>
            </Text>

            <Text style={styles.heroSub}>
              Your brand, content, and campaigns — all in one workspace. Social posts, emails, ads, and articles built around your business.
            </Text>

            <TouchableOpacity onPress={() => router.push('/(auth)/signup')} activeOpacity={0.85}>
              <LinearGradient colors={COLORS.primaryGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.cta}>
                <Ionicons name="sparkles" size={16} color="#fff" />
                <Text style={styles.ctaText}>Let's make something great</Text>
              </LinearGradient>
            </TouchableOpacity>

            <View style={styles.ctaMeta}>
              {['Start free', 'No credit card', 'You keep the final say'].map((t) => (
                <View key={t} style={styles.ctaMetaItem}>
                  <Ionicons name="checkmark" size={12} color={COLORS.success} />
                  <Text style={styles.ctaMetaText}>{t}</Text>
                </View>
              ))}
            </View>

            <TouchableOpacity onPress={() => router.push('/(auth)/login')} style={styles.signinLink}>
              <Text style={styles.signinLinkText}>Already have an account? <Text style={{ color: COLORS.primaryLight }}>Sign in</Text></Text>
            </TouchableOpacity>
          </Animated.View>

          {/* Example Posts — showing what Shivkara generates */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionEyebrow}>SEE IT IN ACTION</Text>
            <Text style={styles.sectionTitle}>AI-generated content, ready to publish</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.postsScroll}>
            {EXAMPLE_POSTS.map((p, i) => (
              <View key={i} style={[styles.postCard, { backgroundColor: p.bg, borderColor: p.color + '30' }]}>
                <View style={styles.postHeader}>
                  <View style={[styles.postPlatformIcon, { backgroundColor: p.color + '20' }]}>
                    <Ionicons name={p.icon} size={14} color={p.color} />
                  </View>
                  <View>
                    <Text style={styles.postPlatform}>{p.platform}</Text>
                    <Text style={styles.postBusiness}>{p.business}</Text>
                  </View>
                  <View style={styles.aiBadge}>
                    <Ionicons name="sparkles" size={10} color={COLORS.primaryLight} />
                    <Text style={styles.aiBadgeText}>AI</Text>
                  </View>
                </View>
                <Text style={styles.postCaption}>{p.caption}</Text>
                <Text style={[styles.postTag, { color: p.color }]}>{p.tag}</Text>
              </View>
            ))}
          </ScrollView>

          {/* Features */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionEyebrow}>BUILT AROUND YOUR BUSINESS</Text>
            <Text style={styles.sectionTitle}>Ready for your next idea</Text>
          </View>
          <View style={styles.featGrid}>
            {FEATURES.map((f) => (
              <View key={f.label} style={styles.featCard}>
                <LinearGradient colors={[f.color + '25', f.color + '08']} style={styles.featIcon}>
                  <Ionicons name={f.icon} size={20} color={f.color} />
                </LinearGradient>
                <Text style={styles.featLabel}>{f.label}</Text>
                <Text style={styles.featDesc}>{f.desc}</Text>
              </View>
            ))}
          </View>

          {/* How it works */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionEyebrow}>HOW IT WORKS</Text>
            <Text style={styles.sectionTitle}>Four steps to your best content</Text>
          </View>
          {[
            { n: '1', title: 'Introduce', desc: 'Start with your story — share your website and we learn your business.' },
            { n: '2', title: 'Make it yours', desc: 'Refine your voice, audience, services and visual style in Brand DNA.' },
            { n: '3', title: 'Create', desc: 'Generate on-brand posts, campaign concepts, emails and articles.' },
            { n: '4', title: 'Approve', desc: 'Review, edit and schedule to your connected channels.' },
          ].map((s) => (
            <View key={s.n} style={styles.stepRow}>
              <LinearGradient colors={COLORS.primaryGrad} style={styles.stepNum}>
                <Text style={styles.stepNumText}>{s.n}</Text>
              </LinearGradient>
              <View style={{ flex: 1 }}>
                <Text style={styles.stepTitle}>{s.title}</Text>
                <Text style={styles.stepDesc}>{s.desc}</Text>
              </View>
            </View>
          ))}

          {/* Pricing */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionEyebrow}>PRICING</Text>
            <Text style={styles.sectionTitle}>Start free, grow at your pace</Text>
          </View>
          {PLANS.map((p) => (
            <View key={p.name} style={[styles.planCard, p.highlight && styles.planCardHighlight]}>
              {p.highlight && (
                <LinearGradient colors={COLORS.primaryGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.popularBadge}>
                  <Text style={styles.popularText}>Most Popular</Text>
                </LinearGradient>
              )}
              <View style={styles.planRow}>
                <View>
                  <Text style={styles.planName}>{p.name}</Text>
                  <Text style={styles.planCredits}>{p.credits} / month</Text>
                </View>
                <Text style={styles.planPrice}>{p.price}<Text style={styles.planPriceSub}>/mo</Text></Text>
              </View>
              <TouchableOpacity onPress={() => router.push('/(auth)/signup')} activeOpacity={0.85} style={{ marginTop: 12 }}>
                {p.highlight ? (
                  <LinearGradient colors={COLORS.primaryGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.planCta}>
                    <Text style={styles.planCtaText}>{p.cta}</Text>
                  </LinearGradient>
                ) : (
                  <View style={styles.planCtaOutline}>
                    <Text style={styles.planCtaOutlineText}>{p.cta}</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>
          ))}

          {/* Final CTA */}
          <View style={styles.finalCta}>
            <LinearGradient colors={['rgba(124,58,237,0.2)', 'rgba(147,51,234,0.08)']} style={StyleSheet.absoluteFill} />
            <Ionicons name="sparkles" size={28} color={COLORS.primaryLight} style={{ marginBottom: 12 }} />
            <Text style={styles.finalCtaTitle}>Your ambition deserves more than a template.</Text>
            <Text style={styles.finalCtaSub}>Contact us: info@shivkara.ai · +1 (647) 271-9971</Text>
            <TouchableOpacity onPress={() => router.push('/(auth)/signup')} activeOpacity={0.85} style={{ marginTop: 20, width: '100%' }}>
              <LinearGradient colors={COLORS.primaryGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.cta}>
                <Text style={styles.ctaText}>Create free account</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>

          <View style={{ height: 40 }} />
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  glow1: { position: 'absolute', top: -80, left: -60, width: 260, height: 260, borderRadius: 130, backgroundColor: 'rgba(124,58,237,0.16)' },
  glow2: { position: 'absolute', top: 300, right: -80, width: 200, height: 200, borderRadius: 100, backgroundColor: 'rgba(147,51,234,0.10)' },
  scroll: { paddingHorizontal: 20 },
  nav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 12, paddingBottom: 10 },
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logoText: { color: COLORS.text, fontSize: 17, fontWeight: '800', letterSpacing: -0.3 },
  navBtn: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, borderWidth: 1, borderColor: COLORS.border },
  navBtnText: { color: COLORS.textSecondary, fontSize: 13 },
  hero: { paddingTop: 44, paddingBottom: 36, alignItems: 'center' },
  heroBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(167,139,250,0.10)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, marginBottom: 20 },
  heroBadgeText: { color: COLORS.primaryLight, fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  heroTitle: { fontSize: 34, fontWeight: '800', color: COLORS.text, textAlign: 'center', lineHeight: 42, marginBottom: 16 },
  heroTitleItalic: { fontStyle: 'italic', color: COLORS.primaryLight },
  heroSub: { color: COLORS.textSecondary, fontSize: 15, textAlign: 'center', lineHeight: 23, paddingHorizontal: 8, marginBottom: 28 },
  cta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 14, paddingVertical: 15, paddingHorizontal: 28, width: width - 40 },
  ctaText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  ctaMeta: { flexDirection: 'row', gap: 16, marginTop: 14, flexWrap: 'wrap', justifyContent: 'center' },
  ctaMetaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ctaMetaText: { color: COLORS.textMuted, fontSize: 12 },
  signinLink: { marginTop: 16 },
  signinLinkText: { color: COLORS.textMuted, fontSize: 14 },
  sectionHeader: { alignItems: 'center', marginBottom: 18, marginTop: 12 },
  sectionEyebrow: { color: COLORS.primaryLight, fontSize: 10, fontWeight: '700', letterSpacing: 1.5, marginBottom: 6 },
  sectionTitle: { color: COLORS.text, fontSize: 20, fontWeight: '800', textAlign: 'center' },
  postsScroll: { paddingRight: 20, paddingBottom: 4, marginBottom: 32, gap: 12 },
  postCard: { width: width * 0.72, borderRadius: 16, padding: 16, borderWidth: 1, marginRight: 0 },
  postHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  postPlatformIcon: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  postPlatform: { color: COLORS.text, fontSize: 12, fontWeight: '700' },
  postBusiness: { color: COLORS.textMuted, fontSize: 10 },
  aiBadge: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: 'rgba(167,139,250,0.15)', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8 },
  aiBadgeText: { color: COLORS.primaryLight, fontSize: 10, fontWeight: '700' },
  postCaption: { color: COLORS.text, fontSize: 13, lineHeight: 19, marginBottom: 8 },
  postTag: { fontSize: 11, fontWeight: '600' },
  featGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 32 },
  featCard: { width: (width - 50) / 2, backgroundColor: COLORS.surface, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: COLORS.border },
  featIcon: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  featLabel: { color: COLORS.text, fontSize: 13, fontWeight: '700', marginBottom: 4 },
  featDesc: { color: COLORS.textMuted, fontSize: 11, lineHeight: 16 },
  stepRow: { flexDirection: 'row', gap: 14, marginBottom: 16, alignItems: 'flex-start' },
  stepNum: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  stepNumText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  stepTitle: { color: COLORS.text, fontSize: 15, fontWeight: '700', marginBottom: 4 },
  stepDesc: { color: COLORS.textSecondary, fontSize: 13, lineHeight: 19 },
  planCard: { backgroundColor: COLORS.surface, borderRadius: 16, padding: 18, borderWidth: 1, borderColor: COLORS.border, marginBottom: 12, overflow: 'hidden' },
  planCardHighlight: { borderColor: COLORS.primary },
  popularBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, alignSelf: 'flex-start', marginBottom: 10 },
  popularText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  planRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  planName: { color: COLORS.text, fontSize: 17, fontWeight: '800' },
  planCredits: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  planPrice: { color: COLORS.text, fontSize: 26, fontWeight: '800' },
  planPriceSub: { fontSize: 13, color: COLORS.textMuted, fontWeight: '400' },
  planCta: { borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  planCtaText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  planCtaOutline: { borderRadius: 10, paddingVertical: 12, alignItems: 'center', borderWidth: 1, borderColor: COLORS.border },
  planCtaOutlineText: { color: COLORS.textSecondary, fontSize: 14, fontWeight: '600' },
  finalCta: { borderRadius: 20, padding: 24, borderWidth: 1, borderColor: 'rgba(124,58,237,0.3)', alignItems: 'center', overflow: 'hidden', marginBottom: 8 },
  finalCtaTitle: { color: COLORS.text, fontSize: 20, fontWeight: '800', textAlign: 'center', lineHeight: 28 },
  finalCtaSub: { color: COLORS.textMuted, fontSize: 12, marginTop: 8 },
});
