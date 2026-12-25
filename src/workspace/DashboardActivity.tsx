import { ArrowLeft, ArrowRight, ChevronRight, FileText, Mail, MessageSquare, Share2, X } from 'lucide-react-native';
import { useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, Result, useRemote } from './NativeUI';
import { DashboardPlatformIcon, dashboardPlatformColor, normalizeDashboardPlatform } from './dashboard-platforms';
import { workspaceOrigin } from './modules';
import type { NativeApi } from './native-api';
import { color, font, tones } from './theme';

type Channel = 'posts' | 'message' | 'email' | 'blog';
type Status = 'published' | 'sent' | 'scheduled' | 'publishing' | 'sending' | 'needsApproval';
type Item = {
  id: string; date: string; at: string | null; timeBasis: 'published' | 'scheduled' | 'date';
  channel: Channel; platform: string; title: string; excerpt: string | null; thumbnailUrl: string | null; href: string; status: Status;
};
type Day = { date: string; posts: number; message: number; email: number; blog: number; items: Item[] };
type Activity = { range: { start: string; end: string; timezone: string }; days: Day[] };

const series: { key: Channel; label: string; color: string; icon: typeof Share2 }[] = [
  { key: 'posts', label: 'Social', color: '#6D40A9', icon: Share2 },
  { key: 'message', label: 'Messages', color: '#B765B6', icon: MessageSquare },
  { key: 'email', label: 'Email', color: '#4CB7B0', icon: Mail },
  { key: 'blog', label: 'SEO & blog', color: '#D79A4D', icon: FileText },
];
const published = new Set<Status>(['published', 'sent']);
const channelName: Record<Channel, string> = { posts: 'Social post', message: 'Message', email: 'Email', blog: 'SEO & blog' };
const statusName: Record<Status, string> = {
  published: 'Published', sent: 'Sent', scheduled: 'Scheduled', publishing: 'Publishing', sending: 'Sending', needsApproval: 'Needs approval',
};
const platformOrder = ['INSTAGRAM', 'FACEBOOK', 'LINKEDIN', 'YOUTUBE', 'X', 'TIKTOK', 'PINTEREST', 'THREADS', 'GBP', 'WHATSAPP', 'SMS', 'EMAIL', 'SEO'];
const shortDate = (key: string) => new Date(`${key}T12:00:00Z`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
const longDate = (key: string) => new Date(`${key}T12:00:00Z`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
const dayNumber = (key: string) => new Date(`${key}T12:00:00Z`).getUTCDate();
const weekday = (key: string) => new Date(`${key}T12:00:00Z`).toLocaleDateString(undefined, { weekday: 'short', timeZone: 'UTC' });
function moveDay(key: string, days: number) { const value = new Date(`${key}T12:00:00Z`); value.setUTCDate(value.getUTCDate() + days); return value.toISOString().slice(0, 10); }
function businessToday(timezone: string) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()).map(part => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}
function platformName(value: string) {
  if (value === 'WHATSAPP') return 'WhatsApp';
  if (value === 'YOUTUBE') return 'YouTube';
  if (value === 'TIKTOK') return 'TikTok';
  if (value === 'LINKEDIN') return 'LinkedIn';
  if (value === 'GBP') return 'Google Business';
  if (value === 'SEO') return 'SEO';
  if (value === 'SMS') return 'SMS';
  if (value === 'X') return 'X';
  return value.toLowerCase().replace(/(^|[_\s-])\S/g, character => character.toUpperCase());
}

function ActivityArtwork({ item }: { item: Item }) {
  const [failed, setFailed] = useState(false);
  if (item.thumbnailUrl && !failed) return <View style={styles.thumbnailWrap}>
    <Image source={{ uri: new URL(item.thumbnailUrl, workspaceOrigin).href }} resizeMode="cover" style={styles.detailThumbnail} onError={() => setFailed(true)} accessible={false} alt=""/>
    <View style={styles.thumbnailBadge}><DashboardPlatformIcon provider={item.platform} size={22}/></View>
  </View>;
  return <View style={[styles.detailIcon, { backgroundColor: `${dashboardPlatformColor(item.platform)}1A` }]}>
    <DashboardPlatformIcon provider={item.platform} size={35}/>
  </View>;
}

export function DashboardActivity({ api, onOpen }: { api: NativeApi; onOpen: (path: string) => void }) {
  const [start, setStart] = useState('');
  const [platform, setPlatform] = useState('all');
  const [selectedDate, setSelectedDate] = useState<string>();
  const { height } = useWindowDimensions();
  const activity = useRemote<Activity>(api, '/api/dashboard/activity' + (start ? '?start=' + start : ''));
  const days = activity.data?.days ?? [];
  const first = activity.data?.range.start;
  const last = activity.data?.range.end;
  const platforms = [...new Set(days.flatMap(day => day.items.map(item => item.platform)))].sort((left, right) => {
    const leftOrder = platformOrder.indexOf(normalizeDashboardPlatform(left));
    const rightOrder = platformOrder.indexOf(normalizeDashboardPlatform(right));
    return (leftOrder < 0 ? platformOrder.length : leftOrder) - (rightOrder < 0 ? platformOrder.length : rightOrder) || left.localeCompare(right);
  });
  const visible = days.map(day => ({ ...day, items: day.items.filter(item => platform === 'all' || item.platform === platform) }));
  const max = Math.max(1, ...visible.map(day => day.items.length));
  const selectedIndex = days.findIndex(day => day.date === selectedDate);
  const selected = visible[selectedIndex];
  const total = visible.reduce((sum, day) => sum + day.items.length, 0);
  const completed = visible.reduce((sum, day) => sum + day.items.filter(item => published.has(item.status)).length, 0);
  const changeWeek = (delta: number) => {
    if (first) { setStart(moveDay(first, delta * 7)); setSelectedDate(undefined); }
  };
  const choosePlatform = (next: string) => {
    setPlatform(next);
    if (next === 'all') return;
    const today = businessToday(activity.data?.range.timezone ?? 'UTC');
    const date = (selectedDate && days.some(day => day.date === selectedDate) ? selectedDate : undefined)
      ?? days.find(day => day.date === today)?.date
      ?? days.find(day => day.items.some(item => item.platform === next))?.date
      ?? days[0]?.date;
    if (date) setSelectedDate(date);
  };
  const itemTime = (item: Item) => {
    if (!item.at) return item.status === 'published' ? 'Publication time unavailable' : 'Planned for this date';
    const time = new Date(item.at).toLocaleTimeString(undefined, { timeZone: activity.data?.range.timezone, hour: 'numeric', minute: '2-digit' });
    if (item.timeBasis === 'published') return `Published at ${time}`;
    return published.has(item.status) ? `Scheduled time ${time}` : `Scheduled for ${time}`;
  };

  return <>
    <View style={styles.section}>
      <View style={styles.headingRow}><Text accessibilityRole="header" style={styles.heading}>Marketing activity</Text><Text style={styles.summary}>{completed} published or sent · {total - completed} planned or in progress</Text></View>
      <Card style={styles.chartCard}>
        <View style={styles.nav}>
          <Pressable accessibilityRole="button" accessibilityLabel="Previous week" onPress={() => changeWeek(-1)} disabled={!first} style={styles.navButton}><ArrowLeft size={19} color={color.indigo}/></Pressable>
          <Text style={styles.range}>{first && last ? `${shortDate(first)} – ${shortDate(last)}` : 'This week'}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Next week" onPress={() => changeWeek(1)} disabled={!first} style={styles.navButton}><ArrowRight size={19} color={color.indigo}/></Pressable>
        </View>
        <Result loading={activity.loading} error={activity.error} onRetry={activity.refresh}/>
        {!!activity.data && <>
          <View style={styles.chart}>
            {visible.map(day => {
              const counts = series.map(entry => ({ ...entry, count: day.items.filter(item => item.channel === entry.key).length }));
              const count = day.items.length;
              return <Pressable key={day.date} accessibilityRole="button" accessibilityLabel={`${longDate(day.date)}: ${count} marketing ${count === 1 ? 'activity' : 'activities'}`} onPress={() => setSelectedDate(day.date)} style={[styles.day, selectedDate === day.date && styles.selectedDay]}>
                <Text style={styles.weekday}>{weekday(day.date)}</Text>
                <View style={styles.barColumn}><View style={[styles.bar, { height: Math.max(count ? 8 : 3, count / max * 55) }]}>
                  {counts.filter(entry => entry.count > 0).map(entry => <View key={entry.key} style={{ flex: entry.count, backgroundColor: entry.color }}/>) }
                </View></View>
                <Text style={styles.dayNumber}>{dayNumber(day.date)}</Text>
                <Text style={styles.count}>{count || '·'}</Text>
              </Pressable>;
            })}
          </View>
          <View style={styles.legend}>{series.map(entry => {
            const Icon = entry.icon;
            return <View key={entry.key} style={styles.legendItem}><Icon size={11} color={entry.color} strokeWidth={2.5}/><Text style={styles.legendLabel}>{entry.label}</Text></View>;
          })}</View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
            {[{ id: 'all', label: 'All platforms' }, ...platforms.map(id => ({ id, label: platformName(id) }))].map(option => {
              const selected = platform === option.id;
              const accent = option.id === 'all' ? color.indigo : dashboardPlatformColor(option.id);
              return <Pressable key={option.id} accessibilityRole="button" accessibilityLabel={option.id === 'all' ? 'Show all platforms' : `View ${option.label} activity`} accessibilityState={{ selected }} onPress={() => choosePlatform(option.id)} style={[styles.filter, selected && { borderColor: accent, backgroundColor: `${accent}16` }]}>
                <DashboardPlatformIcon provider={option.id === 'all' ? 'SOCIAL' : option.id} size={22}/>
                <Text style={[styles.filterText, selected && { color: accent }]}>{option.label}</Text>
              </Pressable>;
            })}
          </ScrollView>
        </>}
      </Card>
    </View>
    <Modal visible={!!selectedDate} transparent animationType="slide" presentationStyle="overFullScreen" onRequestClose={() => setSelectedDate(undefined)}>
      <View style={styles.overlay} accessibilityViewIsModal>
        <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel="Close activity details" onPress={() => setSelectedDate(undefined)}/>
        <SafeAreaView edges={['bottom']} style={[styles.dialog, { maxHeight: height * .82 }]}>
          <View style={styles.grabber}/>
          <View style={styles.dialogHeader}><View style={styles.grow}><Text accessibilityRole="header" style={styles.dialogTitle}>Marketing activity</Text><Text style={styles.dialogSubtitle}>{selectedDate ? longDate(selectedDate) : ''}</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Close activity details" onPress={() => setSelectedDate(undefined)} style={styles.close}><X size={22} color={color.indigo}/></Pressable></View>
          <View style={styles.dialogNav}><Pressable accessibilityRole="button" accessibilityLabel="Previous day" disabled={selectedIndex <= 0} onPress={() => setSelectedDate(days[selectedIndex - 1]?.date)} style={styles.navButton}><ArrowLeft size={18} color={color.indigo}/></Pressable><Text style={styles.dialogDay}>{selectedDate ? shortDate(selectedDate) : ''} · {platform === 'all' ? 'All platforms' : platformName(platform)}</Text><Pressable accessibilityRole="button" accessibilityLabel="Next day" disabled={selectedIndex >= days.length - 1} onPress={() => setSelectedDate(days[selectedIndex + 1]?.date)} style={styles.navButton}><ArrowRight size={18} color={color.indigo}/></Pressable></View>
          <ScrollView contentContainerStyle={styles.dialogBody} showsVerticalScrollIndicator={false}>
            {!selected?.items.length && <Text style={styles.empty}>No marketing content for this day and platform.</Text>}
            {selected?.items.map(item => {
              return <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`Open ${channelName[item.channel]}: ${item.title}`} onPress={() => { setSelectedDate(undefined); onOpen(item.href); }} style={styles.detailRow}>
                <ActivityArtwork key={`${item.id}:${item.thumbnailUrl ?? ''}`} item={item}/>
                <View style={styles.grow}><Text style={styles.detailTitle} numberOfLines={2}>{item.title}</Text>{!!item.excerpt && <Text style={styles.detailExcerpt} numberOfLines={2}>{item.excerpt}</Text>}<Text style={styles.detailMeta}>{platformName(item.platform)} · {channelName[item.channel]}</Text><Text style={styles.detailTime}>{itemTime(item)}</Text><View style={styles.statusRow}><View style={[styles.statusDot, { backgroundColor: published.has(item.status) ? tones.sage.ink : item.status === 'needsApproval' ? tones.sun.ink : color.purple }]}/><Text style={styles.statusText}>{statusName[item.status]}</Text></View></View>
                <ChevronRight size={18} color={color.indigo}/>
              </Pressable>;
            })}
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  </>;
}

