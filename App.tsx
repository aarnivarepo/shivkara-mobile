import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, useFonts } from '@expo-google-fonts/inter';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { CircleAlert } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, Keyboard, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import Browser from './src/workspace/Browser';
import { AmbassadorWelcome, GeneratingAmbassador } from './src/workspace/Ambassador';
import { AdsWorkspace } from './src/workspace/Assets';
import type { BrowserHandle, ComposeResult, LeadSummary } from './src/workspace/browser-types';
import { CreateDefaults, CreateHome, Wizard } from './src/workspace/Create';
import { formats, initialDefaults, isGenerationRequest, isSavedGeneration, monthCounts, platforms, type Defaults, type Format, type Request } from './src/workspace/compose';
import { channels, currentMonth, type Channel, type ContentData, type ContentItem } from './src/workspace/content';
import Directory from './src/workspace/Directory';
import Landing from './src/workspace/Landing';
import Leads from './src/workspace/Leads';
import { isAccountScreen, isMarketingPath, moduleForPath, readWorkspacePath, workspaceUrl } from './src/workspace/modules';
import { HomeHeading, InboxScreen } from './src/workspace/OverviewScreens';
import { MobileDashboard } from './src/workspace/MobileDashboard';
import { NativeApprovals, NativeMarketingHub, NativeReminders } from './src/workspace/MobileOperations';
import type { AdDraft, CreditData, Identity, InboxData, OverviewKind, OverviewResult, OverviewValues, TodayData } from './src/workspace/overview';
import { generationActivity, workspaceError, workspaceTimeout } from './src/workspace/requests';
import { emailCampaignDestination } from './src/workspace/email-campaign';
import { MarketingMenu, MobileHeader, MobileTabs, type Tab } from './src/workspace/Shell';
import { EngageEntry } from './src/workspace/EngageHeader';
import { MobileEngage, type EngageSection } from './src/workspace/MobileEngage';
import { ContentPlanner, SocialTopicDetail } from './src/workspace/Studio';
import { WorkspaceAgent, type AgentAction } from './src/workspace/WorkspaceAgent';
import { BusinessDirectory } from './src/workspace/BusinessPicker';
import { MobileContent, type ContentEntry } from './src/workspace/MobileContent';
import { MobileManage, type ConnectionResult, type ManageDestination } from './src/workspace/MobileManage';
import { NativeSignIn } from './src/workspace/NativeSignIn';
import { Action, Note, Page, Result } from './src/workspace/NativeUI';
import { nativeRequestError, type MediaUpload, type NativeCall } from './src/workspace/native-api';
import { creationCalendarPath, nativeChannelDestination, nativeCreateDestination, nativeDestination, nativeEngageDestination, nativeMonthlyDestination, type NativeChannelRoute } from './src/workspace/native-routing';
import { color, font } from './src/workspace/theme';

if (Platform.OS !== 'web') void SplashScreen.preventAutoHideAsync().catch(() => undefined);

type Screen = 'landing' | 'signIn' | 'directory' | 'workspace' | 'today' | 'engage' | 'inbox' | 'planner' | 'channelHome' | 'leads' | 'approvals' | 'reminders' | 'marketingHub' | 'create' | 'defaults' | 'wizard' | 'manage' | 'contentLibrary' | 'guide' | 'ads' | 'socialTopic';
type AfterSignIn = 'today' | 'leads' | 'planner' | 'guide' | Format;
type ComposePending = { id: number; resolve: (value: unknown) => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout>; writes: boolean };
type NativePending = Pick<ComposePending, 'resolve' | 'reject' | 'timer'> & { path?: string };
type Panel = { data?: OverviewValues[OverviewKind]; loading?: boolean; error?: string };
type ReadPending = { id: number; timer: ReturnType<typeof setTimeout>; append: boolean };
type Auth = 'checking' | 'guest' | 'signed-in';

const nativeTabs: Partial<Record<Screen, Tab>> = { today: 'home', engage: 'engage', inbox: 'engage', create: 'marketing', planner: 'marketing', channelHome: 'marketing', socialTopic: 'marketing', marketingHub: 'marketing', directory: 'manage', leads: 'engage', approvals: 'home', reminders: 'home', manage: 'manage', contentLibrary: 'content', guide: 'home', ads: 'manage' };
const workspaceHeaders = new Set(['/dashboard/details', '/dashboard/ideas', '/marketing', '/posts', '/posts/new', '/emails', '/emails/new', '/emails/generate-month', '/sms', '/sms/new', '/sms/generate-month', '/seo', '/seo/new']);
const isContentPath = (path: string | null) => /^\/(?:media|content|studio|videos|products)(?:\/|$)/.test(path ?? '');
const isManagePath = (path: string | null) => /^\/(?:manage|brand-dna|brand-book|connections|patients|support|subscription)(?:\/|$)/.test(path ?? '');
const isEngagePath = (path: string | null) => !!path && ['/marketing-calendar', '/calls', '/inbox', '/reputation', '/reputation/reviews'].includes(path.replace(/\/$/, ''));
const isHomePath = (path: string | null) => /^\/(?:dashboard|marketing-calendar|approvals|agents|inbox|calls|reputation)(?:\/|$)/.test(path ?? '');
const agentDestinations: Partial<Record<AgentAction['id'], string>> = {
  image: '/media?generate=image', video: '/media?generate=video', ads: '/ads',
  brand: '/brand-dna', content: '/media', products: '/products', connections: '/connections',
};

