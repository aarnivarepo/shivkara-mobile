import { Bot, BriefcaseBusiness, ChartNoAxesCombined, ChevronRight, CircleHelp, FolderOpen, LayoutGrid, LogOut, Send, Settings2, ShieldCheck } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, SectionList, StyleSheet, Text, View } from 'react-native';
import { findModules, moduleGroups, type Group, type Module } from './modules';
import { color, font, typeSize } from './theme';
import { SearchField, SectionTitle } from './NativeUI';

const icons = {
  operations: { icon: LayoutGrid, tint: color.lavender },
  publishing: { icon: Send, tint: color.pink },
  growth: { icon: ChartNoAxesCombined, tint: color.sky },
  library: { icon: FolderOpen, tint: color.gold },
  business: { icon: BriefcaseBusiness, tint: color.mint },
  agents: { icon: Bot, tint: color.lavender },
  account: { icon: Settings2, tint: color.sky },
  help: { icon: CircleHelp, tint: color.mint },
  admin: { icon: ShieldCheck, tint: color.pink },
};

export default function Directory({ onSelect, onSignOut, isAdmin }: {
  onSelect: (module: Module) => void;
  onSignOut?: () => void;
  isAdmin: boolean;
}) {
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<Group>();
  const filtered = findModules(query, isAdmin, query.trim() ? undefined : group);
  const groups = moduleGroups.filter(([key]) => key !== 'admin' || isAdmin);
  const sections = groups.map(([key, title]) => ({ key, title, data: filtered.filter((item) => item.group === key) })).filter((section) => section.data.length);
  const choices: { key?: Group; title: string }[] = [{ title: 'All modules' }, ...groups.map(([key, title]) => ({ key, title }))];

  return (
    <View style={styles.screen}>
      <View style={styles.search}>
        <SectionTitle>Business tools</SectionTitle>
        <SearchField label="Search modules" compact value={query} onChangeText={setQuery} clearButtonMode="while-editing" />
      </View>
      <View style={styles.categories}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryList} keyboardShouldPersistTaps="handled">
          {choices.map(({ key, title }) => {
            const selected = key === group && !query.trim();
            return <Pressable accessibilityRole="button" accessibilityState={{ selected }} key={title} onPress={() => { setQuery(''); setGroup(key); }} style={[styles.category, selected && styles.selected]}>
              <Text style={[styles.categoryText, selected && styles.selectedText]}>{title}</Text>
            </Pressable>;
          })}
        </ScrollView>
      </View>
      <SectionList
        sections={sections}
        keyExtractor={(module) => module.path}
        keyboardShouldPersistTaps="handled"
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.list}
        renderSectionHeader={({ section }) => <Text accessibilityRole="header" style={styles.sectionTitle}>{section.title}</Text>}
        ListEmptyComponent={<Text style={styles.empty}>No modules match your search.</Text>}
        ListFooterComponent={onSignOut && !query.trim() && !group ? <Pressable onPress={onSignOut} accessibilityRole="button" style={styles.signOut}><LogOut color={color.indigo} size={17} /><Text style={styles.signOutText}>Sign out</Text></Pressable> : undefined}
        renderItem={({ item }) => {
          const { icon: Icon, tint } = icons[item.group];
          return <Pressable accessibilityRole="button" accessibilityLabel={item.title} onPress={() => onSelect(item)} style={styles.row}>
            <View style={[styles.icon, { backgroundColor: tint }]}><Icon color={color.indigo} size={17} /></View>
            <View style={styles.label}>
              <Text style={styles.rowTitle}>{item.title}</Text>
              <Text style={styles.detail}>{item.detail}</Text>
            </View>
            <ChevronRight color={color.muted} size={17} />
          </Pressable>;
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: color.paper, flex: 1, width: '100%', maxWidth: 650, alignSelf: 'center' },
  search: { marginTop: 10, marginHorizontal: 12, gap: 6 },
  categories: { marginTop: 8, marginBottom: 4, height: 46 },
  categoryList: { paddingHorizontal: 12, gap: 6, alignItems: 'center' },
  category: { minHeight: 44, paddingHorizontal: 10, justifyContent: 'center', backgroundColor: color.white, borderColor: color.border, borderWidth: 1, borderRadius: 12 },
  selected: { backgroundColor: color.indigo, borderColor: color.indigo },
  categoryText: { color: color.ink, fontFamily: font.medium, fontSize: 13 },
  selectedText: { color: color.white, fontFamily: font.semibold },
  list: { paddingHorizontal: 16, paddingBottom: 20 },
  sectionTitle: { fontFamily: font.bold, fontSize: typeSize.section, color: color.ink, marginTop: 12, marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 11, borderRadius: 15, backgroundColor: color.white, borderColor: color.border, borderWidth: 1, padding: 11, minHeight: 62, marginBottom: 6 },
  icon: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center', borderRadius: 10 },
  label: { flex: 1, minWidth: 0, gap: 3 },
  rowTitle: { fontFamily: font.semibold, fontSize: typeSize.body, color: color.ink },
  detail: { fontFamily: font.regular, fontSize: 12, color: color.muted },
  empty: { fontFamily: font.regular, color: color.muted, marginTop: 16 },
  signOut: { minHeight: 48, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  signOutText: { fontFamily: font.semibold, color: color.indigo },
});