const styles = StyleSheet.create({
  section: { gap: 6 }, headingRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 6, paddingHorizontal: 3 },
  heading: { color: color.ink, fontFamily: font.bold, fontSize: 19 }, summary: { color: color.muted, fontFamily: font.medium, fontSize: 10, textAlign: 'right', flexShrink: 1 },
  chartCard: { padding: 8, gap: 4 }, nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  navButton: { width: 40, height: 40, borderRadius: 13, borderWidth: 1, borderColor: color.border, backgroundColor: color.white, alignItems: 'center', justifyContent: 'center' },
  range: { color: color.ink, fontFamily: font.semibold, fontSize: 15 },
  chart: { flexDirection: 'row', justifyContent: 'space-between', minHeight: 97, gap: 2 },
  day: { flex: 1, minWidth: 0, borderRadius: 9, alignItems: 'center', justifyContent: 'flex-end', paddingVertical: 2, gap: 2 },
  selectedDay: { backgroundColor: tones.violet.surface }, weekday: { color: color.muted, fontFamily: font.medium, fontSize: 10 },
  barColumn: { height: 55, width: '100%', alignItems: 'center', justifyContent: 'flex-end' },
  bar: { width: '62%', minWidth: 12, borderRadius: 5, overflow: 'hidden', backgroundColor: color.border, justifyContent: 'flex-end' },
  dayNumber: { color: color.ink, fontFamily: font.semibold, fontSize: 12 }, count: { color: color.muted, fontFamily: font.medium, fontSize: 10 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 7 }, legendItem: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  legendLabel: { color: color.muted, fontFamily: font.medium, fontSize: 9 },
  filters: { flexDirection: 'row', gap: 6 }, filter: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 9, borderRadius: 11, borderWidth: 1, borderColor: color.border, backgroundColor: color.white },
  filterText: { color: color.muted, fontFamily: font.semibold, fontSize: 11 },
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#21152C88' },
  dialog: { backgroundColor: color.white, borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden' },
  grabber: { width: 46, height: 5, borderRadius: 4, backgroundColor: tones.violet.border, alignSelf: 'center', marginTop: 9 },
  dialogHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 18, paddingTop: 13, paddingBottom: 10 }, grow: { flex: 1, minWidth: 0 },
  dialogTitle: { color: color.ink, fontFamily: font.bold, fontSize: 22 }, dialogSubtitle: { color: color.muted, fontFamily: font.medium, fontSize: 13, marginTop: 2 },
  close: { width: 42, height: 42, borderRadius: 15, backgroundColor: tones.violet.surface, alignItems: 'center', justifyContent: 'center' },
  dialogNav: { marginHorizontal: 17, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 5, borderWidth: 1, borderColor: color.border, borderRadius: 15, padding: 4 },
  dialogDay: { color: color.ink, fontFamily: font.semibold, fontSize: 12, textAlign: 'center', flexShrink: 1 },
  dialogBody: { gap: 10, padding: 17, paddingBottom: 24 }, empty: { color: color.muted, fontFamily: font.medium, fontSize: 13, textAlign: 'center', paddingVertical: 24 },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 11, padding: 11, borderWidth: 1, borderColor: color.border, borderRadius: 15, backgroundColor: color.white },
  detailIcon: { width: 72, height: 72, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  thumbnailWrap: { width: 72, height: 72, borderRadius: 12, overflow: 'hidden' },
  detailThumbnail: { width: 72, height: 72, backgroundColor: tones.violet.surface },
  thumbnailBadge: { position: 'absolute', right: 3, bottom: 3, borderRadius: 8, backgroundColor: color.white, padding: 2 },
  detailTitle: { color: color.ink, fontFamily: font.bold, fontSize: 14 }, detailExcerpt: { color: color.ink, fontFamily: font.regular, fontSize: 11, lineHeight: 15, marginTop: 3 },
  detailMeta: { color: color.muted, fontFamily: font.medium, fontSize: 11, marginTop: 3 }, detailTime: { color: color.muted, fontFamily: font.regular, fontSize: 11, marginTop: 3 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 }, statusDot: { width: 8, height: 8, borderRadius: 4 }, statusText: { color: color.ink, fontFamily: font.medium, fontSize: 11 },
});
