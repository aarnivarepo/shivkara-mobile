import { ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import type { LeadSummary } from './browser-types';
import { color, font, typeSize } from './theme';
import { SearchField, SectionTitle } from './NativeUI';

function formatLabel(value: string) {
  return value.toLowerCase().split('_').map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
}

type Props = { leads: LeadSummary[] | null | undefined; onRefresh: () => void; onOpen: (id: string) => void };

export default function Leads({ leads, onRefresh, onOpen }: Props) {
  const [query, setQuery] = useState('');
  const filter = query.trim().toLowerCase();
  const shown = leads?.filter((lead) => `${lead.name} ${formatLabel(lead.source)} ${formatLabel(lead.status)}`.toLowerCase().includes(filter));

  return (
    <View style={styles.screen}>
      <View style={styles.search}>
        <SectionTitle>Leads</SectionTitle>
        <SearchField compact label="Search leads" accessibilityHint="Search by name, source or status" value={query} onChangeText={setQuery} clearButtonMode="while-editing" />
      </View>
      {leads === undefined && <ActivityIndicator accessibilityLabel="Loading leads" color={color.indigo} style={styles.message} />}
      {leads === null && <Pressable accessibilityRole="button" onPress={onRefresh} style={styles.message}>
        <Text style={styles.detail}>Leads could not load. Tap to retry.</Text>
      </Pressable>}
      {shown && <FlatList
        data={shown} keyExtractor={(lead) => lead.id} keyboardShouldPersistTaps="handled" onRefresh={onRefresh} refreshing={false}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={styles.detail}>{filter ? 'No leads match your search.' : 'No leads for this business yet.'}</Text>}
        renderItem={({ item }) => <Pressable accessibilityRole="button" onPress={() => onOpen(item.id)} style={styles.row}>
          <View style={styles.avatar}><Text style={styles.avatarLetter}>{item.name.charAt(0).toUpperCase()}</Text></View>
          <View style={styles.name}><Text style={styles.rowTitle}>{item.name}</Text><Text style={styles.detail}>{formatLabel(item.source)}</Text></View>
          <Text style={styles.pill}>{formatLabel(item.status)}</Text>
          <ChevronRight size={17} color={color.muted} />
        </Pressable>}
      />}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.paper, width: '100%', maxWidth: 650, alignSelf: 'center' },
  search: { marginTop: 10, marginHorizontal: 12, gap: 6 },
  list: { padding: 12, gap: 8 },
  row: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderColor: color.border, borderWidth: 1, borderRadius: 15, backgroundColor: color.white },
  avatar: { width: 36, height: 36, borderRadius: 12, backgroundColor: color.lavender, alignItems: 'center', justifyContent: 'center' },
  avatarLetter: { color: color.indigo, fontFamily: font.bold },
  name: { flex: 1, gap: 4 },
  rowTitle: { color: color.ink, fontFamily: font.semibold, fontSize: typeSize.body },
  detail: { color: color.muted, fontFamily: font.regular, fontSize: typeSize.caption },
  pill: { backgroundColor: color.mint, color: color.ink, borderRadius: 8, padding: 6, fontFamily: font.semibold, fontSize: 11 },
  message: { padding: 20, alignItems: 'center' },
});
