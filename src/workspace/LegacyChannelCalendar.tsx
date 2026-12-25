import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, FileText, ImagePlus, List, Mail, MessageSquare } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { channels, currentMonth, monthDate, shiftMonth, type Channel, type ContentData, type ContentItem } from './content';
import type { Format } from './compose';
import { color, font } from './theme';

type Props = {
  channel: Channel;
  month: string;
  onMonth: (month: string) => void;
  onCreate: (format: Format, month?: string, brief?: string, date?: string) => void;
  onOpen: (path: string) => void;
  onTopic?: (item: ContentItem) => void;
  data?: ContentData;
  loading: boolean;
  error?: string;
  onRefresh: () => void;
  preview: boolean;
  initialStatus?: Status;
  initialDate?: string;
  initialPlatform?: string;
};

const titles: Record<Channel, { create: string; filter: string; icon: typeof ImagePlus }> = {
  social: { create: 'Create post', filter: 'All posts', icon: ImagePlus },
  email: { create: 'Create email', filter: 'All emails', icon: Mail },
  messages: { create: 'Create message', filter: 'All messages', icon: MessageSquare },
  seo: { create: 'Create article', filter: 'All articles', icon: FileText },
};
const platformOptions = [
  ['all', 'All platforms'], ['INSTAGRAM', 'Instagram'], ['FACEBOOK', 'Facebook'],
  ['LINKEDIN', 'LinkedIn'], ['X', 'X / Twitter'], ['TIKTOK', 'TikTok'],
  ['YOUTUBE', 'YouTube'], ['GBP', 'Google Business Profile'],
] as const;
const statusOptions = [
  ['all', 'All'], ['draft', 'Draft'], ['scheduled', 'Scheduled'],
  ['published', 'Published'], ['topic', 'Topics'], ['attention', 'Needs attention'],
] as const;
export type Status = typeof statusOptions[number][0];

function statusMatches(item: ContentItem, filter: Status) {
  if (filter === 'all') return true;
  const status = item.status.toLowerCase();
  if (filter === 'draft') return ['draft', 'ready', 'succeeded'].includes(status);
  if (filter === 'published') return ['published', 'sent'].includes(status);
  if (filter === 'topic') return ['topic', 'needs_input'].includes(status);
  if (filter === 'attention') return ['needs_approval', 'failed', 'error', 'paused'].includes(status);
  return status === 'scheduled';
}

function dayKey(month: string, day: number) {
  return `${month}-${String(day).padStart(2, '0')}`;
}

