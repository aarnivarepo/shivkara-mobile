import { CalendarDays, Check, CheckCircle2, ChevronRight, Clock3, FileCheck2, FileText, ImagePlus, Mail, Megaphone, MessageCircle, PhoneCall, RefreshCw, Search, Star, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { DashboardPlatformIcon } from './dashboard-platforms';
import type { EngageCalendar, EngageCalendarEvent, EngageCall, EngageReview } from './engage-data';
import { completeEngageTask } from './engage-data';
import { Action, Note, Page, useRemote } from './NativeUI';
import { assetUri, errorMessage, type NativeApi } from './native-api';
import { color, font } from './theme';

type Props = { api: NativeApi; openWorkspace: (path: string) => void; onBack: () => void; canEdit?: boolean };
type Post = { id: string; caption: string; hashtags?: string | null; imageUrls?: string[]; platforms?: string[]; scheduledAt?: string | null; status?: string };
type PostResponse = { posts?: Post[]; hasMore?: boolean };
type CallsResponse = { logs?: EngageCall[]; hasMore?: boolean };
type ReviewsResponse = { reviews?: EngageReview[] };
type ApprovalTab = 'all' | 'posts' | 'reviews' | 'calls';
type ReminderTab = 'all' | 'callbacks' | 'appointments' | 'other';
type UpcomingItem = { id: string; channel: 'social' | 'email' | 'messages' | 'seo'; title: string; when: string; status: string; href: string };
type MarketingResponse = { range: { timezone: string }; content?: { items?: UpcomingItem[]; failed?: boolean } };

function when(value?: string | null, timezone?: string) {
  if (!value) return '';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  return date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', ...(timezone ? { timeZone: timezone } : {}) });
}

function words(value: string) { return value.replace(/[_-]/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase()); }

function TinyTab({ title, count, selected, onPress }: { title: string; count?: string; selected: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="tab" accessibilityState={{ selected }} onPress={onPress}
    style={({ pressed }) => [styles.tab, selected && styles.tabSelected, pressed && styles.pressed]}>
    <Text style={[styles.tabText, selected && styles.tabTextSelected]}>{title}{count === undefined ? '' : `  ${count}`}</Text>
  </Pressable>;
}

function OperationRow({ icon, title, detail, meta, onPress }: { icon: React.ReactNode; title: string; detail?: string; meta?: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
    <View style={styles.rowIcon}>{icon}</View>
    <View style={styles.rowBody}><Text numberOfLines={1} style={styles.rowTitle}>{title}</Text>
      {!!detail && <Text numberOfLines={2} style={styles.rowDetail}>{detail}</Text>}
      {!!meta && <Text numberOfLines={1} style={styles.rowMeta}>{meta}</Text>}
    </View>
    <ChevronRight size={17} color={color.muted}/>
  </Pressable>;
}

function CenterDialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return <Modal transparent visible animationType="fade" onRequestClose={onClose}>
    <View style={styles.backdrop} accessibilityViewIsModal>
      <Pressable accessibilityRole="button" accessibilityLabel="Close details" style={StyleSheet.absoluteFill} onPress={onClose}/>
      <View style={styles.dialog}>
        <View style={styles.dialogHeader}><Text accessibilityRole="header" numberOfLines={2} style={styles.dialogTitle}>{title}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Close details" onPress={onClose} style={styles.close}><X size={20} color={color.indigo}/></Pressable></View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.dialogContent}>{children}</ScrollView>
      </View>
    </View>
  </Modal>;
}

export function NativeApprovals({ api, openWorkspace, onBack, canEdit = true }: Props) {
  const posts = useRemote<PostResponse>(api, '/api/posts?status=NEEDS_APPROVAL&pageSize=200');
  const reviews = useRemote<ReviewsResponse>(api, '/api/reviews');
  const calls = useRemote<CallsResponse>(api, '/api/calls/logs?period=last30&limit=100');
  const [tab, setTab] = useState<ApprovalTab>('all');
  const [search, setSearch] = useState('');
  const [selectedPost, setSelectedPost] = useState<Post>();
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const pendingPosts = Array.isArray(posts.data?.posts) ? posts.data.posts : [];
  const pendingReviews = Array.isArray(reviews.data?.reviews) ? reviews.data.reviews.filter(item => !item.reply) : [];
  const pendingCalls = Array.isArray(calls.data?.logs) ? calls.data.logs.filter(item => !item.reviewed) : [];
  const rows = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return {
      posts: pendingPosts.filter(item => !query || `${item.caption} ${item.platforms?.join(' ') ?? ''}`.toLocaleLowerCase().includes(query)),
      reviews: pendingReviews.filter(item => !query || `${item.author} ${item.text}`.toLocaleLowerCase().includes(query)),
      calls: pendingCalls.filter(item => !query || `${item.callerName} ${item.from} ${item.callSummary ?? ''}`.toLocaleLowerCase().includes(query)),
    };
  }, [pendingPosts, pendingReviews, pendingCalls, search]);
  const refresh = () => { posts.refresh(); reviews.refresh(); calls.refresh(); setNotice(''); };
  const total = pendingPosts.length + pendingReviews.length + pendingCalls.length;
  const loading = posts.loading || reviews.loading || calls.loading;
  const errors = [posts.error, reviews.error, calls.error].filter(Boolean);
  async function approvePost() {
    if (!selectedPost || busy) return;
    setBusy(true); setActionError('');
    try {
      await api<unknown>({ path: `/api/posts/${encodeURIComponent(selectedPost.id)}/approve`, method: 'POST' });
      setSelectedPost(undefined);
      setNotice('Post approved.');
      posts.refresh();
    } catch (failure) { setActionError(errorMessage(failure)); }
    finally { setBusy(false); }
  }
  const postCount = `${pendingPosts.length}${posts.data?.hasMore ? '+' : ''}`;
  const callCount = `${pendingCalls.length}${calls.data?.hasMore ? '+' : ''}`;
  const options: { id: ApprovalTab; title: string; count: string }[] = [
    { id: 'all', title: 'All', count: `${total}${posts.data?.hasMore || calls.data?.hasMore ? '+' : ''}` },
    { id: 'posts', title: 'Posts', count: postCount },
    { id: 'reviews', title: 'Reviews', count: String(pendingReviews.length) },
    { id: 'calls', title: 'Calls', count: callCount },
  ];
  return <Page compact title="Approvals" detail="Items waiting for your review" onBack={onBack}
    action={<Pressable accessibilityRole="button" accessibilityLabel="Refresh approvals" onPress={refresh} style={styles.iconAction}><RefreshCw size={18} color={color.indigo}/></Pressable>}>
    <View style={styles.tabs}>{options.map(option => <TinyTab key={option.id} title={option.title} count={option.count} selected={tab === option.id} onPress={() => setTab(option.id)}/>)}</View>
    <View style={styles.search}><Search size={17} color={color.indigo}/><TextInput accessibilityLabel="Search approvals" placeholder="Search approvals" placeholderTextColor={color.muted} value={search} onChangeText={setSearch} style={styles.searchInput}/></View>
    {!!notice && <Text accessibilityRole="alert" style={styles.notice}>{notice}</Text>}
    {loading && <ActivityIndicator color={color.indigo} style={styles.loader}/>}
    {errors.map((problem, index) => <Text key={index} accessibilityRole="alert" style={styles.error}>{problem}</Text>)}
    {(tab === 'all' || tab === 'posts') && rows.posts.length > 0 && <View style={styles.section}>
      <Text style={styles.sectionTitle}>Social posts</Text>
      {rows.posts.map(item => <OperationRow key={item.id} icon={assetUri(item.imageUrls?.[0]) ? <Image source={{ uri: assetUri(item.imageUrls?.[0]) }} style={styles.thumbnail}/> : <FileCheck2 size={19} color={color.indigo}/>}
        title={item.caption?.trim().split('\n')[0] || 'Untitled post'} detail={item.caption?.trim() || 'Review this post before scheduling.'}
        meta={`${item.platforms?.map(words).join(', ') || 'Social post'}${item.scheduledAt ? ` · ${when(item.scheduledAt)}` : ''}`}
        onPress={() => { setActionError(''); setSelectedPost(item); }}/>)}</View>}
    {(tab === 'all' || tab === 'reviews') && rows.reviews.length > 0 && <View style={styles.section}>
      <Text style={styles.sectionTitle}>Reviews awaiting reply</Text>
      {rows.reviews.map(item => <OperationRow key={item.id} icon={<Star size={19} color="#966A16"/>} title={item.author || 'Customer review'} detail={item.text || 'Review needs a reply.'}
        meta={`${item.rating ? `${item.rating}/5 · ` : ''}${words(item.platform || 'Review')} · ${when(item.publishedAt || item.createdAt)}`}
        onPress={() => openWorkspace(`/reputation?review=${encodeURIComponent(item.id)}`)}/>)}</View>}
    {(tab === 'all' || tab === 'calls') && rows.calls.length > 0 && <View style={styles.section}>
      <Text style={styles.sectionTitle}>Recent calls to review</Text>
      {rows.calls.map(item => <OperationRow key={item.id} icon={<PhoneCall size={19} color="#16777D"/>} title={item.callerName || item.from || 'Call'} detail={item.callSummary || item.callConclusion || 'Open the call to review its details.'}
        meta={`${item.urgency && item.urgency !== 'normal' ? `${words(item.urgency)} · ` : ''}${when(item.createdAt)}`}
        onPress={() => openWorkspace(`/calls?call=${encodeURIComponent(item.id)}`)}/>)}</View>}
    {!loading && !errors.length && !rows.posts.length && !rows.reviews.length && !rows.calls.length && <View style={styles.empty}><CheckCircle2 size={25} color="#327963"/><Text style={styles.emptyTitle}>Nothing waiting here</Text><Text style={styles.rowDetail}>New items will appear when they need review.</Text></View>}
    {selectedPost && <CenterDialog title="Review social post" onClose={() => !busy && setSelectedPost(undefined)}>
      {!!assetUri(selectedPost.imageUrls?.[0]) && <Image source={{ uri: assetUri(selectedPost.imageUrls?.[0]) }} style={styles.previewImage} resizeMode="cover"/>}
      <View style={styles.metaRow}>{selectedPost.platforms?.map(platform => <View key={platform} style={styles.platform}><DashboardPlatformIcon provider={platform} size={20}/><Text style={styles.platformText}>{words(platform)}</Text></View>)}</View>
      <Text style={styles.bodyText}>{selectedPost.caption || 'No caption'}</Text>
      {!!selectedPost.hashtags && <Text style={styles.hashtags}>{selectedPost.hashtags}</Text>}
      {!!selectedPost.scheduledAt && <Text style={styles.rowMeta}>Scheduled for {when(selectedPost.scheduledAt)}</Text>}
      {!!actionError && <Note error>{actionError}</Note>}
      <View style={styles.dialogActions}><Action label="Close" onPress={() => setSelectedPost(undefined)} disabled={busy} flex/>
        {canEdit && <Action variant="primary" label="Approve post" icon={<Check size={16} color={color.white}/>} onPress={() => void approvePost()} busy={busy} flex/>}</View>
    </CenterDialog>}
  </Page>;
}

