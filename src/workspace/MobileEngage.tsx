import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { CalendarDays, ChevronLeft, ChevronRight, ListChecks, MessageCircle, PhoneCall, RefreshCw, Search, Star, X } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { DashboardPlatformIcon } from './dashboard-platforms';
import {
  completeEngageTask, loadEngageCalendar, loadEngageCall, loadEngageCalls, loadEngageInbox, loadEngageReviews, loadEngageTask, loadEngageThread,
  markEngageCallReviewed, markEngageRead, postEngageReviewReply, saveEngageReviewReply, sendEngageReply,
  type EngageCalendar, type EngageCalendarEvent, type EngageCall, type EngageConversation, type EngageReview,
} from './engage-data';
import { assetUri, errorMessage, type NativeApi } from './native-api';
import { color, font } from './theme';

export type EngageSection = 'calendar' | 'calls' | 'inbox' | 'reviews';
type Detail = { kind: 'task'; item: EngageCalendarEvent } | { kind: 'call'; item: EngageCall } | { kind: 'inbox'; item: EngageConversation } | { kind: 'review'; item: EngageReview };
type Errors = Partial<Record<EngageSection, string>>;

function dayKey(value: Date | string, timezone?: string): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  if (!Number.isFinite(date.getTime())) return '';
  if (timezone) {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
    const part = (type: string) => parts.find(item => item.type === type)?.value ?? '';
    return `${part('year')}-${part('month')}-${part('day')}`;
  }
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function addDays(key: string, days: number): string {
  const date = new Date(`${key}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function dateForKey(key: string): Date { return new Date(`${key}T12:00:00Z`); }
function prettyDate(key: string, options: Intl.DateTimeFormatOptions): string { return dateForKey(key).toLocaleDateString('en-US', { ...options, timeZone: 'UTC' }); }
function dateTime(value: string, timezone?: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  return date.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', ...(timezone ? { timeZone: timezone } : {}) });
}
function timeOnly(value: string, timezone?: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', ...(timezone ? { timeZone: timezone } : {}) });
}
function label(value: string): string { return value.replace(/[_-]/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase()); }
function initials(name: string): string { return name.split(/\s+/).filter(Boolean).slice(0, 2).map(word => word[0]?.toUpperCase()).join('') || '?'; }
function validDateKey(value?: string): string | undefined {
  if (!value || !/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(value)) return undefined;
  const parsed = dateForKey(value);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value ? value : undefined;
}
function emptyCall(id: string, callerName = 'Call', from = '', callSummary: string | null = null): EngageCall {
  return { id, callerName, from, callSummary, to: '', createdAt: '', duration: null, status: '', urgency: '', callConclusion: null, transcript: null, recordingUrl: null, reviewed: false, handledBy: null, processingStatus: '', aiExtracted: {}, preferredTimes: [], followUps: [] };
}
function emptyConversation(id: string, name = 'Conversation', preview = '', source = '', phone: string | null = null, email: string | null = null): EngageConversation {
  return { id, name, preview, source, phone, email, lastActivity: '', status: '', unread: false, profilePhotoUrl: null, smsConsent: false, emailConsent: false, aiSummary: null, actionTaken: null, reviewStatus: null, followUps: [], messages: [] };
}

const tabs = [
  { id: 'calendar', title: 'Calendar', icon: CalendarDays },
  { id: 'calls', title: 'Calls', icon: PhoneCall },
  { id: 'inbox', title: 'Inbox', icon: MessageCircle },
  { id: 'reviews', title: 'Reviews', icon: Star },
] as const;

function PersonIcon({ name, photo, kind }: { name: string; photo?: string | null; kind?: 'call' | 'review' }) {
  const uri = assetUri(photo);
  if (uri) return <Image source={{ uri }} style={styles.avatar} accessible={false}/>;
  return <View style={[styles.avatar, kind === 'call' && styles.callAvatar, kind === 'review' && styles.reviewAvatar]} accessible={false}>
    {kind === 'call' ? <PhoneCall size={18} color={color.indigo}/> : kind === 'review' ? <Star size={18} color="#9A690C"/> : <Text style={styles.initials}>{initials(name)}</Text>}
  </View>;
}

function SmallButton({ title, onPress, primary, disabled }: { title: string; onPress: () => void; primary?: boolean; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={title} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.smallButton, primary && styles.smallPrimary, (pressed || disabled) && styles.dim]}>
    <Text style={[styles.smallButtonText, primary && styles.smallPrimaryText]}>{title}</Text>
  </Pressable>;
}

function CallRecording({ uri }: { uri: string }) {
  const player = useAudioPlayer(uri);
  const status = useAudioPlayerStatus(player);
  return <SmallButton title={status.playing ? 'Pause recording' : 'Play recording'} onPress={() => status.playing ? player.pause() : player.play()}/>;
}

export function MobileEngage({ api, initialSection = 'calendar', initialId, initialDate, canEdit = false }: {
  api: NativeApi; initialSection?: EngageSection; initialId?: string; initialDate?: string; canEdit?: boolean;
}) {
  const { height } = useWindowDimensions();
  const [section, setSection] = useState<EngageSection>(initialSection);
  const [selectedDay, setSelectedDay] = useState(() => validDateKey(initialDate) ?? dayKey(new Date()));
  const [revision, setRevision] = useState(0);
  const [calendar, setCalendar] = useState<EngageCalendar>();
  const [loadedCalendarMonth, setLoadedCalendarMonth] = useState<string>();
  const [taskLookupError, setTaskLookupError] = useState('');
  const [calls, setCalls] = useState<EngageCall[]>([]);
  const [inbox, setInbox] = useState<EngageConversation[]>([]);
  const [inboxHasMore, setInboxHasMore] = useState(false);
  const [loadingMoreInbox, setLoadingMoreInbox] = useState(false);
  const [reviews, setReviews] = useState<EngageReview[]>([]);
  const [loading, setLoading] = useState<Partial<Record<EngageSection, boolean>>>({ calendar: true, calls: true, inbox: true, reviews: true });
  const [errors, setErrors] = useState<Errors>({});
  const [search, setSearch] = useState('');
  const [attentionDialog, setAttentionDialog] = useState<'callbacks' | 'replies' | 'tasks'>();
  const [detail, setDetail] = useState<Detail>();
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const detailSequence = useRef(0);
  const focusApplied = useRef(false);
  const taskLookupStarted = useRef(false);
  const taskLookupSequence = useRef(0);
  const alive = useRef(true);
  const month = selectedDay.slice(0, 7);
  const timezone = calendar?.range.timezone || undefined;
  const refresh = useCallback(() => {
    if (!focusApplied.current) taskLookupStarted.current = false;
    taskLookupSequence.current += 1;
    setTaskLookupError('');
    setRevision(value => value + 1);
  }, []);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; taskLookupSequence.current += 1; };
  }, []);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    let active = true;
    setLoading(previous => ({ ...previous, calendar: true }));
    setErrors(previous => ({ ...previous, calendar: undefined }));
    void loadEngageCalendar(api, month).then(value => { if (active) { setCalendar(value); setLoadedCalendarMonth(month); } })
      .catch(failure => { if (active) setErrors(previous => ({ ...previous, calendar: errorMessage(failure) })); })
      .finally(() => { if (active) setLoading(previous => ({ ...previous, calendar: false })); });
    return () => { active = false; };
  }, [api, month, revision]);

  useEffect(() => {
    let active = true;
    const sources: { section: EngageSection; run: () => Promise<unknown[]>; save: (items: never[]) => void }[] = [
      { section: 'calls', run: () => loadEngageCalls(api), save: items => setCalls(items as EngageCall[]) },
      { section: 'inbox', run: () => loadEngageInbox(api), save: items => { setInbox(items as EngageConversation[]); setInboxHasMore(items.length === 25); } },
      { section: 'reviews', run: () => loadEngageReviews(api), save: items => setReviews(items as EngageReview[]) },
    ];
    for (const source of sources) {
      setLoading(previous => ({ ...previous, [source.section]: true }));
      setErrors(previous => ({ ...previous, [source.section]: undefined }));
      void source.run().then(items => { if (active) source.save(items as never[]); })
        .catch(failure => { if (active) setErrors(previous => ({ ...previous, [source.section]: errorMessage(failure) })); })
        .finally(() => { if (active) setLoading(previous => ({ ...previous, [source.section]: false })); });
    }
    return () => { active = false; };
  }, [api, revision]);

  const openDetail = useCallback(async (next: Detail) => {
    const sequence = ++detailSequence.current;
    setDetail(next);
    setDetailError('');
    setNotice('');
    setReply(next.kind === 'review' ? next.item.reply ?? '' : '');
    if (next.kind === 'task' || next.kind === 'review') return;
    setDetailLoading(true);
    try {
      const item = next.kind === 'call' ? await loadEngageCall(api, next.item.id) : await loadEngageThread(api, next.item.id);
      if (sequence !== detailSequence.current) return;
      if (item) setDetail(next.kind === 'call' ? { kind: 'call', item: item as EngageCall } : { kind: 'inbox', item: item as EngageConversation });
      if (next.kind === 'inbox' && next.item.unread && canEdit) {
        await markEngageRead(api, next.item.id);
        if (sequence === detailSequence.current) setInbox(previous => previous.map(row => row.id === next.item.id ? { ...row, unread: false } : row));
      }
    } catch (failure) {
      if (sequence === detailSequence.current) setDetailError(errorMessage(failure));
    } finally {
      if (sequence === detailSequence.current) setDetailLoading(false);
    }
  }, [api, canEdit]);

  useEffect(() => {
    if (!initialId || focusApplied.current) return;
    if (initialSection === 'calls') { focusApplied.current = true; void openDetail({ kind: 'call', item: calls.find(item => item.id === initialId) ?? emptyCall(initialId) }); }
    if (initialSection === 'inbox') { focusApplied.current = true; void openDetail({ kind: 'inbox', item: inbox.find(item => item.id === initialId) ?? emptyConversation(initialId) }); }
    if (initialSection === 'reviews') {
      const found = reviews.find(item => item.id === initialId);
      if (found) { focusApplied.current = true; void openDetail({ kind: 'review', item: found }); }
    }
  }, [initialId, initialSection, calls, inbox, reviews, openDetail]);

  useEffect(() => {
    if (initialSection !== 'calendar' || !initialId || focusApplied.current || loadedCalendarMonth !== month || loading.calendar || !calendar) return;
    const found = calendar.events.find(item => item.id === initialId);
    if (found) {
      focusApplied.current = true;
      setSelectedDay(previous => dayKey(found.dueAt, calendar.range.timezone) || previous);
      void openDetail({ kind: 'task', item: found });
      return;
    }
    if (taskLookupStarted.current) return;
    taskLookupStarted.current = true;
    const sequence = ++taskLookupSequence.current;
    void loadEngageTask(api, initialId).then(task => {
      if (!alive.current || sequence !== taskLookupSequence.current) return;
      if (!task) { setTaskLookupError('This marketing task could not be found.'); return; }
      focusApplied.current = true;
      setSelectedDay(previous => dayKey(task.dueAt, calendar.range.timezone) || previous);
      void openDetail({ kind: 'task', item: task });
    }).catch(failure => { if (alive.current && sequence === taskLookupSequence.current) setTaskLookupError(errorMessage(failure)); });
  }, [api, calendar, initialId, initialSection, loadedCalendarMonth, loading.calendar, month, openDetail]);

  const closeDetail = () => { detailSequence.current += 1; setDetail(undefined); setDetailLoading(false); setDetailError(''); setNotice(''); };
  const runAction = async (work: () => Promise<void>) => {
    if (busy) return;
    setBusy(true); setDetailError(''); setNotice('');
    try { await work(); refresh(); }
    catch (failure) { setDetailError(errorMessage(failure)); }
    finally { setBusy(false); }
  };

  const weekStart = addDays(selectedDay, -((dateForKey(selectedDay).getUTCDay() + 6) % 7));
  const days = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
  const openEvents = calendar?.events.filter(item => item.status === 'open') ?? [];
  const callbackTasks = openEvents.filter(item => item.action === 'callback');
  const unreadConversations = inbox.filter(item => item.unread);
  const actionTasks = openEvents.filter(item => ['need_review', 'need_info', 'inquiry'].includes(item.action));
  const callbackCount = callbackTasks.length;
  const repliesCount = unreadConversations.length;
  const taskCount = actionTasks.length;
  const calendarRows = (calendar?.events ?? []).filter(item => {
    const date = dayKey(item.dueAt, timezone);
    if (date < selectedDay || date > addDays(weekStart, 6)) return false;
    return true;
  }).slice(0, 12);
  const query = search.trim().toLowerCase();
  const callRows = useMemo(() => calls.filter(item => !query || `${item.callerName} ${item.from} ${item.callSummary ?? ''}`.toLowerCase().includes(query)), [calls, query]);
  const inboxRows = useMemo(() => inbox.filter(item => !query || `${item.name} ${item.preview} ${item.phone ?? ''}`.toLowerCase().includes(query)), [inbox, query]);
  const reviewRows = useMemo(() => reviews.filter(item => !query || `${item.author} ${item.text}`.toLowerCase().includes(query)), [reviews, query]);

  const openTaskSource = async (task: EngageCalendarEvent) => {
    if (task.source.kind === 'call') {
      const found = calls.find(item => item.id === task.source.id);
      await openDetail({ kind: 'call', item: found ?? emptyCall(task.source.id, task.source.name, task.source.phone ?? '', task.source.summary) });
    } else {
      const found = inbox.find(item => item.id === task.source.id);
      await openDetail({ kind: 'inbox', item: found ?? emptyConversation(task.source.id, task.source.name, task.source.summary, task.source.platform, task.source.phone, task.source.email) });
    }
  };

  const availableChannel = detail?.kind === 'inbox' ? (() => {
    const latest = [...detail.item.messages].reverse().find(item => ['sms', 'email', 'facebook', 'instagram'].includes(item.channel.toLowerCase()));
    const candidate = latest?.channel.toLowerCase() || detail.item.source.toLowerCase();
    if (candidate === 'sms' && detail.item.smsConsent) return 'sms';
    if (candidate === 'email' && detail.item.emailConsent) return 'email';
    if (candidate === 'facebook' || candidate === 'instagram') return candidate;
    if (detail.item.smsConsent) return 'sms';
    if (detail.item.emailConsent) return 'email';
    return null;
  })() : null;

  return <View style={styles.screen}>
    <View style={styles.heading}>
      <View style={styles.headingCopy}><Text accessibilityRole="header" style={styles.title}>Engage</Text><Text style={styles.subtitle}>Calls, conversations & reviews</Text></View>
      <Pressable accessibilityRole="button" accessibilityLabel="Refresh Engage" onPress={refresh} style={styles.refresh}><RefreshCw size={18} color={color.indigo}/></Pressable>
    </View>
    <View accessibilityRole="tablist" style={styles.tabs}>{tabs.map(({ id, title, icon: Icon }) => <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: section === id }} onPress={() => { setSection(id); setSearch(''); }} style={[styles.tab, section === id && styles.tabActive]}>
      <Icon size={16} color={section === id ? color.white : color.indigo}/><Text style={[styles.tabText, section === id && styles.tabTextActive]}>{title}</Text>
    </Pressable>)}</View>
    <ScrollView style={styles.scroll} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
      {section === 'calendar' && <>
        {!!taskLookupError && <View style={styles.empty}><Text accessibilityRole="alert" style={styles.errorText}>{taskLookupError}</Text><SmallButton title="Try again" onPress={refresh}/></View>}
        <View style={styles.weekHeading}>
          <Pressable accessibilityRole="button" accessibilityLabel="Previous week" onPress={() => setSelectedDay(addDays(selectedDay, -7))} style={styles.weekArrow}><ChevronLeft size={19} color={color.indigo}/></Pressable>
          <Text style={styles.weekTitle}>{prettyDate(weekStart, { month: 'short', day: 'numeric' })} – {prettyDate(addDays(weekStart, 6), { month: 'short', day: 'numeric', year: 'numeric' })}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Next week" onPress={() => setSelectedDay(addDays(selectedDay, 7))} style={styles.weekArrow}><ChevronRight size={19} color={color.indigo}/></Pressable>
        </View>
        <View style={styles.days}>{days.map(key => {
          const selected = key === selectedDay;
          const hasEvents = calendar?.events.some(event => dayKey(event.dueAt, timezone) === key);
          return <Pressable key={key} accessibilityRole="button" accessibilityLabel={prettyDate(key, { weekday: 'long', month: 'long', day: 'numeric' })} accessibilityState={{ selected }} onPress={() => setSelectedDay(key)} style={[styles.day, selected && styles.dayActive]}>
            <Text style={[styles.dayName, selected && styles.dayTextActive]}>{prettyDate(key, { weekday: 'short' })}</Text><Text style={[styles.dayNumber, selected && styles.dayTextActive]}>{Number(key.slice(-2))}</Text>
            <View style={[styles.dayDot, !hasEvents && styles.dayDotHidden, selected && styles.dayDotActive]}/>
          </Pressable>;
        })}</View>
        <Text style={styles.sectionTitle}>Needs attention</Text>
        <View style={styles.attentionRow}>
          {([['callbacks', callbackCount, 'Callbacks', styles.attentionPink], ['replies', repliesCount, 'Replies', styles.attentionPurple], ['tasks', taskCount, 'Action needed', styles.attentionMint]] as const).map(([kind, count, title, style]) => {
            const Icon = kind === 'callbacks' ? PhoneCall : kind === 'replies' ? MessageCircle : ListChecks;
            return <Pressable key={kind} accessibilityRole="button" accessibilityLabel={`${count} ${title}`} onPress={() => setAttentionDialog(kind)} style={[styles.attentionTile, style]}>
              <View style={styles.attentionTop}><Text style={styles.attentionNumber}>{count}</Text><Icon size={15} color={color.indigo}/></View>
              <Text style={styles.attentionLabel}>{title}</Text><ChevronRight size={15} color={color.indigo}/>
            </Pressable>;
          })}
        </View>
        <View style={styles.sectionHeading}><Text style={styles.sectionTitle}>Today & upcoming</Text><Text style={styles.sectionMeta}>{prettyDate(selectedDay, { month: 'short', day: 'numeric' })}</Text></View>
        {loading.calendar && !calendar ? <ActivityIndicator color={color.indigo} style={styles.loading}/> : errors.calendar ? <View style={styles.empty}><Text style={styles.errorText}>{errors.calendar}</Text><SmallButton title="Try again" onPress={refresh}/></View> : calendarRows.length ? calendarRows.map(item => <Pressable key={item.id} accessibilityRole="button" onPress={() => void openDetail({ kind: 'task', item })} style={styles.row}>
          <DashboardPlatformIcon provider={item.source.kind === 'call' ? 'phone' : item.source.platform || 'sms'} size={32}/>
          <View style={styles.rowCopy}><Text numberOfLines={1} style={styles.rowTitle}>{item.title}</Text><Text numberOfLines={1} style={styles.rowSubtitle}>{item.source.name} · {dateTime(item.dueAt, timezone)}</Text></View>
          <Text style={[styles.status, item.status === 'completed' && styles.statusDone]}>{item.status === 'completed' ? 'Done' : label(item.state || item.status)}</Text><ChevronRight size={17} color={color.muted}/>
        </Pressable>) : <View style={styles.empty}><CalendarDays size={23} color={color.indigo}/><Text style={styles.emptyText}>No activity in this week</Text></View>}
      </>}
      {section !== 'calendar' && <>
        <View style={styles.search}><Search size={17} color={color.indigo}/><TextInput accessibilityLabel={`Search ${section}`} value={search} onChangeText={setSearch} placeholder={`Search ${section}`} placeholderTextColor={color.muted} style={styles.searchInput}/></View>
        <View style={styles.sectionHeading}><Text style={styles.sectionTitle}>{section === 'inbox' ? 'Unified inbox' : label(section)}</Text><Text style={styles.sectionMeta}>{section === 'calls' ? callRows.length : section === 'inbox' ? inboxRows.length : reviewRows.length}</Text></View>
        {loading[section] && !(section === 'calls' ? calls : section === 'inbox' ? inbox : reviews).length ? <ActivityIndicator color={color.indigo} style={styles.loading}/> : errors[section] ? <View style={styles.empty}><Text style={styles.errorText}>{errors[section]}</Text><SmallButton title="Try again" onPress={refresh}/></View> : null}
        {section === 'calls' && callRows.map(item => <Pressable key={item.id} accessibilityRole="button" onPress={() => void openDetail({ kind: 'call', item })} style={styles.row}>
          <PersonIcon name={item.callerName} kind="call"/><View style={styles.rowCopy}><Text numberOfLines={1} style={styles.rowTitle}>{item.callerName}</Text><Text numberOfLines={2} style={styles.rowSubtitle}>{item.callSummary || item.from || label(item.status)}</Text></View>
          <View style={styles.rowEnd}><Text style={styles.rowTime}>{dateTime(item.createdAt)}</Text>{!item.reviewed && <View style={styles.unreadDot}/>}</View><ChevronRight size={17} color={color.muted}/>
        </Pressable>)}
        {section === 'inbox' && inboxRows.map(item => <Pressable key={item.id} accessibilityRole="button" onPress={() => void openDetail({ kind: 'inbox', item })} style={styles.row}>
          <PersonIcon name={item.name} photo={item.profilePhotoUrl}/><View style={styles.rowCopy}><Text numberOfLines={1} style={styles.rowTitle}>{item.name}</Text><Text numberOfLines={2} style={styles.rowSubtitle}>{item.preview || 'Open conversation'}</Text></View>
          <View style={styles.rowEnd}><DashboardPlatformIcon provider={item.source || 'sms'} size={22}/>{item.unread && <View style={styles.unreadDot}/>}</View><ChevronRight size={17} color={color.muted}/>
        </Pressable>)}
        {section === 'reviews' && reviewRows.map(item => <Pressable key={item.id} accessibilityRole="button" onPress={() => void openDetail({ kind: 'review', item })} style={styles.row}>
          <PersonIcon name={item.author} kind="review"/><View style={styles.rowCopy}><Text numberOfLines={1} style={styles.rowTitle}>{item.author} <Text style={styles.rating}>★ {item.rating}</Text></Text><Text numberOfLines={2} style={styles.rowSubtitle}>{item.text || 'No review text'}</Text></View>
          <View style={styles.rowEnd}><Text style={styles.rowTime}>{dateTime(item.publishedAt || item.createdAt)}</Text>{!item.reply && <View style={styles.unreadDot}/>}</View><ChevronRight size={17} color={color.muted}/>
        </Pressable>)}
        {section === 'inbox' && inboxHasMore && !search.trim() && <SmallButton title={loadingMoreInbox ? 'Loading…' : 'Load more conversations'} disabled={loadingMoreInbox} onPress={() => {
          if (loadingMoreInbox) return;
          setLoadingMoreInbox(true);
          void loadEngageInbox(api, inbox.length).then(items => {
            setInbox(previous => {
              const seen = new Set(previous.map(item => item.id));
              return [...previous, ...items.filter(item => !seen.has(item.id))];
            });
            setInboxHasMore(items.length === 25);
          }).catch(failure => setErrors(previous => ({ ...previous, inbox: errorMessage(failure) })))
            .finally(() => setLoadingMoreInbox(false));
        }}/>} 
        {!loading[section] && !errors[section] && !(section === 'calls' ? callRows : section === 'inbox' ? inboxRows : reviewRows).length && <View style={styles.empty}><Text style={styles.emptyText}>{search ? 'No matching items' : `No ${section} yet`}</Text></View>}
      </>}
    </ScrollView>
    <Modal transparent visible={!!attentionDialog} animationType="fade" onRequestClose={() => setAttentionDialog(undefined)}>
      <View style={styles.modalRoot}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close attention list" onPress={() => setAttentionDialog(undefined)} style={StyleSheet.absoluteFill}/>
        <View style={[styles.dialog, { maxHeight: height * .72 }]}>
          <View style={styles.dialogHeader}><View style={styles.dialogHeaderCopy}><Text style={styles.dialogKicker}>NEEDS ATTENTION</Text>
            <Text accessibilityRole="header" style={styles.dialogTitle}>{attentionDialog === 'callbacks' ? 'Callbacks' : attentionDialog === 'replies' ? 'Replies' : 'Action needed'}</Text>
          </View><Pressable accessibilityRole="button" accessibilityLabel="Close attention list" onPress={() => setAttentionDialog(undefined)} style={styles.close}><X size={20} color={color.ink}/></Pressable></View>
          <ScrollView style={styles.dialogScroll} contentContainerStyle={styles.dialogBody}>
            {attentionDialog === 'callbacks' && callbackTasks.map(item => <Pressable key={item.id} accessibilityRole="button" onPress={() => { setAttentionDialog(undefined); void openDetail({ kind: 'task', item }); }} style={styles.row}>
              <DashboardPlatformIcon provider="phone" size={30}/><View style={styles.rowCopy}><Text numberOfLines={1} style={styles.rowTitle}>{item.title}</Text><Text style={styles.rowSubtitle}>{item.source.name} · {dateTime(item.dueAt, timezone)}</Text></View><ChevronRight size={17} color={color.muted}/>
            </Pressable>)}
            {attentionDialog === 'replies' && unreadConversations.map(item => <Pressable key={item.id} accessibilityRole="button" onPress={() => { setAttentionDialog(undefined); void openDetail({ kind: 'inbox', item }); }} style={styles.row}>
              <PersonIcon name={item.name} photo={item.profilePhotoUrl}/><View style={styles.rowCopy}><Text numberOfLines={1} style={styles.rowTitle}>{item.name}</Text><Text numberOfLines={2} style={styles.rowSubtitle}>{item.preview}</Text></View><ChevronRight size={17} color={color.muted}/>
            </Pressable>)}
            {attentionDialog === 'tasks' && actionTasks.map(item => <Pressable key={item.id} accessibilityRole="button" onPress={() => { setAttentionDialog(undefined); void openDetail({ kind: 'task', item }); }} style={styles.row}>
              <DashboardPlatformIcon provider={item.source.kind === 'call' ? 'phone' : item.source.platform || 'sms'} size={30}/><View style={styles.rowCopy}><Text numberOfLines={1} style={styles.rowTitle}>{item.title}</Text><Text style={styles.rowSubtitle}>{item.source.name} · {dateTime(item.dueAt, timezone)}</Text></View><ChevronRight size={17} color={color.muted}/>
            </Pressable>)}
            {((attentionDialog === 'callbacks' && !callbackTasks.length) || (attentionDialog === 'replies' && !unreadConversations.length) || (attentionDialog === 'tasks' && !actionTasks.length)) && <Text style={styles.emptyText}>No matching items need attention.</Text>}
          </ScrollView>
        </View>
      </View>
    </Modal>
    <Modal transparent visible={!!detail} animationType="fade" onRequestClose={closeDetail}>
      <KeyboardAvoidingView style={styles.modalRoot} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close details" onPress={closeDetail} style={StyleSheet.absoluteFill}/>
        {detail && <View style={[styles.dialog, { maxHeight: height * .8 }]}>
          <View style={styles.dialogHeader}><View style={styles.dialogHeaderCopy}>
            <Text style={styles.dialogKicker}>{detail.kind === 'task' ? 'MARKETING TASK' : detail.kind === 'call' ? 'CALL DETAIL' : detail.kind === 'inbox' ? 'CONVERSATION' : 'REVIEW'}</Text>
            <Text numberOfLines={2} accessibilityRole="header" style={styles.dialogTitle}>{detail.kind === 'task' ? detail.item.title : detail.kind === 'call' ? detail.item.callerName : detail.kind === 'inbox' ? detail.item.name : detail.item.author}</Text>
          </View><Pressable accessibilityRole="button" accessibilityLabel="Close details" onPress={closeDetail} style={styles.close}><X size={20} color={color.ink}/></Pressable></View>
          <ScrollView style={styles.dialogScroll} contentContainerStyle={styles.dialogBody} keyboardShouldPersistTaps="handled">
            {detailLoading && <ActivityIndicator color={color.indigo} style={styles.loading}/>}
            {detailError ? <Text accessibilityRole="alert" style={styles.errorText}>{detailError}</Text> : null}
            {notice ? <Text accessibilityRole="alert" style={styles.notice}>{notice}</Text> : null}
            {detail.kind === 'task' && <>
              <View style={styles.detailBadgeRow}><DashboardPlatformIcon provider={detail.item.source.kind === 'call' ? 'phone' : detail.item.source.platform || 'sms'} size={30}/><Text style={styles.detailMeta}>{detail.item.source.name} · {label(detail.item.action)}</Text></View>
              <Text style={styles.detailMeta}>{dateTime(detail.item.dueAt, timezone)} · {label(detail.item.state || detail.item.status)}</Text>
              {detail.item.description ? <Text style={styles.detailText}>{detail.item.description}</Text> : null}
              {detail.item.source.summary ? <View style={styles.summaryBox}><Text style={styles.summaryLabel}>SOURCE SUMMARY</Text><Text style={styles.detailText}>{detail.item.source.summary}</Text></View> : null}
              <SmallButton title={detail.item.source.kind === 'call' ? 'Open call details' : 'Open conversation'} primary onPress={() => void openTaskSource(detail.item)}/>
              {canEdit && detail.item.status === 'open' && <SmallButton title={busy ? 'Updating…' : 'Mark task complete'} disabled={busy} onPress={() => void runAction(async () => {
                await completeEngageTask(api, detail.item.id);
                setDetail({ kind: 'task', item: { ...detail.item, status: 'completed', state: 'completed' } });
                setNotice('Task completed.');
              })}/>}
            </>}
            {detail.kind === 'call' && <>
              <View style={styles.detailBadgeRow}><PersonIcon name={detail.item.callerName} kind="call"/><View style={styles.rowCopy}><Text style={styles.detailMeta}>{detail.item.from || 'Caller'}</Text><Text style={styles.detailMeta}>{dateTime(detail.item.createdAt)} · {label(detail.item.status)}</Text></View></View>
              {detail.item.urgency && detail.item.urgency !== 'normal' && <Text style={styles.urgent}>Urgency: {label(detail.item.urgency)}</Text>}
              {detail.item.callSummary && <View style={styles.summaryBox}><Text style={styles.summaryLabel}>SUMMARY</Text><Text style={styles.detailText}>{detail.item.callSummary}</Text></View>}
              {detail.item.callConclusion && <View style={styles.summaryBox}><Text style={styles.summaryLabel}>OUTCOME</Text><Text style={styles.detailText}>{detail.item.callConclusion}</Text></View>}
              {detail.item.preferredTimes.length > 0 && <Text style={styles.detailMeta}>Preferred times: {detail.item.preferredTimes.join(', ')}</Text>}
              {detail.item.followUps.length > 0 && <View style={styles.summaryBox}><Text style={styles.summaryLabel}>FOLLOW UPS</Text>{detail.item.followUps.map(item => <Text key={item.id} style={styles.detailText}>{item.title} · {label(item.status)} · {dateTime(item.dueAt)}</Text>)}</View>}
              <Text style={styles.detailSection}>Transcript</Text><Text style={styles.detailText}>{detail.item.transcript || 'No transcript is available for this call.'}</Text>
              {assetUri(detail.item.recordingUrl) && <CallRecording uri={assetUri(detail.item.recordingUrl)!}/>}
              {canEdit && <SmallButton title={detail.item.reviewed ? 'Mark as needing review' : 'Mark as reviewed'} primary disabled={busy} onPress={() => void runAction(async () => {
                await markEngageCallReviewed(api, detail.item.id, !detail.item.reviewed);
                setDetail({ kind: 'call', item: { ...detail.item, reviewed: !detail.item.reviewed } });
                setNotice('Call review status updated.');
              })}/>}
            </>}
            {detail.kind === 'inbox' && <>
              <View style={styles.detailBadgeRow}><PersonIcon name={detail.item.name} photo={detail.item.profilePhotoUrl}/><View style={styles.rowCopy}><Text style={styles.detailMeta}>{detail.item.phone || detail.item.email || label(detail.item.source)}</Text><Text style={styles.detailMeta}>{label(detail.item.status)}</Text></View><DashboardPlatformIcon provider={detail.item.source || 'sms'} size={26}/></View>
              {detail.item.aiSummary && <View style={styles.summaryBox}><Text style={styles.summaryLabel}>AI SUMMARY</Text><Text style={styles.detailText}>{detail.item.aiSummary}</Text></View>}
              {detail.item.actionTaken && <Text style={styles.detailMeta}>Action taken: {detail.item.actionTaken}</Text>}
              {detail.item.followUps.length > 0 && <View style={styles.summaryBox}><Text style={styles.summaryLabel}>FOLLOW UPS</Text>{detail.item.followUps.map(item => <Text key={item.id} style={styles.detailText}>{item.title} · {label(item.status)} · {dateTime(item.dueAt)}</Text>)}</View>}
              <Text style={styles.detailSection}>Conversation</Text>
              {detail.item.hasOlder && detail.item.messages.length > 0 && <SmallButton title={busy ? 'Loading…' : 'Load earlier messages'} disabled={busy} onPress={() => void runAction(async () => {
                const older = await loadEngageThread(api, detail.item.id, detail.item.messages[0].id);
                if (older) setDetail({ kind: 'inbox', item: { ...detail.item, messages: [...older.messages, ...detail.item.messages], hasOlder: older.hasOlder } });
              })}/>}
              {detail.item.messages.length ? detail.item.messages.map((message, index) => <View key={`${message.id}-${index}`} style={[styles.message, (message.direction === 'out' || message.direction === 'outbound') && styles.outbound]}>
                <Text style={styles.messageBody}>{message.body}</Text><Text style={styles.messageMeta}>{label(message.channel)} · {dateTime(message.createdAt)}</Text>
              </View>) : <Text style={styles.detailText}>No messages are available.</Text>}
              {canEdit && availableChannel && <View style={styles.replyArea}><Text style={styles.detailSection}>Reply by {label(availableChannel)}</Text><TextInput accessibilityLabel="Reply to conversation" value={reply} onChangeText={setReply} multiline placeholder="Type your reply" placeholderTextColor={color.muted} style={styles.replyInput}/>
                <SmallButton title={busy ? 'Sending…' : 'Send reply'} primary disabled={busy || !reply.trim()} onPress={() => void runAction(async () => {
                  const message = await sendEngageReply(api, { leadId: detail.item.id, channel: availableChannel, body: reply.trim() });
                  setDetail({ kind: 'inbox', item: { ...detail.item, messages: [...detail.item.messages, message], preview: message.body, unread: false } });
                  setReply(''); setNotice('Reply sent.');
                })}/>
              </View>}
            </>}
            {detail.kind === 'review' && <>
              <View style={styles.detailBadgeRow}><DashboardPlatformIcon provider={detail.item.platform || 'gbp'} size={30}/><Text style={styles.ratingLarge}>{'★'.repeat(Math.max(0, Math.min(5, Math.round(detail.item.rating))))} <Text style={styles.detailMeta}>{dateTime(detail.item.publishedAt || detail.item.createdAt)}</Text></Text></View>
              <Text style={styles.detailText}>{detail.item.text || 'No review text was provided.'}</Text>
              {canEdit ? <View style={styles.replyArea}><Text style={styles.detailSection}>Your reply</Text><TextInput accessibilityLabel="Review reply" value={reply} onChangeText={setReply} multiline placeholder="Write a thoughtful reply" placeholderTextColor={color.muted} style={styles.replyInput}/>
                <View style={styles.dialogActions}><SmallButton title="Save reply" disabled={busy || !reply.trim()} onPress={() => void runAction(async () => {
                  const updated = await saveEngageReviewReply(api, detail.item.id, reply.trim());
                  setDetail({ kind: 'review', item: updated }); setReviews(previous => previous.map(item => item.id === updated.id ? updated : item)); setNotice('Reply saved.');
                })}/><SmallButton title="Post reply" primary disabled={busy || !reply.trim()} onPress={() => void runAction(async () => {
                  const result = await postEngageReviewReply(api, detail.item.id, reply.trim());
                  setDetail({ kind: 'review', item: { ...detail.item, reply: reply.trim() } });
                  setReviews(previous => previous.map(item => item.id === detail.item.id ? { ...item, reply: reply.trim() } : item));
                  setNotice(result.message || (result.postedToGoogle ? 'Reply posted.' : 'Reply saved.'));
                })}/></View>
              </View> : detail.item.reply ? <View style={styles.summaryBox}><Text style={styles.summaryLabel}>REPLY</Text><Text style={styles.detailText}>{detail.item.reply}</Text></View> : null}
            </>}
          </ScrollView>
        </View>}
      </KeyboardAvoidingView>
    </Modal>
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.lavender },
  heading: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingTop: 12, paddingBottom: 9 },
  headingCopy: { flex: 1 }, title: { color: color.ink, fontFamily: font.bold, fontSize: 25 }, subtitle: { color: color.muted, fontFamily: font.regular, fontSize: 12, marginTop: 2 },
  refresh: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: color.white, borderWidth: 1, borderColor: color.border },
  tabs: { flexDirection: 'row', marginHorizontal: 14, padding: 4, gap: 3, backgroundColor: color.white, borderRadius: 15, borderWidth: 1, borderColor: color.border },
  tab: { flex: 1, minHeight: 43, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3, borderRadius: 11 }, tabActive: { backgroundColor: color.indigo },
  tabText: { fontFamily: font.semibold, fontSize: 11, color: color.indigo }, tabTextActive: { color: color.white },
  scroll: { flex: 1 }, body: { paddingHorizontal: 14, paddingTop: 14, paddingBottom: 34, gap: 10 },
  weekHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: color.white, borderRadius: 14, borderWidth: 1, borderColor: color.border },
  weekArrow: { width: 44, height: 43, alignItems: 'center', justifyContent: 'center' }, weekTitle: { color: color.ink, fontFamily: font.semibold, fontSize: 13 },
  days: { flexDirection: 'row', gap: 3, justifyContent: 'space-between', backgroundColor: color.white, padding: 7, borderRadius: 15, borderWidth: 1, borderColor: color.border },
  day: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 7, borderRadius: 10 }, dayActive: { backgroundColor: color.indigo }, dayName: { color: color.muted, fontFamily: font.medium, fontSize: 10 }, dayNumber: { color: color.ink, fontFamily: font.bold, fontSize: 15 }, dayTextActive: { color: color.white },
  dayDot: { width: 4, height: 4, borderRadius: 4, backgroundColor: color.indigo }, dayDotActive: { backgroundColor: color.white }, dayDotHidden: { opacity: 0 },
  sectionTitle: { color: color.ink, fontFamily: font.bold, fontSize: 17, marginTop: 6 }, sectionHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, sectionMeta: { color: color.muted, fontFamily: font.medium, fontSize: 12 },
  attentionRow: { flexDirection: 'row', gap: 7 }, attentionTile: { flex: 1, minHeight: 81, padding: 9, borderRadius: 13, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between' }, attentionPink: { backgroundColor: '#F9E9F0' }, attentionPurple: { backgroundColor: '#ECE6FC' }, attentionMint: { backgroundColor: '#DFF3F0' },
  attentionTop: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, attentionNumber: { color: color.indigo, fontFamily: font.bold, fontSize: 23 }, attentionLabel: { color: color.ink, fontFamily: font.semibold, fontSize: 11 },
  row: { minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: color.white, paddingHorizontal: 10, paddingVertical: 9, borderRadius: 13, borderWidth: 1, borderColor: color.border },
  rowCopy: { flex: 1, minWidth: 0 }, rowTitle: { color: color.ink, fontFamily: font.semibold, fontSize: 13 }, rowSubtitle: { color: color.muted, fontFamily: font.regular, fontSize: 11, marginTop: 4, lineHeight: 15 }, rowEnd: { alignItems: 'flex-end', gap: 5 }, rowTime: { color: color.muted, fontFamily: font.medium, fontSize: 9 },
  status: { color: color.indigo, backgroundColor: color.sky, borderRadius: 7, paddingHorizontal: 6, paddingVertical: 4, overflow: 'hidden', fontFamily: font.semibold, fontSize: 9 }, statusDone: { color: '#267452', backgroundColor: '#E4F3EB' },
  unreadDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#BE3E8E' },
  avatar: { width: 34, height: 34, borderRadius: 11, backgroundColor: color.sky, alignItems: 'center', justifyContent: 'center' }, callAvatar: { backgroundColor: '#E6F2FB' }, reviewAvatar: { backgroundColor: '#FFF3D8' }, initials: { color: color.indigo, fontFamily: font.bold, fontSize: 13 },
  rating: { color: '#B07910', fontFamily: font.bold, fontSize: 11 }, ratingLarge: { color: '#B07910', fontFamily: font.bold, fontSize: 19 },
  search: { minHeight: 43, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, backgroundColor: color.white, borderRadius: 12, borderWidth: 1, borderColor: color.border }, searchInput: { flex: 1, minWidth: 0, color: color.ink, fontFamily: font.regular, fontSize: 13, paddingVertical: 8 },
  loading: { padding: 18 }, empty: { alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 94, padding: 12, backgroundColor: color.white, borderRadius: 14, borderWidth: 1, borderColor: color.border }, emptyText: { color: color.muted, fontFamily: font.medium, fontSize: 12 }, errorText: { color: color.danger, fontFamily: font.medium, fontSize: 12, lineHeight: 18 },
  modalRoot: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: color.scrim, padding: 15 }, dialog: { width: '100%', maxWidth: 520, minHeight: 240, borderRadius: 20, backgroundColor: color.white, overflow: 'hidden' },
  dialogHeader: { flexDirection: 'row', alignItems: 'flex-start', padding: 17, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: color.border }, dialogHeaderCopy: { flex: 1 }, dialogKicker: { color: color.indigo, fontFamily: font.bold, fontSize: 10, letterSpacing: 1 }, dialogTitle: { color: color.ink, fontFamily: font.bold, fontSize: 20, marginTop: 4 }, close: { width: 35, height: 35, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: color.lavender },
  dialogScroll: { flexGrow: 0 }, dialogBody: { padding: 16, gap: 12 }, detailBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 9 }, detailMeta: { color: color.muted, fontFamily: font.medium, fontSize: 11, lineHeight: 16 }, detailText: { color: color.ink, fontFamily: font.regular, fontSize: 13, lineHeight: 20 }, detailSection: { color: color.ink, fontFamily: font.bold, fontSize: 14 }, urgent: { color: color.danger, fontFamily: font.semibold, fontSize: 11 },
  summaryBox: { gap: 6, backgroundColor: color.lavender, padding: 12, borderRadius: 12 }, summaryLabel: { color: color.indigo, fontFamily: font.bold, fontSize: 10, letterSpacing: .5 },
  message: { maxWidth: '88%', alignSelf: 'flex-start', padding: 10, gap: 4, borderRadius: 12, backgroundColor: color.lavender }, outbound: { alignSelf: 'flex-end', backgroundColor: color.sky }, messageBody: { color: color.ink, fontFamily: font.regular, fontSize: 12, lineHeight: 18 }, messageMeta: { color: color.muted, fontFamily: font.medium, fontSize: 9 },
  replyArea: { gap: 8, paddingTop: 7, borderTopWidth: 1, borderTopColor: color.border }, replyInput: { minHeight: 75, maxHeight: 150, textAlignVertical: 'top', color: color.ink, fontFamily: font.regular, fontSize: 13, padding: 11, borderRadius: 11, borderWidth: 1, borderColor: color.border, backgroundColor: color.white }, dialogActions: { flexDirection: 'row', gap: 8 },
  smallButton: { minHeight: 42, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, borderRadius: 10, borderWidth: 1, borderColor: color.indigo, backgroundColor: color.white }, smallPrimary: { backgroundColor: color.indigo }, smallButtonText: { color: color.indigo, fontFamily: font.semibold, fontSize: 12 }, smallPrimaryText: { color: color.white }, dim: { opacity: .55 }, notice: { color: '#267452', fontFamily: font.medium, fontSize: 12 },
});
