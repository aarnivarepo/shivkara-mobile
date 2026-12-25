import { LinearGradient } from 'expo-linear-gradient';
import { AppState, Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Bot, ChevronRight, Coins, FileText, Layers3, Mail, MessageSquareText, Mic, PhoneCall, RefreshCw, Sparkles, Star, X } from 'lucide-react-native';
import { Action, Result, artwork, useRemote } from './NativeUI';
import { AgentWakeWord, useNandiWakePreference } from './AgentWakeWord';
import { DashboardActivity } from './DashboardActivity';
import { DashboardPerformance } from './DashboardPerformance';
import { DashboardPlatformIcon, dashboardPlatformColor } from './dashboard-platforms';
import { businessDateKey, dashboardAttention, type DashboardAttentionTask } from './dashboard-attention';
import type { NativeApi } from './native-api';
import { color, font } from './theme';

type Counts = { posts: number; sms: number; email: number; blog: number };
type ConnectedPlatform = { provider: string; label: string; accounts: number };
type Summary = {
  practiceName: string; timezone: string; asOf: string; platforms: ConnectedPlatform[]; adPlatforms: ConnectedPlatform[];
  agents: { running: number; working: number }; totals: Counts;
  adBudgetDailyCents: number; totalSpendCents: number; avgRating: string; reviewCount: number;
};
type Credits = { balance: number; usedThisMonth: number; monthlyAllowance: number };
type NandiCapabilities = { voiceAvailable: boolean; textAvailable: boolean; voiceCost: number; chatCost: number; balance: number };
type Tasks = { events: DashboardAttentionTask[]; range?: { timezone: string } };
type Queue = 'callback' | 'reply' | 'action';
type TileTone = { surface: string; fill: string; ink: string; border: string };