function reminderGroup(item: EngageCalendarEvent): ReminderTab {
  if (item.action === 'callback') return 'callbacks';
  if (item.action === 'appointment') return 'appointments';
  return 'other';
}

export function NativeReminders({ api, openWorkspace, onBack, canEdit = true }: Props) {
  const data = useRemote<EngageCalendar>(api, '/api/marketing-calendar?period=month&scope=all&status=open');
  const [tab, setTab] = useState<ReminderTab>('all');
  const [selected, setSelected] = useState<EngageCalendarEvent>();
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const events = (Array.isArray(data.data?.events) ? data.data.events : []).filter(item => item.status === 'open');
  const rows = tab === 'all' ? events : events.filter(item => reminderGroup(item) === tab);
  const timezone = data.data?.range.timezone;
  const refresh = () => { setNotice(''); data.refresh(); };
  async function complete() {
    if (!selected || busy) return;
    setBusy(true); setActionError('');
    try { await completeEngageTask(api, selected.id); setSelected(undefined); setNotice('Follow-up completed.'); data.refresh(); }
    catch (failure) { setActionError(errorMessage(failure)); }
    finally { setBusy(false); }
  }
  const options: { id: ReminderTab; title: string }[] = [
    { id: 'all', title: 'All' }, { id: 'callbacks', title: 'Callbacks' }, { id: 'appointments', title: 'Appointments' }, { id: 'other', title: 'Other' },
  ];
  return <Page compact title="Reminders" detail="Open follow-ups from calls and conversations" onBack={onBack}
    action={<Pressable accessibilityRole="button" accessibilityLabel="Refresh reminders" onPress={refresh} style={styles.iconAction}><RefreshCw size={18} color={color.indigo}/></Pressable>}>
    <View style={styles.tabs}>{options.map(option => <TinyTab key={option.id} title={option.title} selected={tab === option.id} onPress={() => setTab(option.id)}/>)}</View>
    {!!notice && <Text accessibilityRole="alert" style={styles.notice}>{notice}</Text>}
    {data.loading && <ActivityIndicator color={color.indigo} style={styles.loader}/>}
    {!!data.error && <View style={styles.errorBox}><Note error>{data.error}</Note><Action label="Retry" onPress={refresh}/></View>}
    {rows.map(item => <OperationRow key={item.id}
      icon={item.action === 'callback' ? <PhoneCall size={19} color="#16777D"/> : item.action === 'appointment' ? <Clock3 size={19} color="#6651A6"/> : item.action === 'need_review' ? <FileCheck2 size={19} color={color.indigo}/> : <MessageCircle size={19} color="#A05E24"/>}
      title={item.title} detail={item.description || item.source.summary || undefined}
      meta={`${item.state === 'backlog' ? 'Overdue · ' : ''}${when(item.dueAt, timezone)} · ${item.source.name || words(item.source.kind)}`}
      onPress={() => { setActionError(''); setSelected(item); }}/>) }
    {!data.loading && !data.error && !rows.length && <View style={styles.empty}><CheckCircle2 size={25} color="#327963"/><Text style={styles.emptyTitle}>No open follow-ups</Text><Text style={styles.rowDetail}>Calls and conversations will add reminders here when action is needed.</Text></View>}
    {!!selected && <CenterDialog title={selected.title} onClose={() => !busy && setSelected(undefined)}>
      <View style={styles.sourceHeading}><View style={styles.rowIcon}>{selected.source.kind === 'call' ? <PhoneCall size={19} color="#16777D"/> : <MessageCircle size={19} color={color.indigo}/>}</View>
        <View style={styles.rowBody}><Text style={styles.rowTitle}>{selected.source.name || 'Customer'}</Text><Text style={styles.rowMeta}>{selected.source.kind === 'call' ? 'Call' : words(selected.source.platform || 'Conversation')}</Text></View></View>
      <Text style={styles.rowMeta}>{selected.state === 'backlog' ? 'Overdue' : 'Due'} · {when(selected.dueAt, timezone)}</Text>
      {!!selected.description && <Text style={styles.bodyText}>{selected.description}</Text>}
      {!!selected.source.summary && selected.source.summary !== selected.description && <Text style={styles.bodyText}>{selected.source.summary}</Text>}
      {!!actionError && <Note error>{actionError}</Note>}
      <View style={styles.dialogActions}><Action label={selected.source.kind === 'call' ? 'Open call' : 'Open conversation'} onPress={() => { const path = selected.source.openUrl; setSelected(undefined); openWorkspace(path); }} flex/>
        {canEdit && <Action variant="primary" label="Complete" icon={<Check size={16} color={color.white}/>} onPress={() => void complete()} busy={busy} flex/>}</View>
    </CenterDialog>}
  </Page>;
}