function MobileApp() {
  const preview = Platform.OS === 'web';
  const [screen, setScreen] = useState<Screen>('landing');
  const [directoryBack] = useState<Screen>('landing');
  const [uri, setUri] = useState<string | undefined>(() => preview ? undefined : workspaceUrl('/login'));
  const [browserRevision, setBrowserRevision] = useState(0);
  const [auth, setAuth] = useState<Auth>(preview ? 'guest' : 'checking');
  const [sessionError, setSessionError] = useState('');
  const [manageView, setManageView] = useState<ManageDestination>({ view: 'directory' });
  const [contentEntry, setContentEntry] = useState<ContentEntry>();
  const [contentVisited, setContentVisited] = useState(false);
  const [agentVisited, setAgentVisited] = useState(false);
  const [guideWakeRequest, setGuideWakeRequest] = useState(0);
  const [guidePrompt, setGuidePrompt] = useState<{ id: number; text: string; workspaceId?: string }>();
  const [providerVisible, setProviderVisible] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [connection, setConnection] = useState<ConnectionResult>();
  const [path, setPath] = useState<string | null>(null);
  const [pageReady, setPageReady] = useState(false);
  const [canGoBack, setCanGoBack] = useState(false);
  const [webModal, setWebModal] = useState(false);
  const [webEditor, setWebEditor] = useState(false);
  const [marketingOpen, setMarketingOpen] = useState(false);
  const [businessPickerOpen, setBusinessPickerOpen] = useState(false);
  const [webHeader, setWebHeader] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [leads, setLeads] = useState<LeadSummary[] | null>();
  const [defaults, setDefaults] = useState<Defaults>(initialDefaults);
  const [format, setFormat] = useState<Format>('post');
  const [month, setMonth] = useState(currentMonth);
  const [activeChannel, setActiveChannel] = useState<Channel>('social');
  const [channelStatus, setChannelStatus] = useState<NativeChannelRoute['status']>('all');
  const [channelDate, setChannelDate] = useState<string>();
  const [channelPlatform, setChannelPlatform] = useState<string>();
  const [selectedTopic, setSelectedTopic] = useState<ContentItem>();
  const [wizardPrefill, setWizardPrefill] = useState<{ month?: string; brief?: string; date?: string; campaignId?: string; emailType?: string }>({});
  const [panels, setPanels] = useState<Partial<Record<OverviewKind, Panel>>>({});
  const [activity, setActivity] = useState<ReturnType<typeof generationActivity>>();
  const [inboxQuery, setInboxQuery] = useState('');
  const [engageSectionState, setEngageSectionState] = useState<EngageSection>('calendar');
  const [engageFocus, setEngageFocus] = useState<string>();
  const [engageDate, setEngageDate] = useState<string>();
  const [engageRevision, setEngageRevision] = useState(0);
  const browser = useRef<BrowserHandle>(null);
  const wizardBack = useRef<Screen>('create');
  const channelBack = useRef<Screen>('create');
  const operationsBack = useRef<Screen>('today');
  const guideBack = useRef<Screen>('create');
  const guidePromptSequence = useRef(0);
  const [agentHandoff, setAgentHandoff] = useState<Screen | null>(null);
  const manageBack = useRef<Screen>('manage');
  const manageTrail = useRef<ManageDestination[]>([]);
  const workspaceBack = useRef<Screen>('today');
  const homeNavigation = useRef(false);
  const afterSignIn = useRef<AfterSignIn | null>(null);
  const signingOut = useRef(false);
  const reportedPath = useRef<string | null>(null);
  const composeId = useRef(0);
  const composePending = useRef<ComposePending | undefined>(undefined);
  const nativePending = useRef(new Map<number, NativePending>());
  const leadId = useRef(0);
  const leadTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const readId = useRef(0);
  const reads = useRef<Partial<Record<OverviewKind, ReadPending>>>({});
  const signedIn = auth === 'signed-in';
  const identity = panels.identity?.data as Identity | undefined;
  const todayData = panels.today?.data as TodayData | undefined;
  const creditBalance = (panels.credits?.data as CreditData | undefined)?.balance;
  const business = identity?.business || todayData?.business;
  const contentQuery = month + '|' + (todayData?.timezone || '');
  const contentPanel = panels.content;
  const loadedContent = contentPanel?.data as ContentData | undefined;
  const content = loadedContent?.month === month ? loadedContent : undefined;
  const topic = selectedTopic ? content?.items.find((item) => item.id === selectedTopic.id && item.social) || selectedTopic : undefined;
  const runningDrafts = content?.items.some((item) => ['queued', 'running', 'processing'].includes(item.social?.generation?.status ?? '')) ?? false;

  function openManage(destination: ManageDestination, useCurrent = false) {
    manageBack.current = useCurrent && screen !== 'manage' ? screen : 'manage';
    manageTrail.current = [];
    setManageView(destination);
    setScreen('manage');
  }

  function openManageDetail(destination: ManageDestination) {
    manageTrail.current.push(manageView);
    setManageView(destination);
  }

  function handleNativeRoute(destination: string) {
    if (!signedIn && !preview) return false;
    if (signedIn && (destination === '/approvals' || destination === '/reminders' || destination === '/marketing')) {
      operationsBack.current = screen === 'workspace' ? workspaceBack.current : screen;
      setMarketingOpen(false);
      setScreen(destination === '/approvals' ? 'approvals' : destination === '/reminders' ? 'reminders' : 'marketingHub');
      return true;
    }
    const engage = signedIn ? nativeEngageDestination(destination) : null;
    if (engage) {
      setMarketingOpen(false);
      setEngageSectionState(engage.section);
      setEngageFocus(engage.id);
      setEngageDate(engage.date);
      setEngageRevision(value => value + 1);
      setScreen('engage');
      return true;
    }
    const monthly = nativeMonthlyDestination(destination);
    if (monthly) {
      setMarketingOpen(false);
      if (monthly.month) setMonth(monthly.month);
      setActiveChannel(monthly.channel);
      wizardBack.current = 'channelHome';
      setWizardPrefill({ month: monthly.month, brief: monthly.brief });
      setFormat(monthly.format);
      setScreen('wizard');
      return true;
    }
    const creation = nativeCreateDestination(destination);
    if (creation) {
      setMarketingOpen(false);
      if (screen !== 'wizard') wizardBack.current = screen === 'workspace' ? 'channelHome' : screen === 'landing' ? 'create' : screen;
      if (screen === 'workspace') setActiveChannel(creation.format === 'post' ? 'social' : 'messages');
      setWizardPrefill({ month: creation.month, date: creation.date, brief: creation.brief });
      setFormat(creation.format);
      setScreen('wizard');
      return true;
    }
    const email = emailCampaignDestination(destination);
    if (email) {
      setMarketingOpen(false);
      if (screen !== 'wizard') wizardBack.current = screen === 'workspace' ? 'channelHome' : screen === 'landing' ? 'create' : screen;
      if (screen === 'workspace') setActiveChannel('email');
      setWizardPrefill(email);
      setFormat('email');
      setScreen('wizard');
      return true;
    }
    if (destination.startsWith('/seo/new')) {
      const url = new URL(destination, 'https://shivkara.ai');
      const supported = new Set(['month', 'date', 'idea', 'topic']);
      if (url.pathname === '/seo/new' && url.origin === 'https://shivkara.ai' && [...url.searchParams.keys()].every(key => supported.has(key))) {
        setMarketingOpen(false);
        if (screen !== 'wizard') wizardBack.current = screen === 'workspace' ? 'channelHome' : screen === 'landing' ? 'create' : screen;
        if (screen === 'workspace') setActiveChannel('seo');
        const month = url.searchParams.get('month') || '';
        const date = url.searchParams.get('date') || '';
        setWizardPrefill({
          brief: (url.searchParams.get('idea') || url.searchParams.get('topic') || '').slice(0, 3000),
          month: /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : undefined,
          date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : undefined,
        });
        setFormat('article');
        setScreen('wizard');
        return true;
      }
    }
    const channel = nativeChannelDestination(destination);
    if (channel) {
      setMarketingOpen(false);
      if (screen !== 'channelHome') channelBack.current = screen === 'workspace' ? workspaceBack.current : screen;
      if (channel.month) setMonth(channel.month);
      setActiveChannel(channel.channel);
      setChannelStatus(channel.status);
      setChannelDate(channel.date);
      setChannelPlatform(channel.platform);
      setScreen('channelHome');
      return true;
    }
    const target = nativeDestination(destination);
    if (!target) return false;
    setMarketingOpen(false);
    if (target.screen === 'disabled') {
      openManage({ view: 'directory' });
      setError('This setting is unavailable in the mobile app.');
    }
    else if (target.screen === 'manage') openManage(target.destination, ['/businesses', '/notifications', '/profile'].includes(destination.split('?')[0]));
    else if (target.screen === 'contentLibrary') {
      setContentEntry(target.destination);
      setContentVisited(true);
      setScreen('contentLibrary');
    } else setScreen('ads');
    return true;
  }

  function openWorkspace(destination: string) {
    setMarketingOpen(false);
    if (destination === '/dashboard' && signedIn) { setScreen('today'); return; }
    if (handleNativeRoute(destination)) return;
    if (screen !== 'workspace' && (screen !== 'wizard' || wizardBack.current !== 'workspace')) {
      workspaceBack.current = screen === 'wizard' ? wizardBack.current : screen;
    }
    afterSignIn.current = null;
    homeNavigation.current = isHomePath(destination.split('?')[0]);
    const url = workspaceUrl(destination);
    setError(undefined);
    setPageReady(false);
    setWebModal(false);
    setWebEditor(false);
    if (url === uri) browser.current?.navigate(url);
    else setUri(url);
    setScreen('workspace');
  }

  function openChannel(destination: string) {
    const entry = (Object.entries(channels) as [Channel, typeof channels[Channel]][]).find(([, value]) => value.path === destination.split('?')[0]);
    if (!entry) return openWorkspace(destination);
    if (handleNativeRoute(destination)) return;
    signIn();
  }

  function activate(next: AfterSignIn, prefill = wizardPrefill) {
    if (next === 'today' && signedIn) { setScreen('today'); return; }
    if (next === 'today' || next === 'leads' || next === 'planner' || next === 'guide') setScreen(next);
    else { setFormat(next); setScreen('wizard'); }
  }

  function signIn(next: AfterSignIn = 'today', signup = false) {
    if (signedIn && !signup) return activate(next);
    if (signup || preview) openWorkspace(signup ? '/signup' : '/login?callbackUrl=%2Fdashboard');
    else setScreen('signIn');
    afterSignIn.current = next;
  }

  function startWizard(next: Format, selectedMonth?: string, brief?: string, date?: string) {
    wizardBack.current = screen === 'landing' ? 'create' : screen;
    const prefill = { month: selectedMonth, brief, date };
    setWizardPrefill(prefill);
    if (!signedIn && !preview) return signIn(next);
    activate(next, prefill);
  }

  function openGuide(startVoice = false, prompt?: string) {
    if (startVoice === true) setGuideWakeRequest(value => value + 1);
    if (prompt?.trim()) setGuidePrompt({ id: ++guidePromptSequence.current, text: prompt.trim(), workspaceId: identity?.workspaceId });
    if (screen === 'guide') return;
    guideBack.current = screen === 'landing' ? 'create' : screen;
    setAgentVisited(true);
    if (signedIn) setScreen('guide');
    else signIn('guide');
  }

  function openAgentAction(action: AgentAction) {
    if (Object.prototype.hasOwnProperty.call(formats, action.id)) {
      startWizard(action.id as Format, action.month, action.brief);
      return;
    }
    if (action.id === 'planner') {
      if (action.month) setMonth(action.month);
      setAgentHandoff('planner');
      setScreen('planner');
      return;
    }
    const destination = agentDestinations[action.id];
    if (!destination) return;
    const target = nativeDestination(destination);
    if (!target || target.screen === 'disabled') return;
    if (target.screen === 'manage') openManage(target.destination, true);
    else if (handleNativeRoute(destination)) setAgentHandoff(target.screen);
  }

  function openModule(destination: string) {
    if (Object.values(channels).some(channel => channel.path === destination.split('?')[0])) return openChannel(destination);
    if (isMarketingPath(destination.split('?')[0])) return openWorkspace(destination);
    if (destination === '/dashboard') return signedIn || preview ? setScreen('today') : signIn();
    if (destination === '/ads') return signedIn || preview ? setScreen('ads') : openWorkspace(destination);
    if (destination !== '/leads') return openWorkspace(destination);
    if (preview) return openWorkspace('/inbox');
    signIn('leads');
  }

  function selectTab(tab: Tab) {
    setAgentHandoff(null);
    if (tab === 'home' && signedIn) {
      setScreen('today'); return;
    }
    if (tab === 'marketing') {
      setMarketingOpen(true);
      return;
    }
    if (tab === 'engage') {
      if (signedIn) {
        setEngageSectionState('calendar');
        setEngageFocus(undefined);
        setEngageDate(undefined);
        setEngageRevision(value => value + 1);
        setScreen('engage');
        return;
      }
      return setScreen('engage');
    }
    if (tab === 'content') {
      setContentEntry({ section: 'products' });
      setContentVisited(true);
      setScreen('contentLibrary');
      return;
    }
    if (tab === 'manage') return openManage({ view: 'directory' });
    setScreen(tab === 'home' ? 'today' : 'manage');
  }

  function selectTopic(item: ContentItem) {
    if (!item.social) return openWorkspace(item.path);
    setSelectedTopic(item);
    setScreen('socialTopic');
  }

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardOpen(false));
    return () => { show.remove(); hide.remove(); };
  }, []);

  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem('shivkara.creation-defaults').then((saved) => {
      if (!saved || !active) return;
      const settings = JSON.parse(saved) as Defaults;
      if (settings && Object.hasOwn(platforms, settings.platform) && monthCounts.includes(settings.count)) setDefaults(settings);
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  const request: Request = (input) => {
    if (preview) return Promise.reject(new Error('Live generation and draft saving run in the iOS and Android apps.'));
    if (!signedIn || !browser.current) return Promise.reject(new Error('Sign in to Shivkara to continue.'));
    if (!pageReady) return Promise.reject(new Error('Shivkara is still connecting. Wait a moment and try again.'));
    if (composePending.current) return Promise.reject(new Error('Wait for the current request to finish.'));
    const generating = isGenerationRequest(input);
    const writes = !generating || isSavedGeneration(input);
    const id = ++composeId.current;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (composePending.current?.id !== id) return;
        composePending.current = undefined;
        setActivity(undefined);
        reject(new Error(workspaceError(408, null, writes)));
      }, workspaceTimeout(input) + 5000);
      composePending.current = { id, resolve, reject, timer, writes };
      if (generating) {
        Keyboard.dismiss();
        if (screen !== 'wizard' || (format !== 'article' && format !== 'email')) setActivity(generationActivity(input));
      }
      if (!browser.current?.compose(id, input)) {
        clearTimeout(timer);
        composePending.current = undefined;
        setActivity(undefined);
        reject(new Error('This action is not ready. Refresh and try again.'));
      }
    });
  };

  function finishRequest({ id, status, data }: ComposeResult) {
    const native = nativePending.current.get(id);
    if (native) {
      nativePending.current.delete(id);
      clearTimeout(native.timer);
      if (status >= 200 && status < 300 && data != null) native.resolve(data);
      else {
        native.reject(new Error(nativeRequestError(status, data, native.path)));
        if (status === 401 && signedIn) readOverview('identity');
      }
      return;
    }
    const current = composePending.current;
    if (!current || current.id !== id) return;
    clearTimeout(current.timer);
    composePending.current = undefined;
    setActivity(undefined);
    if (status >= 200 && status < 300 && data != null) return current.resolve(data);
    if (status === 402) readOverview('credits');
    current.reject(new Error(workspaceError(status, data, current.writes, creditBalance)));
  }

  const sendNative = useCallback((invoke: (id: number) => boolean, timeout: number, path?: string) => new Promise<unknown>((resolve, reject) => {
    const id = ++composeId.current;
    const timer = setTimeout(() => {
      nativePending.current.delete(id);
      reject(new Error('Shivkara took too long to respond. Try again.'));
    }, timeout);
    nativePending.current.set(id, { resolve, reject, timer, path });
    if (!invoke(id)) {
      nativePending.current.delete(id);
      clearTimeout(timer);
      reject(new Error('Shivkara is still connecting.'));
    }
  }), []);

  const nativeApi = useCallback(async <T,>(call: NativeCall): Promise<T> => {
    if (!pageReady || !browser.current) throw Error('Shivkara is still connecting.');
    if (!signedIn && call.path !== '/api/auth/forgot-password') throw Error('Sign in to continue.');
    return await sendNative(id => browser.current?.nativeCall(id, call) ?? false, 310000, call.path) as T;
  }, [pageReady, sendNative, signedIn]);

  const upload = useCallback<MediaUpload>((file, fields, progress, target) => {
    if (!signedIn || !pageReady || !browser.current) return Promise.reject(new Error('Select a business before uploading.'));
    return browser.current.upload(file, fields, progress, target);
  }, [pageReady, signedIn]);

  const readOverview = useCallback((kind: OverviewKind, offset = 0, query = '') => {
    if (preview || !browser.current) return;
    clearTimeout(reads.current[kind]?.timer);
    const id = ++readId.current;
    const timer = setTimeout(() => {
      if (reads.current[kind]?.id !== id) return;
      delete reads.current[kind];
      if (kind === 'identity') {
        setSessionError('Could not check your sign-in. Check the connection and retry.');
        signingOut.current = false;
      }
      setPanels((previous) => ({ ...previous, [kind]: { data: previous[kind]?.data, error: 'This page is taking longer to load.' } }));
    }, kind === 'content' ? 50000 : 25000);
    reads.current[kind] = { id, timer, append: offset > 0 };
    setPanels((previous) => ({ ...previous, [kind]: { data: previous[kind]?.data, loading: true } }));
    browser.current.readOverview(id, kind, offset, query);
  }, [preview]);

  function finishOverview({ id, kind, status, data }: OverviewResult) {
    const current = reads.current[kind];
    if (current?.id !== id) return;
    clearTimeout(current.timer);
    delete reads.current[kind];
    if (kind === 'identity') {
      setSessionError('');
      if (status === 401) {
        const wasSignedIn = signedIn || signingOut.current;
        setAuth('guest');
        if (wasSignedIn) {
          signingOut.current = false;
          afterSignIn.current = null;
          Object.values(reads.current).forEach(read => clearTimeout(read.timer));
          reads.current = {};
          nativePending.current.forEach(pending => { clearTimeout(pending.timer); pending.reject(Error('Signed out.')); });
          nativePending.current.clear();
          const runningRequest = composePending.current;
          if (runningRequest) {
            clearTimeout(runningRequest.timer);
            runningRequest.reject(Error('Signed out.'));
            composePending.current = undefined;
          }
          setActivity(undefined); setPanels({}); setLeads(undefined); setSelectedTopic(undefined);
          setInboxQuery(''); setContentVisited(false); setContentEntry(undefined); setAgentVisited(false); setGuidePrompt(undefined); setManageView({ view: 'directory' });
          setAgentHandoff(null);
          setConnection(undefined); setMarketingOpen(false); setBusinessPickerOpen(false); setScreen('landing');
        } else setPanels(previous => ({ ...previous, identity: {} }));
        return;
      }
      if (status !== 200 || !data || typeof data !== 'object') {
        setSessionError('Could not check your sign-in. Try again.');
        signingOut.current = false;
        setPanels(previous => ({ ...previous, identity: { data: previous.identity?.data } }));
        return;
      }
      if (signingOut.current) {
        signingOut.current = false;
        setError('Sign-out could not be confirmed. Try again.');
      }
      setAuth('signed-in');
      const currentWorkspace = (data as Identity).workspaceId;
      if (identity && identity.workspaceId !== currentWorkspace) {
        Object.values(reads.current).forEach(read => clearTimeout(read.timer));
        reads.current = {};
        nativePending.current.forEach(pending => { clearTimeout(pending.timer); pending.reject(Error('Business switched.')); });
        nativePending.current.clear();
        setPanels({ identity: { data: data as Identity } });
        setSelectedTopic(undefined); setLeads(undefined); setInboxQuery(''); setContentEntry(undefined); setConnection(undefined);
        if ((screen === 'workspace' || path === '/dashboard') && !isAccountScreen(path)) browser.current?.reload();
      }
      if (auth === 'checking' || screen === 'signIn' || screen === 'workspace' && path?.startsWith('/onboarding')) {
        const next = afterSignIn.current;
        afterSignIn.current = null;
        if (next === 'leads' || next === 'planner' || next === 'guide') setScreen(next);
        else if (next && next !== 'today') activate(next);
        else if (path?.startsWith('/onboarding') || !currentWorkspace) openManage({ view: 'add-business' });
        else if (screen !== 'workspace' || isAccountScreen(path) || path === '/dashboard') setScreen('today');
      }
    }
    if (status !== 200 || !data || typeof data !== 'object') {
      setPanels((previous) => ({ ...previous, [kind]: { data: previous[kind]?.data, error: status === 401 ? 'Your session has expired. Sign in again.' : 'This page could not load.' } }));
      return;
    }
    setPanels((previous) => {
      if (kind === 'inbox' && current.append && previous.inbox?.data) {
        const next = data as InboxData;
        const before = (previous.inbox.data as InboxData).threads;
        const seen = new Set(before.map((thread) => thread.id));
        return { ...previous, inbox: { data: { ...next, threads: [...before, ...next.threads.filter((thread) => !seen.has(thread.id))] } } };
      }
      return { ...previous, [kind]: { data: data as OverviewValues[OverviewKind] } };
    });
  }

  useEffect(() => {
    if (preview || !pageReady || !signedIn || connecting) return;
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') readOverview('identity');
    });
    return () => subscription.remove();
  }, [connecting, pageReady, preview, readOverview, signedIn]);

  useEffect(() => {
    if (!connecting) return;
    const timeout = setTimeout(() => browser.current?.cancelConnection('Provider authorization timed out. Try again.'), 5 * 60_000);
    return () => clearTimeout(timeout);
  }, [connecting]);

  async function authenticate(email: string, password: string) {
    await sendNative(id => browser.current?.signIn(id, email, password) ?? false, 60000);
    readOverview('identity');
  }

  function signOut() {
    if (!browser.current || signingOut.current) return;
    signingOut.current = true;
    setError(undefined);
    browser.current.signOut();
  }

  const backFromManage = useCallback(() => {
    const last = manageTrail.current.pop();
    if (last) setManageView(last);
    else if (manageView.view === 'add-business') setManageView({ view: 'businesses' });
    else if (manageView.view === 'months') setManageView({ view: 'brand' });
    else if (manageBack.current !== 'manage') setScreen(manageBack.current);
    else if (manageView.view !== 'directory') setManageView({ view: 'directory' });
    else setScreen('today');
  }, [manageView.view]);

  useEffect(() => {
    if (!pageReady || !signedIn) return;
    if (screen === 'today' || screen === 'inbox' || screen === 'ads') readOverview(screen, 0, screen === 'inbox' ? inboxQuery : '');
  }, [inboxQuery, pageReady, readOverview, screen, signedIn]);

  useEffect(() => {
    if (pageReady && signedIn && (screen === 'planner' || screen === 'channelHome' || screen === 'socialTopic')) readOverview('content', 0, contentQuery);
  }, [contentQuery, pageReady, readOverview, screen, signedIn]);

  useEffect(() => {
    if (!pageReady || !signedIn || !runningDrafts || !['planner', 'channelHome', 'socialTopic'].includes(screen)) return;
    const interval = setInterval(() => {
      if (!reads.current.content) readOverview('content', 0, contentQuery);
    }, 10000);
    return () => clearInterval(interval);
  }, [contentQuery, pageReady, readOverview, runningDrafts, screen, signedIn]);

  useEffect(() => {
    if (!pageReady || !signedIn) return;
    if (screen === 'create' || screen === 'wizard' || screen === 'guide' || screen === 'ads' || screen === 'planner' || screen === 'channelHome') readOverview('credits');
  }, [pageReady, readOverview, screen, signedIn]);

  useEffect(() => {
    if (pageReady && signedIn && !todayData && (screen === 'planner' || screen === 'wizard')) readOverview('today');
  }, [pageReady, readOverview, screen, signedIn, todayData]);

  const goBack = useCallback(() => {
    if (connecting) browser.current?.cancelConnection();
    else if (marketingOpen) setMarketingOpen(false);
    else if (screen === 'directory') setScreen(directoryBack === 'directory' ? 'today' : directoryBack);
    else if (screen === 'leads') setScreen('directory');
    else if (screen === 'guide') setScreen(guideBack.current);
    else if (agentHandoff === screen) { setAgentHandoff(null); setScreen('guide'); }
    else if (screen === 'defaults') setScreen('create');
    else if (screen === 'ads') setScreen('manage');
    else if (screen === 'socialTopic') setScreen('planner');
    else if (screen === 'wizard') {
      if (wizardBack.current === 'workspace') {
        const moduleCalendar = creationCalendarPath(format);
        if (moduleCalendar) browser.current?.returnTo(workspaceUrl(moduleCalendar));
      }
      setScreen(wizardBack.current);
    }
    else if (screen === 'signIn') setScreen('landing');
    else if (screen === 'manage') backFromManage();
    else if (screen === 'contentLibrary') setScreen('today');
    else if (screen === 'channelHome') setScreen(channelBack.current);
    else if (screen === 'approvals' || screen === 'reminders' || screen === 'marketingHub') setScreen(operationsBack.current);
    else if (screen === 'create' || screen === 'engage' || screen === 'inbox' || screen === 'planner') setScreen(signedIn || preview ? 'today' : 'landing');
    else if (screen === 'workspace') {
      if (error) setError(undefined);
      else if (webModal) browser.current?.closeModal();
      else if (webEditor) browser.current?.backFromEditor();
      else if (signedIn && (path === '/posts/new' || path === '/sms/new')) {
        browser.current?.returnTo(workspaceUrl(path === '/posts/new' ? '/posts' : '/sms'));
      }
      else if (path === '/media/create') browser.current?.navigate(workspaceUrl('/media'));
      else if (signedIn && path === '/dashboard') return false;
      else if (signedIn && isEngagePath(path)) {
        if (path === '/marketing-calendar') setScreen('today');
        else browser.current?.navigate(workspaceUrl('/marketing-calendar'));
      }
      else if (canGoBack && signedIn && (homeNavigation.current || (isMarketingPath(path) && path !== '/marketing'))) browser.current?.back();
      else if (signedIn && isHomePath(path) && path !== '/dashboard') browser.current?.navigate(workspaceUrl('/dashboard'));
      else if (signedIn && workspaceBack.current === 'today' && path !== '/dashboard') browser.current?.navigate(workspaceUrl('/dashboard'));
      else if (signedIn || preview) setScreen(workspaceBack.current);
      else if (canGoBack) browser.current?.back();
      else setScreen('landing');
    } else if (screen === 'today' && preview) setScreen('landing');
    else return false;
    return true;
  }, [agentHandoff, backFromManage, canGoBack, connecting, directoryBack, error, format, marketingOpen, path, preview, screen, signedIn, webEditor, webModal]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', goBack);
    return () => subscription.remove();
  }, [goBack]);

  const loadLeads = useCallback(() => {
    clearTimeout(leadTimer.current);
    setLeads(undefined);
    leadId.current += 1;
    browser.current?.readLeads(leadId.current);
    leadTimer.current = setTimeout(() => setLeads(null), 15000);
  }, []);

  useEffect(() => {
    if (screen !== 'leads' || !pageReady) return;
    const start = setTimeout(loadLeads, 0);
    return () => {
      clearTimeout(start);
      clearTimeout(leadTimer.current);
      leadId.current += 1;
    };
  }, [loadLeads, pageReady, screen]);

  function handleLocation(url: string, history?: boolean) {
    const currentPath = readWorkspacePath(url);
    setPath(currentPath);
    if (history !== undefined) {
      setCanGoBack(history);
      return;
    }
    setPageReady(true);
    const previous = reportedPath.current;
    reportedPath.current = currentPath;
    if (isHomePath(currentPath)) homeNavigation.current = true;
    if (screen === 'workspace' && currentPath?.startsWith('/onboarding') && handleNativeRoute(currentPath)) return;
    if (isAccountScreen(currentPath)) {
      if (!previous || !isAccountScreen(previous) || signingOut.current || auth === 'checking') readOverview('identity');
      return;
    }
    if (screen === 'workspace' && handleNativeRoute(new URL(url).pathname + new URL(url).search + new URL(url).hash)) return;
    if (!previous || isAccountScreen(previous) || previous === '/businesses' || currentPath === '/dashboard' || currentPath === '/admin') {
      if (previous === '/businesses') {
        Object.values(reads.current).forEach((read) => clearTimeout(read.timer));
        reads.current = {};
        setPanels({});
        setSelectedTopic(undefined);
        if (workspaceBack.current === 'socialTopic') workspaceBack.current = 'planner';
        setLeads(undefined);
        setInboxQuery('');
      }
      readOverview('identity');
    }
    if (signedIn && afterSignIn.current && (currentPath === '/dashboard' || currentPath === '/admin')) {
      const next = afterSignIn.current;
      afterSignIn.current = null;
      if (currentPath !== '/admin' && next !== 'today') activate(next);
    }
  }

  const visiblePath = !pageReady && uri ? readWorkspacePath(uri) : path;
  const dashboardOpen = screen === 'workspace' && signedIn && visiblePath === '/dashboard' && !providerVisible && !webModal && !webEditor;
  const calendarOpen = visiblePath === '/marketing-calendar';
  const contentTab = isEngagePath(visiblePath) ? 'engage' : isHomePath(visiblePath) ? 'home' : isMarketingPath(visiblePath) ? 'marketing' : isContentPath(visiblePath) ? 'content' : 'manage';
  const showFooter = (signedIn || (preview && screen !== 'landing')) && screen !== 'wizard' && screen !== 'defaults' && !connecting && !keyboardOpen && !(screen === 'workspace' && (webModal || webEditor));
  const headers: Partial<Record<Screen, string>> = { today: 'Home', engage: 'Shivkara AI', inbox: 'Engage', planner: 'Planner', channelHome: 'Shivkara AI', socialTopic: 'Social topic', directory: 'Business tools', leads: 'Leads', manage: 'Shivkara AI', contentLibrary: 'Shivkara AI', guide: 'Shivkara AI', ads: 'Ads' };
  const headerTitle = headers[screen];
  const inbox = panels.inbox;
  const businessControl = { onSwitchBusiness: signedIn ? () => setBusinessPickerOpen(true) : undefined, businessPickerOpen };
  const contentControls = {
    month, onMonth: setMonth, onCreate: startWizard, onOpen: openWorkspace, onTopic: selectTopic, preview,
    data: content, loading: !!contentPanel?.loading,
    error: contentPanel?.error, onRefresh: () => readOverview('content', 0, contentQuery),
  };

  return (
    <SafeAreaView style={styles.safe} edges={showFooter ? ['top', 'left', 'right'] : ['top', 'left', 'right', 'bottom']}>
      <StatusBar style="dark" />
      {screen === 'landing' && auth === 'checking' && <Page title="Shivkara AI">
        <Result loading={!sessionError && !error} error={sessionError || error} onRetry={() => {
          setSessionError(''); setError(undefined);
          if (pageReady) readOverview('identity'); else browser.current?.reload();
        }}/><Note>Checking your sign-in</Note>
      </Page>}
      {screen === 'landing' && auth !== 'checking' && <Landing onSignIn={() => signIn()} onSignUp={() => signIn('today', true)} onExplore={() => setScreen('create')} />}
      {screen === 'signIn' && <>
        {(sessionError || error) && <View style={styles.error}><Text accessibilityRole="alert" style={styles.errorText}>{sessionError || error}</Text>
          <Action label="Retry connection" onPress={() => { setError(undefined); setSessionError(''); if (pageReady) readOverview('identity'); else browser.current?.reload(); }}/></View>}
        <NativeSignIn onBack={() => setScreen('landing')} authenticate={authenticate} api={nativeApi} checking={!pageReady || !!panels.identity?.loading}/>
      </>}
      {(screen === 'manage' || screen === 'contentLibrary') && (sessionError || error) && <View style={styles.error}>
        <Text accessibilityRole="alert" style={styles.errorText}>{sessionError || error}</Text>
        <Action label="Dismiss" onPress={() => { setSessionError(''); setError(undefined); }}/>
      </View>}
      {headerTitle && <MobileHeader {...businessControl} title={headerTitle} compactBrand
        onBack={(['leads', 'directory', 'guide', 'channelHome', 'socialTopic'].includes(screen) || agentHandoff === screen) ? goBack : undefined}
        onNotifications={screen === 'engage' && preview ? () => signIn() : signedIn || preview ? () => openWorkspace('/notifications') : undefined}
        onAccount={signedIn ? () => openManage({ view: 'profile' }, true) : preview && screen === 'engage' ? () => signIn() : undefined}/>}
      {screen === 'today' && <MobileDashboard key={identity?.workspaceId} api={nativeApi} workspaceId={identity?.workspaceId} onOpen={openModule} onAgent={openGuide}
        onCredits={() => openManage({ view: 'subscription', id: 'credits' }, true)} />}
      {screen === 'approvals' && <NativeApprovals api={nativeApi} openWorkspace={openWorkspace} onBack={goBack} canEdit={identity?.role !== 'VIEWER'}/>}
      {screen === 'reminders' && <NativeReminders api={nativeApi} openWorkspace={openWorkspace} onBack={goBack} canEdit={identity?.role !== 'VIEWER'}/>}
      {screen === 'marketingHub' && <NativeMarketingHub api={nativeApi} openWorkspace={openWorkspace} onBack={goBack} canEdit={identity?.role !== 'VIEWER'}/>}
      {screen === 'engage' && (signedIn ? <MobileEngage key={`${identity?.workspaceId ?? ''}:${engageRevision}`} api={nativeApi} initialSection={engageSectionState} initialId={engageFocus} initialDate={engageDate} canEdit={!!identity && identity.role !== 'VIEWER'}/> : <EngageEntry onSignIn={() => signIn()}/>)}
      {screen === 'inbox' && <InboxScreen data={inbox?.data as InboxData | undefined} loading={!!inbox?.loading} error={inbox?.error}
        onRefresh={() => readOverview('inbox', 0, inboxQuery)} onFull={() => openWorkspace('/inbox')} onOpen={(id) => openWorkspace('/inbox?lead=' + encodeURIComponent(id))}
        onSearch={(query) => query === inboxQuery ? readOverview('inbox', 0, query) : setInboxQuery(query)}
        onMore={() => readOverview('inbox', (inbox?.data as InboxData | undefined)?.nextOffset, inboxQuery)} />}
      {screen === 'planner' && <ContentPlanner {...contentControls} creditBalance={creditBalance} timezone={todayData?.timezone} />}
      {screen === 'channelHome' && <ContentPlanner key={`${activeChannel}:${channelStatus}:${channelDate ?? ''}:${channelPlatform ?? ''}`} {...contentControls} fixedChannel={activeChannel}
        initialStatus={channelStatus} initialDate={channelDate} initialPlatform={channelPlatform} creditBalance={creditBalance} timezone={todayData?.timezone} />}
      {screen === 'manage' && <MobileManage key={identity?.workspaceId} api={nativeApi} upload={upload} view={manageView} workspace={business} workspaceId={identity?.workspaceId}
        canEdit={signedIn && identity?.role !== 'VIEWER'} productsAvailable={identity?.businessTypes.includes('trading')} onOpen={openManageDetail} onBack={backFromManage} onDestination={openWorkspace}
        onConnect={destination => {
          if (!pageReady) return;
          setConnecting(true); setPageReady(false);
          browser.current?.connect(destination);
        }}
        connection={connection} onSwitch={() => readOverview('identity')} onBusinessCreated={withSources => {
          openManage({ view: 'brand', ...(withSources ? { id: 'generate' } : {}) }); readOverview('identity');
        }} onSignOut={signOut} onAds={signedIn ? () => setScreen('ads') : undefined}/>}
      {contentVisited && <View style={screen === 'contentLibrary' ? styles.workspace : styles.hidden}
        accessibilityElementsHidden={screen !== 'contentLibrary'} importantForAccessibility={screen === 'contentLibrary' ? 'auto' : 'no-hide-descendants'}
        pointerEvents={screen === 'contentLibrary' ? 'auto' : 'none'}>
        <MobileContent key={identity?.workspaceId} api={nativeApi} upload={upload} active={screen === 'contentLibrary'} entry={contentEntry} canEdit={signedIn && identity?.role !== 'VIEWER'}
          productsAvailable={identity?.businessTypes.includes('trading') ?? false} onConnections={() => openManage({ view: 'connections' }, true)}/>
      </View>}
      {screen === 'socialTopic' && topic?.social && <SocialTopicDetail key={topic.id} item={topic} request={request} onRefresh={contentControls.onRefresh} onOpen={openWorkspace} />}
      {agentVisited && signedIn && identity?.workspaceId && <View style={screen === 'guide' ? styles.workspace : styles.hidden}
        accessibilityElementsHidden={screen !== 'guide'} importantForAccessibility={screen === 'guide' ? 'auto' : 'no-hide-descendants'}
        pointerEvents={screen === 'guide' ? 'auto' : 'none'}>
        <WorkspaceAgent key={identity.workspaceId} api={nativeApi} active={screen === 'guide'} workspaceId={identity.workspaceId} businessPickerOpen={businessPickerOpen}
          month={month} wakeRequest={guideWakeRequest} initialPrompt={guidePrompt?.workspaceId === identity.workspaceId ? guidePrompt : undefined} onBack={goBack} onAction={openAgentAction} onOpen={openWorkspace}
          onPromptConsumed={id => setGuidePrompt(previous => previous?.id === id ? undefined : previous)}
          onCredits={() => openManage({ view: 'subscription', id: 'credits' }, true)} onBalanceRefresh={() => readOverview('credits')}/>
      </View>}
      {screen === 'guide' && (!signedIn || !identity?.workspaceId) && <Page title="AI Agent">
        {signedIn ? <Result loading={!panels.identity?.error} error={panels.identity?.error} onRetry={() => readOverview('identity')}/>
          : <Action label="Sign in to use AI Agent" onPress={() => signIn('guide')}/>}
      </Page>}
      {screen === 'ads' && <AdsWorkspace api={nativeApi} request={request} data={panels.ads?.data as AdDraft[] | undefined} loading={!!panels.ads?.loading}
        error={panels.ads?.error} onRefresh={() => readOverview('ads')}/>}
      {screen === 'directory' && <Directory onSelect={(module) => openModule(module.path)} isAdmin={identity?.admin === true}
        onSignOut={signedIn ? signOut : undefined} />}
      {screen === 'create' && <CreateHome onSelect={channel => openChannel(channels[channel].path)} onDefaults={() => setScreen('defaults')}
        onBack={!signedIn && !preview ? goBack : undefined}
        onSignIn={!signedIn && !preview ? () => signIn() : undefined}
        onGuide={openGuide}
        onPlanner={() => preview ? setScreen('planner') : signIn('planner')} />}
      {screen === 'defaults' && <CreateDefaults value={defaults} onBack={goBack} onSave={(value) => {
        setDefaults(value);
        void AsyncStorage.setItem('shivkara.creation-defaults', JSON.stringify(value)).catch(() => undefined);
        setScreen('create');
      }} />}
      {screen === 'wizard' && <Wizard key={`${format}:${wizardPrefill.campaignId ?? ''}`} format={format} defaults={defaults} request={request} api={nativeApi} preview={preview}
        initialMonth={wizardPrefill.month} initialBrief={wizardPrefill.brief} initialDate={wizardPrefill.date} timezone={todayData?.timezone} creditBalance={creditBalance}
        campaignId={wizardPrefill.campaignId} initialEmailType={wizardPrefill.emailType}
        connectedPlatforms={todayData?.connectedPlatforms}
        existing={content?.month === month ? content.items.filter((item) => channels[item.channel].plan === format).map((item) => item.title) : undefined}
        onShowPlanner={(savedMonth) => {
          setMonth(savedMonth);
          const channel = (Object.keys(channels) as Channel[]).find(key => channels[key].plan === format || channels[key].create === format);
          if (channel) { setActiveChannel(channel); setChannelStatus('all'); setChannelDate(undefined); setChannelPlatform(undefined); setScreen('channelHome'); }
          else setScreen('planner');
        }}
        onBack={goBack} onOpen={openWorkspace} />}
      {screen === 'leads' && <Leads leads={leads} onRefresh={loadLeads} onOpen={(id) => openWorkspace('/inbox?lead=' + encodeURIComponent(id))} />}
      {error && screen !== 'workspace' && screen !== 'landing' && screen !== 'signIn' && <View accessibilityRole="alert" style={styles.error}>
        <Text style={styles.errorText}>{error}</Text><Action label="Dismiss" onPress={() => setError(undefined)}/>
      </View>}
      {uri && (
        <View pointerEvents={screen === 'workspace' || providerVisible ? 'auto' : 'none'} accessibilityElementsHidden={screen !== 'workspace' && !providerVisible}
          importantForAccessibility={screen === 'workspace' || providerVisible ? 'auto' : 'no-hide-descendants'}
          style={[styles.workspace, providerVisible ? styles.provider : screen !== 'workspace' && styles.hidden]}>
          {providerVisible && <MobileHeader title="Authorize connection" onBack={() => browser.current?.cancelConnection()}/>}
          {dashboardOpen && <>
            <MobileHeader {...businessControl} title="Shivkara AI" compactBrand onNotifications={() => openWorkspace('/notifications')}
              onAccount={() => openManage({ view: 'profile' }, true)} />
            <HomeHeading onAgent={() => openGuide()} inset />
          </>}
          {!dashboardOpen && !providerVisible && !isEngagePath(visiblePath) && screen === 'workspace' && (!webHeader || !!error) && (!workspaceHeaders.has(visiblePath ?? '') || !!error || preview) && (!(isManagePath(visiblePath) || calendarOpen) || !webModal || !!error) && <MobileHeader {...businessControl} title={calendarOpen || isHomePath(visiblePath) || isManagePath(visiblePath) || isContentPath(visiblePath) ? 'Shivkara AI' : moduleForPath(visiblePath)?.title ?? 'Shivkara AI'} onBack={visiblePath === '/dashboard' ? undefined : goBack}
            onNotifications={signedIn && path !== '/notifications' ? () => openWorkspace('/notifications') : undefined}
            onReload={() => { setError(undefined); browser.current?.reload(); }} />}
          {error && (
            <View accessibilityRole="alert" style={styles.error}>
              <CircleAlert size={18} color={color.indigo} />
              <Text style={styles.errorText}>{error}</Text>
              <Pressable accessibilityRole="button" style={styles.retry} onPress={() => { setError(undefined); browser.current?.reload(); }}><Text style={styles.retryText}>Retry</Text></Pressable>
            </View>
          )}
          <Browser key={browserRevision} ref={browser} uri={uri} onError={(message) => {
            setError(message);
            signingOut.current = false;
            if (connecting) browser.current?.cancelConnection();
            if (composePending.current) finishRequest({ id: composePending.current.id, status: 0, data: null });
          }} onLocation={handleLocation} onOverview={finishOverview} onCompose={finishRequest} onModal={setWebModal} onEditor={setWebEditor} onSharedHeader={setWebHeader}
            onNativeRoute={destination => screen === 'workspace' && handleNativeRoute(destination)}
            onProviderPage={setProviderVisible}
            onConnectionReturn={problem => {
              setConnecting(false); setProviderVisible(false);
              if (problem) {
                setPageReady(false);
                setUri(workspaceUrl('/login'));
                setBrowserRevision(previous => previous + 1);
              }
              setConnection(previous => ({ failed: !!problem, message: problem ?? 'Provider authorization finished. Refreshing your accounts.', revision: (previous?.revision ?? 0) + 1 }));
            }}
            onLeads={(result) => {
              if (result.requestId !== leadId.current) return;
              clearTimeout(leadTimer.current);
              setLeads(result.leads);
            }} />
        </View>
      )}
      {connecting && !providerVisible && <View style={styles.providerLoading}><Result loading/><Note>Waiting for the provider</Note>
        <Action label="Cancel" onPress={() => browser.current?.cancelConnection()}/></View>}
      {showFooter && <MobileTabs selected={nativeTabs[screen] ?? contentTab} onSelect={selectTab} />}
      <MarketingMenu open={marketingOpen && showFooter} close={() => setMarketingOpen(false)} choose={openChannel} selectTab={selectTab} />
      {signedIn && <BusinessDirectory dialog={{ open: businessPickerOpen }} api={nativeApi} activeId={identity?.workspaceId}
        onClose={() => setBusinessPickerOpen(false)} onAdd={() => openManage({ view: 'add-business' }, true)} onSwitch={() => readOverview('identity')}/>}
      {activity && <GeneratingAmbassador {...activity} />}
    </SafeAreaView>
  );
}

