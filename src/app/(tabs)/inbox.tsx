import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, RefreshControl, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { inboxApi, Conversation } from '../../lib/api';
import { COLORS } from '../../lib/constants';
import { GlassCard } from '../../components/GlassCard';

const FILTERS = ['All', 'SMS', 'Email', 'Unread'];

export default function InboxScreen() {
  const [convos, setConvos] = useState<Conversation[]>([]);
  const [filter, setFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const { data } = await inboxApi.list();
      setConvos(data.conversations);
    } catch {
      setConvos([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { load(); }, []);

  const filtered = convos.filter((c) => {
    const matchSearch = !search || c.patientName.toLowerCase().includes(search.toLowerCase());
    const matchFilter = filter === 'All' || (filter === 'Unread' && c.unread > 0) || c.channel.toUpperCase() === filter.toUpperCase();
    return matchSearch && matchFilter;
  });

  const renderItem = ({ item }: { item: Conversation }) => (
    <TouchableOpacity activeOpacity={0.75}>
      <GlassCard style={styles.convoCard}>
        <View style={styles.convoRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{item.patientName[0]}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <View style={styles.nameRow}>
              <Text style={styles.convoName}>{item.patientName}</Text>
              <Text style={styles.convoTime}>{new Date(item.updatedAt).toLocaleDateString()}</Text>
            </View>
            <Text style={styles.convoMsg} numberOfLines={1}>{item.lastMessage}</Text>
          </View>
          <View style={styles.convoRight}>
            {item.unread > 0 && (
              <View style={styles.unreadBadge}>
                <Text style={styles.unreadText}>{item.unread}</Text>
              </View>
            )}
            <Ionicons name={item.channel === 'sms' ? 'chatbubble' : 'mail'} size={14} color={COLORS.textMuted} style={{ marginTop: 4 }} />
          </View>
        </View>
      </GlassCard>
    </TouchableOpacity>
  );

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.header}>
          <Text style={styles.title}>Inbox</Text>
          <TouchableOpacity style={styles.composeBtn}>
            <Ionicons name="create-outline" size={22} color={COLORS.primaryLight} />
          </TouchableOpacity>
        </View>

        {/* Search */}
        <View style={styles.searchRow}>
          <Ionicons name="search-outline" size={18} color={COLORS.textMuted} />
          <TextInput
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Search conversations..."
            placeholderTextColor={COLORS.textMuted}
          />
        </View>

        {/* Filters */}
        <View style={styles.filters}>
          {FILTERS.map((f) => (
            <TouchableOpacity key={f} onPress={() => setFilter(f)} style={[styles.filterChip, filter === f && styles.filterChipActive]}>
              <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>{f}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <FlatList
          data={filtered}
          renderItem={renderItem}
          keyExtractor={(i) => i.id}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={COLORS.primaryLight} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="chatbubbles-outline" size={48} color={COLORS.textMuted} />
              <Text style={styles.emptyText}>{loading ? 'Loading...' : 'No conversations yet'}</Text>
            </View>
          }
        />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  title: { color: COLORS.text, fontSize: 26, fontWeight: '800' },
  composeBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 20, marginBottom: 12, backgroundColor: COLORS.surface, borderRadius: 10, paddingHorizontal: 14, borderWidth: 1, borderColor: COLORS.border },
  searchInput: { flex: 1, color: COLORS.text, fontSize: 14, paddingVertical: 11 },
  filters: { flexDirection: 'row', gap: 8, paddingHorizontal: 20, marginBottom: 12 },
  filterChip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  filterChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  filterText: { color: COLORS.textMuted, fontSize: 13, fontWeight: '600' },
  filterTextActive: { color: '#fff' },
  list: { paddingHorizontal: 20, paddingBottom: 100 },
  convoCard: { marginBottom: 8 },
  convoRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  nameRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 },
  convoName: { color: COLORS.text, fontSize: 14, fontWeight: '700' },
  convoTime: { color: COLORS.textMuted, fontSize: 11 },
  convoMsg: { color: COLORS.textSecondary, fontSize: 13 },
  convoRight: { alignItems: 'flex-end', gap: 4 },
  unreadBadge: { backgroundColor: COLORS.primary, borderRadius: 10, minWidth: 20, height: 20, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  unreadText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  empty: { alignItems: 'center', paddingTop: 80, gap: 12 },
  emptyText: { color: COLORS.textMuted, fontSize: 15 },
});
