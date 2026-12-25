import { CalendarDays, Check, Sparkles } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { EmailHtmlPreview } from './EmailHtmlPreview';
import { CreationAdd, CreationChips, CreationDetails, CreationHeader, CreationInput, CreationOptions, CreationSummary } from './CreationUI';
import { ContentOptionSheet, type ContentOptionKind } from './ContentOptionSheet';
import { emailLayoutColumns, fallbackEmailDesign, localEmailSchedule, publicEmailUrl, renderMobileEmail, resolveEmailSchedule, type EmailContent, type EmailDesign, type EmailProduct } from './email-campaign';
import { Action, Card, Field, Note, Result, Row, SectionTitle, Segmented, Sheet, styles as ui, useAction, useRemote } from './NativeUI';
import { ReportAiContent } from './ReportAiContent';
import { emptyReferenceSelection, SelectedReferences, SourcePicker, type ReferenceSelections } from './SeoArticle';
import { MobileHeader } from './Shell';
import { assetUri, displayStatus, type NativeApi } from './native-api';
import type { Request } from './compose';
import { color, tones } from './theme';

type EmailEditorState = Partial<ReferenceSelections> & {
  header?: string; promptText?: string; emailType?: string; emailOccasions?: string[]; newsUrl?: string;
  emailDesignId?: string; emailDesignName?: string; template?: string; themeColor?: string;
  addedProducts?: EmailProduct[]; selectedCollections?: string[]; step1ProductIds?: string[];
  timezone?: string; selectedAudienceGroup?: string; deliveryDate?: string; deliveryTime?: string;
  emailAiGenerated?: boolean;
};
type Campaign = {
  id: string; channel: string; status: string; isTemplate?: boolean; subject?: string; name?: string; body?: string;
  htmlBody?: string; segment?: string; scheduledAt?: string; ctaText?: string; ctaUrl?: string; imageUrl?: string;
  context?: { editorState?: EmailEditorState };
};
type Business = { practiceName: string; defaultBusinessType: 'ecommerce' | 'services'; logoUrl?: string; websiteUrl?: string };
type Audience = { id: string; label: string; count: number };
type Copy = { subject: string; headline?: string; bodyIntro?: string; closingLine?: string; ctaLabel?: string; ctaUrl?: string;
  productBlocks?: { productId?: string; description?: string }[] };
type Preferences = { emailTypes?: { name: string; prompt: string }[]; occasions?: { name: string; prompt: string }[]; selectedTypes?: string[]; timezone?: string };
type Props = {
  api: NativeApi; request: Request; initialMonth?: string; initialBrief?: string; initialDate?: string; initialEmailType?: string;
  timezone?: string; campaignId?: string; registerBack?: (handler: (() => void) | null) => void; onBack: () => void; onOpen: (path: string) => void;
};
type AudienceOptions = { counts: Record<string, number>; groups: { id: string; name: string; count: number }[]; sources: { source: string; name: string; count: number }[] };
type Pricing = { products: Omit<EmailProduct, 'description'>[]; unavailableProductIds: string[] };
type Delivery = { sent: number; failed: number; skipped?: number };

const previewContent: EmailContent = { subject: 'A fresh start', headline: 'A fresh start for your space', body: 'Discover a few thoughtful updates for everyday living.',
  imageUrl: '', ctaText: 'Explore the collection', ctaUrl: 'https://example.com', products: [] };
const audienceNames: Record<string, string> = { all: 'All customers with email consent', last7: 'New customers · last 7 days', last30: 'New customers · last 30 days', vip: 'VIP customers' };

function campaignPath(id: string) {
  return '/emails/new?campaignId=' + encodeURIComponent(id);
}

function audienceName(id: string) {
  return audienceNames[id] || (id.startsWith('customers:') ? 'Selected customers' : id.startsWith('group:') ? 'Saved customer group' : 'Customer source');
}