const channels = [
  { id: 'social', title: 'Social posts', path: '/posts', detail: 'Posts and reels', icon: ImagePlus, tint: '#F3EBFC', ink: '#7042A1' },
  { id: 'messages', title: 'Messages', path: '/sms', detail: 'SMS and channels', icon: MessageCircle, tint: '#FCEBF3', ink: '#9B3977' },
  { id: 'email', title: 'Email', path: '/emails', detail: 'Campaigns and newsletters', icon: Mail, tint: '#FFF2E5', ink: '#9A5B28' },
  { id: 'seo', title: 'SEO & blog', path: '/seo', detail: 'Articles and search', icon: FileText, tint: '#E9F5EE', ink: '#397955' },
] as const;

export function NativeMarketingHub({ api, openWorkspace, onBack }: Props) {
  const data = useRemote<MarketingResponse>(api, '/api/marketing-calendar?period=month&status=open&scope=all&includeContent=1');
  const upcoming = Array.isArray(data.data?.content?.items) ? data.data.content.items : [];
  const timezone = data.data?.range?.timezone;
  return <Page compact title="Marketing" detail="Your channels and scheduled content" onBack={onBack}
    action={<Pressable accessibilityRole="button" accessibilityLabel="Refresh marketing" onPress={data.refresh} style={styles.iconAction}><RefreshCw size={18} color={color.indigo}/></Pressable>}>
    <Text style={styles.sectionTitle}>Channels</Text>
    <View style={styles.channelGrid}>{channels.map(channel => <Pressable key={channel.id} accessibilityRole="button" onPress={() => openWorkspace(channel.path)}
      style={({ pressed }) => [styles.channelCard, { backgroundColor: channel.tint }, pressed && styles.pressed]}>
      <View style={[styles.channelIcon, { backgroundColor: color.white }]}><channel.icon size={19} color={channel.ink}/></View>
      <Text style={styles.channelTitle}>{channel.title}</Text><Text style={styles.channelDetail}>{channel.detail}</Text>
    </Pressable>)}</View>
    <View style={styles.quickRow}>
      <Pressable accessibilityRole="button" onPress={() => openWorkspace('/marketing-calendar')} style={styles.quickCard}>
        <CalendarDays size={18} color={color.indigo}/><Text style={styles.quickText}>Calendar</Text><ChevronRight size={15} color={color.muted}/>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => openWorkspace('/ads')} style={styles.quickCard}>
        <Megaphone size={18} color={color.indigo}/><Text style={styles.quickText}>Ads</Text><ChevronRight size={15} color={color.muted}/>
      </Pressable>
    </View>
    <Text style={styles.sectionTitle}>Coming up this month</Text>
    {data.loading && <ActivityIndicator color={color.indigo} style={styles.loader}/>}
    {!!data.error && <View style={styles.errorBox}><Note error>{data.error}</Note><Action label="Retry" onPress={data.refresh}/></View>}
    {data.data?.content?.failed && <Text style={styles.error}>Some scheduled content could not load. Refresh to try again.</Text>}
    {upcoming.map(item => <OperationRow key={`${item.channel}:${item.id}`}
      icon={item.channel === 'social' ? <ImagePlus size={19} color="#7042A1"/> : item.channel === 'email' ? <Mail size={19} color="#9A5B28"/> : item.channel === 'messages' ? <MessageCircle size={19} color="#9B3977"/> : <FileText size={19} color="#397955"/>}
      title={item.title} detail={`${words(item.channel)} · ${when(item.when, timezone)}`} meta={item.status}
      onPress={() => openWorkspace(item.href)}/>) }
    {!data.loading && !data.error && !data.data?.content?.failed && !upcoming.length && <View style={styles.empty}>
      <CalendarDays size={23} color={color.indigo}/><Text style={styles.emptyTitle}>Nothing scheduled this month</Text>
      <Text style={styles.rowDetail}>Open a channel to create or plan content.</Text></View>}
  </Page>;
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', gap: 5, flexWrap: 'wrap', marginTop: 2 },
  tab: { minHeight: 34, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: color.border, borderRadius: 999, backgroundColor: color.white, justifyContent: 'center' },
  tabSelected: { backgroundColor: color.indigo, borderColor: color.indigo },
  tabText: { color: color.indigo, fontFamily: font.semibold, fontSize: 12 },
  tabTextSelected: { color: color.white },
  iconAction: { width: 38, height: 38, borderRadius: 12, backgroundColor: color.lavender, borderWidth: 1, borderColor: color.border, alignItems: 'center', justifyContent: 'center' },
  search: { minHeight: 39, borderRadius: 12, borderWidth: 1, borderColor: color.border, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, gap: 7 },
  searchInput: { flex: 1, paddingVertical: 6, fontFamily: font.regular, fontSize: 14, color: color.ink },
  section: { gap: 5, marginTop: 5 },
  sectionTitle: { color: color.ink, fontFamily: font.bold, fontSize: 15, marginBottom: 3 },
  row: { minHeight: 68, padding: 10, borderRadius: 14, borderWidth: 1, borderColor: color.border, backgroundColor: color.white, flexDirection: 'row', alignItems: 'center', gap: 9 },
  rowIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: color.lavender, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  thumbnail: { width: 34, height: 34, borderRadius: 8 },
  rowBody: { flex: 1, minWidth: 0, gap: 2 },
  rowTitle: { color: color.ink, fontFamily: font.semibold, fontSize: 13 },
  rowDetail: { color: color.muted, fontFamily: font.regular, fontSize: 12, lineHeight: 16 },
  rowMeta: { color: color.indigo, fontFamily: font.medium, fontSize: 11, lineHeight: 15 },
  empty: { paddingVertical: 28, paddingHorizontal: 20, alignItems: 'center', gap: 6, borderRadius: 16, backgroundColor: color.lavender },
  emptyTitle: { color: color.ink, fontFamily: font.bold, fontSize: 15 },
  loader: { marginVertical: 15 },
  error: { color: color.danger, fontFamily: font.medium, fontSize: 12 },
  errorBox: { gap: 8, padding: 12, borderRadius: 14, backgroundColor: color.pink },
  notice: { color: '#327963', fontFamily: font.semibold, fontSize: 12 },
  pressed: { opacity: .7 },
  backdrop: { flex: 1, backgroundColor: color.scrim, justifyContent: 'center', padding: 17 },
  dialog: { width: '100%', maxWidth: 460, maxHeight: '82%', alignSelf: 'center', backgroundColor: color.white, borderRadius: 22, overflow: 'hidden' },
  dialogHeader: { minHeight: 58, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 15, paddingVertical: 10, backgroundColor: color.lavender, gap: 10 },
  dialogTitle: { flex: 1, minWidth: 0, color: color.ink, fontFamily: font.bold, fontSize: 17 },
  close: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: color.white },
  dialogContent: { padding: 15, gap: 12 },
  previewImage: { width: '100%', height: 190, borderRadius: 14, backgroundColor: color.lavender },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  platform: { borderRadius: 999, borderWidth: 1, borderColor: color.border, paddingHorizontal: 8, paddingVertical: 5, flexDirection: 'row', alignItems: 'center', gap: 5 },
  platformText: { color: color.ink, fontFamily: font.medium, fontSize: 11 },
  bodyText: { color: color.ink, fontFamily: font.regular, fontSize: 13, lineHeight: 19 },
  hashtags: { color: color.indigo, fontFamily: font.medium, fontSize: 12 },
  dialogActions: { flexDirection: 'row', gap: 8 },
  sourceHeading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  channelGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  channelCard: { width: '48%', flexGrow: 1, minHeight: 105, padding: 11, borderRadius: 15, gap: 5 },
  channelIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  channelTitle: { color: color.ink, fontFamily: font.bold, fontSize: 13 },
  channelDetail: { color: color.muted, fontFamily: font.regular, fontSize: 11 },
  quickRow: { flexDirection: 'row', gap: 8 },
  quickCard: { flex: 1, minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 9, borderRadius: 12, borderWidth: 1, borderColor: color.border },
  quickText: { flex: 1, color: color.ink, fontFamily: font.semibold, fontSize: 12 },
});
