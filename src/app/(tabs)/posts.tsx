import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, RefreshControl, Image, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { postsApi, Post } from '../../lib/api';
import { COLORS } from '../../lib/constants';
import { GlassCard } from '../../components/GlassCard';

const FILTERS = ['All', 'Draft', 'Scheduled', 'Published', 'Failed'];
const STATUS_COLORS: Record<string, string> = {
  DRAFT: COLORS.textMuted,
  NEEDS_APPROVAL: COLORS.warning,
  SCHEDULED: COLORS.accent,
  PUBLISHED: COLORS.success,
  FAILED: COLORS.error,
};

export default function PostsScreen() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [filter, setFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [creating, setCreating] = useState(false);

  const load = async () => {
    try {
      const { data } = await postsApi.list();
      setPosts(data.posts);
    } catch {
      setPosts([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { load(); }, []);

  const filtered = posts.filter((p) =>
    filter === 'All' || p.status.toUpperCase().startsWith(filter.toUpperCase())
  );

  const renderItem = ({ item }: { item: Post }) => (
    <GlassCard style={styles.postCard}>
      <View style={styles.postHeader}>
        <View style={styles.platformRow}>
          {item.platforms.map((pl) => (
            <View key={pl} style={styles.platformChip}>
              <Ionicons
                name={pl === 'FACEBOOK' ? 'logo-facebook' : pl === 'INSTAGRAM' ? 'logo-instagram' : 'globe-outline'}
                size={12} color={COLORS.primaryLight}
              />
              <Text style={styles.platformText}>{pl}</Text>
            </View>
          ))}
        </View>
        <View style={[styles.statusDot, { backgroundColor: STATUS_COLORS[item.status] ?? COLORS.textMuted }]} />
      </View>
      <Text style={styles.postCaption} numberOfLines={3}>{item.caption}</Text>
      <View style={styles.postFooter}>
        <Ionicons name="time-outline" size={13} color={COLORS.textMuted} />
        <Text style={styles.postTime}>{new Date(item.scheduledAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</Text>
        {item.status === 'NEEDS_APPROVAL' && (
          <TouchableOpacity style={styles.approveBtn} onPress={() => Alert.alert('Approve Post', 'Mark this post as approved?')}>
            <Text style={styles.approveBtnText}>Approve</Text>
          </TouchableOpacity>
        )}
      </View>
    </GlassCard>
  );

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.header}>
          <Text style={styles.title}>Social Posts</Text>
          <TouchableOpacity activeOpacity={0.85}>
            <LinearGradient colors={COLORS.primaryGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.newBtn}>
              <Ionicons name="add" size={18} color="#fff" />
              <Text style={styles.newBtnText}>New Post</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* Filters */}
        <View style={styles.filterScroll}>
          {FILTERS.map((f) => (
            <TouchableOpacity key={f} onPress={() => setFilter(f)} style={[styles.filterChip, filter === f && styles.filterChipActive]}>
              <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>{f}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <FlatList
          data={filtered}
          renderItem={renderItem}
          keyExtractor={(p) => p.id}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={COLORS.primaryLight} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="image-outline" size={48} color={COLORS.textMuted} />
              <Text style={styles.emptyTitle}>{loading ? 'Loading...' : 'No posts yet'}</Text>
              <Text style={styles.emptyText}>Tap "New Post" to schedule your first social post with AI.</Text>
            </View>
          }
        />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12 },
  title: { color: COLORS.text, fontSize: 26, fontWeight: '800' },
  newBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8 },
  newBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  filterScroll: { flexDirection: 'row', flexWrap: 'nowrap', gap: 8, paddingHorizontal: 20, marginBottom: 14 },
  filterChip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  filterChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  filterText: { color: COLORS.textMuted, fontSize: 13, fontWeight: '600' },
  filterTextActive: { color: '#fff' },
  list: { paddingHorizontal: 20, paddingBottom: 100 },
  postCard: { marginBottom: 12 },
  postHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  platformRow: { flexDirection: 'row', gap: 6 },
  platformChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(167,139,250,0.12)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  platformText: { color: COLORS.primaryLight, fontSize: 10, fontWeight: '600' },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  postCaption: { color: COLORS.text, fontSize: 13, lineHeight: 19, marginBottom: 10 },
  postFooter: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  postTime: { color: COLORS.textMuted, fontSize: 12, flex: 1 },
  approveBtn: { backgroundColor: 'rgba(16,185,129,0.15)', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 8, borderWidth: 1, borderColor: COLORS.success },
  approveBtnText: { color: COLORS.success, fontSize: 12, fontWeight: '700' },
  empty: { alignItems: 'center', paddingTop: 80, paddingHorizontal: 40, gap: 12 },
  emptyTitle: { color: COLORS.text, fontSize: 17, fontWeight: '700' },
  emptyText: { color: COLORS.textMuted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
});