function AudiencePicker({ api, current, onSave, close }: { api: NativeApi; current: Audience; onSave: (value: Audience) => void; close: () => void }) {
  const [selected, select] = useState(current);
  const [state, setState] = useState<{ rows?: Audience[]; error?: string }>({});
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    void api<AudienceOptions>({ path: '/api/emails/audience-count', method: 'POST', body: {} }).then(data => {
      if (!active) return;
      setState({ rows: [
        ...Object.entries(data.counts).map(([id, count]) => ({ id, label: audienceName(id), count })),
        ...data.groups.map(group => ({ id: 'group:' + group.id, label: group.name, count: group.count })),
        ...data.sources.map(source => ({ id: 'source:' + source.source, label: source.name, count: source.count })),
      ] });
    }).catch(error => { if (active) setState({ error: (error as Error).message }); });
    return () => { active = false; };
  }, [api, attempt]);

  const rows = state.rows?.some(row => row.id === current.id) ? state.rows : [...state.rows ?? [], current];
  const picked = rows.find(row => row.id === selected.id) ?? selected;
  return <Sheet title="Choose audience" onClose={close} footer={<Action label="Save audience" variant="primary" flex disabled={!state.rows} onPress={() => onSave(picked)}/>}>
    <Result loading={!state.rows && !state.error} error={state.error} onRetry={() => { setState({}); retry(value => value + 1); }}/>
    {state.rows && rows.map(row => <Pressable key={row.id} accessibilityRole="radio" accessibilityState={{ checked: row.id === selected.id }}
      style={[ui.tile, row.id === selected.id && styles.selected]} onPress={() => select(row)}>
      <View style={ui.grow}><Text style={ui.rowTitle}>{row.label}</Text><Note>{row.count.toLocaleString()} eligible recipients</Note></View>
      {row.id === selected.id && <Check size={18} color={color.indigo} accessible={false}/>}
    </Pressable>)}
  </Sheet>;
}

function TemplatePicker({ templates, current, onSelect, close }: {
  templates: ReturnType<typeof useRemote<{ templates: EmailDesign[] }>>;
  current: EmailDesign; onSelect: (value: EmailDesign) => void; close: () => void;
}) {
  const [choiceId, select] = useState(current.id);
  const available = templates.data?.templates ?? [];
  const choice = available.find(template => template.id === choiceId)
    ?? available.find(template => template.layout === current.layout) ?? available[0];
  return <Sheet title="Choose an Email template" onClose={close}
    footer={<View style={styles.actions}><Action label="Cancel" onPress={close}/>
      <Action label="Use template" variant="primary" flex disabled={!choice || templates.loading || !!templates.error} onPress={() => { if (choice) onSelect(choice); }}/></View>}>
    <Result {...templates} onRetry={templates.refresh}/>
    {!templates.loading && !templates.error && !available.length && <Note>No active templates for this business type.</Note>}
    {choice && <>
      <View style={styles.templateGrid}>{available.map(template => {
        const selected = choice.id === template.id;
        return <Pressable key={template.id} accessibilityRole="radio" accessibilityState={{ checked: selected }}
          style={[styles.templateTile, selected && styles.selected]} onPress={() => select(template.id)}>
          <View style={styles.templateArt} accessible={false}>
            <View style={[styles.templateHeader, { backgroundColor: template.color }]}/>
            <View style={styles.templateBlocks}>{Array.from({ length: emailLayoutColumns(template.layout) }, (_, index) =>
              <View key={index} style={[styles.templateBlock, { backgroundColor: template.color }]}/>)}</View>
            <View style={styles.templateLine}/>
          </View>
          <Text style={ui.rowTitle}>{template.name}{selected ? ' ✓' : ''}</Text>
          <Note>{template.description || 'Admin template'}</Note>
        </Pressable>;
      })}</View>
      <EmailHtmlPreview height={360} html={renderMobileEmail(previewContent, choice, { name: 'Example business' })}/>
    </>}
  </Sheet>;
}

function SentCampaign({ api, campaign, onBack, onOpen }: Pick<Props, 'api' | 'onBack' | 'onOpen'> & { campaign: Campaign }) {
  const { busy, error, run } = useAction();
  const sent = campaign.status === 'sent';
  return <View style={ui.fill}>
    <MobileHeader title={sent ? 'Sent email' : 'Sending email'} onBack={busy ? undefined : onBack}/>
    <ScrollView style={ui.fill} contentContainerStyle={ui.page}>
      <Card><Note>{displayStatus(campaign.status)}{campaign.scheduledAt ? ' · ' + new Date(campaign.scheduledAt).toLocaleString() : ''}</Note>
        <SectionTitle>{campaign.subject || campaign.name || 'Email campaign'}</SectionTitle>
        <Note>{audienceName(campaign.segment || 'all')}</Note>
      </Card>
      {campaign.htmlBody ? <EmailHtmlPreview html={campaign.htmlBody}/> : <Card><Note>{campaign.body || 'No saved preview is available.'}</Note></Card>}
      <Result error={error}/>
    </ScrollView>
    {sent && <View style={styles.footer}><Action label="Copy to draft" variant="primary" busy={busy} onPress={() => void run(async () => {
      const response = await api<{ campaign?: { id: string } }>({ path: '/api/emails/' + encodeURIComponent(campaign.id) + '/copy', method: 'POST' });
      if (!response.campaign?.id) throw new Error('Could not open the copied draft. Check your email drafts.');
      onOpen(campaignPath(response.campaign.id));
    })}/></View>}
  </View>;
}

