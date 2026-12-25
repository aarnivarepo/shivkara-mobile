import { ArrowRight, Building2, Check, Globe2 } from 'lucide-react-native';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Action, Field, Heading, Note, Result, SearchField, Sheet, styles, useAction } from './NativeUI';
import type { NativeApi } from './native-api';
import { StudioArtwork, studioPhotos } from './StudioArtwork';
import { color, font } from './theme';

const industries = [
  ['ECOMMERCE', 'Retail & e-commerce'], ['DENTAL', 'Dental'], ['MEDICAL', 'Healthcare'],
  ['FENCING', 'Fencing'], ['REAL_ESTATE', 'Real estate'], ['RESTAURANT', 'Restaurant'],
  ['FITNESS', 'Fitness'], ['BEAUTY', 'Beauty'], ['LEGAL', 'Legal'], ['GENERAL', 'Other industry'],
].map(([id, label]) => ({ id, label }));
const offers = [
  { id: 'products', label: 'Products', detail: 'Retail, online shops and product brands', types: ['trading'], image: studioPhotos.product },
  { id: 'services', label: 'Services', detail: 'Appointments, projects and consultations', types: ['service'], image: studioPhotos.service },
  { id: 'both', label: 'Products and services', detail: 'A catalog alongside your services', types: ['trading', 'service'], image: studioPhotos.brand },
] as const;
const models = [{ id: 'manufacturing', label: 'Manufacturing' }, { id: 'education', label: 'Education' }, { id: 'other', label: 'Other' }];
const steps = ['offer', 'industry', 'details', 'sources'] as const;
const titles = ['What do you offer?', 'Choose your industry', 'Introduce your business', 'Add a website'];

function websiteUrl(value: string) {
  const cleaned = value.trim();
  if (!cleaned) return '';
  const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(cleaned) ? cleaned : `https://${cleaned}`);
  if (!['https:', 'http:'].includes(url.protocol) || !url.hostname.includes('.') || url.username || url.password) throw new Error();
  return url.href;
}

