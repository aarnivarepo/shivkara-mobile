import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../lib/auth-context';
import { COLORS } from '../../lib/constants';
import { GlassCard } from '../../components/GlassCard';

const MENU_SECTIONS = [
  {
    title: 'Marketing',
    items: [
      { icon: 'star', label: 'Reviews & Reputation', color: '#F59E0B', route: '/reviews' },
      { icon: 'megaphone', label: 'Campaigns', color: '#7C3AED', route: '/campaigns' },
      { icon: 'mail', label: 'Email Marketing', color: '#06B6D4', route: '/emails' },
      { icon: 'newspaper', label: 'SEO & Blog', color: '#10B981', route: '/seo' },
      { icon: 'megaphone', label: 'Ads', color: '#EF4444', route: '/ads' },
    ],
  },
  {
    title: 'Content',
    items: [
      { icon: 'images', label: 'Media Library', color: '#8B5CF6', route: '/media' },
      { icon: 'grid', label: 'Products', color: '#EC4899', route: '/products' },
      { icon: 'briefcase', label: 'Services', color: '#F97316', route: '/services' },
      { icon: 'videocam', label: 'AI Videos', color: '#6366F1', route: '/videos' },
    ],
  },
  {
    title: 'Practice',
    items: [
      { icon: 'people', label: 'Patients', color: '#14B8A6', route: '/patients' },
      { icon: 'link', label: 'Connections', color: '#3B82F6', route: '/connections' },
      { icon: 'sparkles', label: 'Brand DNA', color: '#D946EF', route: '/brand-dna' },
      { icon: 'bar-chart', label: 'Reports', color: '#22C55E', route: '/reports' },
    ],
  },
  {
    title: 'Account',
    items: [
      { icon: 'settings', label: 'Settings', color: COLORS.textMuted, route: '/settings' },
      { icon: 'help-circle', label: 'Support', color: COLORS.textMuted, route: '/support' },
    ],
  },
];

export default function MoreScreen() {
  const { user, logout } = useAuth();

  const handleLogout = () => {
    Alert.alert('Sign out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: logout },
    ]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <Text style={styles.title}>More</Text>

          {/* Profile card */}
          <GlassCard style={styles.profileCard}>
            <LinearGradient colors={['#7C3AED', '#9333EA']} style={styles.profileAvatar}>
              <Text style={styles.profileAvatarText}>{user?.name?.[0] ?? '?'}</Text>
            </LinearGradient>
            <View style={{ flex: 1 }}>
              <Text style={styles.profileName}>{user?.name ?? 'User'}</Text>
              <Text style={styles.profileEmail}>{user?.email ?? ''}</Text>
              {user?.practiceName && (
                <Text style={styles.practiceName}>{user.practiceName}</Text>
              )}
            </View>
            <TouchableOpacity style={styles.editBtn}>
              <Ionicons name="pencil-outline" size={18} color={COLORS.primaryLight} />
            </TouchableOpacity>
          </GlassCard>

          {/* Menu sections */}
          {MENU_SECTIONS.map((section) => (
            <View key={section.title} style={styles.section}>
              <Text style={styles.sectionTitle}>{section.title}</Text>
              <GlassCard padding={0} style={styles.menuCard}>
                {section.items.map((item, idx) => (
                  <TouchableOpacity key={item.label} activeOpacity={0.7} style={[styles.menuItem, idx < section.items.length - 1 && styles.menuItemBorder]}>
                    <View style={[styles.menuIcon, { backgroundColor: item.color + '20' }]}>
                      <Ionicons name={item.icon as any} size={18} color={item.color} />
                    </View>
                    <Text style={styles.menuLabel}>{item.label}</Text>
                    <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
                  </TouchableOpacity>
                ))}
              </GlassCard>
            </View>
          ))}

          {/* Sign out */}
          <TouchableOpacity onPress={handleLogout} style={styles.signOutBtn}>
            <Ionicons name="log-out-outline" size={18} color={COLORS.error} />
            <Text style={styles.signOutText}>Sign Out</Text>
          </TouchableOpacity>

          <Text style={styles.version}>Shivkara AI v1.0.0</Text>
          <View style={{ height: 100 }} />
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 20 },
  title: { color: COLORS.text, fontSize: 26, fontWeight: '800', paddingTop: 12, marginBottom: 20 },
  profileCard: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 24 },
  profileAvatar: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  profileAvatarText: { color: '#fff', fontSize: 22, fontWeight: '800' },
  profileName: { color: COLORS.text, fontSize: 16, fontWeight: '700' },
  profileEmail: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  practiceName: { color: COLORS.primaryLight, fontSize: 12, marginTop: 2 },
  editBtn: { padding: 8 },
  section: { marginBottom: 20 },
  sectionTitle: { color: COLORS.textMuted, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8, marginLeft: 4 },
  menuCard: { overflow: 'hidden' },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 14 },
  menuItemBorder: { borderBottomWidth: 0.5, borderBottomColor: COLORS.border },
  menuIcon: { width: 34, height: 34, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  menuLabel: { color: COLORS.text, fontSize: 14, fontWeight: '500', flex: 1 },
  signOutBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 16, paddingHorizontal: 20, backgroundColor: 'rgba(239,68,68,0.08)', borderRadius: 12, borderWidth: 1, borderColor: 'rgba(239,68,68,0.2)', marginBottom: 16 },
  signOutText: { color: COLORS.error, fontSize: 15, fontWeight: '600' },
  version: { color: COLORS.textMuted, fontSize: 12, textAlign: 'center', marginBottom: 8 },
});
