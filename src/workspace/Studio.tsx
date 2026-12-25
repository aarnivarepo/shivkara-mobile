import { CalendarDays, ChevronLeft, ChevronRight, FileText, Image as ImageIcon, Mail, MessageSquare, Plus, Search, Sparkles, X } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { saveSocialPlan, suggestCampaign, initialDefaults, type Draft, type Format } from './compose';
import { channelKeys, channels, currentMonth, monthDate, shiftMonth, type Channel, type ContentData, type ContentItem } from './content';
import { Action } from './NativeUI';
import { LegacyChannelCalendar, type Status as ChannelStatus } from './LegacyChannelCalendar';
import { color, font, tones, typeSize } from './theme';
import type { Request } from './compose';

const channelStyle = {
  social: { icon: ImageIcon, tint: color.lavender, marker: color.purple },
  email: { icon: Mail, tint: color.sky, marker: '#806893' },
  messages: { icon: MessageSquare, tint: color.pink, marker: '#966C81' },
  seo: { icon: FileText, tint: color.mint, marker: '#587259' },
};

const states = {
  All: [],
  Topics: ['topic', 'needs_input'],
  Drafts: ['draft', 'ready', 'succeeded'],
  Scheduled: ['scheduled'],
  'In progress': ['queued', 'running', 'generating', 'processing', 'sending'],
  Published: ['published', 'sent'],
  'Needs attention': ['needs_approval', 'failed', 'error', 'paused'],
} as const;
type StatusFilter = keyof typeof states;
const statusFilters = Object.keys(states) as StatusFilter[];

function matchesStatus(item: ContentItem, filter: StatusFilter) {
  return filter === 'All' || (states[filter] as readonly string[]).includes(item.status);
}

function localDay(now = new Date()) {
  return `${currentMonth(now)}-${String(now.getDate()).padStart(2, '0')}`;
}

type Controls = {
  month: string;
  onMonth: (month: string) => void;
  onCreate: (format: Format, month?: string, brief?: string, date?: string) => void;
  onOpen: (path: string) => void;
  onTopic?: (item: ContentItem) => void;
};

export function StudioButton({ label, onPress, primary = false, disabled = false }: { label: string; onPress: () => void; primary?: boolean; disabled?: boolean }) {
  return <Action label={label} onPress={onPress} variant={primary ? 'primary' : 'outline'} compact disabled={disabled}/>;
}

export function StudioCard({ title, detail, icon: Icon, tint, onPress }: {
  title: string; detail: string; icon: typeof Mail; tint: string; onPress: () => void;
}) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
    <View style={[styles.icon, { backgroundColor: tint }]}><Icon size={20} color={color.indigo} /></View>
    <View style={styles.grow}><Text style={styles.cardTitle}>{title}</Text><Text style={styles.detail}>{detail}</Text></View>
    <ChevronRight size={18} color={color.muted} />
  </Pressable>;
}