export function EmailCampaign(props: Props) {
  const campaign = useRemote<Campaign>(props.api, props.campaignId ? '/api/campaigns/' + encodeURIComponent(props.campaignId) : null);
  const savedTemplateId = campaign.data?.channel === 'email' && campaign.data.isTemplate ? campaign.data.id : undefined;
  const { onOpen } = props;
  useEffect(() => {
    if (savedTemplateId) onOpen(campaignPath(savedTemplateId) + '&editor=web');
  }, [onOpen, savedTemplateId]);
  if (props.campaignId && (campaign.loading || campaign.error || !campaign.data || campaign.data.channel !== 'email')) {
    return <View style={ui.fill}><MobileHeader title="Email campaign" onBack={props.onBack}/>
      <View style={ui.page}><Result loading={campaign.loading}
        error={campaign.error || (campaign.data?.channel !== 'email' && !campaign.loading ? 'Email campaign unavailable.' : undefined)} onRetry={campaign.refresh}/></View>
    </View>;
  }
  if (savedTemplateId) return <View style={ui.page}><Result loading/></View>;
  if (campaign.data && ['sent', 'sending'].includes(campaign.data.status)) return <SentCampaign {...props} campaign={campaign.data}/>;
  return <EditableEmail key={campaign.data?.id ?? 'new'} {...props} campaign={campaign.data}/>;
}