const number = new Intl.NumberFormat();
const money = (cents: number) => '$' + (cents / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const queueLabels: Record<Queue, string> = { callback: 'Urgent callbacks', reply: 'Urgent replies', action: 'Action needed' };
const queueColors: Record<Queue, { background: string; ink: string }> = {
  callback: { background: '#FBE9F0', ink: '#B22B55' },
  reply: { background: '#EEE8FC', ink: '#633C88' },
  action: { background: '#E4F4F3', ink: '#156B70' },
};
const tileTones: Record<string, TileTone> = {
  reputation: { surface: '#FFF9ED', fill: '#F8E8BD', ink: '#84591F', border: '#EEDDBA' },
  budget: { surface: '#F2F1FF', fill: '#DED9FF', ink: '#5144A1', border: '#DED9F2' },
  posts: { surface: '#F7F1FF', fill: '#E6D6FA', ink: '#673C98', border: '#E6D9F3' },
  sms: { surface: '#FFF1F8', fill: '#FAD5E9', ink: '#9D3B74', border: '#F2D6E6' },
  email: { surface: '#FFF7EC', fill: '#F8E2C6', ink: '#895D24', border: '#F0DFC7' },
  blog: { surface: '#EFF9F4', fill: '#D7EDDF', ink: '#367651', border: '#D7EADD' },
  agents: { surface: '#EEF6FF', fill: '#D6E8FA', ink: '#356E9E', border: '#D4E4F3' },
  platforms: { surface: '#F2F7FD', fill: '#DCE8F8', ink: '#465C9A', border: '#DBE5F1' },
};

function SmallMetric({ label, value, detail, icon, tone, onPress }: { label: string; value: string; detail?: string; icon: ReactNode; tone: TileTone; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${value}`} onPress={onPress}
    style={({ pressed }) => [styles.smallMetric, { backgroundColor: tone.surface, borderColor: tone.border }, pressed && styles.pressed]}>
    <View style={[styles.smallMetricIcon, { backgroundColor: tone.fill }]}>{icon}</View>
    <View style={styles.metricCopy}><Text style={styles.metricLabel}>{label}</Text><Text numberOfLines={1} adjustsFontSizeToFit style={[styles.smallMetricValue, { color: tone.ink }]}>{value}</Text>
      {!!detail && <Text numberOfLines={2} style={styles.metricDetail}>{detail}</Text>}</View>
  </Pressable>;
}

function CountTile({ icon, value, label, tone, onPress, index, wideIcon = false }: { icon: ReactNode; value: string; label: string; tone: TileTone; onPress: () => void; index: number; wideIcon?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={`${value} ${label}`} onPress={onPress}
    style={({ pressed }) => [styles.countTile, { backgroundColor: tone.surface }, index < 3 && styles.countTopBorder, index % 3 !== 2 && styles.countSideBorder, pressed && styles.pressed]}>
    <View style={styles.countValueRow}><View style={[styles.countIcon, wideIcon && styles.countIconWide, { backgroundColor: tone.fill }]}>{icon}</View>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.countValue, { color: tone.ink }]}>{value}</Text></View>
    <Text numberOfLines={2} style={styles.countLabel}>{label}</Text>
  </Pressable>;
}

function AttentionDialog({ queue, rows, timezone, onClose, onOpen }: {
  queue: Queue; rows: DashboardAttentionTask[]; timezone: string; onClose: () => void; onOpen: (path: string) => void;
}) {
  const sorted = [...rows].sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  const open = (path: string) => { onClose(); onOpen(path); };
  const today = businessDateKey(new Date(), timezone);
  const taskUrl = (id: string) => '/marketing-calendar?tab=calendar&layout=list&scope=all&status=open&task=' + encodeURIComponent(id);
  return <Modal visible transparent animationType="fade" onRequestClose={onClose}>
    <View style={styles.dialogBackdrop} accessibilityViewIsModal>
      <Pressable accessibilityRole="button" accessibilityLabel="Close attention details" style={StyleSheet.absoluteFill} onPress={onClose}/>
      <View style={styles.dialogPanel}>
        <LinearGradient colors={['#472967', queueColors[queue].ink]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.dialogHeader}>
          <View style={styles.dialogHeaderIcon}>{queue === 'callback' ? <PhoneCall size={21} color={color.white}/> : queue === 'reply' ? <MessageSquareText size={21} color={color.white}/> : <Sparkles size={21} color={color.white}/>}</View>
          <View style={styles.grow}><Text accessibilityRole="header" style={styles.dialogTitle}>{queueLabels[queue]}</Text>
          <Text style={styles.dialogSubtitle}>{rows.length} open {rows.length === 1 ? 'item' : 'items'} from your marketing calendar</Text></View>
          <Pressable accessibilityRole="button" accessibilityLabel="Close dialog" onPress={onClose} style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}><X size={20} color={color.white}/></Pressable>
        </LinearGradient>
        <ScrollView style={styles.dialogScroll} contentContainerStyle={styles.dialogContent} keyboardShouldPersistTaps="handled">
          {!rows.length && <Text style={styles.emptyText}>Nothing needs attention in this queue.</Text>}
          {sorted.map(item => {
            const sourceLabel = item.source.kind === 'call' ? 'Call' : 'Unified Inbox';
            const sourcePlatform = item.source.kind === 'call' ? 'PHONE' : item.source.platform || 'SMS';
            const dueDay = businessDateKey(new Date(item.dueAt), timezone);
            const dueLabel = item.state === 'backlog' || dueDay < today ? 'Overdue' : dueDay === today ? 'Due today' : 'Needs review';
            const when = new Date(item.dueAt).toLocaleString(undefined, { timeZone: timezone, dateStyle: 'medium', timeStyle: 'short' });
            const description = item.description || item.source.summary;
            const badge = dueLabel === 'Overdue' ? { background: '#F9DCE6', ink: '#9D2B51' } : dueLabel === 'Due today' ? { background: '#F8EBCF', ink: '#805C20' } : { background: '#E9DBF7', ink: color.indigo };
            return <View key={item.id} style={[styles.dialogItem, { borderLeftColor: queueColors[queue].ink }]}>
              <View style={styles.dialogItemTop}>
                <View style={[styles.sourceIcon, { borderColor: dashboardPlatformColor(sourcePlatform) + '44' }]}>
                  <DashboardPlatformIcon provider={sourcePlatform} size={30}/>
                </View>
                <Text style={styles.dialogItemName}>{item.source.name || item.title}</Text>
                <Text style={[styles.dueBadge, { backgroundColor: badge.background, color: badge.ink }]}>{dueLabel}</Text>
              </View>
              <Text style={styles.dialogItemTitle}>{item.title}</Text>
              <Text style={styles.dialogMeta}>{sourceLabel} · {item.source.platform || 'Connected channel'} · {when}</Text>
              {!!description && <Text style={styles.dialogDescription}>{description}</Text>}
              <View style={styles.dialogActions}>
                <Action compact label="View task" icon={<FileText size={15} color={color.indigo}/>} onPress={() => open(taskUrl(item.id))}/>
                <Action compact variant="primary" label={item.source.kind === 'call' ? 'Open call' : 'Open conversation'} icon={item.source.kind === 'call' ? <PhoneCall size={15} color={color.white}/> : <MessageSquareText size={15} color={color.white}/>} onPress={() => open(item.source.openUrl)}/>
              </View>
            </View>;
          })}
        </ScrollView>
        <View style={styles.dialogFooter}><Action label="View in marketing calendar" flex variant="primary" onPress={() => open('/marketing-calendar?tab=calendar&layout=list&scope=all&status=open')}/></View>
      </View>
    </View>
  </Modal>;
}

export function MobileDashboard({ api, workspaceId, onOpen, onAgent, onCredits }: {
  api: NativeApi; workspaceId?: string; onOpen: (path: string) => void; onAgent: (startVoice?: boolean, prompt?: string) => void; onCredits: () => void;
}) {
  const [queue, setQueue] = useState<Queue>();
  const [nandiMessage, setNandiMessage] = useState('');
  const wake = useNandiWakePreference();
  const [now, setNow] = useState(() => new Date());
  const summary = useRemote<Summary>(api, '/api/dashboard/summary');
  const credits = useRemote<Credits>(api, '/api/credits/summary');
  const nandiCapabilities = useRemote<NandiCapabilities>(api, '/api/ai/workspace-agent');
  const tasks = useRemote<Tasks>(api, '/api/marketing-calendar?period=today&scope=all&status=open');
  const timezone = summary.data?.timezone || tasks.data?.range?.timezone || 'UTC';
  const attention = useMemo(() => dashboardAttention(tasks.data?.events ?? [], timezone, now), [tasks.data, timezone, now]);
  const platforms = useMemo(() => [...(summary.data?.platforms ?? []), ...(summary.data?.adPlatforms ?? [])], [summary.data]);
  const used = credits.data?.usedThisMonth;
  const available = credits.data?.balance;
  const allowance = credits.data?.monthlyAllowance ?? 0;
  const percent = allowance > 0 && used != null ? Math.round(used / allowance * 100) : undefined;
  const progressWidth = `${Math.min(100, Math.max(0, percent ?? 0))}%` as `${number}%`;
  const reputation = summary.data?.avgRating && Number.isFinite(Number(summary.data.avgRating)) ? summary.data.avgRating + '/5' : '—';
  const value = (amount?: number) => amount == null ? '—' : number.format(amount);
  const refreshSummary = summary.refresh, refreshCredits = credits.refresh, refreshTasks = tasks.refresh, refreshNandi = nandiCapabilities.refresh;
  const refresh = useCallback(() => { refreshSummary(); refreshCredits(); refreshTasks(); refreshNandi(); setNow(new Date()); }, [refreshSummary, refreshCredits, refreshTasks, refreshNandi]);

  useEffect(() => {
    const timer = setInterval(refresh, 5 * 60 * 1000);
    const listener = AppState.addEventListener('change', state => { if (state === 'active') refresh(); });
    return () => { clearInterval(timer); listener.remove(); };
  }, [refresh]);

  const counts = [
    { label: 'Posts', amount: summary.data?.totals.posts, icon: <FileText size={17} color={tileTones.posts.ink}/>, tone: tileTones.posts, path: '/posts' },
    { label: 'SMS', amount: summary.data?.totals.sms, icon: <MessageSquareText size={17} color={tileTones.sms.ink}/>, tone: tileTones.sms, path: '/sms' },
    { label: 'Emails', amount: summary.data?.totals.email, icon: <Mail size={17} color={tileTones.email.ink}/>, tone: tileTones.email, path: '/emails' },
    { label: 'SEO blogs', amount: summary.data?.totals.blog, icon: <Layers3 size={17} color={tileTones.blog.ink}/>, tone: tileTones.blog, path: '/seo' },
    { label: 'Agents on', amount: summary.data?.agents.running, icon: <Bot size={17} color={tileTones.agents.ink}/>, tone: tileTones.agents, path: '/agents' },
    { label: 'Platforms', amount: summary.data?.platforms.length, icon: summary.data?.platforms.length
      ? <View style={styles.platformIconStack}>{summary.data.platforms.slice(0, 3).map((item, index) => <View key={item.provider} style={index > 0 && styles.platformIconOverlap}><DashboardPlatformIcon provider={item.provider} size={18}/></View>)}</View>
      : <Sparkles size={17} color={tileTones.platforms.ink}/>, tone: tileTones.platforms, path: '/connections', wideIcon: !!summary.data?.platforms.length },
  ];
  const queueRows = queue ? attention[queue] : [];
  const voiceReady = nandiCapabilities.data?.voiceAvailable === true && nandiCapabilities.data.textAvailable === true
    && nandiCapabilities.data.balance >= nandiCapabilities.data.voiceCost + nandiCapabilities.data.chatCost;
  const voiceNotice = nandiCapabilities.error ? 'Nandi voice is unavailable right now.'
    : !nandiCapabilities.data ? 'Checking voice availability…'
      : !nandiCapabilities.data.voiceAvailable || !nandiCapabilities.data.textAvailable ? 'Voice conversation is not configured for this business.'
        : !voiceReady ? `Voice conversation needs ${nandiCapabilities.data.voiceCost + nandiCapabilities.data.chatCost} credits.` : '';
  const openNandiMessage = () => {
    const prompt = nandiMessage.trim();
    setNandiMessage('');
    onAgent(false, prompt || undefined);
  };

  return <>
    <ScrollView style={styles.scroll} contentContainerStyle={styles.page}>
      <LinearGradient colors={['#35205E', '#53288E', '#6D39B2']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.tokensCard}>
        <View style={styles.tokensTop}><View style={styles.grow}><Text accessibilityRole="header" style={styles.tokensTitle}>Marketing tokens</Text>
          <Text style={styles.tokensSubtitle}>Plan usage this cycle</Text></View>
          <Pressable accessibilityRole="button" accessibilityLabel="Refresh dashboard" onPress={refresh} style={({ pressed }) => [styles.heroIconButton, pressed && styles.pressed]}><RefreshCw size={18} color={color.white}/></Pressable>
        </View>
        <View style={styles.usageLine}><Text style={styles.usageLabel}>{allowance > 0 ? `Monthly allowance ${number.format(allowance)}` : 'Account token balance'}</Text>
          {percent != null && <Text style={styles.usagePercent}>{percent}% used</Text>}</View>
        {percent != null && <View style={styles.progressTrack}><View style={[styles.progressFill, { width: progressWidth }]}/></View>}
        <View style={styles.tokensDivider}/>
        <View style={styles.tokensTotals}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Tokens used this month, ${value(used)}`} onPress={onCredits} style={({ pressed }) => [styles.tokenTotal, pressed && styles.pressed]}>
            <Text style={styles.tokenTotalLabel}>Tokens used</Text><Text numberOfLines={1} adjustsFontSizeToFit style={styles.tokenTotalValue}>{value(used)}</Text>
          </Pressable>
          <View style={styles.totalDivider}/>
          <Pressable accessibilityRole="button" accessibilityLabel={`Available tokens, ${value(available)}`} onPress={onCredits} style={({ pressed }) => [styles.tokenTotal, pressed && styles.pressed]}>
            <Text style={styles.tokenTotalLabel}>Available</Text><Text numberOfLines={1} adjustsFontSizeToFit style={styles.tokenTotalValue}>{value(available)}</Text>
          </Pressable>
        </View>
      </LinearGradient>
      <Result loading={summary.loading || credits.loading} error={summary.error || credits.error} onRetry={refresh}/>
      <LinearGradient colors={['#F0E3FF', '#E6D4FA', '#F5EAFE']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.nandiCard}>
        <View style={styles.nandiIntro}>
          <View style={styles.nandiCopy}>
            <View style={styles.nandiTitleRow}><Sparkles size={19} color="#6821AA"/><Text accessibilityRole="header" style={styles.nandiTitle}>Ask Nandi</Text></View>
            <Text style={styles.nandiSubtitle}>Say “Hello Nandi” or type a request</Text>
            {Platform.OS !== 'web' && <View style={styles.wakeRow}>
              <Switch accessibilityLabel="Hello Nandi wake word" accessibilityState={{ disabled: !wake.loaded || (!voiceReady && !wake.enabled) }} value={wake.enabled} disabled={!wake.loaded || (!voiceReady && !wake.enabled)}
                onValueChange={() => void wake.toggle()} trackColor={{ false: '#C3B8D2', true: '#52B788' }} thumbColor="#FFFFFF" style={styles.wakeSwitch}/>
              <Text style={styles.wakeLabel}>{voiceReady ? wake.enabled ? 'Wake word enabled' : 'Wake word off' : wake.enabled ? 'Wake word paused' : 'Voice unavailable'}</Text>
            </View>}
          </View>
          <View style={styles.nandiArtWrap}><View style={styles.nandiHalo}/><Image source={artwork.mascot} resizeMode="contain" style={styles.nandiArt} alt="" accessible={false}/></View>
        </View>
        <View style={styles.nandiComposer}>
          <TextInput value={nandiMessage} onChangeText={setNandiMessage} accessibilityLabel="Message Nandi" placeholder="Message Nandi…" placeholderTextColor={color.muted}
            returnKeyType="send" onSubmitEditing={openNandiMessage} maxLength={2000} style={styles.nandiInput}/>
          <Pressable accessibilityRole="button" accessibilityLabel={nandiMessage.trim() ? 'Send message to Nandi' : voiceReady ? 'Start talking to Nandi' : 'Open Nandi text chat'}
            onPress={() => nandiMessage.trim() ? openNandiMessage() : onAgent(voiceReady)} style={({ pressed }) => [styles.nandiMic, pressed && styles.pressed]}>
            {nandiMessage.trim() || !voiceReady ? <ChevronRight size={23} color={color.white}/> : <Mic size={24} color={color.white}/>}
          </Pressable>
        </View>
        {Platform.OS !== 'web' && <AgentWakeWord active={voiceReady} workspaceId={workspaceId} onWake={() => onAgent(true)} hideControls/>}
        {(voiceNotice || wake.enabled || !!wake.status) && <Text accessibilityLiveRegion="polite" style={styles.nandiStatus}>
          {voiceNotice || (wake.enabled && wake.listening ? '● Listening for “Hello Nandi”' : wake.status || 'Starting wake listening…')}
        </Text>}
      </LinearGradient>
      <View style={styles.nandiQuickSection}><View style={styles.nandiQuickHeading}><Text accessibilityRole="header" style={styles.sectionTitle}>Quick actions</Text>
        <Pressable accessibilityRole="button" onPress={() => onAgent()}><Text style={styles.allActions}>All actions  ›</Text></Pressable></View>
        <View style={styles.nandiQuickGrid}>
          {[
            { label: 'Create post', prompt: 'Create a social post', icon: <Layers3 size={18} color="#722FC1"/> },
            { label: 'Write email', prompt: 'Write an email campaign', icon: <Mail size={18} color="#722FC1"/> },
            { label: 'Send SMS', prompt: 'Create a customer message', icon: <MessageSquareText size={18} color="#722FC1"/> },
            { label: 'SEO article', prompt: 'Create an SEO blog article', icon: <FileText size={18} color="#722FC1"/> },
          ].map(item => <Pressable key={item.label} accessibilityRole="button" onPress={() => onAgent(false, item.prompt)}
            style={({ pressed }) => [styles.nandiQuick, pressed && styles.pressed]}>{item.icon}<Text style={styles.nandiQuickLabel}>{item.label}</Text><ChevronRight size={15} color="#8D69AC"/></Pressable>)}
        </View>
      </View>
      <View style={styles.attentionSection}><Text accessibilityRole="header" style={styles.sectionTitle}>Needs attention</Text>
        <Result loading={tasks.loading} error={tasks.error} onRetry={tasks.refresh}/>
        <View style={styles.attentionRow}>{(['callback', 'reply', 'action'] as const).map(kind => {
          const count = tasks.data ? attention[kind].length : undefined;
          const palette = queueColors[kind];
          return <Pressable key={kind} accessibilityRole="button" accessibilityLabel={`${count ?? 'Loading'} ${queueLabels[kind]}`} accessibilityState={{ disabled: !tasks.data }}
            disabled={!tasks.data} onPress={() => setQueue(kind)} style={({ pressed }) => [styles.attentionBox, { backgroundColor: palette.background }, pressed && styles.pressed]}>
            <View style={styles.attentionTop}><View style={styles.attentionIcon}>{kind === 'callback' ? <PhoneCall size={17} color={palette.ink}/> : kind === 'reply' ? <MessageSquareText size={17} color={palette.ink}/> : <Sparkles size={17} color={palette.ink}/>}</View>
              <ChevronRight size={15} color={palette.ink}/></View>
            <Text style={[styles.attentionNumber, { color: palette.ink }]}>{count == null ? '—' : number.format(count)}</Text>
            <Text style={styles.attentionLabel}>{queueLabels[kind]}</Text>
          </Pressable>;
        })}</View>
      </View>
      <View style={styles.twoMetrics}>
        <SmallMetric label="Reputation" value={reputation} detail={summary.data ? `${summary.data.reviewCount} reviews` : undefined} icon={<Star size={19} color={tileTones.reputation.ink}/>} tone={tileTones.reputation} onPress={() => onOpen('/reputation?tab=reviews')}/>
        <SmallMetric label="Ad daily budget" value={summary.data ? money(summary.data.adBudgetDailyCents) : '—'} detail={summary.data ? `${money(summary.data.totalSpendCents)} spent in 30 days` : undefined}
          icon={<Coins size={19} color={tileTones.budget.ink}/>} tone={tileTones.budget} onPress={() => onOpen('/ads')}/>
      </View>
      <View style={styles.countCard}>{counts.map((item, index) => <CountTile key={item.label} index={index} icon={item.icon} tone={item.tone} wideIcon={item.wideIcon} value={value(item.amount)} label={item.label} onPress={() => onOpen(item.path)}/>)}</View>
      {summary.data?.asOf && <Text style={styles.updated}>Updated {new Date(summary.data.asOf).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</Text>}
      <DashboardActivity api={api} onOpen={onOpen}/>
      <DashboardPerformance api={api} workspaceId={workspaceId} platforms={platforms} onOpen={onOpen}/>
    </ScrollView>
    {queue && <AttentionDialog queue={queue} rows={queueRows} timezone={timezone} onClose={() => setQueue(undefined)} onOpen={onOpen}/>}
  </>;
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: color.lavender },
  page: { width: '100%', maxWidth: 660, alignSelf: 'center', padding: 10, paddingBottom: 24, gap: 8 },
  grow: { flex: 1, minWidth: 0 }, pressed: { opacity: .82, transform: [{ scale: .98 }] },
  tokensCard: { borderRadius: 21, padding: 13, gap: 6, overflow: 'hidden' },
  tokensTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tokensTitle: { fontFamily: font.bold, color: color.white, fontSize: 19, letterSpacing: -.5 },
  tokensSubtitle: { fontFamily: font.regular, color: '#E8DCF7', fontSize: 11, marginTop: 1 },
  heroIconButton: { width: 44, height: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF30', borderWidth: 1, borderColor: '#FFFFFF49' },
  usageLine: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  usageLabel: { fontFamily: font.medium, color: '#E8DCF7', fontSize: 10 },
  usagePercent: { fontFamily: font.semibold, color: color.white, fontSize: 11 },
  progressTrack: { height: 8, borderRadius: 8, overflow: 'hidden', backgroundColor: '#FFFFFF4A' },
  progressFill: { height: '100%', borderRadius: 8, backgroundColor: '#E6C8FF' },
  tokensDivider: { height: 1, backgroundColor: '#FFFFFF55', marginTop: 1 },
  tokensTotals: { flexDirection: 'row', alignItems: 'stretch' },
  tokenTotal: { flex: 1, gap: 1, minWidth: 0, minHeight: 44, paddingHorizontal: 4, paddingVertical: 1 },
  tokenTotalLabel: { fontFamily: font.medium, color: '#E9DDF7', fontSize: 11 },
  tokenTotalValue: { fontFamily: font.bold, color: color.white, fontSize: 23, letterSpacing: -.6 },
  totalDivider: { width: 1, backgroundColor: '#FFFFFF77', marginHorizontal: 13 },
  nandiCard: { borderRadius: 22, borderWidth: 1, borderColor: '#DBC4F7', padding: 13, overflow: 'hidden', gap: 7 },
  nandiIntro: { minHeight: 123, flexDirection: 'row', alignItems: 'center' },
  nandiCopy: { flex: 1, minWidth: 0, gap: 4, zIndex: 1 },
  nandiTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  nandiTitle: { fontFamily: font.bold, fontSize: 25, letterSpacing: -.6, color: '#35174F' },
  nandiSubtitle: { fontFamily: font.medium, fontSize: 12, color: '#4C3267', lineHeight: 17 },
  nandiArtWrap: { width: 127, height: 119, alignItems: 'center', justifyContent: 'center' },
  nandiHalo: { position: 'absolute', width: 108, height: 108, borderRadius: 55, backgroundColor: '#FFFFFF8A', borderWidth: 1, borderColor: '#FFFFFFB8' },
  nandiArt: { width: 127, height: 119 },
  wakeRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 2 },
  wakeSwitch: { transform: [{ scaleX: .78 }, { scaleY: .78 }], marginLeft: -6, marginRight: -4 },
  wakeLabel: { fontFamily: font.semibold, fontSize: 11, color: '#4C3267' },
  nandiComposer: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 48, backgroundColor: color.white, borderRadius: 25, borderWidth: 1, borderColor: '#CDB7EA', padding: 4, paddingLeft: 14, shadowColor: '#6E30A1', shadowOpacity: .12, shadowRadius: 7, elevation: 2 },
  nandiInput: { flex: 1, minWidth: 0, minHeight: 38, paddingVertical: 4, color: color.ink, fontFamily: font.regular, fontSize: 14 },
  nandiMic: { width: 40, height: 40, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#7422D3' },
  nandiStatus: { fontFamily: font.medium, color: '#7C3550', fontSize: 11, lineHeight: 16 },
  nandiQuickSection: { gap: 7, paddingHorizontal: 2, paddingTop: 3 },
  nandiQuickHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  allActions: { fontFamily: font.semibold, color: '#7336B3', fontSize: 12 },
  nandiQuickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  nandiQuick: { width: '49%', flexGrow: 1, minHeight: 48, borderRadius: 13, borderWidth: 1, borderColor: '#DECDF0', backgroundColor: '#FCF9FF', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, gap: 8 },
  nandiQuickLabel: { flex: 1, fontFamily: font.semibold, color: '#32184B', fontSize: 12 },
  twoMetrics: { flexDirection: 'row', gap: 8 },
  smallMetric: { flex: 1, minWidth: 0, minHeight: 70, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 8, paddingVertical: 7, backgroundColor: color.white, borderWidth: 1, borderColor: color.border, borderRadius: 16 },
  smallMetricIcon: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: color.sky },
  metricCopy: { flex: 1, minWidth: 0 },
  metricLabel: { fontFamily: font.medium, color: color.muted, fontSize: 10 },
  smallMetricValue: { fontFamily: font.bold, color: color.ink, fontSize: 16, letterSpacing: -.3 },
  metricDetail: { fontFamily: font.regular, color: color.muted, fontSize: 9, lineHeight: 13 },
  countCard: { flexDirection: 'row', flexWrap: 'wrap', borderRadius: 19, borderWidth: 1, borderColor: color.border, backgroundColor: color.white, overflow: 'hidden' },
  countTile: { width: '33.3333%', minWidth: 0, minHeight: 65, paddingHorizontal: 8, paddingVertical: 7, justifyContent: 'center', gap: 3 },
  countTopBorder: { borderBottomWidth: 1, borderBottomColor: color.border },
  countSideBorder: { borderRightWidth: 1, borderRightColor: color.border },
  countValueRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  countIcon: { width: 25, height: 25, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  countIconWide: { width: 44 },
  platformIconStack: { flexDirection: 'row', alignItems: 'center' },
  platformIconOverlap: { marginLeft: -5 },
  countValue: { fontFamily: font.bold, color: color.ink, fontSize: 16, letterSpacing: -.4, flexShrink: 1 },
  countLabel: { fontFamily: font.regular, color: color.muted, fontSize: 10 },
  updated: { fontFamily: font.regular, color: color.muted, fontSize: 10, marginTop: -7, textAlign: 'right' },
  attentionSection: { gap: 7 },
  sectionTitle: { fontFamily: font.bold, color: color.ink, fontSize: 17, letterSpacing: -.4, marginLeft: 2 },
  attentionRow: { flexDirection: 'row', gap: 7 },
  attentionBox: { flex: 1, minWidth: 0, minHeight: 92, borderRadius: 14, paddingHorizontal: 8, paddingVertical: 7, justifyContent: 'space-between', borderWidth: 1, borderColor: '#FFFFFFC0' },
  attentionTop: { flexDirection: 'row', justifyContent: 'space-between' },
  attentionIcon: { width: 25, height: 25, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFFB8' },
  attentionNumber: { fontFamily: font.bold, fontSize: 23, lineHeight: 25 },
  attentionLabel: { fontFamily: font.medium, color: color.ink, fontSize: 11, lineHeight: 14 },
  dialogBackdrop: { flex: 1, backgroundColor: '#21152C91', alignItems: 'center', justifyContent: 'center', padding: 16 },
  dialogPanel: { width: '100%', maxWidth: 560, maxHeight: '82%', borderRadius: 23, backgroundColor: color.white, overflow: 'hidden' },
  dialogHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 15 },
  dialogHeaderIcon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF37' },
  dialogTitle: { fontFamily: font.bold, color: color.white, fontSize: 20 },
  dialogSubtitle: { fontFamily: font.regular, color: '#F1E8F9', fontSize: 11, marginTop: 3 },
  closeButton: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF35' },
  dialogScroll: { flexShrink: 1 },
  dialogContent: { padding: 14, gap: 10 },
  dialogItem: { padding: 12, gap: 6, borderWidth: 1, borderLeftWidth: 4, borderColor: color.border, borderRadius: 16, backgroundColor: color.white },
  dialogItemTop: { flexDirection: 'row', alignItems: 'center', gap: 7, justifyContent: 'space-between' },
  sourceIcon: { width: 34, height: 34, borderRadius: 11, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  dialogItemName: { flex: 1, fontFamily: font.bold, color: color.ink, fontSize: 15 },
  dueBadge: { fontFamily: font.semibold, color: color.indigo, fontSize: 10, backgroundColor: color.white, overflow: 'hidden', paddingHorizontal: 7, paddingVertical: 4, borderRadius: 9 },
  dialogItemTitle: { fontFamily: font.semibold, color: color.ink, fontSize: 13 },
  dialogMeta: { fontFamily: font.regular, color: color.muted, fontSize: 11 },
  dialogDescription: { fontFamily: font.regular, color: color.ink, fontSize: 12, lineHeight: 18 },
  dialogActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 3 },
  dialogFooter: { padding: 12, borderTopWidth: 1, borderTopColor: color.border },
  emptyText: { fontFamily: font.regular, color: color.muted, fontSize: 14, textAlign: 'center', padding: 18 },
});
