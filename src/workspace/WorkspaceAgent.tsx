import AsyncStorage from '@react-native-async-storage/async-storage';
import { ArrowRight, ArrowUp, Bot, Check, FileText, Globe2, Mail, MessageSquareText, Mic, MicOff, Pencil, PhoneOff, ShieldCheck, Sparkles, Volume2, VolumeX } from 'lucide-react-native';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Image, Keyboard, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { AgentVoice } from './AgentVoice';
import { AgentLiveVoice } from './AgentLiveVoice';
import { AgentWakeWord } from './AgentWakeWord';
import { saveAllVoiceCommand } from './agent-save-command';
import { ReportAiContent } from './ReportAiContent';
import { Action, ActionGradient, Card, IconButton, Note, Result, Sheet, artwork, styles as ui, useRemote } from './NativeUI';
import { errorMessage, type NativeApi } from './native-api';
import { color, font } from './theme';

const endpoint = '/api/ai/workspace-agent';
const maxMessageLength = 2000;
let agentMountSequence = 0;
const conversationLanguages = [
  ['auto', 'Auto'], ['en', 'English'], ['fr', 'Français'], ['hi', 'हिन्दी'],
  ['gu', 'ગુજરાતી'], ['ta', 'தமிழ்'], ['te', 'తెలుగు'], ['zh', '中文'], ['ja', '日本語'],
  ['es', 'Español'], ['ar', 'العربية'],
] as const;
const actionLabels = {
  post: 'Open social post draft', month: 'Open social month planner',
  email: 'Open email draft', emailMonth: 'Open email month planner',
  message: 'Open message draft', messageMonth: 'Open message month planner',
  article: 'Open SEO article draft', articleMonth: 'Open SEO month planner',
  image: 'Open image generation', video: 'Open video generation', ads: 'Open advertising',
  planner: 'Open Marketing Calendar', brand: 'Open Brand DNA',
  content: 'Open Media Library', products: 'Open Products', connections: 'Open Connections',
} as const;
export type AgentAction = { id: keyof typeof actionLabels; brief?: string; month?: string };
type AgentProposal = { id: string; kind: 'post' | 'email' | 'message' | 'article'; title: string; body: string; platform?: string; scheduledAt?: string };
type SavedDraft = { kind: AgentProposal['kind']; id: string; title: string; openUrl: string };
type ChatMessage = { role: 'user' | 'assistant'; text: string; action?: AgentAction | null; proposals?: AgentProposal[] };
type AgentReply = { reply: string; action?: AgentAction | null; proposals?: AgentProposal[]; balance: number };
type VoiceState = 'idle' | 'starting' | 'recording' | 'stopping' | 'ready' | 'uploading' | 'speaking' | 'muted';
type VoiceControl = { id: number; action: 'type' | 'mute' | 'resume' | 'end' | 'retry' | 'interrupt' };
type Capabilities = {
  workspaceId: string; accountId: string; provider: string; consent: string;
  textAvailable: boolean; voiceAvailable: boolean; liveAvailable?: boolean; balance: number; chatCost: number; voiceCost: number;
};

const starters = [
  ['Plan a month', 'Help me plan a month of marketing. Ask me what I want to achieve.'],
  ['Create a post', 'Help me draft a social post for this business.'],
  ['Draft an email', 'Help me draft a marketing email for this business.'],
  ['Write an article', 'Help me draft an SEO article for this business.'],
  ['Draft a message', 'Help me draft a marketing message for this business.'],
] as const;

