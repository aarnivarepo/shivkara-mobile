import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { dashboardApi, DashboardData } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { COLORS } from '../../lib/constants';
import { GlassCard } from '../../components/GlassCard';

const QUICK_ACTIONS = [
  { icon: 'add-circle', label: 'New Post', route: '/(tabs)/posts' as const, color: '#7C3AED' },
  { icon: 'people', label: 'Leads', route: '/(tabs)/leads' as const, color: '#06B6D4' },
  { icon: 'star', label: 'Reviews', route: '/(tabs)/more' as const, color: '#F59E0B' },
  { icon: 'mail', label: 'Email', route: '/(tabs)/inbox' as const, color: '#10B981' },
];

export default function DashboardScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const { data: d } = await dashboardApi.get();
      setData(d);
    } catch {
      // show placeholder data
      setData({
        stats: [
          { label: 'New Leads', value: '0', change: 0, color: COLORS.primary },
          { label: 'Reviews', value: '0', change: 0, color: COLORS.warning },
          { label: 'Posts', value: '0', change: 0, color: COLORS.success },
          { label: 'Revenue', value: '$0', change: 0, color: COLORS.accent },
        ],
        recentLeads: [],
        pendingPosts: [],
        pendingReviews: 0,
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { load(); }, []);

  const onRefresh = () => { setRefreshing(true); load(); };

  const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <LinearGradient colors={['#1a0533', '#0D0A1E', '#0D0A1E']} style={StyleSheet.absoluteFill} />
      <View style={styles.glow} />

      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primaryLight} />}
        >
          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.greeting}>{greeting()},</Text>
              <Text style={styles.userName}>{user?.name?.split(' ')[0] ?? 'Doctor'} 👋</Text>
            </View>
            <TouchableOpacity style={styles.notifBtn}>
              <Ionicons name="notifications-outline" size={22} color={COLORS.textSecondary} />
              <View style={styles.notifDot} />
            </TouchableOpacity>
          </View>

          {/* Practice badge */}
          {user?.practiceName && (
            <View style={styles.practiceBadge}>
              <Ionicons name="business-outline" size={14} color={COLORS.primaryLight} />
              <Text style={styles.practiceName}>{user.practiceName}</Text>
            </View>
          )}

          {/* Stats */}
          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator color={COLORS.primaryLight} />
            </View>
          ) : (
            <View style={styles.statsGrid}>
              {data?.stats.map((s) => (
                <GlassCard key={s.label} style={styles.statCard} padding={14}>
                  <Text style={styles.statValue}>{s.value}</Text>
                  <Text style={styles.statLabel}>{s.label}</Text>
                  {s.change !== 0 && (
                    <View style={styles.changeRow}>
                      <Ionicons name={s.change > 0 ? 'trending-up' : 'trending-down'} size={12} color={s.change > 0 ? COLORS.success : COLORS.error} />
                      <Text style={[styles.changeText, { color: s.change > 0 ? COLORS.success : COLORS.error }]}>
                        {Math.abs(s.change)}%
                      </Text>
                    </View>
                  )}
                </GlassCard>
              ))}
            </View>
          )}

          {/* Quick Actions */}
          <Text style={styles.sectionTitle}>Quick actions</Text>
          <View style={styles.qaRow}>
            {QUICK_ACTIONS.map((a) => (
              <TouchableOpacity key={a.label} onPress={() => router.push(a.route)} style={styles.qaItem}>
                <LinearGradient colors={[a.color + '33', a.color + '11']} style={styles.qaIcon}>
                  <Ionicons name={a.icon as any} size={22} color={a.color} />
                </LinearGradient>
                <Text style={styles.qaLabel}>{a.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Pending approvals */}
          {(data?.pendingPosts?.length ?? 0) > 0 && (
            <>
              <Text style={styles.sectionTitle}>Needs approval</Text>
              {data!.pendingPosts.slice(0, 3).map((p) => (
                <GlassCard key={p.id} style={styles.postCard}>
                  <View style={styles.postRow}>
                    <View style={styles.postMeta}>
                      <Text style={styles.postCaption} numberOfLines={2}>{p.caption}</Text>
                      <View style={styles.platformRow}>
                        {p.platforms.map((pl) => (
                          <View key={pl} style={styles.platformChip}>
                            <Text style={styles.platformChipText}>{pl}</Text>
                          </View>
                        ))}
                      </View>
                    </View>
                    <TouchableOpacity style={styles.approveBtn}>
                      <Ionicons name="checkmark-circle" size={28} color={COLORS.success} />
                    </TouchableOpacity>
                  </View>
                </GlassCard>
              ))}
            </>
          )}

          {/* Recent leads */}
          {(data?.recentLeads?.length ?? 0) > 0 && (
            <>
              <Text style={styles.sectionTitle}>Recent leads</Text>
              {data!.recentLeads.slice(0, 4).map((l) => (
                <GlassCard key={l.id} style={styles.leadCard}>
                  <View style={styles.leadRow}>
                    <View style={styles.leadAvatar}>
                      <Text style={styles.leadAvatarText}>{l.name[0]}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.leadName}>{l.name}</Text>
                      <Text style={styles.leadSub}>{l.service ?? l.source}</Text>
                    </View>
                    <View style={[styles.statusChip, { backgroundColor: l.status === 'NEW' ? 'rgba(124,58,237,0.2)' : 'rgba(16,185,129,0.2)' }]}>
                      <Text style={[styles.statusText, { color: l.status === 'NEW' ? COLORS.primaryLight : COLORS.success }]}>{l.status}</Text>
                    </View>
                  </View>
                </GlassCard>
              ))}
            </>
          )}

          <View style={{ height: 100 }} />
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 20 },
  glow: { position: 'absolute', top: -60, right: -60, width: 200, height: 200, borderRadius: 100, backgroundColor: 'rgba(124,58,237,0.12)' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingTop: 12, paddingBottom: 8 },
  greeting: { color: COLORS.textMuted, fontSize: 14 },
  userName: { color: COLORS.text, fontSize: 24, fontWeight: '800', marginTop: 2 },
  notifBtn: { position: 'relative', padding: 8 },
  notifDot: { position: 'absolute', top: 8, right: 8, width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.error },
  practiceBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(167,139,250,0.1)', alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, marginBottom: 20 },
  practiceName: { color: COLORS.primaryLight, fontSize: 12, fontWeight: '600' },
  loadingBox: { height: 120, alignItems: 'center', justifyContent: 'center' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 24 },
  statCard: { width: '47.5%' },
  statValue: { color: COLORS.text, fontSize: 24, fontWeight: '800', marginBottom: 4 },
  statLabel: { color: COLORS.textMuted, fontSize: 12 },
  changeRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 4 },
  changeText: { fontSize: 11, fontWeight: '600' },
  sectionTitle: { color: COLORS.text, fontSize: 17, fontWeight: '700', marginBottom: 12, marginTop: 4 },
  qaRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 24 },
  qaItem: { alignItems: 'center', gap: 8 },
  qaIcon: { width: 56, height: 56, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  qaLabel: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '500' },
  postCard: { marginBottom: 10 },
  postRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  postMeta: { flex: 1 },
  postCaption: { color: COLORS.text, fontSize: 13, lineHeight: 18, marginBottom: 6 },
  platformRow: { flexDirection: 'row', gap: 6 },
  platformChip: { backgroundColor: 'rgba(124,58,237,0.2)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  platformChipText: { color: COLORS.primaryLight, fontSize: 10, fontWeight: '600' },
  approveBtn: { padding: 4 },
  leadCard: { marginBottom: 8 },
  leadRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  leadAvatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center' },
  leadAvatarText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  leadName: { color: COLORS.text, fontSize: 14, fontWeight: '600' },
  leadSub: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  statusChip: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  statusText: { fontSize: 11, fontWeight: '700' },
});