export function MonthControl({ month, onMonth }: Pick<Controls, 'month' | 'onMonth'>) {
  return <View style={styles.month}>
    <Pressable accessibilityRole="button" accessibilityLabel="Previous month" style={styles.monthArrow} onPress={() => onMonth(shiftMonth(month, -1))}><ChevronLeft color={color.indigo} size={21} /></Pressable>
    <Text accessibilityRole="header" style={styles.sectionTitle}>{monthDate(month + '-01').toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel="Next month" style={styles.monthArrow} onPress={() => onMonth(shiftMonth(month, 1))}><ChevronRight color={color.indigo} size={21} /></Pressable>
  </View>;
}

function ChannelChips({ selected, onSelect, includeAll }: { selected: Channel | 'all'; onSelect: (channel: Channel | 'all') => void; includeAll?: boolean }) {
  const options: (Channel | 'all')[] = includeAll ? ['all', ...channelKeys] : channelKeys;
  return <View style={styles.chips}>{options.map((channel) => <Pressable key={channel} accessibilityRole="button"
    accessibilityState={{ selected: selected === channel }} style={[styles.chip, selected === channel && styles.activeChip]}
    onPress={() => onSelect(channel)}><Text style={[styles.buttonText, selected === channel && styles.white]}>{channel === 'all' ? 'All' : channels[channel].short}</Text></Pressable>)}</View>;
}

function ContentRows({ items, onOpen, onTopic, showDate = true }: { items: ContentItem[]; onOpen: Controls['onOpen']; onTopic?: Controls['onTopic']; showDate?: boolean }) {
  return <View style={styles.list}>{items.map((item) => {
    const { icon: Icon, tint } = channelStyle[item.channel];
    const day = monthDate(item.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    const status = item.status === 'succeeded' ? 'draft ready' : item.status === 'needs_input' ? 'needs review' : item.status.replace(/[_-]/g, ' ');
    return <Pressable accessibilityRole="button" key={item.channel + ':' + item.id} onPress={() => item.social && onTopic ? onTopic(item) : onOpen(item.path)} style={styles.item}>
      <View style={[styles.icon, { backgroundColor: tint }]}><Icon color={color.indigo} size={18} /></View>
      <View style={styles.grow}><Text numberOfLines={2} style={styles.cardTitle}>{item.title}</Text><Text style={styles.detail}>{showDate ? day + ' · ' : ''}{channels[item.channel].title}</Text></View>
      <Text style={[styles.status, matchesStatus(item, 'Published') && styles.publishedStatus, matchesStatus(item, 'Needs attention') && styles.attentionStatus]}>{status}</Text><ChevronRight size={15} color={color.muted} />
    </Pressable>;
  })}</View>;
}

function CalendarDaysGrid({ month, items, day, onDay }: { month: string; items: ContentItem[]; day?: string; onDay: (day?: string) => void }) {
  const first = monthDate(month + '-01');
  const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells = Math.ceil((first.getDay() + count) / 7) * 7;
  const dates = new Map<string, { count: number; channels: Set<Channel> }>();
  for (const item of items) {
    const entry = dates.get(item.date) ?? { count: 0, channels: new Set<Channel>() };
    entry.count++;
    entry.channels.add(item.channel);
    dates.set(item.date, entry);
  }
  const today = localDay();
  const weekdays = Array.from({ length: 7 }, (_, index) => new Date(2026, 0, 4 + index, 12).toLocaleDateString(undefined, { weekday: 'narrow' }));
  return <View style={styles.calendar}>
    <View style={styles.calendarRow}>{weekdays.map((name, index) => <Text key={index} style={styles.weekday}>{name}</Text>)}</View>
    {Array.from({ length: cells / 7 }, (_, week) => <View key={week} style={styles.calendarRow}>
      {Array.from({ length: 7 }, (_, weekday) => {
        const number = week * 7 + weekday + 1 - first.getDay();
        if (number < 1 || number > count) return <View key={weekday} style={styles.day} />;
        const value = `${month}-${String(number).padStart(2, '0')}`;
        const entry = dates.get(value);
        const total = entry?.count ?? 0;
        const label = monthDate(value).toLocaleDateString(undefined, { month: 'long', day: 'numeric' });
        return <Pressable key={weekday} accessibilityRole="button" accessibilityLabel={`${label}, ${total} planned`} accessibilityState={{ selected: day === value }}
          style={[styles.day, value === today && day !== value && styles.todayDay, day === value && styles.selectedDay]} onPress={() => onDay(day === value ? undefined : value)}>
          <Text style={[styles.dayText, day === value && styles.white]}>{number}</Text>
          {entry && <View style={styles.dayMarkers}>{Array.from(entry.channels).map((key) => <View key={key} style={[styles.dayDot, { backgroundColor: day === value ? color.white : channelStyle[key].marker }]} />)}</View>}
        </Pressable>;
      })}
    </View>)}
  </View>;
}

type LiveProps = { data?: ContentData; loading: boolean; error?: string; onRefresh: () => void; preview: boolean };

function Availability({ data, loading, error, onRefresh, preview, channel }: LiveProps & { channel: Channel | 'all' }) {
  const affected = (keys: Channel[]) => keys.filter((key) => channel === 'all' || key === channel).map((key) => channels[key].short);
  const failed = affected(data?.failed ?? []);
  const capped = affected(data?.capped ?? []);
  return <>
    {loading && !data && <ActivityIndicator color={color.indigo} accessibilityLabel="Loading content" style={styles.activity} />}
    {preview && <Text style={styles.detail}>Sign in on iOS or Android to see your business content.</Text>}
    {(error || failed.length > 0) && <View style={styles.notice}>
      <Text accessibilityRole="alert" style={styles.detail}>{error || `Could not load ${failed.join(', ')}.`}</Text>
      <StudioButton label="Retry" onPress={onRefresh} />
    </View>}
    {capped.length > 0 && <Text style={styles.detail}>Open the {capped.join(', ')} section to see all items.</Text>}
  </>;
}

type PlannerProps = Controls & LiveProps & { creditBalance?: number; timezone?: string; fixedChannel?: Channel; initialStatus?: ChannelStatus; initialDate?: string; initialPlatform?: string };

export function ContentPlanner(props: PlannerProps) {
  if (props.fixedChannel) return <LegacyChannelCalendar {...props} channel={props.fixedChannel} />;
  return <AllChannelPlanner {...props} />;
}

function AllChannelPlanner({ month, onMonth, onCreate, onOpen, onTopic, data, loading, error, onRefresh, preview, creditBalance, timezone, fixedChannel }: PlannerProps) {
  const [channel, setChannel] = useState<Channel | 'all'>(fixedChannel ?? 'all');
  const [picker, setPicker] = useState<'plan' | 'new'>();
  const [mode, setMode] = useState<'Month' | 'Agenda'>('Month');
  const [filter, setFilter] = useState<StatusFilter>('All');
  const [day, setDay] = useState<string>();
  const today = localDay();
  const all = data?.items.filter((item) => channel === 'all' || item.channel === channel) ?? [];
  const filtered = all.filter((item) => matchesStatus(item, filter));
  const items = day ? filtered.filter((item) => item.date === day) : filtered;
  const groups = new Map<string, ContentItem[]>();
  for (const item of items) {
    const entries = groups.get(item.date) ?? [];
    entries.push(item);
    groups.set(item.date, entries);
  }
  const dayText = day && monthDate(day).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
  const summary = [
    { title: 'Topics', filter: 'Topics' },
    { title: 'Drafts', filter: 'Drafts' },
    { title: 'Scheduled', filter: 'Scheduled' },
    { title: 'Published', filter: 'Published' },
  ] as const;

  function createFor(key: Channel, action: 'plan' | 'new') {
    setPicker(undefined);
    if (action === 'plan') onCreate(channels[key].plan, month);
    else onCreate(channels[key].create, month, undefined, day);
  }

  function choose(action: 'plan' | 'new') {
    if (channel === 'all') setPicker(action);
    else createFor(channel, action);
  }

  return <ScrollView contentContainerStyle={styles.screen} refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={onRefresh} />}>
    <View style={[styles.plannerHeader, fixedChannel && { flexWrap: 'wrap' }]}>
      <View style={styles.grow}><Text accessibilityRole="header" style={styles.pageTitle}>{fixedChannel ? channels[fixedChannel].title : 'Content planner'}</Text>
        <Text style={styles.detail}>{fixedChannel ? channels[fixedChannel].detail : 'Your posts, email, SMS and articles in one place.'}</Text></View>
      {fixedChannel ? <View style={[styles.actions, { width: '100%' }]}>
        <Action label="Plan month" compact onPress={() => choose('plan')}/>
        <Action label={fixedChannel === 'seo' ? 'Create article' : fixedChannel === 'social' ? 'Create post' : fixedChannel === 'messages' ? 'Create message' : 'Create email'} variant="primary" compact onPress={() => choose('new')}/>
      </View> : <Action label="Plan month" variant="primary" compact icon={<Plus color={color.white} size={17}/>} onPress={() => choose('plan')}/>}
    </View>
    {!preview && <View style={styles.planningStatus}>
      <Text style={styles.detail}>{timezone || 'Device time zone'}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="View AI credit balance" onPress={() => onOpen('/subscription?view=credits')} style={styles.planningAction}>
        <Text style={[styles.buttonText, creditBalance === 0 && styles.creditText]}>{creditBalance === undefined ? 'AI credits' : `${creditBalance.toLocaleString()} AI credits`}</Text>
      </Pressable>
    </View>}
    <View style={styles.stats}>{summary.map((entry) => <Pressable key={entry.filter} accessibilityRole="button"
      accessibilityState={{ selected: filter === entry.filter }} onPress={() => setFilter(filter === entry.filter ? 'All' : entry.filter)}
      style={[styles.stat, filter === entry.filter && styles.activeStat]}>
      <Text style={styles.statValue}>{data ? all.filter((item) => matchesStatus(item, entry.filter)).length : '–'}</Text>
      <Text style={styles.statTitle}>{entry.title}</Text>
    </Pressable>)}</View>
    <View style={styles.actions}>
      {(['Month', 'Agenda'] as const).map((view) => <StudioButton key={view} label={view} primary={mode === view} onPress={() => setMode(view)} />)}
      <StudioButton label="Today" onPress={() => { onMonth(today.slice(0, 7)); setDay(today); }} />
      <StudioButton label="In progress" primary={filter === 'In progress'} onPress={() => setFilter(filter === 'In progress' ? 'All' : 'In progress')} />
      <StudioButton label={filter === 'Needs attention' ? 'Show all statuses' : 'Needs attention'} primary={filter === 'Needs attention'}
        onPress={() => setFilter(filter === 'Needs attention' ? 'All' : 'Needs attention')} />
    </View>
    <View style={styles.calendarPanel}>
      <MonthControl month={month} onMonth={(next) => { setDay(undefined); onMonth(next); }} />
      {!fixedChannel && <ChannelChips selected={channel} onSelect={setChannel} includeAll />}
      {mode === 'Month' && <CalendarDaysGrid month={month} items={filtered} day={day} onDay={setDay} />}
    </View>
    <View style={styles.plannerHeader}>
      <View style={styles.grow}><Text accessibilityRole="header" style={styles.sectionTitle}>{dayText || 'Monthly agenda'}</Text>
        {filter !== 'All' && <Text style={styles.detail}>{filter}</Text>}</View>
      <StudioButton label="Add content" primary onPress={() => choose('new')} />
    </View>
    {day && <View style={styles.actions}><StudioButton label="Show whole month" onPress={() => setDay(undefined)} /></View>}
    <Availability {...{ data, loading, error, onRefresh, preview, channel }} />
    {items.length > 0 && Array.from(groups).map(([date, entries]) => <View key={date} style={styles.agendaGroup}>
      {!day && <Text accessibilityRole="header" style={styles.agendaDate}>{monthDate(date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</Text>}
      <ContentRows items={entries} onOpen={onOpen} onTopic={onTopic} showDate={false} />
    </View>)}
    {!items.length && data && !loading && !error && <Text style={styles.detail}>{data.failed.length ? 'No entries from the channels that loaded.' : 'No content for this selection.'}</Text>}
    {!fixedChannel && <StudioCard title="Marketing follow-ups" detail="Calls, reminders and next actions" icon={CalendarDays} tint={color.sky} onPress={() => onOpen('/marketing-calendar')} />}
    <Modal visible={picker !== undefined} transparent animationType="slide" onRequestClose={() => setPicker(undefined)}>
      <Pressable accessibilityLabel="Close channel picker" onPress={() => setPicker(undefined)} style={styles.sheetBackdrop}>
        <Pressable onPress={() => undefined} accessibilityViewIsModal style={styles.sheet}>
          <View style={styles.plannerHeader}>
            <Text accessibilityRole="header" style={styles.sheetTitle}>{picker === 'plan' ? 'Plan a month' : 'Add content'}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close picker" onPress={() => setPicker(undefined)} style={styles.monthArrow}><X size={20} color={color.indigo} /></Pressable>
          </View>
          <Text style={styles.detail}>Choose what you want to {picker === 'plan' ? 'plan' : 'create'}.</Text>
          {picker === 'new' && dayText && <Text style={styles.detail}>{dayText}</Text>}
          {channelKeys.map((key) => <StudioCard key={key} title={channels[key].title} detail={channels[key].detail} icon={channelStyle[key].icon}
            tint={tones.violet.fill} onPress={() => picker && createFor(key, picker)} />)}
          <Text style={styles.pickerNext}>Next: topic · campaign type · occasion · references</Text>
        </Pressable>
      </Pressable>
    </Modal>
  </ScrollView>;
}

export function ManageChannel({ channel, month, onMonth, onCreate, onOpen, onTopic, data, loading, error, onRefresh, preview }: Controls & LiveProps & { channel: Channel }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<StatusFilter>('All');
  const item = channels[channel];
  const { icon, tint } = channelStyle[channel];
  const items = data?.items.filter((row) => row.channel === channel && matchesStatus(row, filter) && row.title.toLowerCase().includes(query.trim().toLowerCase())) ?? [];
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.screen} refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={onRefresh} />}>
    <View style={styles.actions}>
      <StudioButton label="Create" primary onPress={() => onCreate(item.create)} />
      <StudioButton label="Plan month" onPress={() => onCreate(item.plan, month)} />
    </View>
    <MonthControl month={month} onMonth={onMonth} />
    <View style={styles.search}><Search size={19} color={color.muted} /><TextInput style={[styles.input, styles.grow]} placeholder="Search this month"
      placeholderTextColor={color.muted} accessibilityLabel="Search content" value={query} onChangeText={setQuery} returnKeyType="search" /></View>
    <View style={styles.chips}>{statusFilters.map((name) => <Pressable key={name} accessibilityRole="button" accessibilityState={{ selected: filter === name }}
      onPress={() => setFilter(name)} style={[styles.chip, filter === name && styles.activeChip]}><Text style={[styles.buttonText, filter === name && styles.white]}>{name}</Text></Pressable>)}</View>
    <Availability {...{ data, loading, error, onRefresh, preview, channel }} />
    {items.length ? <ContentRows items={items} onOpen={onOpen} onTopic={onTopic} /> : data && !loading && !error && <Text style={styles.detail}>No items match this view.</Text>}
    <StudioCard title={`Open ${item.title}`} detail="Editors, scheduling and channel settings" icon={icon} tint={tint} onPress={() => onOpen(item.path)} />
  </ScrollView>;
}

export function SocialTopicDetail({ item, request, onRefresh, onOpen }: { item: ContentItem; request: Request; onRefresh: () => void; onOpen: Controls['onOpen'] }) {
  const topic = item.social!;
  const [title, setTitle] = useState(item.title);
  const [description, setDescription] = useState(topic.description);
  const [date, setDate] = useState(topic.publishDate || item.date);
  const [version, setVersion] = useState(topic.updatedAt);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [saved, setSaved] = useState({ title, description, date });
  const dirty = title !== saved.title || description !== saved.description || date !== saved.date;
  const currentStatus = topic.generation?.status;
  const running = currentStatus === 'queued' || currentStatus === 'running' || currentStatus === 'processing';
  const published = item.status === 'published' || item.status === 'scheduled';
  const platform = Array.isArray(topic.brief?.platforms) ? topic.brief.platforms.join(' · ') : '';

  async function operate(task: 'save' | 'queue') {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (task === 'queue') {
        await request({ method: 'POST', path: '/api/social/topics/drafts', body: { topicId: item.id, regenerate: currentStatus === 'failed' || currentStatus === 'needs_input' } });
        setNotice('Draft generation queued. Progress appears here and in Planner.');
      } else {
        const reply = await saveSocialPlan(request, [{ title, body: description, date, social: { ...topic, updatedAt: version } }], initialDefaults);
        const response = reply as { topics?: { updatedAt?: string }[] };
        setVersion(response.topics?.[0]?.updatedAt || version);
        setSaved({ title, description, date });
        setNotice('Topic updated.');
      }
      onRefresh();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Could not update the topic.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function move(by: number) {
    const selected = monthDate(date);
    selected.setDate(selected.getDate() + by);
    const next = localDay(selected);
    if (next.slice(0, 7) === date.slice(0, 7)) setDate(next);
  }

  return <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
    <View style={styles.notice}>
      <Text accessibilityRole="header" style={styles.pageTitle}>Topic brief</Text>
      <Text style={styles.detail}>{platform ? platform + ' · ' : ''}{topic.timezone || 'Business time zone'}</Text>
      <TextInput accessibilityLabel="Topic title" value={title} onChangeText={setTitle} editable={!busy && !running && !published}
        maxLength={250} placeholder="Topic title" placeholderTextColor={color.muted} style={styles.topicInput} />
      <TextInput accessibilityLabel="Creative brief" value={description} onChangeText={setDescription} editable={!busy && !running && !published}
        multiline maxLength={2000} placeholder="Creative brief" placeholderTextColor={color.muted} style={styles.brief} />
      <View style={styles.month}>
        <Pressable accessibilityRole="button" accessibilityLabel="Move topic a day earlier" disabled={busy || running || published} style={styles.monthArrow} onPress={() => move(-1)}><ChevronLeft color={color.indigo} size={20} /></Pressable>
        <Text style={styles.cardTitle}>{monthDate(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · {topic.publishTime || '10:00'}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Move topic a day later" disabled={busy || running || published} style={styles.monthArrow} onPress={() => move(1)}><ChevronRight color={color.indigo} size={20} /></Pressable>
      </View>
      <StudioButton label="Save topic" primary disabled={!dirty || busy || running || published || !title.trim()} onPress={() => void operate('save')} />
    </View>
    <View style={styles.notice}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>Draft status</Text>
      <Text style={styles.detail}>{topic.generation?.stage || currentStatus || 'Ready to generate'}</Text>
      {topic.generation?.errorMessage && <Text accessibilityRole="alert" style={styles.detail}>{topic.generation.errorMessage}</Text>}
      {notice && <Text accessibilityLiveRegion="polite" style={styles.detail}>{notice}</Text>}
      {error && <Text accessibilityRole="alert" style={styles.creditText}>{error}</Text>}
      <View style={styles.actions}>
        <StudioButton label={currentStatus === 'failed' || currentStatus === 'needs_input' ? 'Retry draft' : 'Generate draft'} primary
          disabled={busy || running || dirty || currentStatus === 'succeeded' || item.status === 'published' || item.status === 'scheduled'}
          onPress={() => void operate('queue')} />
        <StudioButton label="Refresh status" onPress={onRefresh} />
      </View>
      <StudioButton label="Open Social Posts" onPress={() => onOpen(item.path)} />
    </View>
  </ScrollView>;
}

export function AIGuide({ month, onCreate, request, creditBalance }: Pick<Controls, 'month' | 'onCreate'> & { request: Request; creditBalance?: number }) {
  const [channel, setChannel] = useState<Channel>('social');
  const [goal, setGoal] = useState('');
  const [idea, setIdea] = useState<Draft>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const lock = useRef(false);

  async function suggest() {
    if (lock.current || goal.trim().length < 4) return;
    lock.current = true;
    setLoading(true);
    setIdea(undefined);
    setError('');
    try {
      setIdea(await suggestCampaign(request, month, goal, channels[channel].title));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not suggest an idea. Try again.');
    } finally {
      lock.current = false;
      setLoading(false);
    }
  }

  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.screen}>
    <View style={styles.hero}>
      <Sparkles size={22} color={color.indigo} /><Text accessibilityRole="header" style={styles.heroTitle}>Start with a goal</Text>
      <Text style={styles.heroDetail}>Get a campaign idea based on your business and brand.</Text>
    </View>
    <ChannelChips selected={channel} onSelect={(key) => { if (key !== 'all' && !loading) { setChannel(key); setIdea(undefined); setError(''); } }} />
    <TextInput value={goal} onChangeText={(value) => { setGoal(value); setIdea(undefined); }} editable={!loading} multiline maxLength={320}
      accessibilityLabel="Marketing goal" placeholder="Example: Fill weekday appointments" placeholderTextColor={color.muted} style={styles.brief} />
    {creditBalance !== undefined && creditBalance <= 0 && <Text style={styles.detail}>Your account shows 0 AI credits. Use Create or Planner to work manually.</Text>}
    <StudioButton label={loading ? 'Thinking…' : 'Suggest an idea'} primary disabled={loading || goal.trim().length < 4} onPress={() => void suggest()} />
    {error ? <Text accessibilityRole="alert" style={styles.detail}>{error}</Text> : null}
    {idea && <View style={styles.notice}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>{idea.title}</Text><Text style={styles.detail}>{idea.body}</Text>
      <View style={styles.actions}>
        <StudioButton label="Start a draft" primary onPress={() => onCreate(channels[channel].create, undefined, idea.body)} />
        <StudioButton label="Plan a month" onPress={() => onCreate(channels[channel].plan, month, idea.body)} />
      </View>
    </View>}
  </ScrollView>;
}

const styles = StyleSheet.create({
  screen: { width: '100%', maxWidth: 650, alignSelf: 'center', padding: 12, paddingBottom: 18, gap: 8 },
  hero: { padding: 13, gap: 6, borderRadius: 17, backgroundColor: color.lavender, borderWidth: 1, borderColor: color.border },
  heroTitle: { color: color.ink, fontFamily: font.bold, fontSize: typeSize.title, letterSpacing: -.3 },
  heroDetail: { color: color.muted, fontFamily: font.regular, fontSize: typeSize.body, lineHeight: 18 },
  pageTitle: { fontFamily: font.bold, color: color.ink, fontSize: typeSize.section, letterSpacing: -.25 },
  plannerHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  planningStatus: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  planningAction: { minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  creditText: { color: tones.sun.ink, fontFamily: font.semibold, fontSize: typeSize.body },
  topicInput: { color: color.ink, fontFamily: font.regular, fontSize: 15, minHeight: 46, paddingHorizontal: 12, borderColor: color.border, borderWidth: 1, borderRadius: 12 },
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, borderWidth: 1, borderColor: color.border, borderRadius: 15, backgroundColor: color.white, paddingHorizontal: 10, paddingVertical: 9 },
  activeStat: { borderColor: color.indigo, backgroundColor: color.lavender },
  statValue: { fontFamily: font.bold, color: color.ink, fontSize: 23 },
  statTitle: { fontFamily: font.medium, color: color.muted, fontSize: 12 },
  calendarPanel: { gap: 9 },
  agendaGroup: { gap: 6 },
  agendaDate: { fontFamily: font.semibold, color: color.muted, fontSize: 13, marginLeft: 2 },
  sheetBackdrop: { flex: 1, backgroundColor: color.scrim, justifyContent: 'flex-end', alignItems: 'center' },
  sheet: { width: '100%', maxWidth: 650, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: color.white, padding: 17, paddingBottom: 30, gap: 9 },
  sheetTitle: { fontFamily: font.bold, color: color.ink, fontSize: 23 },
  pickerNext: { paddingHorizontal: 12, paddingVertical: 12, borderRadius: 14, overflow: 'hidden', textAlign: 'center', backgroundColor: tones.violet.surface, color: color.indigo, fontFamily: font.medium, fontSize: 12 },
  sectionTitle: { fontFamily: font.bold, color: color.ink, fontSize: 17 },
  cardTitle: { fontFamily: font.semibold, color: color.ink, fontSize: 14 },
  detail: { fontFamily: font.regular, color: color.muted, fontSize: 13, lineHeight: 19 },
  buttonText: { fontFamily: font.semibold, fontSize: 13, color: color.indigo },
  white: { color: color.white },
  pressed: { opacity: 0.76 },
  icon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: 16, borderWidth: 1, borderColor: color.border, backgroundColor: color.white, flexDirection: 'row', alignItems: 'center', gap: 11, padding: 12, minHeight: 64 },
  grow: { flex: 1, minWidth: 0 },
  month: { backgroundColor: color.white, borderColor: color.border, borderWidth: 1, borderRadius: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
  monthArrow: { minHeight: 46, minWidth: 46, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderRadius: 12, borderWidth: 1, borderColor: color.border, backgroundColor: color.white, minHeight: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 11 },
  activeChip: { backgroundColor: color.indigo, borderColor: color.indigo },
  list: { borderRadius: 17, borderWidth: 1, borderColor: color.border, backgroundColor: color.white, paddingHorizontal: 10 },
  item: { minHeight: 67, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderBottomColor: color.paper, borderBottomWidth: 1 },
  status: { maxWidth: 86, textTransform: 'capitalize', fontFamily: font.medium, fontSize: 10, color: color.indigo, backgroundColor: color.lavender, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 4 },
  publishedStatus: { color: tones.sage.ink, backgroundColor: color.mint },
  attentionStatus: { color: tones.sun.ink, backgroundColor: color.gold },
  search: { minHeight: 46, flexDirection: 'row', gap: 9, alignItems: 'center', paddingHorizontal: 11, borderRadius: 13, borderWidth: 1, borderColor: color.border, backgroundColor: color.white },
  input: { minHeight: 44, fontFamily: font.regular, fontSize: 14, color: color.ink },
  brief: { minHeight: 110, padding: 14, textAlignVertical: 'top', borderWidth: 1, borderColor: color.border, borderRadius: 14, backgroundColor: color.white, color: color.ink, fontFamily: font.regular, fontSize: 15 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  notice: { borderRadius: 14, backgroundColor: color.white, borderWidth: 1, borderColor: color.border, padding: 12, gap: 8 },
  calendar: { backgroundColor: color.white, borderRadius: 16, borderWidth: 1, borderColor: color.border, padding: 6 },
  calendarRow: { flexDirection: 'row', gap: 2 },
  weekday: { flex: 1, textAlign: 'center', paddingVertical: 7, color: color.muted, fontFamily: font.semibold, fontSize: 11 },
  day: { flex: 1, minHeight: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center', gap: 3 },
  selectedDay: { backgroundColor: color.indigo },
  todayDay: { backgroundColor: color.lavender },
  dayText: { fontFamily: font.medium, fontSize: 14, color: color.ink },
  dayMarkers: { flexDirection: 'row', gap: 2 },
  dayDot: { height: 4, width: 4, borderRadius: 2, backgroundColor: color.indigo },
  activity: { padding: 14 },
});