const proposalLabels = { post: 'Social post', email: 'Email', message: 'Message', article: 'SEO article' } as const;
const voiceWaveShape = [.2, .33, .46, .25, .58, .77, .37, .88, .54, 1, .63, .8, .43, .68, .34, .51, .26, .39, .18];
const proposalColors = { post: '#7140A7', email: '#B85A8F', message: '#2C7B8D', article: '#51864E' } as const;
function proposalIcon(kind: AgentProposal['kind'], ink: string) {
  return kind === 'post' ? <FileText size={18} color={ink}/> : kind === 'email' ? <Mail size={18} color={ink}/>
    : kind === 'message' ? <MessageSquareText size={18} color={ink}/> : <FileText size={18} color={ink}/>;
}
function ProposalCard({ proposal, saved, saving, error, onSave, onOpen, onEdit }: {
  proposal: AgentProposal; saved?: SavedDraft; saving: boolean; error?: string; onSave: () => void; onOpen?: (path: string) => void; onEdit: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const ink = proposalColors[proposal.kind];
  const scheduled = proposal.scheduledAt ? new Date(proposal.scheduledAt) : null;
  const date = scheduled && Number.isFinite(scheduled.getTime()) ? scheduled.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : null;
  return <View style={[styles.proposalCard, { borderColor: ink + '55' }]}>
    <View style={styles.proposalHeader}><View style={[styles.proposalIcon, { backgroundColor: ink + '1C' }]}>{proposalIcon(proposal.kind, ink)}</View>
      <View style={ui.grow}><Text style={[styles.proposalType, { color: ink }]}>{proposalLabels[proposal.kind]} preview</Text>
        <Text style={styles.proposalTitle}>{proposal.title}</Text></View>
      {saved && <View style={styles.savedBadge}><Check size={12} color="#227750"/><Text style={styles.savedBadgeText}>Saved</Text></View>}
    </View>
    <Text selectable numberOfLines={expanded ? undefined : 3} style={styles.proposalBody}>{proposal.body}</Text>
    {!!proposal.platform && <Text style={styles.proposalMeta}>Platform: {proposal.platform}</Text>}
    <Text style={styles.proposalMeta}>{date ? `Proposed date: ${date}` : 'Draft date: tomorrow (editable in module)'} · Not scheduled</Text>
    {!!error && <Text accessibilityRole="alert" style={styles.proposalError}>{error}</Text>}
    <View style={styles.proposalActions}>
      <Action compact flex label={expanded ? 'Show less' : 'Review'} onPress={() => setExpanded(value => !value)}/>
      <Action compact flex label="Edit request" icon={<Pencil size={14} color={color.indigo}/>} onPress={onEdit}/>
    </View>
    {saved ? (onOpen && saved.openUrl.startsWith('/') && !saved.openUrl.startsWith('//') && <Action compact variant="primary" label="Open in module" icon={<ArrowRight size={15} color={color.white}/>} onPress={() => onOpen(saved.openUrl)}/>)
      : <Action compact variant="primary" label={saving ? 'Saving draft…' : 'Save draft'} disabled={saving} onPress={onSave}/>}
  </View>;
}

export function WorkspaceAgent({ api, active, workspaceId, businessPickerOpen, month, wakeRequest = 0, initialPrompt, onBack, onAction, onOpen, onPromptConsumed, onCredits, onBalanceRefresh }: {
  api: NativeApi; active: boolean; workspaceId: string; month: string; businessPickerOpen: boolean; wakeRequest?: number; initialPrompt?: { id: number; text: string };
  onBack: () => void; onAction: (action: AgentAction) => void; onOpen?: (path: string) => void; onPromptConsumed?: (id: number) => void;
  onCredits: () => void; onBalanceRefresh: () => void;
}) {
  const remote = useRemote<Capabilities>(api, active ? endpoint : null);
  const config = remote.data?.workspaceId === workspaceId ? remote.data : undefined;
  const consentKey = config ? `shivkara.agent-consent:${config.accountId}:${workspaceId}` : undefined;
  const consentVersion = config?.consent;
  const [permission, setPermission] = useState<{ key: string; version: string; accepted: boolean }>();
  const [privacy, setPrivacy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [privacyError, setPrivacyError] = useState('');
  const [message, setMessage] = useState('');
  const [language, setLanguage] = useState('auto');
  const [languageSheet, setLanguageSheet] = useState(false);
  const [customLanguage, setCustomLanguage] = useState('');
  const [history, setHistory] = useState<ChatMessage[]>([]);
  const [pending, setPending] = useState('');
  const [balance, setBalance] = useState<number>();
  const [busy, setBusy] = useState<'chat' | 'voice'>();
  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const [voiceControl, setVoiceControl] = useState<VoiceControl>();
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [voiceReply, setVoiceReply] = useState('');
  const [speakerOn, setSpeakerOn] = useState(true);
  const [liveFailed, setLiveFailed] = useState(false);
  const [liveUsage, setLiveUsage] = useState<{ seconds: number; credits: number }>();
  const [voiceLevel, setVoiceLevel] = useState(0);
  const [savingProposalId, setSavingProposalId] = useState<string>();
  const [savedProposals, setSavedProposals] = useState<Record<string, SavedDraft>>({});
  const [proposalErrors, setProposalErrors] = useState<Record<string, string>>({});
  const mountId = useRef<number>(0);
  if (!mountId.current) mountId.current = ++agentMountSequence;
  const localWakeSequence = useRef(0);
  const [wakeToken, setWakeToken] = useState<string | undefined>(wakeRequest > 0 ? `home:${wakeRequest}` : undefined);
  const [voiceError, setVoiceError] = useState('');
  const [error, setError] = useState('');
  const requestLock = useRef(false);
  const historyRef = useRef<ChatMessage[]>([]);
  const savedProposalsRef = useRef<Record<string, SavedDraft>>({});
  const voiceTurnGeneration = useRef(0);
  const lastAutoPrompt = useRef(0);
  const sendRef = useRef<(text?: string) => Promise<void>>(async () => undefined);
  const savingIds = useRef(new Set<string>());
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const composer = useRef<ComponentRef<typeof TextInput>>(null);
  const focusAfterVoice = useRef(false);
  const currentPermission = permission?.key === consentKey && permission?.version === consentVersion ? permission : undefined;
  const accepted = currentPermission?.accepted === true;
  const balanceLeft = balance ?? config?.balance;
  const working = !!busy;
  historyRef.current = history;
  savedProposalsRef.current = savedProposals;
  useEffect(() => { setLiveFailed(false); }, [workspaceId]);
  useEffect(() => { if (!active) voiceTurnGeneration.current++; }, [active]);
  useEffect(() => () => { voiceTurnGeneration.current++; }, []);

  useEffect(() => {
    if (!consentKey || !consentVersion) return;
    let alive = true;
    void AsyncStorage.getItem(consentKey).then(value => {
      if (alive) setPermission({ key: consentKey, version: consentVersion, accepted: value === consentVersion });
    }).catch(() => {
      if (alive) setPermission({ key: consentKey, version: consentVersion, accepted: false });
    });
    return () => { alive = false; };
  }, [consentKey, consentVersion]);

  useEffect(() => {
    let alive = true;
    void AsyncStorage.getItem(`shivkara.agent-language:${workspaceId}`).then(value => {
      if (alive && value && (conversationLanguages.some(([code]) => code === value) || /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(value))) setLanguage(value);
    }).catch(() => undefined);
    return () => { alive = false; };
  }, [workspaceId]);

  useEffect(() => {
    if (initialPrompt?.text.trim()) setMessage(initialPrompt.text.trim().slice(0, maxMessageLength));
  }, [initialPrompt?.id, initialPrompt?.text]);

  useEffect(() => { if (wakeRequest > 0) setWakeToken(`home:${wakeRequest}`); }, [wakeRequest]);

  function chooseLanguage(next: string) {
    setLanguage(next);
    void AsyncStorage.setItem(`shivkara.agent-language:${workspaceId}`, next);
  }

  async function saveConsent(allow: boolean) {
    if (!consentKey || !consentVersion || saving) return;
    setSaving(true);
    setPrivacyError('');
    try {
      if (allow) await AsyncStorage.setItem(consentKey, consentVersion);
      else await AsyncStorage.removeItem(consentKey);
      setPermission({ key: consentKey, version: consentVersion, accepted: allow });
      setPrivacy(false);
      if (!allow) { voiceTurnGeneration.current++; setHistory([]); setMessage(''); onBack(); }
    } catch { setPrivacyError('Your preference could not be saved. Try again.'); }
    finally { setSaving(false); }
  }

  async function chat(text: string, voiceGeneration?: number, isCurrent?: () => boolean) {
    if (!config) throw Error('AI Agent is unavailable right now.');
    const user: ChatMessage = { role: 'user', text };
    const messages = [...historyRef.current, user].slice(-9).map(({ role, text: content }) => ({ role, text: content }));
    const result = await api<AgentReply>({ path: endpoint, method: 'POST', body: {
      mode: 'chat', workspaceId, consent: config.consent, month, ...(language !== 'auto' ? { language } : {}), messages,
    } });
    if (isCurrent && !isCurrent() || voiceGeneration != null && (voiceGeneration !== voiceTurnGeneration.current || !active)) return result.reply;
    const next = [...historyRef.current, user, { role: 'assistant' as const, text: result.reply, action: result.action, proposals: result.proposals ?? [] }];
    historyRef.current = next;
    setHistory(next);
    setBalance(result.balance);
    onBalanceRefresh();
    return result.reply;
  }

  async function saveProposal(proposal: AgentProposal): Promise<SavedDraft | undefined> {
    if (!config || !accepted) return;
    if (savedProposals[proposal.id]) return savedProposals[proposal.id];
    if (savingIds.current.has(proposal.id)) return;
    savingIds.current.add(proposal.id);
    setSavingProposalId(proposal.id);
    setProposalErrors(previous => ({ ...previous, [proposal.id]: '' }));
    try {
      const result = await api<{ saved: SavedDraft; balance: number }>({ path: endpoint, method: 'POST', body: {
        mode: 'confirm', workspaceId, consent: config.consent, proposal,
      } });
      setSavedProposals(previous => ({ ...previous, [proposal.id]: result.saved }));
      setBalance(result.balance);
      onBalanceRefresh();
      return result.saved;
    } catch (failure) {
      setProposalErrors(previous => ({ ...previous, [proposal.id]: errorMessage(failure) }));
      remote.refresh();
    } finally {
      savingIds.current.delete(proposal.id);
      setSavingProposalId(undefined);
    }
  }

  async function send(override?: string) {
    const text = (override ?? message).trim();
    if (!config?.textAvailable || balanceLeft == null || balanceLeft < config.chatCost || !accepted || requestLock.current || !text) return;
    requestLock.current = true;
    setBusy('chat');
    setPending(text);
    setMessage('');
    setError('');
    Keyboard.dismiss();
    try {
      await chat(text);
    } catch (failure) {
      setError(errorMessage(failure));
      setMessage(previous => previous || text);
      setBalance(undefined);
      remote.refresh();
    } finally {
      requestLock.current = false;
      setPending('');
      setBusy(undefined);
    }
  }

  useEffect(() => { sendRef.current = send; });
  const autoPromptId = initialPrompt?.id;
  const autoPromptText = initialPrompt?.text;
  useEffect(() => {
    if (!active || !accepted || working || requestLock.current || !config?.textAvailable || balanceLeft == null || balanceLeft < config.chatCost || !autoPromptId || !autoPromptText || autoPromptId <= lastAutoPrompt.current) return;
    lastAutoPrompt.current = autoPromptId;
    onPromptConsumed?.(autoPromptId);
    void sendRef.current(autoPromptText);
  }, [active, accepted, working, config?.textAvailable, config?.chatCost, balanceLeft, autoPromptId, autoPromptText, onPromptConsumed]);

  async function transcribe(audio: string, handsFree = false): Promise<string | void> {
    if (!config?.voiceAvailable || !accepted || requestLock.current || balanceLeft == null || balanceLeft < config.voiceCost) throw Error('Voice input is unavailable right now.');
    let transcript = '';
    const voiceGeneration = voiceTurnGeneration.current;
    requestLock.current = true;
    setBusy('voice');
    setError('');
    try {
      const result = await api<{ text: string; balance: number }>({ path: endpoint, method: 'POST', body: {
        mode: 'voice', workspaceId, consent: config.consent, format: 'm4a', audio,
      } });
      if (voiceGeneration !== voiceTurnGeneration.current || !active || !accepted) return;
      transcript = result.text;
      setVoiceTranscript(result.text);
      setBalance(result.balance);
      onBalanceRefresh();
      if (!handsFree) {
        setMessage(previous => [previous.trim(), result.text].filter(Boolean).join(' ').slice(0, maxMessageLength));
        return;
      }
      const unsaved = [...new Map(history.flatMap(turn => turn.proposals ?? []).filter(proposal => !savedProposals[proposal.id]).map(proposal => [proposal.id, proposal])).values()];
      if (saveAllVoiceCommand(result.text, unsaved.length)) {
        let savedCount = 0;
        for (const proposal of unsaved) {
          if (voiceGeneration !== voiceTurnGeneration.current || !active || !accepted) return;
          if (await saveProposal(proposal)) savedCount++;
        }
        if (voiceGeneration !== voiceTurnGeneration.current || !active || !accepted) return;
        const reply = savedCount === unsaved.length ? `Saved ${savedCount} ${savedCount === 1 ? 'draft' : 'drafts'}. Open each in its module to review and publish when ready.`
          : `Saved ${savedCount} of ${unsaved.length} drafts. Please review the card errors and retry any that did not save.`;
        setHistory([...history, { role: 'user', text: result.text }, { role: 'assistant', text: reply }]);
        setVoiceReply(reply);
        return reply;
      }
      if (result.balance < config.chatCost) {
        setMessage(result.text);
        throw Error('Your message is ready, but more AI credits are needed for a reply.');
      }
      if (voiceGeneration !== voiceTurnGeneration.current || !active || !accepted) return;
      setBusy('chat');
      const reply = await chat(result.text, voiceGeneration);
      if (voiceGeneration !== voiceTurnGeneration.current || !active || !accepted) return;
      setVoiceReply(reply);
      return reply;
    } catch (failure) {
      if (voiceGeneration !== voiceTurnGeneration.current || !active || !accepted) return;
      setBalance(undefined);
      remote.refresh();
      if (handsFree && transcript) {
        setMessage(previous => previous || transcript);
        throw Object.assign(failure instanceof Error ? failure : new Error(errorMessage(failure)), { transcriptReady: true });
      }
      throw failure;
    } finally {
      requestLock.current = false;
      setBusy(undefined);
    }
  }

  async function liveDelegate(text: string, isCurrent: () => boolean): Promise<string> {
    if (!config || !accepted) throw Error('Nandi is unavailable right now.');
    const unsaved = [...new Map(historyRef.current.flatMap(turn => turn.proposals ?? [])
      .filter(proposal => !savedProposalsRef.current[proposal.id]).map(proposal => [proposal.id, proposal])).values()];
    if (saveAllVoiceCommand(text, unsaved.length)) {
      let savedCount = 0;
      for (const proposal of unsaved) {
        if (!isCurrent()) return '';
        if (await saveProposal(proposal)) savedCount++;
      }
      if (!isCurrent()) return '';
      const reply = savedCount === unsaved.length ? `Saved ${savedCount} ${savedCount === 1 ? 'draft' : 'drafts'}. Review each before publishing.`
        : `Saved ${savedCount} of ${unsaved.length} drafts. Please review the errors on screen.`;
      const next: ChatMessage[] = [...historyRef.current, { role: 'user', text }, { role: 'assistant', text: reply }];
      historyRef.current = next;
      setHistory(next);
      setVoiceReply(reply);
      return reply;
    }
    const reply = await chat(text, undefined, isCurrent);
    if (isCurrent()) setVoiceReply(reply);
    return reply;
  }

  const showPrivacy = active && !!config && !!currentPermission && (!accepted || privacy);
  if (!config || !currentPermission || remote.error) return <View style={styles.load}>
    <Result loading={remote.loading || (!!config && !currentPermission)} error={remote.error || (remote.data && !config ? 'The active business changed. Try again to reconnect.' : undefined)} onRetry={remote.refresh}/>
  </View>;

  const lowBalance = balanceLeft != null && config.textAvailable && balanceLeft < config.chatCost;
  const liveEnabled = config.liveAvailable === true && !liveFailed;
  const voiceActive = voiceState !== 'idle';
  const voiceTitle = voiceState === 'recording' ? 'Listening' : voiceState === 'speaking' ? 'Nandi is speaking'
    : voiceState === 'muted' ? 'Microphone muted' : voiceState === 'uploading' ? liveEnabled ? 'Nandi is working' : 'Understanding your request'
      : voiceState === 'ready' ? 'Recording ready' : 'Getting ready';
  const voiceDetail = voiceState === 'recording' ? liveEnabled ? 'Speak naturally. You can interrupt Nandi at any time.' : 'Speak naturally. I will respond when you pause.'
    : voiceState === 'speaking' ? 'You can interrupt, mute, or end this conversation.'
      : voiceState === 'muted' ? 'Tap Resume to continue the voice conversation.'
        : voiceState === 'uploading' ? liveEnabled ? 'Nandi is working. You can keep talking.' : 'Your recording is being transcribed.' : 'Preparing your microphone.';
  const latestTurn = history[history.length - 1];
  const liveProposals = latestTurn?.role === 'assistant' ? latestTurn.proposals ?? [] : [];
  const recentVoiceTurns = history.slice(-6);
  const shownVoiceTranscript = voiceTranscript && !history.slice(-2).some(turn => turn.role === 'user' && turn.text === voiceTranscript);
  const shownVoiceReply = voiceReply && !history.slice(-2).some(turn => turn.role === 'assistant' && turn.text === voiceReply);
  const requestVoiceControl = (action: VoiceControl['action']) => {
    if (action === 'type' || action === 'mute' || action === 'end' || action === 'interrupt') voiceTurnGeneration.current++;
    setVoiceControl(previous => ({ id: (previous?.id ?? 0) + 1, action }));
  };
  return <KeyboardAvoidingView style={ui.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView ref={scroll} style={styles.scroll} contentContainerStyle={styles.conversation} keyboardShouldPersistTaps="handled"
      onContentSizeChange={() => { if (!voiceActive && (pending || history.length)) scroll.current?.scrollToEnd({ animated: true }); }}>
      <View style={styles.agentHeader}>
        <View style={styles.agentAvatar}><Image alt="" accessibilityIgnoresInvertColors accessible={false} source={artwork.mascot} resizeMode="contain" style={styles.avatarImage}/></View>
        <View style={ui.grow}><Text accessibilityRole="header" style={styles.agentName}>Nandi</Text>
          <Text style={styles.agentCaption}>Your AI marketing partner</Text></View>
        <IconButton label="AI data sharing" disabled={working} onPress={() => { Keyboard.dismiss(); setPrivacyError(''); setPrivacy(true); }}>
          <ShieldCheck size={19} color={color.purple}/>
        </IconButton>
      </View>
      {accepted && <View style={styles.languageSection}><View style={styles.languageHeading}><Globe2 size={14} color={color.indigo}/>
        <Text style={styles.languageCaption}>Conversation language</Text></View><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.languages}>
        {conversationLanguages.map(([code, label]) => <Pressable key={code} accessibilityRole="button" accessibilityState={{ selected: language === code }}
          onPress={() => chooseLanguage(code)} style={({ pressed }) => [styles.language, language === code && styles.selectedLanguage, pressed && styles.pressed]}>
          <Text style={[styles.languageText, language === code && styles.selectedLanguageText]}>{label}</Text>
        </Pressable>)}
        <Pressable accessibilityRole="button" accessibilityState={{ selected: !conversationLanguages.some(([code]) => code === language) }}
          onPress={() => { setCustomLanguage(conversationLanguages.some(([code]) => code === language) ? '' : language); setLanguageSheet(true); }}
          style={({ pressed }) => [styles.language, !conversationLanguages.some(([code]) => code === language) && styles.selectedLanguage, pressed && styles.pressed]}>
          <Text style={[styles.languageText, !conversationLanguages.some(([code]) => code === language) && styles.selectedLanguageText]}>
            {!conversationLanguages.some(([code]) => code === language) ? language : 'Other language…'}
          </Text>
        </Pressable>
      </ScrollView></View>}
      {accepted && voiceActive && <View style={styles.voicePanel}>
        <LinearGradient colors={voiceState === 'muted' ? ['#D9D7E2', '#A9A5BD'] : ['#552A8D', '#9F5BD5', '#E48AC9']} style={styles.voiceOrb}>
          <Image alt="" accessibilityIgnoresInvertColors accessible={false} source={artwork.mascot} resizeMode="contain" style={styles.voiceMascot}/>
        </LinearGradient>
        <View accessibilityLabel={voiceState === 'recording' ? 'Live microphone activity' : 'Voice session'} style={styles.voiceWave}>
          {voiceWaveShape.map((shape, index) => <View key={index} style={[styles.voiceWaveBar, {
            height: 5 + Math.round((voiceState === 'recording' ? 35 * voiceLevel : 8) * shape),
            opacity: voiceState === 'muted' ? .35 : .6 + shape * .4,
          }]}/>)}
        </View>
        <View style={styles.voiceStatus}><View style={[styles.voiceDot, voiceState === 'muted' && styles.voiceDotMuted]}/>
          <Text accessibilityLiveRegion="polite" style={styles.voiceTitle}>{voiceTitle}</Text></View>
        <Text style={styles.voiceDetail}>{voiceDetail}</Text>
        {liveEnabled && liveUsage && <Text style={styles.voiceDetail}>
          Voice {Math.floor(liveUsage.seconds / 60)}:{String(liveUsage.seconds % 60).padStart(2, '0')} · {liveUsage.credits} credits used · {balanceLeft ?? '—'} available
        </Text>}
        {!!voiceError && <Text accessibilityRole="alert" style={styles.proposalError}>{voiceError}</Text>}
        {recentVoiceTurns.length > 0 && <View style={styles.voiceConversation} accessibilityLabel="Recent Nandi conversation">
          {recentVoiceTurns.map((turn, index) => <View key={index} style={[styles.bubble, turn.role === 'user' ? styles.user : styles.assistant]}>
            <Text style={[styles.speaker, turn.role === 'user' && styles.userText]}>{turn.role === 'user' ? 'You' : 'Nandi'}</Text>
            <Text selectable style={[styles.reply, turn.role === 'user' && styles.userText]}>{turn.text}</Text>
          </View>)}
        </View>}
        {!!shownVoiceTranscript && <View style={styles.transcriptCard}><Text style={styles.transcriptLabel}>You said</Text><Text selectable style={styles.transcriptText}>{voiceTranscript}</Text></View>}
        {!!shownVoiceReply && voiceState === 'speaking' && <View style={styles.transcriptCard}><Text style={styles.transcriptLabel}>Nandi</Text><Text style={styles.transcriptText}>{voiceReply}</Text></View>}
      </View>}
      {accepted && voiceActive && liveProposals.length > 0 && <View style={styles.liveDrafts}>
        <Text accessibilityRole="header" style={styles.liveDraftsTitle}>Drafts ready for review</Text>
        <Text style={styles.voiceDetail}>You can save a draft here, or say “save all drafts.”</Text>
        {liveProposals.map(proposal => <ProposalCard key={proposal.id} proposal={proposal} saved={savedProposals[proposal.id]}
          saving={savingProposalId === proposal.id} error={proposalErrors[proposal.id]} onSave={() => { void saveProposal(proposal); }} onOpen={onOpen}
          onEdit={() => { requestVoiceControl('type'); setMessage(`Please revise this ${proposalLabels[proposal.kind]} preview: ${proposal.title}. ${proposal.body}`.slice(0, maxMessageLength)); setTimeout(() => composer.current?.focus(), 70); }}/>) }
      </View>}
      {accepted && !voiceActive && !history.length && !pending && <View style={styles.welcome}>
        <LinearGradient colors={['#39205F', '#6E35A7', '#A269CC']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.intro}>
          <View style={ui.grow}><View style={styles.heroBadge}><Sparkles size={13} color="#FDE3FF"/><Text style={styles.heroBadgeText}>ASK NANDI</Text></View>
            <Text accessibilityRole="header" style={styles.heroTitle}>What can we make together?</Text>
            <Text style={styles.heroText}>Ask a question, plan a campaign, or start a draft using your business Brand DNA.</Text></View>
          <Image alt="" accessibilityIgnoresInvertColors accessible={false} source={artwork.mascot} resizeMode="contain" style={styles.mascot}/>
        </LinearGradient>
        <Text style={styles.starterTitle}>Try a prompt</Text>
        <View style={styles.starters}>{starters.map(([label, prompt]) => <Pressable key={label} accessibilityRole="button" disabled={!config.textAvailable}
          onPress={() => { setMessage(prompt); composer.current?.focus(); }} style={({ pressed }) => [styles.starter, pressed && styles.pressed]}>
          <Sparkles size={15} color={color.indigo}/><Text style={styles.starterText}>{label}</Text><ArrowRight size={15} color={color.indigo}/>
        </Pressable>)}</View>
      </View>}
      {!voiceActive && history.map(({ role, text, action, proposals }, index) => <View key={index} style={styles.turn}>
        <View style={[styles.bubble, role === 'user' ? styles.user : styles.assistant]}>
          <View style={styles.speakerRow}>{role === 'assistant' && <Bot size={14} color={color.indigo}/>}
            <Text style={[styles.speaker, role === 'user' && styles.userText]}>{role === 'user' ? 'You' : 'Nandi'}</Text></View>
          <Text selectable style={[styles.reply, role === 'user' && styles.userText]}>{text}</Text>
          {role === 'assistant' && <ReportAiContent api={api} source="agent" excerpt={text} label="Report response"/>}
        </View>
        {role === 'assistant' && action && Object.prototype.hasOwnProperty.call(actionLabels, action.id) && <View style={styles.handoff}>
          <View style={styles.handoffHeading}><Sparkles size={16} color={color.indigo}/><Text style={styles.handoffTitle}>Suggested next step</Text></View>
          <Text style={styles.handoffName}>{actionLabels[action.id]}</Text>
          {!!action.brief && <Text style={styles.handoffBrief}>{action.brief}</Text>}
          {!!action.month && <Text style={styles.handoffBrief}>Planning month: {action.month}</Text>}
          <View style={styles.proposalActions}>
            <Action compact flex label="Edit request" icon={<Pencil size={14} color={color.indigo}/>} onPress={() => { setMessage(`Please revise this request: ${action.brief || actionLabels[action.id]}`); composer.current?.focus(); }}/>
            <Action compact flex variant="primary" label="Review in editor" icon={<ArrowRight size={14} color={color.white}/>} disabled={working}
              onPress={() => { Keyboard.dismiss(); onAction(action); }}/>
          </View>
        </View>}
        {role === 'assistant' && proposals?.filter(proposal => proposal && Object.prototype.hasOwnProperty.call(proposalLabels, proposal.kind)).map(proposal =>
          <ProposalCard key={proposal.id} proposal={proposal} saved={savedProposals[proposal.id]} saving={savingProposalId === proposal.id} error={proposalErrors[proposal.id]}
            onSave={() => { void saveProposal(proposal); }} onOpen={onOpen}
            onEdit={() => { setMessage(`Please revise this ${proposalLabels[proposal.kind]} preview: ${proposal.title}. ${proposal.body}`.slice(0, maxMessageLength)); composer.current?.focus(); }}/>) }
      </View>)}
      {!voiceActive && pending && <View style={[styles.bubble, styles.user]}><Text style={[styles.speaker, styles.userText]}>You</Text><Text style={[styles.reply, styles.userText]}>{pending}</Text></View>}
      {!voiceActive && busy === 'chat' && <Text accessibilityLiveRegion="polite" style={ui.muted}>Nandi is working on your request…</Text>}
    </ScrollView>

    {accepted && <View style={[styles.footer, voiceActive && styles.footerLive]}>
      {!voiceActive && <>
      {!!error && <Note error>{error}</Note>}
      {!config.textAvailable && <Note>Ask your business administrator to configure the AI provider.</Note>}
      {lowBalance && <View style={styles.creditAlert}><View style={ui.grow}><Text style={ui.rowTitle}>More AI credits needed</Text>
        <Note>{balanceLeft} available · {config.chatCost} per reply</Note></View>
        <Action compact label="View credits" onPress={onCredits}/></View>}
      <TextInput ref={composer} style={styles.composer} accessibilityLabel="Your message" placeholder="Ask or describe what to create"
        placeholderTextColor={color.muted} multiline value={message} onChangeText={setMessage} maxLength={maxMessageLength}
        editable={config.textAvailable && !working}/>
      </>}
      <View style={voiceActive ? styles.voiceEngine : styles.composerBar}>
        {config.voiceAvailable && Platform.OS !== 'web' && <View style={ui.grow}>
          <AgentWakeWord active={active && !showPrivacy && !businessPickerOpen && !working && config.textAvailable && voiceState === 'idle' && balanceLeft != null && balanceLeft >= config.voiceCost + config.chatCost}
            language={language} workspaceId={workspaceId} onWake={() => setWakeToken(`agent:${mountId.current}:${++localWakeSequence.current}`)}/>
          {liveEnabled ? <AgentLiveVoice api={api} active={active && !showPrivacy && !businessPickerOpen}
            disabled={!config.textAvailable || (!voiceActive && working) || balanceLeft == null || balanceLeft < config.voiceCost + config.chatCost}
            workspaceId={workspaceId} consent={config.consent} month={month} language={language} wakeRequest={wakeToken}
            controlRequest={voiceControl} speakerOn={speakerOn} hideControls={voiceActive}
            onStateChange={next => { setVoiceState(next); if (next === 'idle') setLiveUsage(undefined); if (next === 'idle' && focusAfterVoice.current) {
              focusAfterVoice.current = false; setTimeout(() => composer.current?.focus(), 60); } }}
            onErrorChange={setVoiceError} onTranscriptChange={setVoiceTranscript} onSpokenChange={setVoiceReply}
            onDelegate={liveDelegate} onBalance={next => { setBalance(next); onBalanceRefresh(); }}
            onUsage={(seconds, credits) => setLiveUsage({ seconds, credits })}
            onUnavailable={detail => { setLiveFailed(true); setVoiceError(`Live voice is unavailable: ${detail}. Classic voice is available.`); }}/>
            : <AgentVoice active={active && !showPrivacy && !businessPickerOpen} disabled={!config.textAvailable || (!voiceActive && working) || balanceLeft == null || balanceLeft < config.voiceCost + config.chatCost}
              wakeRequest={wakeToken} controlRequest={voiceControl} hideControls={voiceActive} speechLanguage={language === 'auto' ? undefined : language}
              onStateChange={next => { setVoiceState(next); if (next === 'recording') { setVoiceTranscript(''); setVoiceReply(''); }
                if (next === 'idle' && focusAfterVoice.current) { focusAfterVoice.current = false; setTimeout(() => composer.current?.focus(), 60); } }}
              onLevelChange={setVoiceLevel} onErrorChange={setVoiceError} onTranscribe={transcribe}/>}
        </View>}
        {!voiceActive && <View style={styles.sendGroup}>
          <Note>{config.chatCost} credits / reply{config.voiceAvailable && Platform.OS !== 'web' ? ` · ${config.voiceCost} / voice` : ''}</Note>
          <Pressable accessibilityRole="button" accessibilityLabel="Send message" accessibilityState={{ disabled: !message.trim() || working || lowBalance || !config.textAvailable, busy: busy === 'chat' }}
            disabled={!message.trim() || working || lowBalance || !config.textAvailable}
            onPress={() => void send()} style={[styles.send, (!message.trim() || working || lowBalance || !config.textAvailable) && styles.sendDisabled]}>
            {!!message.trim() && !working && !lowBalance && config.textAvailable && <ActionGradient/>}
            <View style={ui.actionIcon}><ArrowUp size={21} color={color.white}/></View>
          </Pressable>
        </View>}
      </View>
      {voiceActive && <>
        <View style={styles.voiceActions}>
          <Action compact flex label="Type" icon={<Pencil size={16} color={color.indigo}/>} onPress={() => { focusAfterVoice.current = true; requestVoiceControl('type'); }}/>
          {liveEnabled && <Action compact flex label={speakerOn ? 'Speaker on' : 'Speaker off'}
            icon={speakerOn ? <Volume2 size={16} color={color.indigo}/> : <VolumeX size={16} color={color.indigo}/>}
            onPress={() => setSpeakerOn(value => !value)}/>}
          <Action compact flex label={voiceState === 'muted' ? 'Resume' : 'Mute'} icon={voiceState === 'muted' ? <Mic size={16} color={color.indigo}/> : <MicOff size={16} color={color.indigo}/>}
            onPress={() => requestVoiceControl(voiceState === 'muted' ? 'resume' : 'mute')}/>
          <Action compact flex label="End" tone="rose" icon={<PhoneOff size={16} color={color.danger}/>} onPress={() => requestVoiceControl('end')}/>
        </View>
        {!liveEnabled && voiceState === 'speaking' && <Action compact label="Interrupt and speak" onPress={() => requestVoiceControl('interrupt')}/>}
        {!liveEnabled && voiceState === 'ready' && <Action compact label="Retry recording" onPress={() => requestVoiceControl('retry')}/>}
      </>}
    </View>}

    {languageSheet && <Sheet title="Conversation language" onClose={() => setLanguageSheet(false)} footer={
      <Action label="Use this language" variant="primary" disabled={!/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(customLanguage.trim())}
        onPress={() => { chooseLanguage(customLanguage.trim()); setLanguageSheet(false); }}/>}>
      <Note>Enter a language code such as de, pt-BR, ko or bn. Auto follows the language you speak.</Note>
      <TextInput accessibilityLabel="Language code" value={customLanguage} onChangeText={setCustomLanguage}
        autoCapitalize="none" autoCorrect={false} placeholder="Language code" style={styles.languageInput}/>
    </Sheet>}

    {showPrivacy && <Sheet title="AI data sharing" busy={saving} onClose={accepted ? () => setPrivacy(false) : onBack} footer={<>
      <Action label={accepted ? 'Turn off sharing' : 'Not now'} flex disabled={saving}
        onPress={() => accepted ? void saveConsent(false) : onBack()}/>
      <Action label={accepted ? 'Done' : 'Allow data sharing'} variant="primary" flex disabled={saving}
        onPress={() => accepted ? setPrivacy(false) : void saveConsent(true)}/>
    </>}>
      <View style={styles.privacyIntro}><ShieldCheck size={28} color={color.purple}/><Text style={ui.heading}>Choose what you share</Text>
        <Note>Allow Shivkara AI to use the providers below when you send requests for this business.</Note></View>
      <Card><Text style={ui.rowTitle}>Messages and business context</Text>
        <Note>Your request, recent chat messages, and relevant Brand DNA, monthly plan, and catalog details are sent to {config.provider} so the Agent can answer in context.</Note></Card>
      {config.voiceAvailable && <Card><Text style={ui.rowTitle}>Voice commands</Text>
        <Note>{liveEnabled ? 'Nandi streams microphone audio to OpenAI during a live conversation and speaks while the business AI works. The microphone stops when you end or leave the screen. Muting stops sending microphone audio. Hello Nandi listens for the wake phrase while the app is open.' : 'OpenAI transcribes voice requests. Nandi responds after each request. Hello Nandi listens for the wake phrase while the app is open.'}</Note></Card>}
      <Action label="Read our privacy policy" compact onPress={() => {
        void Linking.openURL('https://shivkara.ai/privacy').catch(() => setPrivacyError('Could not open the privacy policy.'));
      }}/>
      {!!privacyError && <Note error>{privacyError}</Note>}
    </Sheet>}
  </KeyboardAvoidingView>;
}

const styles = StyleSheet.create({
  load: { flex: 1, padding: 16 },
  scroll: { flex: 1, backgroundColor: '#F8F5FC' },
  conversation: { width: '100%', maxWidth: 660, alignSelf: 'center', padding: 12, paddingBottom: 20, gap: 11 },
  agentHeader: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 9 },
  agentAvatar: { width: 43, height: 43, borderRadius: 14, backgroundColor: '#EDE2F7', alignItems: 'center', justifyContent: 'center' },
  avatarImage: { width: 40, height: 40 },
  agentName: { color: color.ink, fontFamily: font.bold, fontSize: 20, letterSpacing: -.4 },
  agentCaption: { color: color.muted, fontFamily: font.regular, fontSize: 11 },
  languageSection: { gap: 2 },
  languageInput: { minHeight: 48, color: color.ink, backgroundColor: color.paper, borderColor: color.border,
    borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, fontSize: 16, fontFamily: font.regular },
  languageHeading: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingLeft: 2 },
  languageCaption: { color: color.muted, fontFamily: font.medium, fontSize: 11 },
  welcome: { gap: 9 },
  intro: { minHeight: 142, flexDirection: 'row', gap: 7, alignItems: 'center', padding: 15, borderRadius: 21, overflow: 'hidden' },
  heroBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4, backgroundColor: '#FFFFFF2B', marginBottom: 10 },
  heroBadgeText: { color: '#FDE3FF', fontFamily: font.bold, fontSize: 10, letterSpacing: .8 },
  heroTitle: { color: color.white, fontFamily: font.bold, fontSize: 22, lineHeight: 25, marginBottom: 5, letterSpacing: -.5 },
  heroText: { color: '#F0E6F8', fontFamily: font.regular, fontSize: 11, lineHeight: 16 },
  mascot: { width: 79, height: 95 },
  starterTitle: { color: color.ink, fontFamily: font.bold, fontSize: 15, marginLeft: 2 },
  starters: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  starter: { minHeight: 48, width: '48.9%', flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, borderRadius: 13, borderWidth: 1, borderColor: '#E6D9F2', backgroundColor: color.white },
  starterText: { flex: 1, minWidth: 0, color: color.ink, fontFamily: font.semibold, fontSize: 11 },
  pressed: { opacity: .78, transform: [{ scale: .98 }] },
  voicePanel: { alignItems: 'center', justifyContent: 'center', gap: 11, padding: 19, paddingVertical: 31, borderRadius: 24, backgroundColor: color.white, borderWidth: 1, borderColor: '#E9DDF2', minHeight: 420 },
  voiceOrb: { width: 156, height: 156, borderRadius: 78, alignItems: 'center', justifyContent: 'center', shadowColor: '#7A3DAE', shadowOpacity: .25, shadowRadius: 20, elevation: 9 },
  voiceMascot: { width: 132, height: 132 },
  voiceWave: { height: 50, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 3, marginTop: 2 },
  voiceWaveBar: { width: 4, borderRadius: 3, backgroundColor: '#A34CDE' },
  voiceStatus: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 6 },
  voiceDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#30B48D' },
  voiceDotMuted: { backgroundColor: '#9B96AA' },
  voiceTitle: { color: color.ink, fontFamily: font.bold, fontSize: 22 },
  voiceDetail: { color: color.muted, fontFamily: font.regular, fontSize: 12, textAlign: 'center', lineHeight: 18 },
  voiceConversation: { width: '100%', gap: 8, paddingTop: 4 },
  transcriptCard: { width: '100%', padding: 11, gap: 4, borderRadius: 13, backgroundColor: '#F6F0FB', borderWidth: 1, borderColor: '#EBDDF3' },
  transcriptLabel: { color: color.indigo, fontFamily: font.bold, fontSize: 10, textTransform: 'uppercase', letterSpacing: .5 },
  transcriptText: { color: color.ink, fontFamily: font.regular, fontSize: 13, lineHeight: 19 },
  voiceActions: { width: '100%', flexDirection: 'row', gap: 6 },
  liveDrafts: { gap: 8, paddingVertical: 6 },
  liveDraftsTitle: { color: color.ink, fontFamily: font.bold, fontSize: 17 },
  turn: { width: '100%', gap: 8 },
  bubble: { maxWidth: '95%', borderRadius: 18, padding: 12, gap: 5 },
  user: { alignSelf: 'flex-end', backgroundColor: '#5A2B88', borderBottomRightRadius: 5 },
  assistant: { alignSelf: 'flex-start', backgroundColor: color.white, borderWidth: 1, borderColor: '#E5D9F0', borderBottomLeftRadius: 5 },
  speakerRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  speaker: { fontFamily: font.bold, fontSize: 11, color: color.purple },
  reply: { fontFamily: font.regular, fontSize: 14, lineHeight: 21, color: color.ink },
  userText: { color: color.white },
  handoff: { gap: 7, padding: 12, borderWidth: 1, borderColor: '#E3D4F0', backgroundColor: '#F3EAFB', borderRadius: 16 },
  handoffHeading: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  handoffTitle: { color: color.indigo, fontFamily: font.semibold, fontSize: 11 },
  handoffName: { color: color.ink, fontFamily: font.bold, fontSize: 15 },
  handoffBrief: { color: color.ink, fontFamily: font.regular, fontSize: 12, lineHeight: 17 },
  proposalCard: { gap: 8, padding: 12, backgroundColor: color.white, borderWidth: 1, borderRadius: 16 },
  proposalHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  proposalIcon: { width: 35, height: 35, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  proposalType: { fontFamily: font.semibold, fontSize: 10, textTransform: 'uppercase', letterSpacing: .4 },
  proposalTitle: { color: color.ink, fontFamily: font.bold, fontSize: 15 },
  proposalBody: { color: color.ink, fontFamily: font.regular, fontSize: 12, lineHeight: 18 },
  proposalMeta: { color: color.muted, fontFamily: font.medium, fontSize: 11 },
  proposalError: { color: color.danger, fontFamily: font.medium, fontSize: 11 },
  proposalActions: { flexDirection: 'row', gap: 7 },
  savedBadge: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, paddingVertical: 4, backgroundColor: '#E4F4E9', borderRadius: 9 },
  savedBadgeText: { color: '#227750', fontFamily: font.semibold, fontSize: 10 },
  footer: { width: '100%', maxWidth: 660, alignSelf: 'center', padding: 10, gap: 7, borderTopWidth: 1, borderTopColor: color.border, backgroundColor: color.white },
  footerLive: { borderTopColor: '#E9DDF2', backgroundColor: '#FCF9FF' },
  composer: { minHeight: 48, maxHeight: 112, color: color.ink, backgroundColor: color.paper, borderColor: color.border, borderWidth: 1, borderRadius: 14, paddingHorizontal: 11, paddingVertical: 10, fontSize: 16, fontFamily: font.regular, textAlignVertical: 'top' },
  composerBar: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 6 },
  voiceEngine: { height: 0, overflow: 'hidden' },
  sendGroup: { flexDirection: 'row', gap: 7, alignItems: 'center', marginLeft: 'auto' },
  send: { backgroundColor: color.purple, width: 44, minHeight: 44, borderRadius: 22, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  sendDisabled: { opacity: .6 },
  creditAlert: { flexDirection: 'row', alignItems: 'center', padding: 10, borderRadius: 14, backgroundColor: color.gold, gap: 8 },
  languages: { gap: 7, paddingVertical: 8 },
  language: { borderWidth: 1, borderColor: color.border, borderRadius: 18, paddingHorizontal: 11, paddingVertical: 7, backgroundColor: color.white },
  selectedLanguage: { backgroundColor: color.purple, borderColor: color.purple },
  languageText: { color: color.purple, fontFamily: font.regular, fontSize: 12 },
  selectedLanguageText: { color: color.white, fontFamily: font.bold },
  privacyIntro: { padding: 15, gap: 9, borderRadius: 18, backgroundColor: color.lavender },
});