export function AddBusiness({ api, onCancel, onCreated }: { api: NativeApi; onCancel: () => void; onCreated: (withSources: boolean) => void }) {
  const [index, setIndex] = useState(0);
  const step = steps[index];
  const [draft, setDraft] = useState({
    name: '', industry: '', description: '', website: '', email: '', phone: '', address: '', instagramHandle: '', facebookUrl: '',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Toronto',
  });
  const [offer, setOffer] = useState<typeof offers[number]['id']>();
  const [extraTypes, setExtraTypes] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [more, setMore] = useState(false);
  const action = useAction();
  const update = (field: keyof typeof draft) => (value: string) => setDraft(previous => ({ ...previous, [field]: value }));
  const businessTypes = [...(offers.find(item => item.id === offer)?.types ?? []), ...extraTypes];
  const visibleIndustries = industries.filter(item => `${item.label} ${item.id}`.toLowerCase().includes(query.trim().toLowerCase()));
  const canContinue = step === 'offer' ? businessTypes.length > 0 : step === 'industry' ? !!draft.industry : !!draft.name.trim();
  function finish() {
    void action.run(async () => {
      let website: string, facebookUrl: string;
      try { website = websiteUrl(draft.website); facebookUrl = websiteUrl(draft.facebookUrl); }
      catch { throw new Error('Enter a valid website or Facebook page URL.'); }
      if (draft.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) throw new Error('Enter a valid business email address.');
      try { new Intl.DateTimeFormat('en', { timeZone: draft.timezone.trim() }); }
      catch { throw new Error('Enter a valid time zone, such as America/Toronto.'); }
      const result = await api<{ ok: boolean; practiceId?: string }>({ path: '/api/business/add', method: 'POST', body: {
        ...draft, name: draft.name.trim(), timezone: draft.timezone.trim(), website, facebookUrl,
        ...(businessTypes.length ? { businessTypes } : {}),
      } });
      if (!result.ok || !result.practiceId) throw new Error('Could not confirm the new business. Check Businesses before trying again.');
      onCreated(!!(website || facebookUrl || draft.instagramHandle.trim()));
    });
  }

  return <Sheet title="Add business" scrollKey={step} onClose={onCancel} busy={action.busy} footer={<>
    <Action label={index === 0 ? 'Cancel' : 'Back'} onPress={index === 0 ? onCancel : () => setIndex(index - 1)} disabled={action.busy}/>
    <Action flex variant="primary" label={step === 'sources' ? (action.busy ? 'Adding business…' : 'Add business') : 'Continue'} disabled={!canContinue || action.busy}
      icon={step !== 'sources' ? <ArrowRight size={16} color={color.white}/> : undefined} onPress={step === 'sources' ? finish : () => setIndex(index + 1)}/>
  </>}>
    <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 4, now: index + 1 }} style={layout.progress}>
      {steps.map((item, position) => <View key={item} style={[layout.step, position <= index && layout.stepActive]}/>)}
    </View>
    <Text accessibilityRole="header" style={layout.title}>{titles[index]}</Text>
    {step === 'offer' && <>
      <Note>We’ll tailor your marketing tools to your business.</Note>
      <View accessibilityRole="radiogroup" style={layout.rows}>
        {offers.map(item => <Choice key={item.id} label={item.label} detail={item.detail} image={item.image} selected={offer === item.id}
          onPress={() => setOffer(current => current === item.id ? undefined : item.id)}/>)}
      </View>
      <View style={styles.wrap}>{models.map(item => <Action key={item.id} compact label={item.label} tone={extraTypes.includes(item.id) ? 'violet' : undefined}
        icon={extraTypes.includes(item.id) ? <Check size={14} color={color.purple}/> : undefined}
        onPress={() => setExtraTypes(current => current.includes(item.id) ? current.filter(id => id !== item.id) : [...current, item.id])}/>)}</View>
    </>}
    {step === 'industry' && <>
      <SearchField label="Search industries" value={query} onChangeText={setQuery}/>
      <View accessibilityRole="radiogroup" style={layout.rows}>
        {visibleIndustries.map(item => <Choice key={item.id} label={item.label} selected={draft.industry === item.id} onPress={() => update('industry')(item.id)}/>)}
      </View>
      {!visibleIndustries.length && <Note>No matching industries. Try a broader search.</Note>}
    </>}
    {step === 'details' && <>
      <Field label="Business name" value={draft.name} maxLength={180} onChangeText={update('name')} placeholder="Your business name"/>
      <Field label="About your business" value={draft.description} maxLength={4000} onChangeText={update('description')} placeholder="What do you do and who do you serve?" multiline/>
      <Field label="Time zone" value={draft.timezone} onChangeText={update('timezone')} maxLength={80} autoCapitalize="none"/>
    </>}
    {step === 'sources' && <>
      <StudioArtwork compact/>
      <Note>Use your site as a source for Brand DNA. You can also start with the details you entered.</Note>
      <Field label="Website (optional)" value={draft.website} onChangeText={update('website')} placeholder="yourbusiness.com" maxLength={2048} keyboardType="url" autoCapitalize="none" editable={!action.busy}/>
      <Action label={more ? 'Hide contact and social links' : 'Add contact and social links'} onPress={() => setMore(value => !value)} disabled={action.busy} icon={<Globe2 size={16} color={color.purple}/>}/>
      {more && <>
      <Heading>Contact and social links</Heading>
      <Field label="Business email" value={draft.email} onChangeText={update('email')} maxLength={254} keyboardType="email-address" autoCapitalize="none" editable={!action.busy}/>
      <Field label="Business phone" value={draft.phone} onChangeText={update('phone')} maxLength={60} keyboardType="phone-pad" editable={!action.busy}/>
      <Field label="Address" value={draft.address} onChangeText={update('address')} maxLength={500} editable={!action.busy}/>
      <Field label="Instagram handle" value={draft.instagramHandle} onChangeText={update('instagramHandle')} maxLength={200} autoCapitalize="none" editable={!action.busy}/>
      <Field label="Facebook page URL" value={draft.facebookUrl} onChangeText={update('facebookUrl')} maxLength={2048} keyboardType="url" autoCapitalize="none" editable={!action.busy}/>
      </>}
      <Result loading={action.busy} error={action.error}/>
    </>}
  </Sheet>;
}

function Choice({ label, detail, image, selected, onPress }: { label: string; detail?: string; image?: number; selected: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected }} onPress={onPress} style={[layout.option, selected && layout.selected]}>
    {image ? <Image source={image} fadeDuration={0} resizeMode="cover" style={layout.photo}/> : <View style={layout.symbol}><Building2 size={17} color={color.purple}/></View>}
    <View style={styles.grow}><Text style={layout.optionLabel}>{label}</Text>{detail && <Note>{detail}</Note>}</View>
    <View style={[layout.radio, selected && layout.radioSelected]}>{selected && <Check size={13} color={color.white}/>}</View>
  </Pressable>;
}

const layout = StyleSheet.create({
  title: { fontFamily: font.bold, fontSize: 29, lineHeight: 35, letterSpacing: -.8, color: color.ink, marginTop: 6 },
  progress: { flexDirection: 'row', gap: 5 },
  step: { flex: 1, height: 4, borderRadius: 6, backgroundColor: color.sky },
  stepActive: { backgroundColor: color.purple },
  rows: { gap: 7 },
  option: { minHeight: 54, borderWidth: 1, borderColor: color.border, backgroundColor: color.white, flexDirection: 'row', alignItems: 'center', gap: 11, padding: 8, borderRadius: 15 },
  selected: { backgroundColor: color.lavender, borderColor: color.purple },
  optionLabel: { color: color.ink, fontFamily: font.semibold, fontSize: 15 },
  photo: { width: 60, height: 58, borderRadius: 11, backgroundColor: color.lavender },
  symbol: { width: 34, height: 34, borderRadius: 10, backgroundColor: color.lavender, alignItems: 'center', justifyContent: 'center' },
  radio: { width: 21, height: 21, borderWidth: 1, borderColor: color.muted, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  radioSelected: { backgroundColor: color.purple, borderColor: color.purple },
});
