import { ArrowLeft, ArrowRight, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, FileText, Image, Mail, MessageSquare, SlidersHorizontal, Sparkles } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { BackHandler, Keyboard, KeyboardAvoidingView, Modal, Platform as NativePlatform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { draftDestinations, formats, generateDraft, generateMessagePlan, isMonthly, monthCounts, monthOptions, monthlyCounts, nextPlanDate, platforms, saveDraft, savePlannedSeoDraft, saveSocialPlan, topicKey, type Defaults, type Draft, type Format, type PlannedSeoDraft, type Request } from './compose';
import { monthDate } from './content';
import type { Channel } from './content';
import { ReportAiContent } from './ReportAiContent';
import { EmailCampaign } from './EmailCampaign';
import { CreationAdd, CreationChips, CreationDetails, CreationHeader, CreationInput, CreationOptions, CreationSummary, type CreationKind } from './CreationUI';
import { ContentOptionSheet, type ContentOptionKind } from './ContentOptionSheet';
import { emptyReferenceSelection, SelectedReferences, SeoArticle, SeoPlanTopicEditor, SourcePicker } from './SeoArticle';
import { MobileHeader } from './Shell';
import { color, font, tones, typeSize } from './theme';
import { Action, ActionGradient, SectionTitle, styles as ui, useRemote } from './NativeUI';
import type { NativeApi } from './native-api';

const options = [
  { channel: 'social', icon: Image, title: 'Social posts', detail: 'Posts for connected platforms' },
  { channel: 'messages', icon: MessageSquare, title: 'Messages', detail: 'SMS and customer messages' },
  { channel: 'email', icon: Mail, title: 'Email', detail: 'Campaigns and newsletters' },
  { channel: 'seo', icon: FileText, title: 'SEO & blog', detail: 'Articles and search content' },
] as const;

function nextScheduleDate() {
  return new Date(Date.now() + 86400000).toISOString().slice(0, 10);
}

export function CreateHome({ onSelect, onDefaults, onSignIn, onBack, onGuide, onPlanner }: {
  onSelect: (channel: Channel) => void;
  onDefaults: () => void;
  onSignIn?: () => void;
  onBack?: () => void;
  onGuide: () => void;
  onPlanner: () => void;
}) {
  return (
    <>
      <MobileHeader title="Shivkara AI" compactBrand onBack={onBack} action={
        onSignIn ? <Pressable onPress={onSignIn} accessibilityRole="button" style={[styles.workspaceLink, styles.headerLink]}><Text style={styles.link}>Sign in</Text></Pressable> :
          <Pressable onPress={onDefaults} accessibilityRole="button" accessibilityLabel="Creation defaults" style={styles.iconButton}><SlidersHorizontal size={20} color={color.indigo} /></Pressable>
      } />
      <ScrollView contentContainerStyle={styles.home}>
        <SectionTitle>Create content</SectionTitle>
        <Text style={styles.subtitle}>Choose what you want to create</Text>
        <Pressable accessibilityRole="button" onPress={onGuide} style={styles.monthCard}>
          <View style={styles.monthIcon}><ActionGradient/><View style={ui.actionIcon}><Sparkles size={23} color={color.white} /></View></View>
          <View style={styles.rowText}><Text style={styles.monthTitle}>Ask AI Agent</Text><Text style={styles.monthDetail}>Talk through an idea or start a draft.</Text></View>
          <ArrowRight size={21} color={color.indigo} />
        </Pressable>
        <View style={styles.createList}>
          {options.map(({ channel, icon: Icon, title, detail }) => (
            <Pressable key={channel} onPress={() => onSelect(channel)} accessibilityRole="button" accessibilityLabel={`Open ${title}`}
              style={({ pressed }) => [styles.createItem, pressed && styles.pressed]}>
              <View style={styles.createIcon}><Icon size={23} color={color.indigo} /></View>
              <View style={styles.rowText}><Text style={styles.createTitle}>{title}</Text><Text style={styles.createDetail}>{detail}</Text></View>
              <ChevronRight size={20} color={color.indigo}/>
            </Pressable>
          ))}
        </View>
        <Text style={styles.createNext}>Next: topic · campaign type · occasion · references</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Monthly planner" style={styles.workspaceLink} onPress={onPlanner}>
          <CalendarDays size={19} color={color.indigo} /><Text style={styles.link}>Open monthly planner</Text><ArrowRight size={18} color={color.indigo} />
        </Pressable>
      </ScrollView>
    </>
  );
}

function Choice({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={[styles.choice, selected && styles.choiceActive]}><Text style={selected ? styles.choiceActiveText : styles.choiceText}>{label}</Text></Pressable>;
}

function PlanTopicDetails({ preview, monthly, children }: { preview: boolean; monthly: boolean; children: ReactNode }) {
  if (preview && monthly) return <CreationOptions title="Topic details">{children}</CreationOptions>;
  return <View style={monthly ? styles.topicFields : styles.draftFields}>{children}</View>;
}

export function CreateDefaults({ value, onSave, onBack }: { value: Defaults; onSave: (value: Defaults) => void; onBack: () => void }) {
  const [current, setCurrent] = useState(value);
  return (
    <View style={styles.page}>
      <Header title="Creation defaults" onBack={onBack} />
      <ScrollView contentContainerStyle={styles.section}>
        <Text style={styles.label}>Social channel</Text>
        <View style={styles.choices}>{Object.entries(platforms).map(([key, name]) => <Choice key={key} label={name} selected={current.platform === key} onPress={() => setCurrent({ ...current, platform: key as Defaults['platform'] })} />)}</View>
        <Text style={styles.label}>Posts per month</Text>
        <View style={styles.choices}>{monthCounts.map((count) => <Choice key={count} label={String(count)} selected={current.count === count} onPress={() => setCurrent({ ...current, count })} />)}</View>
      </ScrollView>
      <View style={styles.footer}><Action label="Save defaults" variant="primary" onPress={() => onSave(current)} /></View>
    </View>
  );
}

function Header({ title, onBack, detail, busy }: { title: string; onBack: () => void; detail?: string; busy?: boolean }) {
  return <View style={styles.header}><Pressable accessibilityRole="button" accessibilityLabel="Back" accessibilityState={{ disabled: busy }} disabled={busy} onPress={onBack} style={[styles.editorBack, busy && styles.disabled]}><ArrowLeft color={color.indigo} size={20} /></Pressable><View style={styles.rowText}><Text accessibilityRole="header" style={styles.headerTitle}>{title}</Text>{detail && <Text accessibilityLiveRegion="polite" style={styles.step}>{detail}</Text>}</View></View>;
}

type WizardProps = {
  format: Format; defaults: Defaults; request: Request; api: NativeApi; onBack: () => void; onOpen: (path: string) => void; onShowPlanner: (month: string) => void;
  preview?: boolean;
  initialMonth?: string; initialBrief?: string; initialDate?: string; timezone?: string; creditBalance?: number;
  campaignId?: string; initialEmailType?: string;
  existing?: string[]; connectedPlatforms?: string[];
  registerBack?: (handler: (() => void) | null) => void;
};

export function Wizard(props: WizardProps) {
  const close = useRef<(() => void) | null>(null);
  const registerBack = useCallback((handler: (() => void) | null) => { close.current = handler; }, []);
  if (props.format === 'month') return <StandardWizard {...props}/>;
  const detail = props.format === 'email' ? <EmailCampaign {...props} registerBack={registerBack}/>
    : props.format === 'article' ? <SeoArticle {...props} registerBack={registerBack}/> : <StandardWizard {...props} registerBack={registerBack}/>;
  return <Modal animationType="slide" presentationStyle="fullScreen" onRequestClose={() => (close.current ?? props.onBack)()}>
    <SafeAreaView style={styles.composerModal}>{detail}</SafeAreaView>
  </Modal>;
}

function StandardWizard({ format, defaults, request, api, onBack, onOpen, onShowPlanner, initialMonth, initialBrief = '', initialDate, timezone, creditBalance, existing = [], connectedPlatforms, registerBack, preview = false }: WizardProps) {
  const config = formats[format];
  const monthly = isMonthly(format);
  const [months] = useState(monthOptions);
  const [month, setMonth] = useState(initialMonth || months[0].value);
  const [count, setCount] = useState<number>(format === 'month' ? defaults.count : 4);
  const [prompt, setPrompt] = useState(initialBrief);
  const [platform, setPlatform] = useState(defaults.platform);
  const [campaignType, setCampaignType] = useState(format === 'month' || format === 'post' ? 'Promotion' : format === 'messageMonth' || format === 'message' ? 'Customer update' : 'Newsletter');
  const [occasion, setOccasion] = useState('');
  const [optionKind, setOptionKind] = useState<ContentOptionKind | null>(null);
  const [contentFormat, setContentFormat] = useState<'post' | 'reel' | 'video'>('post');
  const [mediaSource, setMediaSource] = useState<'generate' | 'library' | 'upload'>('generate');
  const [creativeTemplate, setCreativeTemplate] = useState<'Auto-match' | 'Choose later'>('Auto-match');
  const [aspectRatio, setAspectRatio] = useState<'square' | 'feed' | 'portrait' | 'landscape' | 'wide' | 'vertical'>('feed');
  const [videoSeconds, setVideoSeconds] = useState<'8' | '16' | '24' | '30'>('8');
  const [videoAspect, setVideoAspect] = useState<'9:16' | '16:9' | '1:1'>('9:16');
  const [messageChannel, setMessageChannel] = useState<'sms' | 'instagram' | 'facebook' | 'whatsapp' | 'linkedin' | 'tiktok' | 'x'>('sms');
  const [messageAudience, setMessageAudience] = useState<'all' | 'all_leads' | 'recent_patients'>('all');
  const [deliveryMode, setDeliveryMode] = useState<'auto' | 'manual'>('auto');
  const [refreshBeforeSend, setRefreshBeforeSend] = useState(false);
  const [scheduleDate, setScheduleDate] = useState(() => initialDate || nextScheduleDate());
  const [scheduleTime, setScheduleTime] = useState('10:00');
  const [savedPostId, setSavedPostId] = useState<string>();
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [saved, setSaved] = useState<number[]>([]);
  const [excluded, setExcluded] = useState<number[]>([]);
  const [step, setStep] = useState<'brief' | 'options' | 'review' | 'done'>('brief');
  const [openTopic, setOpenTopic] = useState<number>();
  const [seoEdit, setSeoEdit] = useState<number>();
  const [messagePicker, setMessagePicker] = useState(false);
  const [messageSource, setMessageSource] = useState(emptyReferenceSelection);
  const [messageUrl, setMessageUrl] = useState('');
  const contentOptions = useRemote<{ types?: string[]; socialTypes?: string[]; occasions?: string[]; presets?: { emailTypes?: { name: string }[]; occasions?: { name: string }[] } }>(api,
    preview ? null : `/api/content/business?month=${month}`);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [unknownSave, setUnknownSave] = useState(false);
  const [generatedCount, setGeneratedCount] = useState<number>();
  const [smsAdded, setSmsAdded] = useState(0);
  const lock = useRef(false);
  const detailsDraftKey = useRef(topicKey());
  const seoCheckpoints = useRef(new Map<number, PlannedSeoDraft>());
  const [generatedArticles, setGeneratedArticles] = useState(0);
  const [imageWarnings, setImageWarnings] = useState(0);
  const articleId = useRef<string | undefined>(undefined);
  const socialPlan = format === 'month';
  const smsPlan = format === 'messageMonth';
  const needsTitle = socialPlan || format === 'email' || format === 'article' || format === 'emailMonth' || format === 'articleMonth' || smsPlan;
  const planDefaults: Defaults = { ...defaults, platform };
  const messageMode = format === 'message' || smsPlan;
  const messageReferences = messageMode ? { collections: messageSource.collections, productIds: messageSource.productIds,
    serviceIds: messageSource.serviceIds, educationIds: messageSource.educationIds, newsUrl: messageUrl } : undefined;
  const socialContext = { month, platform, platforms: [platform], topic: prompt.trim(), postType: campaignType.trim() || 'Promotion',
    occasions: occasion ? [occasion] : [], collections: messageSource.collections, productIds: messageSource.productIds,
    serviceIds: messageSource.serviceIds, educationIds: messageSource.educationIds, newsUrl: messageUrl,
    contentFormat, imageSource: mediaSource === 'generate' ? 'generate' : 'existing', imageSize: aspectRatio,
    videoAspect, videoDuration: Number(videoSeconds), imageCount: 1,
    imageTemplateAutoMatch: creativeTemplate === 'Auto-match', videoTemplate: { autoMatch: creativeTemplate === 'Auto-match' },
    scheduleDate, scheduleTime };
  const messageConfig = { channel: messageChannel, audience: messageAudience, deliveryMode, refreshBeforeSend,
    scheduleDate, scheduleTime };
  const plan = { timezone, existing: !initialMonth || initialMonth === month ? existing : [], campaignType: campaignType.trim() || undefined,
    occasion: occasion.trim(), messageReferences, socialContext, messageConfig };
  const requested = drafts.map((draft, index) => ({ draft, index })).filter(({ index }) => !saved.includes(index) && !excluded.includes(index));
  const completeDraft = (draft: Draft) => (socialPlan || !!draft.body.trim()) && (!needsTitle || !!draft.title.trim());
  const ready = requested.length > 0 && requested.every(({ draft }) => completeDraft(draft));
  const monthLabel = monthDate(`${month}-01`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const monthEnd = new Date(Number(month.slice(0, 4)), Number(month.slice(5)), 0).getDate();
  const pickMonths = initialMonth && !months.some((entry) => entry.value === initialMonth) ?
    [...months, { value: initialMonth }].sort((left, right) => left.value.localeCompare(right.value)) : months;
  const monthIndex = pickMonths.findIndex((entry) => entry.value === month);
  const planKey = JSON.stringify([month, count, prompt.trim(), platform, plan.campaignType, plan.occasion, messageSource, messageUrl,
    contentFormat, mediaSource, creativeTemplate, aspectRatio, videoSeconds, videoAspect, messageChannel, messageAudience, deliveryMode,
    refreshBeforeSend, scheduleDate, scheduleTime]);
  const [reviewKey, setReviewKey] = useState<string>();
  const canResumeReview = monthly && reviewKey === planKey && drafts.length > 0;
  const scheduleValid = /^\d{4}-\d{2}-\d{2}$/.test(scheduleDate) && Number.isFinite(Date.parse(`${scheduleDate}T12:00:00Z`))
    && new Date(`${scheduleDate}T12:00:00Z`).toISOString().slice(0, 10) === scheduleDate
    && /^([01]\d|2[0-3]):[0-5]\d$/.test(scheduleTime);
  const stepIndex = step === 'brief' ? 0 : step === 'options' ? 1 : 2;
  const kind: CreationKind = format === 'post' || format === 'month' ? 'social' : messageMode ? 'messages' : format === 'emailMonth' ? 'email' : 'seo';
  const referenceCount = messageSource.collections.length + messageSource.productIds.length + messageSource.serviceIds.length + messageSource.educationIds.length + Number(Boolean(messageUrl));

  function change(index: number, patch: Partial<Draft>) {
    setDrafts((current) => current.map((item, i) => i === index ? { ...item, ...patch } : item));
  }

  function moveDate(index: number, value: string, delta: number) {
    const date = monthDate(value);
    date.setDate(date.getDate() + delta);
    const next = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    if (next.startsWith(month + '-')) change(index, { date: next });
  }

  async function run(work: () => Promise<void>, saving = false) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try { await work(); } catch (problem) {
      const message = problem instanceof Error ? problem.message : 'Something went wrong. Try again.';
      setError(message);
      if (saving && /couldn.t confirm|was created/i.test(message)) setUnknownSave(true);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const back = useCallback(() => {
    if (lock.current) return;
    Keyboard.dismiss();
    if (optionKind) { setOptionKind(null); return; }
    if (step === 'review' && !saved.length && !articleId.current && !seoCheckpoints.current.size && !unknownSave) {
      setError('');
      setStep('options');
    } else if (step === 'options' && !unknownSave) {
      setError('');
      setStep('brief');
    } else onBack();
  }, [onBack, optionKind, saved.length, step, unknownSave]);

  useEffect(() => {
    if (registerBack) { registerBack(back); return () => registerBack(null); }
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => subscription.remove();
  }, [back, registerBack]);

  async function save(generateArticles = false) {
    await run(async () => {
      if (socialPlan) {
        await saveSocialPlan(request, requested.map(({ draft }) => draft), planDefaults, timezone);
        setSaved((previous) => [...previous, ...requested.map(({ index }) => index)]);
        setStep('done');
        return;
      }
      for (const { draft, index } of requested) {
        if (format === 'articleMonth') {
          const warning = await savePlannedSeoDraft(request, draft, planDefaults, { generateImages: generateArticles, timezone,
            checkpoint: seoCheckpoints.current.get(index), remember: value => { seoCheckpoints.current.set(index, value); } });
          if (generateArticles) setGeneratedArticles(total => total + 1);
          if (warning) setImageWarnings(total => total + 1);
        } else {
          const result = await saveDraft(request, format, draft, planDefaults, articleId.current, (id) => { articleId.current = id; }, timezone);
          if (format === 'post' && result && typeof result === 'object' && 'post' in result) {
            const post = (result as { post?: { id?: string } }).post;
            if (post?.id) setSavedPostId(post.id);
          }
        }
        setSaved((previous) => [...previous, index]);
      }
      setStep('done');
    }, true);
  }

  async function saveDetailsDraft() {
    if (monthly || (format !== 'post' && format !== 'message') || prompt.trim().length < 3 || !scheduleValid) return;
    Keyboard.dismiss();
    await run(async () => {
      const details: Draft = { key: detailsDraftKey.current, title: prompt.trim().slice(0, 150),
        body: format === 'message' ? prompt.trim() : '', date: scheduleDate, category: campaignType,
        context: format === 'post' ? { socialBrief: socialContext, scheduleDate, scheduleTime }
          : { ...messageConfig, ...messageReferences, emailTypes: [campaignType],
            occasions: occasion ? [occasion] : [], direction: prompt.trim() },
      };
      const result = await saveDraft(request, format, details, planDefaults, undefined, undefined, timezone);
      const record = result && typeof result === 'object' ? result as { post?: { id?: string }; campaign?: { id?: string } } : undefined;
      if (!(format === 'post' ? record?.post?.id : record?.campaign?.id))
        throw new Error('Could not confirm the save. Check the module calendar before trying again.');
      onOpen(format === 'post' ? '/posts' : '/sms');
    }, true);
  }

  function startManually() {
    Keyboard.dismiss();
    setError('');
    setExcluded([]);
    setGeneratedCount(undefined);
    setDrafts(monthly ? Array.from({ length: count }, (_, index) => ({
      key: topicKey(), title: '', body: '', date: nextPlanDate(month, index, count), category: plan.campaignType, context: { occasion: plan.occasion },
      ...(socialPlan ? { social: { brief: { month, platform, platforms: [platform], postType: plan.campaignType || 'Educational / How-to', occasions: plan.occasion ? [plan.occasion] : [], imageCount: 1 }, format: 'post', mediaType: 'image', publishTime: '10:00', timezone: timezone || Intl.DateTimeFormat().resolvedOptions().timeZone } } : {}),
    })) : [{ key: topicKey(), title: prompt.trim().slice(0, 150), body: '', date: initialDate,
      context: format === 'post' ? { socialBrief: socialContext, scheduleDate, scheduleTime }
        : messageMode ? { ...messageConfig, ...messageReferences, emailTypes: [campaignType], occasions: occasion ? [occasion] : [], direction: prompt.trim() }
          : messageReferences }]);
    setReviewKey(planKey);
    setOpenTopic(monthly ? 0 : undefined);
    setStep('review');
  }

  async function createWithAi() {
    Keyboard.dismiss();
    if (smsPlan) {
      setSmsAdded(await generateMessagePlan(request, month, count, prompt, plan));
      setStep('done');
      return;
    }
    const generated = await generateDraft(request, format, prompt, planDefaults, month, count, plan);
    setDrafts(initialDate && !monthly ? generated.map((draft) => ({ ...draft, date: initialDate })) : generated);
    setGeneratedCount(generated.length);
    setExcluded([]);
    setReviewKey(planKey);
    setOpenTopic(undefined);
    setStep('review');
  }

  async function generateRemaining() {
    const additional = await generateDraft(request, format, prompt, planDefaults, month, count - drafts.length, {
      ...plan, existing: [...existing, ...drafts.map((draft) => draft.title)],
    });
    const seen = new Set(drafts.map((draft) => draft.title.trim().toLowerCase()));
    const unique = additional.filter((draft) => {
      const key = draft.title.trim().toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    if (!unique.length) throw new Error('No additional ideas came back. You can revise or save the items already here.');
    setDrafts([...drafts, ...unique.map((draft, index) => ({ ...draft, date: nextPlanDate(month, drafts.length + index, count) }))]);
    setGeneratedCount(drafts.length + unique.length);
  }

  return (
    <>
    <KeyboardAvoidingView behavior={NativePlatform.OS === 'ios' ? 'padding' : undefined} style={styles.page}>
      {step === 'done' ? <Header title={config.title} onBack={back} busy={busy} /> :
        <View style={styles.sharedHeader}><CreationHeader kind={kind} plan={monthly} stage={(stepIndex + 1) as 1 | 2 | 3} back={back}/></View>}
      <ScrollView key={step} contentContainerStyle={styles.section} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        {preview && <Text style={styles.previewNotice}>Design preview · Sign in to save business content.</Text>}
        {step === 'brief' && <>
          {monthly && <Text style={styles.summary}>Planning {monthLabel}</Text>}
          {!monthly && initialDate && <Text style={styles.summary}>Planner date · {monthDate(initialDate).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}</Text>}
          <CreationDetails
            topic={<CreationInput accessibilityLabel="Topic or description" placeholder={format === 'post' ? 'What should this post be about?' : messageMode ? 'What should this message say?' : 'What should this content be about?'} value={prompt} onChangeText={setPrompt} multiline maxLength={600} editable={!busy && !unknownSave} style={styles.sharedMultiline}/>}
            campaign={<><CreationChips options={[...new Set([
              ...(kind === 'social' ? ['Promotion', 'Education', ...(contentOptions.data?.socialTypes ?? [])]
                : ['Customer update', 'Promotion', ...(contentOptions.data?.types ?? []), ...(contentOptions.data?.presets?.emailTypes ?? []).map(item => item.name)]),
              campaignType,
            ])].map(name => ({ id: name, label: name }))}
              value={campaignType} change={setCampaignType}/>
              <CreationAdd label="Add campaign type" onPress={() => setOptionKind('campaignType')}/></>}
            occasion={<><CreationChips options={[{ id: '', label: 'Any occasion' }, ...[...new Set([...(contentOptions.data?.occasions ?? []), ...(contentOptions.data?.presets?.occasions ?? []).map(item => item.name), ...(occasion ? [occasion] : [])])].map(name => ({ id: name, label: name }))]}
              value={occasion} change={setOccasion}/><CreationAdd label="Add occasion" onPress={() => setOptionKind('occasion')}/></>}
            references={<><CreationAdd label={referenceCount ? `Edit ${referenceCount} reference${referenceCount === 1 ? '' : 's'}` : 'Add reference'} onPress={() => { Keyboard.dismiss(); setMessagePicker(true); }}/>
              <SelectedReferences api={api} value={messageSource} url={messageUrl} removeUrl={() => setMessageUrl('')}/>
              {!referenceCount && <Text style={styles.tileDetail}>AI can choose relevant references.</Text>}</>}
          />
          {creditBalance !== undefined && creditBalance <= 0 && <Text style={styles.credit}>{monthly ? 'Your account shows 0 AI credits. You can build this plan manually.' : 'Your account shows 0 AI credits. You can write this draft manually.'}</Text>}
        </>}
        {step === 'options' && <>
          <CreationSummary topic={prompt} campaign={campaignType} occasion={occasion} references={referenceCount ? `${referenceCount} selected` : undefined}/>
          <CreationOptions title={socialPlan ? 'Social plan options' : format === 'post' ? 'Social post options' : messageMode ? 'Message options' : format === 'emailMonth' ? 'Email plan options' : 'SEO & blog plan options'}>
            {monthly && <><Text style={styles.label}>Month</Text><View style={styles.monthPicker}>
              <Pressable accessibilityRole="button" accessibilityLabel="Previous month" disabled={monthIndex <= 0} style={[styles.iconButton, monthIndex <= 0 && styles.disabled]} onPress={() => setMonth(pickMonths[monthIndex - 1].value)}><ChevronLeft size={20} color={color.indigo}/></Pressable>
              <View style={styles.monthSelection}><CalendarDays size={21} color={color.indigo}/><Text style={styles.label}>{monthLabel}</Text></View>
              <Pressable accessibilityRole="button" accessibilityLabel="Next month" disabled={monthIndex >= pickMonths.length - 1} style={[styles.iconButton, monthIndex >= pickMonths.length - 1 && styles.disabled]} onPress={() => setMonth(pickMonths[monthIndex + 1].value)}><ChevronRight size={20} color={color.indigo}/></Pressable>
            </View><Text style={styles.label}>Number of topics</Text><View style={styles.choices}>{monthlyCounts.map(value => <Choice key={value} label={String(value)} selected={count === value} onPress={() => setCount(value)}/>)}</View></>}
            {(socialPlan || format === 'post') && <>
              <Text style={styles.label}>Publishing platform</Text><CreationChips options={Object.entries(platforms).map(([id, label]) => ({ id: id as Defaults['platform'], label }))} value={platform} change={setPlatform}/>
              {connectedPlatforms && <Text style={styles.tileDetail}>{connectedPlatforms.includes(platform) ? 'Publishing account connected.' : 'Connect this platform before publishing. You can plan now.'}</Text>}
              <Text style={styles.label}>Content format</Text><CreationChips options={[{ id: 'post', label: 'Post' }, { id: 'reel', label: 'Reel' }, { id: 'video', label: 'Video' }]} value={contentFormat} change={setContentFormat}/>
              <Text style={styles.label}>Media source</Text><CreationChips options={[{ id: 'generate', label: 'Generate later' }, { id: 'library', label: 'Library later' }, { id: 'upload', label: 'Upload later' }]} value={mediaSource} change={setMediaSource}/>
              <Text style={styles.tileDetail}>{mediaSource === 'generate' ? 'Generate and review media in the social editor after saving the draft.'
                : mediaSource === 'upload' ? 'Upload media in the social editor after saving the draft.'
                  : 'Choose the library image in the social editor after saving the draft.'}</Text>
              <Text style={styles.label}>Creative template</Text><CreationChips options={[{ id: 'Auto-match', label: 'Auto-match' }, { id: 'Choose later', label: 'Choose later' }]} value={creativeTemplate} change={setCreativeTemplate}/>
              <Text style={styles.tileDetail}>{creativeTemplate === 'Choose later' ? 'Choose and preview a specific template in the social editor after saving.'
                : 'The social editor will match a template to your saved brief when you create media.'}</Text>
              {contentFormat === 'post' ? <><Text style={styles.label}>Image size</Text><CreationChips options={[{ id: 'square', label: 'Square' }, { id: 'feed', label: '4:5 feed' }, { id: 'portrait', label: 'Portrait' }, { id: 'landscape', label: 'Landscape' }]} value={aspectRatio} change={setAspectRatio}/></>
                : <><Text style={styles.label}>Video aspect</Text><CreationChips options={[{ id: '9:16', label: '9:16' }, { id: '16:9', label: '16:9' }, { id: '1:1', label: '1:1' }]} value={videoAspect} change={setVideoAspect}/>
                  <Text style={styles.label}>Video duration</Text><CreationChips options={[{ id: '8', label: '8 sec' }, { id: '16', label: '16 sec' }, { id: '24', label: '24 sec' }, { id: '30', label: '30 sec' }]} value={videoSeconds} change={setVideoSeconds}/></>}
            </>}
            {messageMode && <><Text style={styles.label}>Channel</Text><CreationChips options={[{ id: 'sms', label: 'SMS' }, { id: 'instagram', label: 'Instagram' }, { id: 'facebook', label: 'Facebook' }, { id: 'whatsapp', label: 'WhatsApp' }, { id: 'linkedin', label: 'LinkedIn' }, { id: 'tiktok', label: 'TikTok' }, { id: 'x', label: 'X' }]} value={messageChannel} change={value => { setMessageChannel(value); setDeliveryMode(value === 'sms' ? 'auto' : 'manual'); }}/>
              {messageChannel === 'sms' && <><Text style={styles.label}>Audience</Text><CreationChips options={[{ id: 'all', label: 'Customers with SMS consent' }, { id: 'all_leads', label: 'Leads' }, { id: 'recent_patients', label: 'Recent customers' }]} value={messageAudience} change={setMessageAudience}/></>}
              <Text style={styles.label}>Delivery method</Text><CreationChips options={['sms', 'instagram', 'facebook'].includes(messageChannel)
                ? [{ id: 'auto', label: 'Auto' }, { id: 'manual', label: 'Manual' }] as const : [{ id: 'manual', label: 'Manual' }] as const}
                value={deliveryMode} change={setDeliveryMode}/>
              {messageChannel !== 'sms' && <Text style={styles.tileDetail}>{['instagram', 'facebook'].includes(messageChannel)
                ? 'Automatic messages need an eligible connected conversation. Manual delivery keeps a reminder in your plan.'
                : 'This channel uses manual delivery reminders.'}</Text>}
              <View style={styles.settingsRow}><Text style={styles.label}>Refresh before delivery</Text><Switch value={refreshBeforeSend} onValueChange={setRefreshBeforeSend} disabled={deliveryMode === 'manual'} accessibilityLabel="Refresh message before delivery"/></View>
              <Text style={styles.tileDetail}>Review the message preview on the next step before saving.</Text></>}
            {!monthly && <><Text style={styles.label}>Schedule date and time</Text><View style={styles.choices}>
              <CreationInput accessibilityLabel="Schedule date" placeholder="YYYY-MM-DD" value={scheduleDate} onChangeText={setScheduleDate} style={styles.compactInput}/>
              <CreationInput accessibilityLabel="Schedule time" placeholder="HH:MM" value={scheduleTime} onChangeText={setScheduleTime} style={styles.compactInput}/>
            </View>{!scheduleValid && <Text accessibilityRole="alert" style={styles.error}>Enter a valid date (YYYY-MM-DD) and time (HH:MM).</Text>}</>}
            {(format === 'emailMonth' || format === 'articleMonth') && <Text style={styles.tileDetail}>Choose templates and publishing settings for each item during review.</Text>}
            <Text style={styles.tileDetail}>Time zone · {timezone || 'Device time zone'}</Text>
          </CreationOptions>
        </>}
        {step === 'review' && <>
          {monthly && <Text style={styles.summary}>{monthLabel} · {requested.length} selected</Text>}
          {preview && monthly && <CreationSummary topic={prompt} campaign={campaignType} occasion={occasion}
            references={`${[...messageSource.collections, ...messageSource.productIds, ...messageSource.serviceIds, ...messageSource.educationIds, ...(messageUrl ? [messageUrl] : [])].length} selected`}/>}
          <Text accessibilityRole="header" style={styles.sectionTitle}>{monthly ? 'Review your plan' : 'Review your draft'}</Text>
          {monthly && generatedCount !== undefined && generatedCount < count && <Text accessibilityRole="alert" style={styles.credit}>Received {generatedCount} of {count} requested ideas. You can review and save the ideas that came back.</Text>}
          {drafts.map((draft, index) => {
            const complete = saved.includes(index);
            const skipped = excluded.includes(index);
            const expanded = !monthly || openTopic === index;
            const dateLabel = draft.date && monthDate(draft.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
            const status = complete ? 'Saved' : skipped ? 'Skipped' : completeDraft(draft) ? '' : 'Needs details';
            const titleField = format === 'email' || format === 'emailMonth' ? 'Subject' : 'Title';
            return <View key={draft.key || index} style={[styles.reviewCard, monthly && styles.topicCard]}>
              {monthly && <View style={styles.topicRow}>
                <Pressable accessibilityRole="checkbox" accessibilityLabel={`Include ${draft.title.trim() || `topic ${index + 1}`}`} accessibilityState={{ checked: !skipped, disabled: busy || complete }} disabled={busy || complete}
                  onPress={() => setExcluded((items) => skipped ? items.filter((item) => item !== index) : [...items, index])} style={styles.topicCheck}>
                  <View style={[styles.checkBox, !skipped && styles.checkBoxActive]}>{!skipped && <Check size={14} color={color.white} />}</View>
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setOpenTopic(expanded ? undefined : index)} style={styles.topicTitle}>
                  <View style={styles.rowText}>
                    <Text numberOfLines={expanded ? undefined : 2} style={styles.label}>{draft.title.trim() || `Topic ${index + 1}`}</Text>
                    <Text style={styles.tileDetail}>{[dateLabel, status].filter(Boolean).join(' · ')}</Text>
                  </View>
                  {expanded ? <ChevronDown size={17} color={color.indigo} /> : <ChevronRight size={17} color={color.indigo} />}
                </Pressable>
              </View>}
              {expanded && <PlanTopicDetails preview={preview} monthly={monthly}>
                {monthly && draft.date && !complete && <View style={styles.dateRow}>
                  <Text style={styles.label}>Planned date</Text>
                  <View style={styles.dateControls}>
                    <Pressable accessibilityRole="button" accessibilityLabel="Move date one day earlier" disabled={busy || draft.date.endsWith('-01')} style={styles.dateButton} onPress={() => moveDate(index, draft.date!, -1)}><ChevronLeft size={17} color={color.indigo} /></Pressable>
                    <Text accessibilityLiveRegion="polite" style={styles.label}>{dateLabel}</Text>
                    <Pressable accessibilityRole="button" accessibilityLabel="Move date one day later" disabled={busy || monthDate(draft.date).getDate() === monthEnd} style={styles.dateButton} onPress={() => moveDate(index, draft.date!, 1)}><ChevronRight size={17} color={color.indigo} /></Pressable>
                  </View>
                </View>}
                {needsTitle && <><Text style={styles.label}>{titleField}</Text><CreationInput accessibilityLabel={titleField} placeholder={titleField} value={draft.title} editable={!busy && !complete} onChangeText={(title) => change(index, { title })} style={preview && monthly ? undefined : styles.input} maxLength={socialPlan ? 250 : 150} /></>}
                <Text style={styles.label}>{config.field}</Text>
                <CreationInput accessibilityLabel={config.field} value={draft.body} onChangeText={(body) => change(index, { body })} multiline editable={!busy && !complete} placeholder={socialPlan ? 'Describe the angle or visual' : 'Write your draft'} maxLength={socialPlan ? 2000 : format === 'message' || smsPlan ? 480 : 35000} style={preview && monthly ? styles.sharedMultiline : [styles.input, styles.multiline]} />
                {format === 'articleMonth' && !complete && <Action label="Edit article inputs" disabled={busy} onPress={() => { Keyboard.dismiss(); setSeoEdit(index); }}/>}
                {generatedCount !== undefined && <ReportAiContent api={api} source={monthly ? 'plan' : 'draft'} excerpt={[draft.title, draft.body].filter(Boolean).join('\n\n')}/>}
              </PlanTopicDetails>}
            </View>;
          })}
        </>}
        {step === 'done' && <View style={styles.done}><View style={styles.success}><Check size={30} color={color.indigo} /></View><Text accessibilityRole="header" style={styles.sectionTitle}>{smsAdded ? `${smsAdded} SMS topics added` : generatedArticles ? `${generatedArticles} article ${generatedArticles === 1 ? 'draft' : 'drafts'} generated` : monthly ? `${saved.length} ${socialPlan || format !== 'messageMonth' ? 'topics' : 'drafts'} saved` : 'Draft saved'}</Text><Text style={styles.subtitle}>{imageWarnings ? `${imageWarnings} ${imageWarnings === 1 ? 'draft needs' : 'drafts need'} image review. Open SEO & Blog to check the images.` : 'Ready to review.'}</Text></View>}
      </ScrollView>
      <View style={styles.footer}>
        {Boolean(error) && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        {step === 'brief' && <><Action label="Continue to options" variant="primary" disabled={busy} onPress={() => { Keyboard.dismiss(); setStep('options'); }} />
          {!monthly && (format === 'post' || format === 'message') &&
            <Action label="Save draft" disabled={busy || unknownSave || preview || prompt.trim().length < 3 || !scheduleValid}
              onPress={() => void saveDetailsDraft()} />}
          {unknownSave && <Action label="Check calendar" onPress={() => onOpen(format === 'post' ? '/posts' : '/sms')} />}</>}
        {step === 'options' && <>
          {unknownSave && smsPlan ? <Action label="Check Planner" variant="primary" onPress={() => onShowPlanner(month)} /> :
            canResumeReview ? <Action label="Continue to review" variant="primary" onPress={() => { Keyboard.dismiss(); setStep('review'); }} /> :
            monthly ? <><Action label={busy ? 'Generating…' : smsPlan ? 'Generate and add topics' : 'Generate topics with AI'} variant="primary" busy={busy} onPress={() => void run(createWithAi, smsPlan)} />
              {!busy && <Action label="Build plan manually" onPress={startManually} />}</> :
              <><Action label="Continue to review" variant="primary" disabled={busy || !scheduleValid} onPress={startManually}/>
                <Action label={busy ? 'Generating…' : 'Generate draft with AI'} busy={busy}
                  disabled={busy || prompt.trim().length < 3 || !scheduleValid} onPress={() => void run(createWithAi)} /></>}
        </>}
        {step === 'review' && (unknownSave ? <Action label="Check Planner" variant="primary" onPress={() => monthly ? onShowPlanner(month) : onOpen(draftDestinations[format])} /> : format === 'articleMonth' ?
          <><Action label={busy ? 'Working…' : 'Generate articles with images'} variant="primary" busy={busy} disabled={!ready || preview} onPress={() => void save(true)} />
            <Action label="Save topics" disabled={!ready || busy || preview} onPress={() => void save()} /></> :
          <Action label={busy ? 'Saving…' : monthly ? `Save ${requested.length} ${smsPlan ? 'draft' : 'topic'}${requested.length === 1 ? '' : 's'}` : 'Save draft'} variant="primary" busy={busy} disabled={!ready || preview} onPress={() => void save()} />)}
        {step === 'review' && monthly && generatedCount !== undefined && generatedCount < count && !busy && !saved.length && !unknownSave &&
          <Action label="Generate remaining ideas" onPress={() => void run(generateRemaining)} />}
        {step === 'done' && <><Action label={monthly || initialDate ? 'View in Planner' : 'Done'} variant="primary" onPress={() => monthly || initialDate ? onShowPlanner(monthly ? month : initialDate!.slice(0, 7)) : onBack()} />
          <Action label={format === 'post' ? 'Finish media and template in social editor' : 'Open drafts'}
            onPress={() => onOpen(format === 'post' && savedPostId ? `/posts?postId=${encodeURIComponent(savedPostId)}`
              : format === 'articleMonth' ? `/seo?planMonth=${month}` : draftDestinations[format])} /></>}
      </View>
    </KeyboardAvoidingView>
    {seoEdit !== undefined && drafts[seoEdit] && <SeoPlanTopicEditor api={api} request={request} month={month}
      draft={drafts[seoEdit]} close={() => setSeoEdit(undefined)} save={patch => { change(seoEdit, patch); setSeoEdit(undefined); }}/>}
    {messagePicker && <SourcePicker api={api} month={month} initial={messageSource} initialUrl={messageUrl} purpose={kind === 'social' ? 'social' : kind === 'email' ? 'email' : kind === 'seo' ? 'article' : 'message'}
      close={() => setMessagePicker(false)} done={(value, url) => { setMessageSource(value); setMessageUrl(url); setMessagePicker(false); }}/>}
    {optionKind && <ContentOptionSheet api={api} request={request} month={month} kind={optionKind} localOnly={preview} close={() => setOptionKind(null)}
      saved={option => { if (optionKind === 'campaignType') setCampaignType(option.name); else setOccasion(option.name); contentOptions.refresh(); setOptionKind(null); }}/>}
    </>
  );
}

const styles = StyleSheet.create({
  composerModal: { flex: 1, backgroundColor: color.paper },
  page: { flex: 1, backgroundColor: color.paper, width: '100%', maxWidth: 640, alignSelf: 'center' },
  sharedHeader: { paddingHorizontal: 14, paddingTop: 9, backgroundColor: color.paper },
  sharedMultiline: { minHeight: 72, textAlignVertical: 'top' },
  previewNotice: { color: color.muted, fontFamily: font.medium, fontSize: 11 },
  compactInput: { flexGrow: 1, minWidth: 90 },
  dateButton: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  credit: { color: tones.sun.ink, backgroundColor: color.gold, borderRadius: 12, padding: 10, fontFamily: font.medium, fontSize: typeSize.body, lineHeight: 19 },
  monthPicker: { padding: 12, borderRadius: 18, backgroundColor: color.lavender, flexDirection: 'row', alignItems: 'center', gap: 8 },
  monthSelection: { flex: 1, gap: 6, alignItems: 'center', paddingVertical: 7 },
  summary: { color: color.indigo, fontFamily: font.semibold, fontSize: 13 },
  briefPanel: { paddingHorizontal: 13, paddingVertical: 5, gap: 9, backgroundColor: color.white, borderColor: color.border, borderWidth: 1, borderRadius: 16 },
  settingsRow: { minHeight: 48, alignItems: 'center', flexDirection: 'row', gap: 10 },
  home: { width: '100%', maxWidth: 630, alignSelf: 'center', paddingHorizontal: 12, paddingTop: 10, paddingBottom: 20, gap: 8 },
  subtitle: { color: color.muted, fontFamily: font.regular, fontSize: typeSize.body, lineHeight: 19, marginTop: 3 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  createList: { gap: 9 },
  createItem: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 18, borderWidth: 1, borderColor: color.border, backgroundColor: color.white },
  createIcon: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: tones.violet.fill },
  createTitle: { fontFamily: font.bold, color: color.ink, fontSize: 16 },
  createDetail: { fontFamily: font.regular, color: color.muted, fontSize: 12 },
  createNext: { paddingHorizontal: 12, paddingVertical: 12, borderRadius: 14, overflow: 'hidden', textAlign: 'center', backgroundColor: tones.violet.surface, color: color.indigo, fontFamily: font.medium, fontSize: 12 },
  tile: { flexBasis: '46%', flexGrow: 1, minWidth: 135, padding: 14, borderRadius: 19, borderWidth: 1, borderColor: color.border, backgroundColor: color.white, gap: 7 },
  pressed: { backgroundColor: color.lavender },
  tileIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 13, marginBottom: 3 },
  tileTitle: { color: color.ink, fontFamily: font.semibold, fontSize: typeSize.body },
  tileDetail: { color: color.muted, fontFamily: font.regular, fontSize: 12, lineHeight: 18 },
  monthCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: color.lavender, borderWidth: 1, borderColor: color.border, padding: 15, borderRadius: 19 },
  monthIcon: { width: 40, height: 40, borderRadius: 13, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: color.purple },
  monthTitle: { fontFamily: font.semibold, color: color.ink, fontSize: typeSize.body },
  monthDetail: { fontFamily: font.regular, color: color.muted, fontSize: typeSize.caption, lineHeight: 17 },
  workspaceLink: { minHeight: 48, marginTop: 10, flexDirection: 'row', justifyContent: 'center', gap: 5, alignItems: 'center' },
  headerLink: { marginTop: 0, paddingHorizontal: 9 },
  link: { color: color.indigo, fontFamily: font.semibold, fontSize: 14 },
  rowText: { flex: 1, gap: 3 },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: color.white, borderColor: color.border, borderWidth: 1 },
  editorBack: { backgroundColor: color.lavender, borderRadius: 12, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  header: { minHeight: 56, paddingHorizontal: 12, gap: 8, flexDirection: 'row', alignItems: 'center', backgroundColor: color.white, borderBottomWidth: 1, borderBottomColor: color.border },
  headerTitle: { color: color.ink, fontFamily: font.bold, fontSize: typeSize.section },
  step: { color: color.muted, fontFamily: font.medium, fontSize: typeSize.caption },
  progress: { flexDirection: 'row', gap: 5, marginHorizontal: 12, marginTop: 8 },
  progressActive: { backgroundColor: color.indigo },
  progressRest: { flex: 1, height: 4, borderRadius: 6, backgroundColor: color.border },
  section: { paddingHorizontal: 12, paddingTop: 12, paddingBottom: 18, gap: 10 },
  sectionTitle: { color: color.ink, fontFamily: font.bold, fontSize: typeSize.section, letterSpacing: -.25 },
  label: { color: color.ink, fontFamily: font.semibold, fontSize: typeSize.body },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { borderRadius: 12, borderColor: color.border, backgroundColor: color.white, borderWidth: 1, paddingHorizontal: 12, minHeight: 46, minWidth: 46, justifyContent: 'center', alignItems: 'center' },
  choiceActive: { backgroundColor: color.indigo, borderColor: color.indigo },
  choiceText: { fontFamily: font.medium, color: color.ink, fontSize: typeSize.body },
  choiceActiveText: { fontFamily: font.semibold, color: color.white, fontSize: typeSize.body },
  input: { borderRadius: 13, borderWidth: 1, borderColor: color.border, color: color.ink, backgroundColor: color.white, padding: 11, fontFamily: font.regular, fontSize: typeSize.field, minHeight: 46 },
  multiline: { minHeight: 118, textAlignVertical: 'top', lineHeight: 22 },
  reviewCard: { backgroundColor: color.white, borderRadius: 17, borderWidth: 1, borderColor: color.border, padding: 13, gap: 8 },
  topicCard: { padding: 0, gap: 0 },
  topicRow: { flexDirection: 'row', alignItems: 'center' },
  topicCheck: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  checkBox: { width: 22, height: 22, borderRadius: 7, borderWidth: 1, borderColor: color.border, alignItems: 'center', justifyContent: 'center' },
  checkBoxActive: { backgroundColor: color.indigo, borderColor: color.indigo },
  topicTitle: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 62, paddingRight: 13, paddingVertical: 10 },
  topicFields: { borderTopWidth: 1, borderTopColor: color.border, padding: 12, gap: 8 },
  draftFields: { gap: 8 },
  dateRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' },
  dateControls: { flexDirection: 'row', alignItems: 'center' },
  footer: { backgroundColor: color.paper, borderTopWidth: 1, borderTopColor: color.border, paddingHorizontal: 12, paddingVertical: 8, gap: 6 },
  disabled: { opacity: 0.52 },
  error: { color: color.danger, fontFamily: font.medium, fontSize: typeSize.body, lineHeight: 19 },
  done: { alignItems: 'center', gap: 10, paddingVertical: 28 },
  success: { backgroundColor: color.mint, borderRadius: 22, height: 62, width: 62, alignItems: 'center', justifyContent: 'center' },
});
