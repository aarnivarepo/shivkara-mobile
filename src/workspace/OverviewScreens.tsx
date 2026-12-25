import { ArrowRight, Bell, CalendarDays, ChevronRight, CircleCheck, Inbox, Layers3, Plus, Search, Sparkles, Users } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { InboxData, TodayData } from './overview';
import { color, font, tones, typeSize } from './theme';
import { Action, SectionTitle } from './NativeUI';

type Load<T> = { data?: T; loading: boolean; error?: string; onRefresh: () => void; onFull: () => void };

function LinkAction({ label, onPress }: { label: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={styles.action}>
    <Text style={styles.actionText}>{label}</Text><ArrowRight size={17} color={color.indigo} aria-hidden />
  </Pressable>;
}

function Loading({ loading, error, onRefresh }: { loading: boolean; error?: string; onRefresh: () => void }) {
  if (loading) return <ActivityIndicator accessibilityLabel="Loading business" color={color.indigo} style={styles.loading} />;
  if (!error) return null;
  return <View style={styles.card}><Text accessibilityRole="alert" style={styles.caption}>{error}</Text><LinkAction label="Try again" onPress={onRefresh} /></View>;
}

const analytics = [
  { label: 'Needs approval', key: 'approvals', icon: CircleCheck, path: '/approvals', palette: tones.rose },
  { label: 'Planned this week', key: 'planned', icon: CalendarDays, path: '/marketing-calendar', palette: tones.violet },
  { label: 'Reviews to answer', key: 'pendingReviews', icon: Bell, path: '/reputation/reviews', palette: tones.sun },
] as const;

export function HomeHeading({ onAgent, inset }: { onAgent: () => void; inset?: boolean }) {
  return <View style={[styles.homeHeading, inset && styles.insetHeading]}>
    <Text accessibilityRole="header" style={styles.homeTitle}>Home</Text>
    <Action label="AI Agent" compact variant="primary" icon={<Sparkles size={17} color={color.white}/>} onPress={onAgent}/>
  </View>;
}

export function TodayScreen({ data, loading, error, onRefresh, onFull, onOpen, onAgent, onCreate, onInbox, onModules }: Load<TodayData> & {
  onOpen: (route: string) => void; onAgent: () => void;
  onCreate: () => void; onInbox: () => void; onModules: () => void;
}) {
  return <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={Boolean(loading && data)} onRefresh={onRefresh} />}>
    <HomeHeading onAgent={onAgent}/>
    <View style={styles.hero}>
      <Text accessibilityRole="header" style={styles.heroTitle}>{data?.business || 'Your business'}</Text>
      <Text style={styles.heroCaption}>{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</Text>
      <View style={styles.create}><Action label="Create content" variant="primary" compact
        icon={<Plus size={17} color={color.white}/>} onPress={onCreate}/></View>
    </View>
    {data && <View style={styles.grid}>{analytics.map(({ label, key, icon: Icon, path, palette }) => <Pressable accessibilityRole="button" key={key} onPress={() => onOpen(path)} style={[styles.metric, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      <View style={[styles.metricIcon, { backgroundColor: palette.fill }]}><Icon size={18} color={palette.ink} /></View><Text style={styles.value}>{data[key]}</Text><Text style={styles.caption}>{label}</Text>
    </Pressable>)}</View>}
    <Loading loading={loading && !data} error={error} onRefresh={onRefresh} />
    <Text accessibilityRole="header" style={styles.sectionTitle}>Quick access</Text>
    <View style={styles.card}>
      <Shortcut icon={Inbox} title="Unified inbox" detail="Conversations and replies" onPress={onInbox} />
      <Shortcut icon={Layers3} title="All modules" detail="Publishing, tools, settings and more" onPress={onModules} />
      <Shortcut icon={Users} title="Connections" detail={data ? `${data.connections} social platforms` : 'Manage connected channels'} onPress={() => onOpen('/connections')} />
    </View>
    <LinkAction label="Open full dashboard" onPress={onFull} />
  </ScrollView>;
}

export function InboxScreen({ data, loading, error, onRefresh, onFull, onOpen, onMore, onSearch }: Load<InboxData> & { onOpen: (id: string) => void; onMore: () => void; onSearch: (query: string) => void }) {
  const [query, setQuery] = useState('');
  return <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={Boolean(loading && data)} onRefresh={onRefresh} />}>
    <SectionTitle>Inbox</SectionTitle>
    <View style={styles.search}><Search size={18} color={color.muted} /><TextInput accessibilityLabel="Search conversations" autoCorrect={false} autoCapitalize="none" returnKeyType="search" value={query} onChangeText={(value) => { setQuery(value); if (!value) onSearch(''); }} onSubmitEditing={() => onSearch(query.trim())} placeholder="Search conversations" placeholderTextColor={color.muted} style={styles.input} /><Pressable accessibilityRole="button" accessibilityLabel="Search inbox" onPress={() => onSearch(query.trim())} style={styles.searchButton}><Text style={styles.linkText}>Search</Text></Pressable></View>
    <Loading loading={loading && !data} error={error} onRefresh={onRefresh} />
    {data && <>
      <Text accessibilityRole="header" style={styles.sectionTitle}>Conversations</Text>
      <View style={styles.card}>{data.threads.length === 0 && <Text style={styles.caption}>No matching conversations.</Text>}{data.threads.map((thread) => <Pressable accessibilityRole="button" key={thread.id} onPress={() => onOpen(thread.id)} style={styles.thread}>
        <View style={styles.avatar}><Text style={styles.avatarText}>{thread.name.trim().slice(0, 2).toUpperCase() || '•'}</Text></View>
        <View style={styles.rowBody}><Text style={styles.rowTitle} numberOfLines={1}>{thread.name || 'Conversation'}</Text><Text style={styles.caption} numberOfLines={2}>{thread.preview || thread.source}</Text></View>
        {thread.unread ? <View accessibilityLabel="Unread" style={styles.unread} /> : <ChevronRight size={17} color={color.muted} />}
      </Pressable>)}</View>
      {data.nextOffset < data.total && !loading && <LinkAction label="Load more conversations" onPress={onMore} />}
    </>}
    <LinkAction label="Open full inbox" onPress={onFull} />
  </ScrollView>;
}

function Shortcut({ icon: Icon, title, detail, onPress }: { icon: typeof Inbox; title: string; detail: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={styles.thread}>
    <View style={styles.avatar}><Icon size={18} color={color.indigo} /></View><View style={styles.rowBody}><Text style={styles.rowTitle} numberOfLines={2}>{title}</Text><Text style={styles.caption}>{detail}</Text></View><ChevronRight size={17} color={color.muted} />
  </Pressable>;
}

const styles = StyleSheet.create({
  content: { padding: 12, paddingBottom: 18, gap: 8, width: '100%', maxWidth: 650, alignSelf: 'center' },
  homeHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  insetHeading: { width: '100%', maxWidth: 710, alignSelf: 'center', paddingHorizontal: 12, paddingTop: 12 },
  homeTitle: { flexShrink: 1, color: color.ink, fontFamily: font.bold, fontSize: typeSize.title, letterSpacing: -.35 },
  hero: { padding: 13, borderRadius: 16, backgroundColor: color.lavender, borderWidth: 1, borderColor: color.border, gap: 4 },
  heroTitle: { color: color.ink, fontFamily: font.bold, fontSize: typeSize.title, letterSpacing: -.35 },
  heroCaption: { color: color.muted, fontFamily: font.regular, fontSize: typeSize.body, lineHeight: 18 },
  create: { alignSelf: 'flex-start', marginTop: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  metric: { flexBasis: '46%', flexGrow: 1, minWidth: 120, padding: 12, gap: 5, borderRadius: 16, borderColor: color.border, borderWidth: 1, backgroundColor: color.white },
  metricIcon: { width: 34, height: 34, borderRadius: 11, justifyContent: 'center', alignItems: 'center' },
  value: { color: color.ink, fontFamily: font.bold, fontSize: 24 },
  caption: { color: color.muted, fontFamily: font.regular, fontSize: 13, lineHeight: 19 },
  sectionTitle: { color: color.ink, fontFamily: font.bold, fontSize: typeSize.section, marginTop: 3 },
  card: { backgroundColor: color.white, borderRadius: 17, borderColor: color.border, borderWidth: 1, paddingHorizontal: 11, paddingVertical: 6 },
  loading: { padding: 16 },
  thread: { flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 62, paddingVertical: 8 },
  avatar: { backgroundColor: color.lavender, width: 39, height: 39, borderRadius: 13, justifyContent: 'center', alignItems: 'center' },
  avatarText: { color: color.indigo, fontFamily: font.bold, fontSize: 13 },
  rowBody: { flex: 1, gap: 3, minWidth: 0 },
  rowTitle: { color: color.ink, fontFamily: font.semibold, fontSize: 14 },
  unread: { width: 8, height: 8, borderRadius: 4, backgroundColor: color.indigo },
  action: { minHeight: 47, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, gap: 8, backgroundColor: color.white, borderWidth: 1, borderColor: color.border, borderRadius: 13 },
  actionText: { color: color.indigo, fontFamily: font.semibold, fontSize: 14 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 10, backgroundColor: color.white, borderColor: color.border, borderWidth: 1, borderRadius: 13, minHeight: 48 },
  input: { flex: 1, minHeight: 44, fontFamily: font.regular, fontSize: 14, color: color.ink },
  searchButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  linkText: { color: color.indigo, fontFamily: font.semibold, fontSize: 13 },
});