export default function App() {
  const [loaded, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });
  const [welcomed, setWelcomed] = useState(false);
  const finishWelcome = useCallback(() => setWelcomed(true), []);
  const onWelcomeLayout = useCallback(() => {
    if (Platform.OS !== 'web') void SplashScreen.hideAsync().catch(() => undefined);
  }, []);
  return <SafeAreaProvider>{welcomed && (loaded || fontError) ? <MobileApp /> : <AmbassadorWelcome onComplete={finishWelcome} onLayout={onWelcomeLayout} />}</SafeAreaProvider>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: color.paper },
  workspace: { flex: 1 },
  hidden: { ...StyleSheet.absoluteFill, opacity: 0, zIndex: -1 },
  provider: { ...StyleSheet.absoluteFill, backgroundColor: color.paper, zIndex: 30 },
  providerLoading: { ...StyleSheet.absoluteFill, backgroundColor: color.paper, justifyContent: 'center', alignItems: 'center', gap: 10, zIndex: 31 },
  error: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 4, gap: 9, backgroundColor: color.lavender },
  errorText: { flex: 1, color: color.ink, fontFamily: font.regular, fontSize: 13 },
  retry: { minHeight: 44, paddingHorizontal: 8, justifyContent: 'center' },
  retryText: { color: color.indigo, fontFamily: font.semibold },
});