function EditableEmail({ api, request, campaign, initialBrief = '', initialDate, initialMonth, initialEmailType, timezone, onBack, onOpen, registerBack }: Props & { campaign?: Campaign }) {
  const saved = campaign?.context?.editorState;
  const [view, setView] = useState<'setup' | 'options' | 'review'>(campaign ? 'review' : 'setup');
  const [sheet, setSheet] = useState<'references' | 'template' | 'design' | 'audience' | 'schedule' | 'send' | 'test' | 'saveTemplate' | null>(null);
  const [optionKind, setOptionKind] = useState<ContentOptionKind | null>(null);
  const [templateName, setTemplateName] = useState('');
  const [templateSaved, setTemplateSaved] = useState(false);
  const [testRecipient, setTestRecipient] = useState('');
  const [testSent, setTestSent] = useState('');
  const [idea, setIdea] = useState(saved?.promptText ?? initialBrief);
  const [type, setType] = useState(saved?.emailType || initialEmailType || '');
  const [occasion, setOccasion] = useState(saved?.emailOccasions?.[0] ?? '');
  const [refs, setRefs] = useState<ReferenceSelections>({
    ...emptyReferenceSelection, collections: saved?.selectedCollections ?? [], productIds: saved?.step1ProductIds ?? [],
    serviceIds: saved?.serviceIds ?? [], educationIds: saved?.educationIds ?? [],
  });
  const [url, setUrl] = useState(saved?.newsUrl ?? '');
  const [design, setDesign] = useState<EmailDesign | undefined>(saved?.template ? {
    ...fallbackEmailDesign(false), id: saved.emailDesignId ?? '', name: saved.emailDesignName || displayStatus(saved.template), layout: saved.template,
    color: saved.themeColor || '#5c3980',
  } : undefined);
  const segment = campaign?.segment || saved?.selectedAudienceGroup || 'all';
  const [audience, setAudience] = useState({ id: segment, label: audienceName(segment), count: 0 });
  const [content, setContent] = useState<EmailContent>({
    subject: campaign?.subject ?? '', headline: saved?.header ?? campaign?.subject ?? '', body: campaign?.body ?? '',
    imageUrl: campaign?.imageUrl ?? '', ctaText: campaign?.ctaText ?? '', ctaUrl: campaign?.ctaUrl ?? '', products: saved?.addedProducts ?? [],
  });
  const [savedHtml, setSavedHtml] = useState(campaign?.htmlBody ?? '');
  const [generated, setGenerated] = useState(saved?.emailAiGenerated === true);
  const [campaignId, setCampaignId] = useState(campaign?.isTemplate ? undefined : campaign?.id);
  const [delivery, setDelivery] = useState<Delivery>();
  const [date, setDate] = useState(initialDate ?? '');
  const [time, setTime] = useState('');
  const { busy, error, run } = useAction();
  const business = useRemote<Business>(api, '/api/emails/wizard-context');
  const month = initialMonth ?? initialDate?.slice(0, 7) ?? saved?.deliveryDate?.slice(0, 7) ?? campaign?.scheduledAt?.slice(0, 7) ?? new Date().toISOString().slice(0, 7);
  const preferences = useRemote<Preferences>(api, '/api/emails/planner/preferences?month=' + month);
  const businessType = business.data?.defaultBusinessType ?? 'services';
  const catalog = useRemote<{ templates: EmailDesign[] }>(api, '/api/emails/design-templates');
  const available = (catalog.data?.templates ?? []).filter(item => item.active && (item.audience === 'all' || item.audience === businessType));
  const fallback = fallbackEmailDesign(businessType === 'ecommerce');
  const currentDesign = design ?? available.find(item => item.id === fallback.layout) ?? available[0] ?? fallback;
  const brand = { name: business.data?.practiceName || 'Your business', logo: assetUri(business.data?.logoUrl) };
  const scheduled = campaign?.status === 'scheduled';
  const zone = saved?.timezone || preferences.data?.timezone || timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const count = useRemote<{ count: number }>(api, '/api/emails/audience-count?segment=' + encodeURIComponent(audience.id));
  const canDeliver = content.subject.trim().length > 0 && (content.body.trim().length > 0 || !!savedHtml) && !!count.data?.count;
  const canDraft = !!(content.subject.trim() || content.body.trim() || savedHtml);
  const html = savedHtml || renderMobileEmail(content, currentDesign, brand);
  const selectedType = type || preferences.data?.selectedTypes?.[0] || (businessType === 'ecommerce' ? 'New arrivals' : 'Newsletter');
  const types = [...new Set([selectedType, ...preferences.data?.emailTypes?.map(item => item.name) ?? [], 'Newsletter', 'Promotions', 'Tips & education'])];

  function updateContent(fields: Partial<EmailContent>) {
    setSavedHtml('');
    setContent(previous => ({ ...previous, ...fields }));
  }

  function saveReferences(next: ReferenceSelections, nextUrl: string) {
    if (JSON.stringify([next.collections, next.productIds]) !== JSON.stringify([refs.collections, refs.productIds])) {
      updateContent({ products: content.products.filter(product => next.productIds.includes(product.id)) });
    }
    setRefs(next);
    setUrl(nextUrl);
    setSheet(null);
  }

  async function priceProducts(ids: string[], previous: EmailProduct[], descriptions?: Map<string, string>, asOf?: string) {
    if (!ids.length) return [];
    const priced = await api<Pricing>({ path: '/api/emails/product-pricing', method: 'POST', body: { productIds: ids, ...(asOf ? { asOf } : {}) } });
    if (priced.unavailableProductIds.length || ids.some(id => !priced.products.some(product => product.id === id))) {
      throw new Error('Some selected products are unavailable. Update your references and try again.');
    }
    return ids.map(id => {
      const product = priced.products.find(item => item.id === id)!;
      return { ...product, imageUrl: assetUri(product.imageUrl) ?? '', description: descriptions?.get(id) ?? previous.find(item => item.id === id)?.description ?? '' };
    });
  }

  function generate() {
    Keyboard.dismiss();
    void run(async () => {
      const today = localEmailSchedule(new Date(), zone).date;
      const campaignDate = date || saved?.deliveryDate || (month === today.slice(0, 7) ? today : `${month}-01`);
      const response = await request({ path: '/api/ai/email-full-generate', method: 'POST', body: {
        campaignDate, aiPrompt: idea.trim(),
        emailType: selectedType, emailTypePrompt: preferences.data?.emailTypes?.find(item => item.name === selectedType)?.prompt,
        occasions: occasion ? [occasion] : [], collections: refs.collections, productIds: refs.productIds,
        serviceIds: refs.serviceIds, educationIds: refs.educationIds, newsUrl: url || undefined,
        emailDesignId: currentDesign.id || undefined, topic: view === 'review' && content.subject.trim() ? content.subject.trim().slice(0, 300) : undefined,
      } }) as { email?: Copy };
      const email = response.email;
      if (!email?.subject || !email.bodyIntro) throw new Error('No email copy came back. Try another idea.');
      const descriptions = new Map((email.productBlocks ?? []).flatMap(item => item.productId && item.description ? [[item.productId, item.description] as const] : []));
      const ids = refs.productIds.length ? refs.productIds : [...descriptions.keys()].slice(0, 6);
      const products = await priceProducts(ids, content.products, descriptions);
      setDesign(currentDesign);
      setGenerated(true);
      updateContent({ subject: email.subject, headline: email.headline || email.subject,
        body: [email.bodyIntro, email.closingLine].filter(Boolean).join('\n\n'), products,
        ctaText: email.ctaLabel || content.ctaText, ctaUrl: publicEmailUrl(email.ctaUrl ?? '') || content.ctaUrl || business.data?.websiteUrl || '',
      });
      setView('review');
    });
  }

  function snapshot(products = content.products, scheduledAt?: string) {
    const nextContent = { ...content, products };
    const slot = scheduledAt ? localEmailSchedule(new Date(scheduledAt), zone) : undefined;
    const unchangedPrices = products.length === content.products.length && products.every((product, index) => {
      const old = content.products[index];
      return product.id === old.id && product.price === old.price && product.originalPrice === old.originalPrice
        && product.variantId === old.variantId && product.discountId === old.discountId;
    });
    return {
      subject: content.subject.trim() || 'Email campaign', body: content.body, imageUrl: content.imageUrl, ctaText: content.ctaText, ctaUrl: content.ctaUrl,
      htmlBody: savedHtml && unchangedPrices ? savedHtml : renderMobileEmail(nextContent, currentDesign, brand),
      editorState: {
        ...saved, header: content.headline, promptText: idea, emailType: selectedType, emailTypes: [selectedType], emailOccasions: occasion ? [occasion] : [],
        serviceIds: refs.serviceIds, educationIds: refs.educationIds, selectedCollections: refs.collections, step1ProductIds: refs.productIds,
        step1ProductTitles: refs.productIds.map(id => products.find(product => product.id === id)?.title).filter(Boolean),
        addedProducts: products, newsUrl: url, template: currentDesign.layout, themeColor: currentDesign.color,
        emailAiGenerated: generated,
        emailDesignId: currentDesign.id || undefined, emailDesignName: currentDesign.name, timezone: zone, selectedAudienceGroup: audience.id,
        ...(slot && { deliveryDate: slot.date, deliveryTime: slot.time }),
      },
    };
  }

  function save(status: 'draft' | 'scheduled') {
    Keyboard.dismiss();
    void run(async () => {
      const timestamp = status === 'scheduled' ? resolveEmailSchedule(date, time, zone) : new Date().toISOString();
      const products = status === 'scheduled' ? await priceProducts(content.products.map(product => product.id), content.products, undefined, timestamp) : content.products;
      const payload = snapshot(products, status === 'scheduled' ? timestamp : undefined);
      const body = { ...payload, name: payload.subject, segment: audience.id, status, scheduledAt: timestamp };
      if (campaignId) await api({ path: '/api/campaigns/' + encodeURIComponent(campaignId), method: 'PATCH', body });
      else {
        const result = await request({ path: '/api/campaigns', method: 'POST', body: { ...body, channel: 'email' } }) as { campaign?: { id: string } };
        if (!result.campaign?.id) throw new Error('Could not confirm the save. Check your email campaigns before retrying.');
      }
      onOpen('/emails');
    });
  }

  function sendNow() {
    void run(async () => {
      const products = await priceProducts(content.products.map(product => product.id), content.products);
      const payload = snapshot(products);
      let id = campaignId;
      if (!id) {
        const draft = await request({ path: '/api/campaigns', method: 'POST', body: { ...payload, name: payload.subject, segment: audience.id,
          status: 'draft', scheduledAt: new Date().toISOString(), channel: 'email' } }) as { campaign?: { id: string } };
        if (!draft.campaign?.id) throw new Error('Could not confirm the draft. Check your email campaigns before retrying.');
        id = draft.campaign.id;
        setCampaignId(id);
      }
      const result = await api<Delivery>({ path: '/api/emails/send-now', method: 'POST', body: {
        campaignId: id,
        subject: payload.subject, html: payload.htmlBody, segment: audience.id, productPricing: products,
        contentSnapshot: { body: payload.body, imageUrl: payload.imageUrl, ctaText: payload.ctaText, ctaUrl: payload.ctaUrl, editorState: payload.editorState },
      } });
      if (typeof result.sent !== 'number' || typeof result.failed !== 'number') throw new Error('Could not confirm delivery. Check your email campaigns before retrying.');
      setDelivery(result);
      setSheet(null);
    });
  }

  function openSchedule() {
    const slot = localEmailSchedule(campaign?.scheduledAt && scheduled ? new Date(campaign.scheduledAt) : new Date(Date.now() + 86400000), zone);
    if (!date) setDate(slot.date);
    if (!time) setTime(scheduled ? slot.time : '10:00');
    setSheet('schedule');
  }

  const back = useCallback(() => {
    if (busy) return;
    Keyboard.dismiss();
    if (optionKind) { setOptionKind(null); return; }
    if (sheet) { setSheet(null); return; }
    if (delivery) { onOpen('/emails'); return; }
    if (view === 'review') setView('options');
    else if (view === 'options') setView('setup');
    else onBack();
  }, [busy, optionKind, sheet, delivery, view, onBack, onOpen]);

  useEffect(() => {
    if (!registerBack) return;
    registerBack(back);
    return () => registerBack(null);
  }, [registerBack, back]);

  return <KeyboardAvoidingView style={ui.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView key={view} style={ui.fill} contentContainerStyle={ui.page} keyboardShouldPersistTaps="handled">
      <CreationHeader kind="email" stage={view === 'setup' ? 1 : view === 'options' ? 2 : 3}
        edit={!!campaign} back={back}/>
      <Note>{brand.name}{campaign ? ' · ' + displayStatus(campaign.status) : ''}</Note>
      {view === 'setup' ? <>
        <CreationDetails
          topic={<CreationInput accessibilityLabel="Topic / description" value={idea} onChangeText={setIdea} placeholder="What should this email cover?" multiline maxLength={1000} editable={!busy} style={{ minHeight: 54 }}/>} 
          campaign={<><CreationChips value={selectedType} options={types.map(name => ({ id: name, label: name }))} change={setType}/>
            <CreationAdd label="Add campaign type" onPress={() => setOptionKind('campaignType')}/></>}
          occasion={<><CreationChips value={occasion} options={[{ id: '', label: 'Any occasion' }, ...(preferences.data?.occasions ?? []).map(item => ({ id: item.name, label: item.name }))]} change={setOccasion}/>
            <CreationAdd label="Add occasion" onPress={() => setOptionKind('occasion')}/></>}
          references={<><CreationAdd label="Add reference" onPress={() => setSheet('references')}/>
            <SelectedReferences api={api} value={refs} url={url} removeUrl={() => setUrl('')}/>
            {!url && !refs.collections.length && !refs.productIds.length && !refs.serviceIds.length && !refs.educationIds.length && <Note>AI can choose relevant references.</Note>}</>}/>
      </> : view === 'options' ? <>
        <CreationSummary topic={idea} campaign={selectedType} occasion={occasion}
          references={`${[...refs.collections, ...refs.productIds, ...refs.serviceIds, ...refs.educationIds, ...(url ? [url] : [])].length} selected`}/>
        <CreationOptions title="Email options">
          <Row title="Template" detail={currentDesign.name} onPress={() => { if (!busy) setSheet('template'); }}/>
          <Row title="Audience" detail={audience.label} onPress={() => { if (!busy) setSheet('audience'); }}/>
          <Row title="Design" detail="Accent color and email layout" onPress={() => { if (!busy) setSheet('design'); }}/>
          <Row title="Email content" detail="Subject, headline, body, button and URL" onPress={() => { if (!busy) setView('review'); }}/>
          <Row title="Send test email" detail={canDraft ? 'Preview in an inbox' : 'Write the email first'} onPress={() => { if (!busy && canDraft) { setTestSent(''); setSheet('test'); } }}/>
          <Row title="Delivery" detail={canDeliver ? 'Send now or schedule' : 'Complete content and audience first'} onPress={() => { if (!busy && canDeliver) openSchedule(); }}/>
          <Row title="Save as template" detail="Reuse these settings for future emails" onPress={() => { if (!busy && canDraft) { setTemplateName(content.subject.trim().slice(0, 200)); setTemplateSaved(false); setSheet('saveTemplate'); } }}/>
          {!!count.data && <Note>{count.data.count.toLocaleString()} eligible recipients</Note>}
          <Result loading={count.loading} error={count.error} onRetry={count.refresh}/>
        </CreationOptions>
      </> : <>
        <Card><SectionTitle>Email content</SectionTitle>
          <Field label="Subject line" value={content.subject} onChangeText={subject => updateContent({ subject })} editable={!busy && !delivery} maxLength={1000}/>
          <Field label="Headline" value={content.headline} onChangeText={headline => updateContent({ headline })} editable={!busy && !delivery}/>
          <Field label="Email text" value={content.body} onChangeText={body => updateContent({ body })} editable={!busy && !delivery} multiline/>
          <Field label="Button label" value={content.ctaText} onChangeText={ctaText => updateContent({ ctaText })} editable={!busy && !delivery} maxLength={1000}/>
          <Field label="Button URL" value={content.ctaUrl} onChangeText={ctaUrl => updateContent({ ctaUrl })} editable={!busy && !delivery} autoCapitalize="none" keyboardType="url" maxLength={2000}/>
          <Action label="Regenerate email" onPress={generate} disabled={busy || !!delivery || !business.data}/>
        </Card>
        <Card><SectionTitle>Live preview</SectionTitle><EmailHtmlPreview html={html}/></Card>
        {generated && !busy && <ReportAiContent api={api} source="draft" excerpt={[content.subject, content.body].join('\n\n')}/>}
      </>}
      {view === 'review' && <Card><Row title="Audience" detail={audience.label} onPress={() => { if (!busy && !delivery) setSheet('audience'); }}/>
        {!!count.data && <Note>{count.data.count.toLocaleString()} eligible recipients</Note>}
        <Result loading={count.loading} error={count.error} onRetry={count.refresh}/>
      </Card>}
      {view === 'review' && !delivery && <Action label="Save as template" disabled={!canDraft || busy} onPress={() => {
        setTemplateName(content.subject.trim().slice(0, 200)); setTemplateSaved(false); setSheet('saveTemplate');
      }}/>}
      {templateSaved && <Note>Saved to Email templates.</Note>}
      {!sheet && <Result error={error}/>}
      {delivery && <Card><SectionTitle>Delivery complete</SectionTitle><Note>{delivery.sent} sent · {delivery.failed} failed · {delivery.skipped ?? 0} skipped</Note></Card>}
      {view === 'setup' && <Result loading={business.loading} error={business.error} onRetry={business.refresh}/>}
    </ScrollView>
    <View style={styles.footer}>
      {delivery ? <Action label="Done" variant="primary" onPress={() => onOpen('/emails')}/> : view === 'setup'
        ? <><Action label="Continue to options" variant="primary" disabled={busy} onPress={() => setView('options')}/>
          <Action label="Save draft" disabled={busy} onPress={() => save('draft')}/></>
        : view === 'options' ? <><Action label="Continue to review" variant="primary" disabled={busy} onPress={() => setView('review')}/>
          <Action label="Generate email with AI" busy={busy} disabled={!business.data || catalog.loading} onPress={generate} icon={<Sparkles size={16} color={color.indigo}/>}/></>
        : <>
          <View style={styles.actions}>
            <Action label="Save draft" disabled={busy || !canDraft} onPress={() => save('draft')} flex/>
            <Action label="Send now" disabled={busy || !canDeliver} onPress={() => setSheet('send')} flex/>
          </View>
          <Action label={scheduled ? 'Reschedule email' : 'Schedule email'} variant="primary" disabled={busy || !canDeliver} onPress={openSchedule}
            icon={<CalendarDays size={16} color={color.white}/>}/>
        </>}
    </View>
    {optionKind && <ContentOptionSheet api={api} request={request} month={month} kind={optionKind} close={() => setOptionKind(null)}
      saved={option => { if (optionKind === 'campaignType') setType(option.name); else setOccasion(option.name); preferences.refresh(); setOptionKind(null); }}/>} 
    {sheet === 'references' && <SourcePicker api={api} month={month} initial={refs} initialUrl={url} done={saveReferences} close={() => setSheet(null)} purpose="email"/>}
    {sheet === 'template' && <TemplatePicker current={currentDesign} templates={{ ...catalog, data: catalog.data ? { templates: available } : undefined }}
      close={() => setSheet(null)} onSelect={next => { setDesign(next); setSavedHtml(''); setSheet(null); }}/>}
    {sheet === 'design' && <Sheet title="Email design" onClose={() => setSheet(null)}
      footer={<Action label="Use this design" variant="primary" flex onPress={() => setSheet(null)}/> }>
      <Note>Choose an accent color for the selected email template.</Note>
      <View style={styles.actions}>{['#5c3980', '#7a256e', '#246b79', '#365b42', '#a34b37'].map(accent =>
        <Pressable key={accent} accessibilityRole="radio" accessibilityLabel={`Accent ${accent}`} accessibilityState={{ checked: currentDesign.color.toLowerCase() === accent }}
          onPress={() => { setDesign({ ...currentDesign, color: accent }); setSavedHtml(''); }}
          style={{ width: 52, height: 52, borderRadius: 15, borderWidth: currentDesign.color.toLowerCase() === accent ? 3 : 1, borderColor: currentDesign.color.toLowerCase() === accent ? color.ink : color.border, backgroundColor: accent }}/>)}</View>
      <EmailHtmlPreview height={360} html={renderMobileEmail(content, currentDesign, brand)}/>
    </Sheet>}
    {sheet === 'audience' && <AudiencePicker api={api} current={{ ...audience, count: count.data?.count ?? audience.count }} onSave={next => { setAudience(next); setSheet(null); }} close={() => setSheet(null)}/>}
    {sheet === 'test' && <Sheet title="Send test email" busy={busy} onClose={() => setSheet(null)}
      footer={<Action label="Send test email" variant="primary" flex busy={busy} disabled={!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(testRecipient.trim()) || !content.subject.trim() || !canDraft}
        onPress={() => void run(async () => {
          const result = await api<{ sentTo: string }>({ path: '/api/emails/send-test', method: 'POST', body: {
            toEmail: testRecipient.trim(), subject: content.subject.trim(), html,
          } });
          setTestSent(result.sentTo);
        })}/> }>
      <Note>Send a preview to an email address before scheduling or sending to customers.</Note>
      <Field label="Test recipient email" value={testRecipient} onChangeText={setTestRecipient} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} maxLength={320}/>
      {testSent && <Note>Test sent to {testSent}.</Note>}
      <Result error={error}/>
    </Sheet>}
    {sheet === 'saveTemplate' && <Sheet title="Save as template" busy={busy} onClose={() => setSheet(null)}
      footer={<Action label="Save template" variant="primary" flex busy={busy} disabled={!templateName.trim()} onPress={() => void run(async () => {
        const result = await request({ path: '/api/campaigns', method: 'POST', body: {
          ...snapshot(), name: templateName.trim(), channel: 'email', segment: 'all',
          status: 'template', isTemplate: true, scheduledAt: new Date().toISOString(),
        } }) as { campaign?: { id: string } };
        if (!result.campaign?.id) throw new Error('Could not confirm the save. Check Email templates before retrying.');
        setTemplateSaved(true);
        setSheet(null);
      })}/>}>
      <Field label="Template name" value={templateName} onChangeText={setTemplateName} editable={!busy} maxLength={200}/>
      <Result error={error}/>
    </Sheet>}
    {sheet === 'schedule' && <Sheet title={scheduled ? 'Reschedule email' : 'Schedule email'} busy={busy} onClose={() => setSheet(null)}
      footer={<Action label="Confirm schedule" variant="primary" busy={busy} disabled={!canDeliver} flex onPress={() => save('scheduled')}/>}>
      <Card><Field label="Date (YYYY-MM-DD)" value={date} onChangeText={setDate} editable={!busy} maxLength={10}/>
        <Field label="Time (24-hour HH:MM)" value={time} onChangeText={setTime} editable={!busy} maxLength={5}/>
        <Note>{zone}</Note><Note>{audience.label} · {count.data?.count.toLocaleString()} eligible recipients</Note>
      </Card><Result error={error}/>
    </Sheet>}
    {sheet === 'send' && <Sheet title="Send this email now?" busy={busy} onClose={() => setSheet(null)}
      footer={<Action label={`Send to ${count.data?.count.toLocaleString() ?? 0} recipients`} variant="primary" busy={busy} disabled={!canDeliver} flex onPress={sendNow}/>}>
      <Card><SectionTitle>{content.subject}</SectionTitle><Note>{audience.label} · {count.data?.count.toLocaleString()} eligible recipients</Note>
        <Note>This email will be sent immediately after confirmation.</Note></Card><Result error={error}/>
    </Sheet>}
  </KeyboardAvoidingView>;
}

const styles = StyleSheet.create({
  footer: { paddingHorizontal: 14, paddingVertical: 9, gap: 8, backgroundColor: color.white, borderTopWidth: 1, borderColor: color.border },
  actions: { flexDirection: 'row', gap: 8, width: '100%', flexWrap: 'wrap' },
  selected: { backgroundColor: tones.violet.surface, borderColor: color.indigo },
  templateGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  templateTile: { flexGrow: 1, flexBasis: '46%', minWidth: 114, padding: 9, gap: 5, borderRadius: 14, borderWidth: 1, borderColor: color.border, backgroundColor: color.white },
  templateArt: { padding: 7, gap: 5, borderRadius: 8, backgroundColor: tones.violet.surface },
  templateHeader: { height: 7, opacity: .75, borderRadius: 3 },
  templateBlocks: { flexDirection: 'row', gap: 3 },
  templateBlock: { flex: 1, height: 24, opacity: .38, borderRadius: 3 },
  templateLine: { height: 5, width: '65%', backgroundColor: tones.violet.border, borderRadius: 3 },
});