function ChannelCalendarGrid({ month, items, selected, onSelect }: { month: string; items: ContentItem[]; selected: string; onSelect: (day: string) => void }) {
  const first = monthDate(month + '-01');
  const dayCount = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cellCount = Math.ceil((first.getDay() + dayCount) / 7) * 7;
  const byDate = new Map<string, Set<string>>();
  for (const item of items) {
    const statuses = byDate.get(item.date) ?? new Set<string>();
    statuses.add(item.status);
    byDate.set(item.date, statuses);
  }
  return <View style={styles.grid} accessibilityLabel={`${month} content calendar`}>
    <View style={styles.weekRow}>{['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map(name => <Text key={name} style={styles.weekday}>{name}</Text>)}</View>
    {Array.from({ length: cellCount / 7 }, (_, week) => <View key={week} style={styles.calendarRow}>
      {Array.from({ length: 7 }, (_, column) => {
        const number = week * 7 + column - first.getDay() + 1;
        const key = dayKey(month, number);
        const active = selected === key;
        const statuses = byDate.get(key);
        if (number < 1 || number > dayCount) return <View key={column} style={[styles.day, column === 6 && styles.endColumn]} />;
        return <Pressable key={column} accessibilityRole="button" accessibilityLabel={`${monthDate(key).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}, ${statuses?.size ?? 0} content statuses`}
          accessibilityState={{ selected: active }} onPress={() => onSelect(key)} style={[styles.day, column === 6 && styles.endColumn, active && styles.activeDay]}>
          <Text style={[styles.dayNumber, active && styles.activeDayText]}>{number}</Text>
          <View style={styles.dayMarkers}>{Array.from(statuses ?? []).slice(0, 3).map(status => <View key={status} style={[styles.marker, { backgroundColor: active ? color.white : status === 'published' || status === 'sent' ? '#16874C' : status === 'scheduled' ? '#A96916' : color.indigo }]} />)}</View>
        </Pressable>;
      })}
    </View>)}
  </View>;
}

export function LegacyChannelCalendar({ channel, month, onMonth, onCreate, onOpen, onTopic, data, loading, error, onRefresh, preview, initialStatus, initialDate, initialPlatform }: Props) {
  const [chosen, setChosen] = useState<string | undefined>(initialDate);
  const [status, setStatus] = useState<Status>(initialStatus ?? 'all');
  const [platform, setPlatform] = useState(initialPlatform ?? 'all');
  const [view, setView] = useState<'calendar' | 'list'>('calendar');
  const [picker, setPicker] = useState<'status' | 'platform'>();
  const today = new Date();
  const todayKey = dayKey(currentMonth(today), today.getDate());
  const rows = (data?.items ?? []).filter(item => item.channel === channel && statusMatches(item, status) && (platform === 'all' || item.platforms?.includes(platform)));
  const selected = chosen?.startsWith(month) ? chosen : todayKey.startsWith(month) ? todayKey : rows[0]?.date ?? `${month}-01`;
  const agenda = view === 'list' ? [...new Set(rows.map(item => item.date))].sort() : [selected];
  const config = titles[channel];
  const statusLabel = status === 'all' ? config.filter : statusOptions.find(item => item[0] === status)?.[1] ?? config.filter;
  const platformLabel = platformOptions.find(item => item[0] === platform)?.[1] ?? 'All platforms';
  const monthLabel = monthDate(month + '-01').toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  function moveMonth(delta: number) { setChosen(undefined); onMonth(shiftMonth(month, delta)); }
  function create(plan: boolean) { onCreate(plan ? channels[channel].plan : channels[channel].create, month, undefined, plan ? undefined : selected); }
  function openItem(item: ContentItem) { if (item.social && onTopic) onTopic(item); else onOpen(item.path); }

  return <ScrollView contentContainerStyle={styles.screen}>
    <View style={styles.panel}>
      <View style={styles.heading}>
        <Text accessibilityRole="header" style={styles.headingText}>{channels[channel].title}</Text>
        <View style={styles.headingActions}>
          <Pressable accessibilityRole="button" onPress={() => create(true)} style={styles.headingAction}>
            <CalendarDays color={color.indigo} size={26} /><Text style={styles.headingActionText}>Plan month</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => create(false)} style={styles.headingAction}>
            <View style={styles.createIcon}><config.icon color={color.white} size={25} /></View><Text style={styles.headingActionText}>{config.create}</Text>
          </Pressable>
        </View>
      </View>
      <View style={styles.filters}>
        {channel === 'social' && <Pressable accessibilityRole="button" accessibilityLabel="Filter platform" onPress={() => setPicker('platform')} style={styles.filterButton}><Text numberOfLines={1} style={styles.filterText}>{platformLabel}</Text><ChevronDown size={16} color={color.ink}/></Pressable>}
        <Pressable accessibilityRole="button" accessibilityLabel="Filter status" onPress={() => setPicker('status')} style={styles.filterButton}><Text numberOfLines={1} style={styles.filterText}>{statusLabel}</Text><ChevronDown size={16} color={color.ink}/></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={view === 'calendar' ? 'Show list' : 'Show calendar'} onPress={() => setView(view === 'calendar' ? 'list' : 'calendar')} style={styles.listButton}>
          {view === 'calendar' ? <List size={21} color={color.indigo}/> : <CalendarDays size={21} color={color.indigo}/>}
        </Pressable>
      </View>
      <View style={styles.calendarFrame}>
        <View style={styles.monthBar}>
          <Pressable accessibilityRole="button" accessibilityLabel="Previous month" style={styles.navButton} onPress={() => moveMonth(-1)}><ChevronLeft size={25} color={color.indigo}/></Pressable>
          <Text accessibilityRole="header" style={styles.monthLabel}>{monthLabel}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Next month" style={styles.navButton} onPress={() => moveMonth(1)}><ChevronRight size={25} color={color.indigo}/></Pressable>
          <Pressable accessibilityRole="button" style={styles.todayButton} onPress={() => { onMonth(currentMonth(today)); setChosen(todayKey); }}><Text style={styles.todayText}>Today</Text></Pressable>
        </View>
        {view === 'calendar' && <ChannelCalendarGrid month={month} items={rows} selected={selected} onSelect={setChosen}/>}
      </View>
      {loading && !data && <ActivityIndicator color={color.indigo} style={styles.loading}/>}
      {error && <Pressable onPress={onRefresh} style={styles.notice}><Text style={styles.noticeText}>{error} Tap to retry.</Text></Pressable>}
      {preview && <Text style={styles.preview}>Design preview. Sign in to see your business content.</Text>}
      {agenda.map(date => <View key={date} style={styles.agenda}>
        <Text accessibilityRole="header" style={styles.agendaHeading}>{monthDate(date).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</Text>
        {rows.filter(item => item.date === date).map(item => <Pressable key={`${item.channel}:${item.id}`} accessibilityRole="button" onPress={() => openItem(item)} style={styles.record}>
          <View style={styles.recordIcon}><config.icon size={18} color={color.indigo}/></View>
          <View style={styles.recordBody}><Text numberOfLines={2} style={styles.recordTitle}>{item.title || 'Untitled draft'}</Text>
            <View style={styles.recordMeta}><Text style={styles.status}>{item.status.replace(/_/g, ' ')}</Text>
              {!!item.platforms?.length && <Text numberOfLines={1} style={styles.metaText}>{item.platforms.map(value => platformOptions.find(option => option[0] === value)?.[1] ?? value).join(', ')}</Text>}
            </View>
          </View><ChevronRight size={18} color={color.muted}/>
        </Pressable>)}
        {!rows.some(item => item.date === date) && <Text style={styles.empty}>No {channel === 'social' ? 'posts' : channel === 'seo' ? 'articles' : channel} on this date.</Text>}
      </View>)}
    </View>
    <Modal visible={!!picker} transparent animationType="slide" onRequestClose={() => setPicker(undefined)}>
      <Pressable style={styles.backdrop} onPress={() => setPicker(undefined)}>
        <View style={styles.sheet}>
          <Text style={styles.sheetTitle}>{picker === 'platform' ? 'Platform' : 'Status'}</Text>
          {(picker === 'platform' ? platformOptions : statusOptions).map(([value, label]) => <Pressable key={value} accessibilityRole="button" onPress={() => { if (picker === 'platform') setPlatform(value); else setStatus(value as Status); setPicker(undefined); }} style={styles.option}>
            <Text style={styles.optionText}>{value === 'all' && picker === 'status' ? config.filter : label}</Text>
            {(picker === 'platform' ? platform : status) === value && <Text style={styles.check}>✓</Text>}
          </Pressable>)}
        </View>
      </Pressable>
    </Modal>
  </ScrollView>;
}

const styles = StyleSheet.create({
  screen: { width: '100%', maxWidth: 650, alignSelf: 'center', paddingHorizontal: 8, paddingTop: 8, paddingBottom: 24 },
  panel: { backgroundColor: '#F8F6FA', borderRadius: 20, padding: 10, gap: 12 },
  heading: { minHeight: 82, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 5 },
  headingText: { color: color.ink, fontFamily: font.bold, fontSize: 20, flex: 1 },
  headingActions: { flexDirection: 'row', gap: 4 },
  headingAction: { alignItems: 'center', justifyContent: 'center', gap: 5, width: 78, minHeight: 76 },
  headingActionText: { color: color.ink, fontFamily: font.semibold, fontSize: 11, textAlign: 'center' },
  createIcon: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#282239' },
  filters: { flexDirection: 'row', gap: 5 },
  filterButton: { flex: 1, minWidth: 0, minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 2, paddingHorizontal: 8, backgroundColor: color.white, borderWidth: 1, borderColor: color.border, borderRadius: 10 },
  filterText: { flex: 1, color: color.ink, fontFamily: font.regular, fontSize: 12 },
  listButton: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', backgroundColor: color.white, borderWidth: 1, borderColor: color.border, borderRadius: 10 },
  calendarFrame: { backgroundColor: color.white, borderWidth: 1, borderColor: color.border, borderRadius: 13, overflow: 'hidden' },
  monthBar: { flexDirection: 'row', alignItems: 'center', gap: 4, padding: 3 },
  navButton: { width: 39, height: 41, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: color.border, borderRadius: 9 },
  monthLabel: { flex: 1, textAlign: 'center', color: color.ink, fontFamily: font.bold, fontSize: 15 },
  todayButton: { minWidth: 52, height: 41, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: color.border, borderRadius: 9, backgroundColor: '#F8F6FA' },
  todayText: { fontFamily: font.semibold, color: color.indigo, fontSize: 13 },
  grid: { width: '100%' },
  weekRow: { flexDirection: 'row', minHeight: 27, alignItems: 'center' },
  weekday: { flex: 1, textAlign: 'center', color: color.muted, fontFamily: font.semibold, fontSize: 10 },
  calendarRow: { flexDirection: 'row' },
  day: { flex: 1, minHeight: 51, alignItems: 'center', justifyContent: 'center', borderTopWidth: 1, borderRightWidth: 1, borderColor: '#E5E2E9', gap: 3 },
  endColumn: { borderRightWidth: 0 },
  activeDay: { backgroundColor: color.indigo, borderRadius: 7 },
  dayNumber: { color: color.ink, fontFamily: font.semibold, fontSize: 14 },
  activeDayText: { color: color.white },
  dayMarkers: { height: 5, flexDirection: 'row', gap: 2 },
  marker: { width: 4, height: 4, borderRadius: 2 },
  loading: { padding: 10 },
  notice: { padding: 9, backgroundColor: color.white, borderRadius: 8 },
  noticeText: { color: color.ink, fontFamily: font.regular, fontSize: 12 },
  preview: { color: color.muted, fontFamily: font.regular, fontSize: 11 },
  agenda: { gap: 7, paddingVertical: 4 },
  agendaHeading: { color: color.ink, fontFamily: font.bold, fontSize: 16 },
  record: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, backgroundColor: color.white, borderColor: color.border, borderWidth: 1, borderRadius: 13 },
  recordIcon: { width: 24, alignItems: 'center' },
  recordBody: { flex: 1, gap: 4 },
  recordTitle: { fontFamily: font.semibold, color: color.ink, fontSize: 14 },
  recordMeta: { flexDirection: 'row', gap: 7, alignItems: 'center' },
  status: { color: color.indigo, backgroundColor: color.lavender, borderRadius: 7, overflow: 'hidden', paddingHorizontal: 6, paddingVertical: 2, fontFamily: font.semibold, fontSize: 10, textTransform: 'capitalize' },
  metaText: { color: color.muted, fontFamily: font.regular, fontSize: 11, flexShrink: 1 },
  empty: { color: color.muted, fontFamily: font.regular, fontSize: 12 },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: color.scrim },
  sheet: { backgroundColor: color.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 17, paddingBottom: 32, gap: 3 },
  sheetTitle: { fontFamily: font.bold, color: color.ink, fontSize: 20, paddingBottom: 8 },
  option: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: color.border },
  optionText: { color: color.ink, fontFamily: font.medium, fontSize: 14 },
  check: { color: color.indigo, fontFamily: font.bold, fontSize: 18 },
});
