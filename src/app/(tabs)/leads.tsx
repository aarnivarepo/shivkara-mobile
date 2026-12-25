import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, RefreshControl, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { leadsApi, Lead } from '../../lib/api';
import { COLORS } from '../../lib/constants';
import { GlassCard } from '../../components/GlassCard';

const STATUSES = ['All', 'NEW', 'CONTACTED', 'BOOKED', 'VISITED'];
const SOURCE_ICONS: Record<string, string> = {
  FACEBOOK: 'logo-facebook', INSTAGRAM: 'logo-instagram',
  GOOGLE_ADS: 'logo-google', WEBSITE: 'globe-outline',
  PHONE: 'call-outline', REFERRAL: 'people-outline',
};
const STATUS_COLOR: Record<string, string> = {
  NEW: COLORS.primary, CONTACTED: COLORS.warning, BOOKED: COLORS.accent,
  VISITED: COLORS.success, ACCEPTED: COLORS.success, LOST: COLORS.error,
};

export default function LeadsScreen() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [status, setStatus] = useState('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const { data } = await leadsApi.list();
      setLeads(data.leads);
    } catch {
      setLeads([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { load(); }, []);

  const filtered = leads.filter((l) => {
    const matchSearch = !search || l.name.toLowerCase().includes(search.toLowerCase()) ||
      l.email?.toLowerCase().includes(search.toLowerCase()) ||
      l.phone?.includes(search);
    const matchStatus = status === 'All' || l.status === status;
    return matchSearch && matchStatus;
  });

  const renderItem = ({ item }: { item: Lead }) => (
    <TouchableOpacity activeOpacity={0.75}>
      <GlassCard style={styles.leadCard}>
        <View style={styles.leadRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{item.name[0]}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <View style={styles.nameRow}>
              <Text style={styles.leadName}>{item.name}</Text>
              <Ionicons name={(SOURCE_ICONS[item.source] ?? 'globe-outline') as any} size={15} color={COLORS.textMuted} />
            </View>
            {item.phone && <Text style={styles.leadContact}>{item.phone}</Text>}
            {item.email && !item.phone && <Text style={styles.leadContact}>{item.email}</Text>}
            {item.service && (
              <View style={styles.serviceChip}>
                <Text style={styles.serviceChipText}>{item.service}</Text>
              </View>
            )}
          </View>
          <View>
            <View style={[styles.statusBadge, { backgroundColor: (STATUS_COLOR[item.status] ?? COLORS.textMuted) + '22' }]}>
              <Text style={[styles.statusText, { color: STATUS_COLOR[item.status] ?? COLORS.textMuted }]}>{item.status}</Text>
            </View>
            <Text style={styles.leadDate}>{new Date(item.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</Text>
          </View>
        </View>
      </GlassCard>
    </TouchableOpacity>
  );

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Leads</Text>
            <Text style={styles.count}>{leads.length} total</Text>
          </View>
        </View>

        <View style={styles.searchRow}>
          <Ionicons name="search-outline" size={18} color={COLORS.textMuted} />
          <TextInput style={styles.searchInput} value={search} onChangeText={setSearch} placeholder="Search leads..." placeholderTextColor={COLORS.textMuted} />
        </View>

        <View style={styles.filters}>
          {STATUSES.map((s) => (
            <TouchableOpacity key={s} onPress={() => setStatus(s)} style={[styles.filterChip, status === s && styles.filterChipActive]}>
              <Text style={[styles.filterText, status === s && styles.filterTextActive]}>{s}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <FlatList
          data={filtered}
          renderItem={renderItem}
          keyExtractor={(l) => l.id}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={COLORS.primaryLight} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="people-outline" size={48} color={COLORS.textMuted} />
              <Text style={styles.emptyText}>{loading ? 'Loading...' : 'No leads yet'}</Text>
            </View>
          }
        />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  title: { color: COLORS.text, fontSize: 26, fontWeight: '800' },
  count: { color: COLORS.textMuted, fontSize: 13, marginTop: 2 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 20, marginBottom: 12, backgroundColor: COLORS.surface, borderRadius: 10, paddingHorizontal: 14, borderWidth: 1, borderColor: COLORS.border },
  searchInput: { flex: 1, color: COLORS.text, fontSize: 14, paddingVertical: 11 },
  filters: { flexDirection: 'row', gap: 8, paddingHorizontal: 20, marginBottom: 12, flexWrap: 'wrap' },
  filterChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  filterChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  filterText: { color: COLORS.textMuted, fontSize: 12, fontWeight: '600' },
  filterTextActive: { color: '#fff' },
  list: { paddingHorizontal: 20, paddingBottom: 100 },
  leadCard: { marginBottom: 8 },
  leadRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(124,58,237,0.3)', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: COLORS.primaryLight, fontSize: 16, fontWeight: '700' },
  nameRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 3 },
  leadName: { color: COLORS.text, fontSize: 14, fontWeight: '700', flex: 1 },
  leadContact: { color: COLORS.textMuted, fontSize: 12, marginBottom: 4 },
  serviceChip: { backgroundColor: 'rgba(6,182,212,0.12)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, alignSelf: 'flex-start' },
  serviceChipText: { color: COLORS.accent, fontSize: 11, fontWeight: '600' },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, alignItems: 'center' },
  statusText: { fontSize: 11, fontWeight: '700' },
  leadDate: { color: COLORS.textMuted, fontSize: 10, textAlign: 'center', marginTop: 3 },
  empty: { alignItems: 'center', paddingTop: 80, gap: 12 },
  emptyText: { color: COLORS.textMuted, fontSize: 15 },
});
