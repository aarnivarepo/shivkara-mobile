import * as Documents from 'expo-document-picker';
import { File } from 'expo-file-system';
import { AtSign, Bot, BriefcaseBusiness, CalendarDays, Camera, CircleHelp, CreditCard, Flag, Infinity as MetaIcon, Link2, LogOut, Megaphone, Plus, ShoppingBag, UserRound, Users } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Action, artwork, Card, Choices, Field, Heading, Note, Page, Result, Row, SearchField, Segmented, Sheet, styles, useAction, useRemote } from './NativeUI';
import { assetUri, displayStatus, type MediaUpload, type NativeApi, type NativeFile } from './native-api';
import { color, tones } from './theme';
import { AddBusiness } from './AddBusiness';
import { BusinessDirectory } from './BusinessPicker';
import { MobileAgents } from './MobileAgents';
import { MobileBilling } from './MobileBilling';
import { AccountDeletion } from './AccountDeletion';

export type ManageScreen = 'directory' | 'brand' | 'months' | 'connections' | 'agents' | 'customers' | 'support' | 'subscription' | 'profile' | 'businesses' | 'add-business' | 'notifications';
export type ManageDestination = { view: ManageScreen; id?: string };
export type ConnectionResult = { message: string; failed: boolean; revision: number };

type Props = { api: NativeApi; upload: MediaUpload; view: ManageDestination; workspace?: string; workspaceId?: string; canEdit: boolean; productsAvailable?: boolean;
  onOpen: (view: ManageDestination) => void; onBack: () => void; onConnect: (path: string) => void; onSwitch: () => void;
  connection?: ConnectionResult; onSignOut: () => void; onAds?: () => void; onDestination: (path: string) => void; onBusinessCreated: (withSources: boolean) => void };
export function MobileManage(props: Props) {
  const { view, onOpen, onBack, workspace, onSignOut, onAds } = props;
  if (view.view === 'connections') return <Connections {...props}/>;
  if (view.view === 'agents') return <MobileAgents {...props}/>;
  if (view.view === 'brand') return <Brand {...props}/>;
  if (view.view === 'months') return <Months {...props}/>;
  if (view.view === 'customers') return <Customers {...props}/>;
  if (view.view === 'support') return <Support {...props}/>;
  if (view.view === 'subscription') return <MobileBilling key={view.id ?? 'overview'} api={props.api} initialTab={view.id} onBack={onBack}/>;
  if (view.view === 'profile') return <Profile {...props}/>;
  if (view.view === 'businesses') return <BusinessDirectory api={props.api} activeId={props.workspaceId} onClose={onBack}
    onAdd={() => onOpen({ view: 'add-business' })} onSwitch={props.onSwitch}/>;
  if (view.view === 'add-business') return <AddBusiness api={props.api} onCancel={onBack} onCreated={props.onBusinessCreated}/>;
  if (view.view === 'notifications') return <Notifications {...props}/>;
  return <Page title="Manage" detail={workspace} art={artwork.manage}>
    <Row title="Brand DNA" detail="Identity, brand voice and Monthly DNA" art={artwork.document} tone="violet" onPress={() => onOpen({ view: 'brand' })}/>
    <Row title="Connections" detail="Publishing accounts and integrations" icon={<Link2 size={20} color={tones.peach.ink}/>} tone="peach" onPress={() => onOpen({ view: 'connections' })}/>
    <Row title="Agents" detail="Automation controls, activity and usage" icon={<Bot size={20} color={tones.violet.ink}/>} tone="violet" onPress={() => onOpen({ view: 'agents' })}/>
    <Row title="Customers" detail="Contacts, groups and consent" icon={<Users size={20} color={tones.sage.ink}/>} tone="sage" onPress={() => onOpen({ view: 'customers' })}/>
    <Row title="Support" detail="Tickets and replies" icon={<CircleHelp size={20} color={tones.rose.ink}/>} tone="rose" onPress={() => onOpen({ view: 'support' })}/>
    <Row title="Subscription & billing" detail="Plans, AI credits and invoices" icon={<CreditCard size={20} color={tones.sun.ink}/>} tone="sun" onPress={() => onOpen({ view: 'subscription' })}/>
    {onAds && <Row title="Ads" detail="Campaigns and drafts" icon={<Megaphone size={20} color={tones.violet.ink}/>} tone="violet" onPress={onAds}/>}
    <Row title="Profile & security" icon={<UserRound size={20} color={color.indigo}/>} onPress={() => onOpen({ view: 'profile' })}/>
    <Row title="Switch business" icon={<BriefcaseBusiness size={20} color={color.indigo}/>} onPress={() => onOpen({ view: 'businesses' })}/>
    <Action label="Sign out" variant="danger" icon={<LogOut size={18} color="#902D45"/>} onPress={onSignOut}/>
  </Page>;
}

const providerList = [
  { name: 'Facebook Pages', group: 'Meta', codes: ['FACEBOOK'], icon: Flag, url: '/api/connections/meta/start', detail: 'Publish posts and manage Facebook Pages' },
  { name: 'Instagram Business', group: 'Meta', codes: ['INSTAGRAM'], icon: Camera, url: '/api/connections/meta/start', detail: 'Connect your Instagram publishing account' },
  { name: 'Meta Ads', group: 'Meta', codes: ['META_ADS'], icon: MetaIcon, url: '/api/connections/meta/start', detail: 'Connect or refresh Meta ad accounts' },
  { name: 'LinkedIn', group: 'Social', codes: ['LINKEDIN'], icon: BriefcaseBusiness, url: '/api/connections/linkedin/start', detail: 'Publish on LinkedIn' },
  { name: 'X', group: 'Social', codes: ['X'], icon: AtSign, url: '/api/connections/x/start', detail: 'Connect your X publishing account' },
  { name: 'Shopify', group: 'Commerce', codes: ['SHOPIFY'], icon: ShoppingBag, url: '/api/connections/shopify/start', detail: 'Sync catalog and customers' },
] as const;
type Provider = typeof providerList[number];
const providerTones = { Meta: 'rose', Social: 'violet', Commerce: 'sage' } as const;
type Account = { id: string; provider: string; displayName?: string; status?: string; isDefault: boolean; lastSyncAt?: string | null; expiresAt?: string | null };
type Accounts = { connections: Account[] };
const providerFor = (code: string) => providerList.find(provider => provider.codes.some(value => value === code));
function accountName(account: Account) { return account.displayName || providerFor(account.provider)?.name || displayStatus(account.provider); }
function accountState(account: Account) {
  if (account.expiresAt && Date.parse(account.expiresAt) <= Date.now()) return 'Reconnect needed';
  return account.status && account.status !== 'ACTIVE' ? displayStatus(account.status) : 'Connected';
}
function Connections({ api, workspace, canEdit, onConnect, connection, onBack }: Props) {
  const accounts = useRemote<Accounts>(api, '/api/connections/list');
  const twilio = useRemote<{ connected: boolean }>(api, '/api/integrations/twilio');
  const [add, setAdd] = useState(false);
  const [meta, setMeta] = useState(false);
  const [shopify, setShopify] = useState(false);
  const [shop, setShop] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Account>();
  const [disconnect, setDisconnect] = useState(false);
  const action = useAction();
  const update = accounts.refresh;
  useEffect(() => { if (connection && !connection.failed) update(); }, [connection, update]);

  function launch(provider: Provider, force = false) {
    setAdd(false); setMeta(false); setSelected(undefined);
    if (provider.name === 'Shopify') { setShopify(true); return; }
    onConnect(provider.url + (force && provider.group === 'Meta' ? '?force=true' : ''));
  }
  function launchShop() {
    void action.run(async () => {
      const domain = shop.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/$/, '');
      const full = domain.includes('.') ? domain : domain + '.myshopify.com';
      if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(full)) throw Error('Enter your store’s myshopify.com domain.');
      setShopify(false); onConnect('/api/connections/shopify/start?shop=' + encodeURIComponent(full));
    });
  }

  const list = accounts.data?.connections ?? [];
  const matching = providerList.filter(provider => (provider.name + ' ' + provider.group + ' ' + provider.detail).toLowerCase().includes(search.trim().toLowerCase()));
  const connectedMeta = list.filter(account => providerFor(account.provider)?.group === 'Meta');
  return <>
    <Page title="Connections" detail={workspace} art={artwork.manage} tone="peach" onBack={onBack}>
      {canEdit && <Action label="Add connection" variant="primary" onPress={() => { setSearch(''); setAdd(true); }}/>}
      <Action label="Manage Meta resources" tone="rose" onPress={() => setMeta(true)}/>
      {connection && <Card><Note error={connection.failed}>{connection.message}</Note></Card>}
      <Result loading={accounts.loading} error={accounts.error} onRetry={accounts.refresh}/>
      {accounts.data && !list.length && <Card><Note>No connected publishing accounts.</Note></Card>}
      <View style={manage.grid}>{list.map(account => {
        const provider = providerFor(account.provider);
        const Icon = provider?.icon ?? Link2;
        const palette = tones[provider ? providerTones[provider.group] : 'sun'];
        return <Pressable key={account.id} accessibilityRole="button" onPress={() => setSelected(account)}
          style={({ pressed }) => [manage.half, manage.connectionCard, { backgroundColor: palette.surface, borderColor: palette.border }, pressed && styles.dim]}>
          <View style={[styles.iconTile, { backgroundColor: palette.fill }]}><Icon size={19} color={palette.ink}/></View>
          <Text style={styles.rowTitle} numberOfLines={2}>{accountName(account)}</Text>
          <Note>{provider?.name || displayStatus(account.provider)}</Note>
          <View style={[manage.connectionStatus, accountState(account) === 'Connected' && manage.connected]}><Text style={styles.actionText}>{accountState(account)}</Text></View>
        </Pressable>;
      })}</View>
      {twilio.data?.connected && <Card tone="sage"><Text style={styles.rowTitle}>Twilio SMS</Text><Note>Connected</Note></Card>}
    </Page>
    {add && <Sheet title="Add connection" tone="peach" onClose={() => setAdd(false)}>
      <SearchField label="Find a provider" value={search} onChangeText={setSearch}/>
      {!matching.length && <Note>No providers match.</Note>}
      {[...new Set(matching.map(provider => provider.group))].map(group => <View key={group} style={manage.stack}>
        <Heading>{group}</Heading>
        {matching.filter(provider => provider.group === group).map(provider => <Row key={provider.name} title={provider.name} detail={provider.detail} tone={providerTones[group]}
          icon={<provider.icon size={19} color={tones[providerTones[group]].ink}/>} onPress={() => launch(provider)}/>)}
      </View>)}
    </Sheet>}
    {meta && <Sheet title="Meta resources" onClose={() => setMeta(false)} footer={canEdit ? <Action label={connectedMeta.length ? 'Reconnect Meta' : 'Connect Meta'} variant="primary" flex onPress={() => launch(providerList[0], true)}/> : undefined}>
      {connectedMeta.length === 0 && <Note>No Meta resources are connected.</Note>}
      {connectedMeta.map(account => <Row key={account.id} title={accountName(account)} detail={accountState(account)} onPress={() => { setMeta(false); setSelected(account); }}/>)}
    </Sheet>}
    {shopify && <Sheet title="Connect Shopify" onClose={() => setShopify(false)} footer={<Action label="Continue to Shopify" variant="primary" flex disabled={!shop.trim() || action.busy} onPress={launchShop}/>}>
      <Field label="Store domain" value={shop} onChangeText={setShop} placeholder="store.myshopify.com" autoCapitalize="none" keyboardType="url"/>
      <Result error={action.error}/>
    </Sheet>}
    {selected && <Sheet title={disconnect ? 'Disconnect account' : 'Connection details'} onClose={() => { setSelected(undefined); setDisconnect(false); }} busy={action.busy}
      footer={disconnect ? <><Action label="Cancel" flex disabled={action.busy} onPress={() => setDisconnect(false)}/>
        <Action label="Disconnect" variant="danger" flex disabled={action.busy} onPress={() => void action.run(async () => {
          await api({ path: '/api/connections/' + encodeURIComponent(selected.id) + '/disconnect', method: 'DELETE' });
          setSelected(undefined); setDisconnect(false); accounts.refresh();
        })}/></> : <Action label="Done" flex variant="primary" onPress={() => setSelected(undefined)}/>}>
      <Card><Heading>{accountName(selected)}</Heading><Note>{accountState(selected)}{selected.isDefault ? ' · Default account' : ''}</Note>
        {selected.lastSyncAt && <Note>Last synced {date(selected.lastSyncAt)}</Note>}</Card>
      {disconnect ? <Note>Disconnect {accountName(selected)} from {workspace || 'this business'}?</Note> : canEdit && <>
        {providerFor(selected.provider) && <Action label="Reconnect" onPress={() => launch(providerFor(selected.provider)!, true)}/>}
        {!selected.isDefault && <Action label="Set as default" disabled={action.busy} onPress={() => void action.run(async () => {
          await api({ path: '/api/connections/' + encodeURIComponent(selected.id) + '/set-default', method: 'POST' });
          setSelected({ ...selected, isDefault: true }); accounts.refresh();
        })}/>}
        <Action label="Disconnect account" variant="danger" disabled={action.busy} onPress={() => setDisconnect(true)}/>
      </>}
      <Result loading={action.busy} error={action.error}/>
    </Sheet>}
  </>;
}

const identityFields = ['name', 'description', 'tone', 'targetAudience'] as const;
const contactFields = ['website', 'email', 'phone', 'address', 'bookingUrl', 'googleReviewUrl', 'emailFromName'] as const;
const socialFields = ['facebookUrl', 'instagramUrl', 'twitterUrl', 'youtubeUrl'] as const;
const labels = {
  name: 'Business name', description: 'About your business', tone: 'Brand tone', targetAudience: 'Target audience',
  website: 'Website', email: 'Business email', phone: 'Business phone', address: 'Business address', bookingUrl: 'Booking URL', googleReviewUrl: 'Review URL', emailFromName: 'Email sender name',
  facebookUrl: 'Facebook profile URL', instagramUrl: 'Instagram profile URL', twitterUrl: 'X profile URL', youtubeUrl: 'YouTube channel URL',
} as const;
type BrandField = keyof typeof labels;
type BrandData = Partial<Record<BrandField, string | null>> & Record<string, unknown> & { logoUrl?: string; tagline?: string; businessSummary?: string; brandColors?: string[]; toneDescriptors?: string[]; brandValues?: string[]; competitors?: string[] };
type BrandSection = 'Identity' | 'Contact & links' | 'Social profiles' | 'Competitors';
const splitLines = (value: string) => value.split(/\r?\n/).map(item => item.trim()).filter(Boolean);
function Brand({ api, upload, canEdit, onOpen, onBack, view, workspace, productsAvailable, onDestination }: Props) {
  const brand = useRemote<BrandData>(api, '/api/brand-dna');
  const [section, setSection] = useState<BrandSection>();
  const [generate, setGenerate] = useState(view.id === 'generate');
  const [notice, setNotice] = useState('');
  const analysis = useAction();
  const summary = brand.data;
  return <>
    <Page title="Brand DNA" detail={workspace} compact onBack={onBack}>
      <Result loading={brand.loading} error={brand.error} onRetry={brand.refresh}/>
      {notice && <Note>{notice}</Note>}
      {canEdit && summary && <Action label={summary.businessSummary ? 'Re-analyse Brand DNA' : 'Generate Brand DNA'} variant="primary" onPress={() => setGenerate(true)}/>}
      {summary && <Card tone="violet"><View style={styles.wrap}>
        {assetUri(summary.logoUrl) && <Image source={{ uri: assetUri(summary.logoUrl) }} resizeMode="contain" style={manage.workspaceLogo}/>}
        <Heading>Brand identity</Heading>
      </View>{summary.tagline && <Text style={styles.rowTitle}>{summary.tagline}</Text>}
        {!!summary.brandColors?.length && <View style={styles.wrap}>{summary.brandColors.filter(value => /^#[0-9a-f]{3,8}$/i.test(value)).map((value, index) => <View key={index} accessibilityLabel={value} style={[manage.swatch, { backgroundColor: value }]}/>)}</View>}
        <Note>{summary.businessSummary || summary.description || 'No analysis saved.'}</Note>
        {!!summary.toneDescriptors?.length && <Note>{summary.toneDescriptors.join(' · ')}</Note>}
        {!!summary.brandValues?.length && <Note>{summary.brandValues.join(' · ')}</Note>}</Card>}
      {summary && (['Identity', 'Contact & links', 'Social profiles', 'Competitors'] as const).map(title => <Row key={title} title={title} art={title === 'Identity' ? artwork.picture : undefined} onPress={() => setSection(title)}/>)}
      {productsAvailable && <Row title="Products" icon={<ShoppingBag size={20} color={tones.violet.ink}/>} onPress={() => onDestination('/products')}/>}
      <Row title="Monthly DNA" detail="Occasions, themes and content ideas" tone="sun" icon={<CalendarDays size={20} color={tones.sun.ink}/>} onPress={() => onOpen({ view: 'months' })}/>
    </Page>
    {canEdit && generate && summary && <Sheet title="Generate Brand DNA" busy={analysis.busy} onClose={() => setGenerate(false)} footer={<>
      <Action label="Cancel" flex disabled={analysis.busy} onPress={() => setGenerate(false)}/>
      <Action label="Generate" flex variant="primary" disabled={analysis.busy} onPress={() => void analysis.run(async () => {
        const result = await api<{ done?: boolean; detail?: string }>({ path: '/api/onboarding/analyze', method: 'POST', body: {} });
        if (!result.done) throw new Error('Brand DNA did not report completion.');
        setNotice(result.detail || 'Brand DNA updated. Check Monthly DNA for your plans.');
        setGenerate(false); brand.refresh();
      })}/>
    </>}>
      <Note>Uses the saved business details and available sources. Month DNA follows the country in your business address.</Note>
      {summary.website && <Card><Heading>Website</Heading><Note>{summary.website}</Note></Card>}
      {analysis.busy && <Note>Analysing your brand. This can take a few minutes.</Note>}
      <Result loading={analysis.busy} error={analysis.error}/>
    </Sheet>}
    {section && summary && <BrandEdit key={section} section={section} summary={summary} canEdit={canEdit} api={api} upload={upload}
      close={() => setSection(undefined)} onConnections={() => { setSection(undefined); onOpen({ view: 'connections' }); }} onSave={() => { brand.refresh(); setSection(undefined); }}/>}
  </>;
}
function BrandEdit({ section, summary, canEdit, api, upload, close, onConnections, onSave }: {
  section: BrandSection; summary: BrandData; canEdit: boolean; api: NativeApi; upload: MediaUpload; close: () => void; onConnections: () => void; onSave: () => void;
}) {
  const fields = section === 'Identity' ? identityFields : section === 'Contact & links' ? contactFields : section === 'Social profiles' ? socialFields : [];
  const [draft, setDraft] = useState<Partial<Record<BrandField, string>>>({});
  const [competitors, setCompetitors] = useState(summary.competitors?.join('\n') || '');
  const [logo, setLogo] = useState(summary.logoUrl);
  const action = useAction();
  const logoUri = assetUri(logo);
  function save() {
    void action.run(async () => {
      const current = await api<BrandData>({ path: '/api/brand-dna' });
      const next = { ...current, ...draft, ...(section === 'Competitors' ? { competitors: splitLines(competitors) } : {}) };
      if (!next.name?.trim()) throw Error('Business name is required.');
      await api({ path: '/api/brand-dna', method: 'PUT', body: next });
      onSave();
    });
  }
  function selectLogo() {
    void action.run(async () => {
      const result = await Documents.getDocumentAsync({ type: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'], copyToCacheDirectory: true });
      if (result.canceled) return;
      const picked = result.assets[0];
      const file = { uri: picked.uri, name: picked.name, type: picked.mimeType || 'application/octet-stream', size: picked.size || new File(picked.uri).size };
      if (file.size > 20 * 1024 * 1024) throw Error('Choose a logo under 20 MB.');
      const response = await upload(file, {}, () => undefined, 'logo') as { logoUrl?: string };
      setLogo(response.logoUrl);
    });
  }
  return <Sheet title={section} onClose={close} busy={action.busy} footer={canEdit ? <>
    <Action label="Cancel" onPress={close} disabled={action.busy} flex/><Action label="Save changes" variant="primary" onPress={save} disabled={action.busy} flex/>
  </> : <Action label="Done" onPress={close} flex variant="primary"/>}>
    {section === 'Identity' && <Card><Heading>Logo</Heading>{logoUri && <Image source={{ uri: logoUri }} resizeMode="contain" style={manage.logo}/>}
      {canEdit && <Action label="Upload logo" disabled={action.busy} onPress={selectLogo}/>}</Card>}
    {fields.map(field => <Field key={field} label={labels[field]} value={draft[field] ?? summary[field] ?? ''}
      onChangeText={value => setDraft(previous => ({ ...previous, [field]: value }))} multiline={field === 'description' || field === 'targetAudience'}
      autoCapitalize={field.endsWith('Url') || field === 'website' || field === 'email' ? 'none' : 'sentences'} editable={canEdit && !action.busy}/>)}
    {section === 'Social profiles' && <Action label="Publishing connections" onPress={onConnections}/>}
    {section === 'Competitors' && <Field label="Competitors, one per line" multiline value={competitors} onChangeText={setCompetitors} editable={canEdit && !action.busy}/>}
    <Result error={action.error} loading={action.busy}/>
  </Sheet>;
}

type NativeMonthDna = {
  month: string; location: string | null; theme: string; notes?: string; contentIdeas?: string[];
  occasions: { name: string; date?: string; origin: 'calendar' | 'admin' | 'business' }[];
  contentOptions?: { campaignTypes?: { name: string; description: string }[]; occasions?: { name: string; description: string }[] };
};
function Months({ api, onBack, canEdit }: Props) {
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
  });
  const panel = useRemote<NativeMonthDna>(api, '/api/brand-dna/monthly?month=' + month);
  const yearPanel = useRemote<{ months: { month: number; themes: string[]; festivals: string[]; contentIdeas: string[] }[] }>(api, '/api/brand-dna/monthly?year=' + month.slice(0, 4));
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState('');
  const save = useAction();
  const display = new Date(month + '-01T12:00:00Z').toLocaleDateString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' });
  function move(delta: number) {
    const date = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)) - 1 + delta, 1));
    setMonth(date.toISOString().slice(0, 7));
  }
  return <>
    <Page title="Month DNA" art={artwork.document} tone="sun" onBack={onBack}>
      <Card tone="violet"><Heading>{display}</Heading>
        <View style={styles.wrap}><Action label="Previous month" compact onPress={() => move(-1)}/><Action label="Next month" compact onPress={() => move(1)}/></View>
        {panel.data && <Note>{panel.data.location ? panel.data.location + ' - ' + panel.data.theme : 'Add your country to the business address to see regional occasions.'}</Note>}
      </Card>
      <Card><Heading>Months</Heading><Note>Prepared themes and occasions for each month. Add your own local occasion with +.</Note>
        <Result loading={yearPanel.loading} error={yearPanel.error} onRetry={yearPanel.refresh}/><View style={styles.wrap}>
        {Array.from({ length: 12 }, (_, index) => {
          const key = month.slice(0, 4) + '-' + String(index + 1).padStart(2, '0');
          const label = new Date(key + '-01T12:00:00Z').toLocaleDateString(undefined, { month: 'long', timeZone: 'UTC' });
          const prepared = yearPanel.data?.months.find(item => item.month === index + 1);
          return <View key={key} style={{ width: '48%', minWidth: 145, flexGrow: 1, padding: 10, borderWidth: 1, borderColor: month === key ? color.indigo : color.border, borderRadius: 12, gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Pressable accessibilityRole="button" accessibilityLabel={'Open ' + label} onPress={() => setMonth(key)} style={{ flex: 1 }}><Text style={{ color: color.ink, fontWeight: '700' }}>{label}</Text></Pressable>
              {canEdit && <Pressable accessibilityRole="button" accessibilityLabel={'Add to ' + label} onPress={() => { setMonth(key); setName(''); setDescription(''); setDate(''); setAdding(true); }} style={{ padding: 5 }}><Plus size={19} color={color.indigo}/></Pressable>}</View>
            <Text style={{ color: color.muted, fontSize: 12 }}>{prepared?.themes?.[0] || 'Seasonal ideas'}</Text>
            <Text style={{ color: color.muted, fontSize: 11 }}>{prepared?.festivals?.length || 0} occasions · {prepared?.contentIdeas?.length || 0} ideas</Text>
          </View>;
        })}
      </View></Card>
      <Result loading={panel.loading} error={panel.error} onRetry={panel.refresh}/>
      {panel.data && <Card><Heading>Occasions</Heading>
        {!panel.data.occasions.length && <Note>No occasions for this month.</Note>}
        {panel.data.occasions.map(item => <View key={item.name}>
          <Text style={styles.rowTitle}>{item.name}</Text>
          {(item.date || item.origin === 'business') && <Note>{[item.date, item.origin === 'business' ? 'Your business' : ''].filter(Boolean).join(' - ')}</Note>}
        </View>)}
        {canEdit && <Action label="Add occasion" variant="primary" onPress={() => { setName(''); setDescription(''); setDate(''); setAdding(true); }}/>}
      </Card>}
      {!!panel.data?.contentOptions?.campaignTypes?.length && <Card><Heading>Your campaign types</Heading>
        {panel.data.contentOptions.campaignTypes.map(item => <View key={item.name} style={{ gap: 3 }}>
          <Text style={styles.rowTitle}>{item.name}</Text><Note>{item.description}</Note>
        </View>)}
      </Card>}
      {!!panel.data?.contentOptions?.occasions?.length && <Card><Heading>Your occasion guidance</Heading>
        {panel.data.contentOptions.occasions.map(item => <View key={item.name} style={{ gap: 3 }}>
          <Text style={styles.rowTitle}>{item.name}</Text><Note>{item.description}</Note>
        </View>)}
      </Card>}
      {!!panel.data?.contentIdeas?.length && <Card><Heading>Saved content ideas</Heading>{panel.data.contentIdeas.map(idea => <Note key={idea}>{idea}</Note>)}</Card>}
      {panel.data?.notes && <Card><Heading>Notes</Heading><Note>{panel.data.notes}</Note></Card>}
    </Page>
    {adding && <Sheet title="Add month occasion" onClose={() => setAdding(false)} busy={save.busy}
      footer={<Action label="Save occasion" variant="primary" flex disabled={save.busy || !name.trim() || !description.trim() || !!date.trim() && (!/^\d{4}-\d{2}-\d{2}$/.test(date.trim()) || !date.trim().startsWith(month + '-'))} onPress={() => void save.run(async () => {
        await api({ path: '/api/brand-dna/monthly/options', method: 'POST', body: { month, kind: 'occasion', name: name.trim(), description: description.trim(), ...(date.trim() && { date: date.trim() }) } });
        setAdding(false);
        panel.refresh();
        yearPanel.refresh();
      })}/>}>
      <Note>Add guidance that AI can use for this occasion. It will be saved in your business Month DNA.</Note>
      <Field label="Occasion name" value={name} onChangeText={setName} maxLength={100} editable={!save.busy}/>
      <Field label="Description / AI guidance" value={description} onChangeText={setDescription} multiline maxLength={500} editable={!save.busy}
        placeholder="What should AI know about this occasion?"/>
      <Action label="Generate details with AI" busy={save.busy} onPress={() => void save.run(async () => {
        const response = await api<{ preset?: { name?: string; prompt?: string } }>({ path: '/api/ai/content-options', method: 'POST', body: {
          month, draft: { kind: 'occasions', name: name.trim(), prompt: description.trim() },
        } });
        if (!response.preset?.name?.trim() || !response.preset.prompt?.trim()) throw Error('No occasion suggestion came back. Try again.');
        setName(response.preset.name);
        setDescription(response.preset.prompt);
      })}/>
      <Field label="Date (optional)" placeholder="YYYY-MM-DD" value={date} onChangeText={setDate} maxLength={10} editable={!save.busy}/>
      {!!date.trim() && !date.trim().startsWith(month + '-') && <Note error>Choose a date in {display}.</Note>}
      <Result loading={save.busy} error={save.error}/>
    </Sheet>}
  </>;
}

type Customer = { id: string; name: string; phone?: string; email?: string; source?: string; smsConsent: boolean; emailConsent: boolean; orderCount?: number; totalSpentCents?: number; lastOrderAt?: string; tags?: string[] };
type CustomersData = { patients: Customer[]; sources: string[]; total: number; page: number; pageSize: number };
type Group = { id: string; name: string; description?: string; memberCount?: number };
const consentOptions = [{ id: '', label: 'Any consent' }, { id: 'sms', label: 'SMS opted in' }, { id: 'email', label: 'Email opted in' }, { id: 'none', label: 'No opt-in' }, { id: 'unsubscribed', label: 'Unsubscribed' }];
function Customers({ api, upload, canEdit, onBack }: Props) {
  const [tab, setTab] = useState<'customers' | 'groups'>('customers');
  const [search, setSearch] = useState('');
  const [source, setSource] = useState('');
  const [consent, setConsent] = useState('');
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState(false);
  const [importing, setImporting] = useState(false);
  const [addingCustomer, setAddingCustomer] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [selected, setSelected] = useState<Customer>();
  const [group, setGroup] = useState<Group>();
  const [notice, setNotice] = useState('');
  const action = useAction();
  const customers = useRemote<CustomersData>(api, tab === 'customers' ? '/api/patients?' + new URLSearchParams({ view: 'manage', q: search, source, consent, page: String(page) }) : null);
  const groups = useRemote<{ groups: Group[] }>(api, tab === 'groups' ? '/api/patients/groups' : null);
  const shop = useRemote<Accounts>(api, canEdit ? '/api/connections/list?providers=SHOPIFY' : null);
  return <>
    <Page title="Customers" art={artwork.message} tone="sage" onBack={onBack}>
      <Segmented options={[{ id: 'customers', label: 'Customers' }, { id: 'groups', label: 'Groups' }]} value={tab} onChange={setTab}/>
      {tab === 'customers' ? <>
        <SearchField compact label="Search customers" accessibilityHint="Search by name, phone or email" value={search} onChangeText={value => { setSearch(value); setPage(1); }} maxLength={150}/>
        <View style={styles.wrap}><Action label="Filters" onPress={() => setFilters(true)}/>{canEdit && <Action label="Add customer" variant="primary" onPress={() => setAddingCustomer(true)}/>} {canEdit && <Action label="Import CSV" onPress={() => setImporting(true)}/>}
          {!!shop.data?.connections.length && <Action label="Shopify sync" disabled={action.busy} onPress={() => void action.run(async () => {
            const result = await api<{ total: number }>({ path: '/api/shopify/customers', method: 'POST' }); setNotice(result.total + ' Shopify records processed'); customers.refresh();
          })}/>}
        </View>
        <Result loading={customers.loading || action.busy} error={customers.error || action.error} onRetry={customers.error ? customers.refresh : undefined}/>
        {notice && <Note>{notice}</Note>}
        {customers.data && <Note>{customers.data.total} matching customers</Note>}
        {customers.data?.patients.map(item => <Row key={item.id} title={item.name} detail={displayStatus(item.source || 'Customer') + ' · ' + [item.smsConsent ? 'SMS opted in' : '', item.emailConsent ? 'Email opted in' : ''].filter(Boolean).join(' · ').replace(/^$/, 'No channel opt-in')}
          icon={<UserRound size={18} color={color.indigo}/>} onPress={() => setSelected(item)}/>)}
        {customers.data && customers.data.total > customers.data.pageSize && <View style={styles.wrap}><Action label="Previous" disabled={page <= 1} onPress={() => setPage(page - 1)}/>
          <Action label="Next" disabled={page * customers.data.pageSize >= customers.data.total} onPress={() => setPage(page + 1)}/></View>}
      </> : <>
        <Result loading={groups.loading} error={groups.error} onRetry={groups.refresh}/>
        {groups.data?.groups.map(item => <Row key={item.id} title={item.name} detail={item.memberCount === undefined ? item.description : item.memberCount + ' members'} onPress={() => setGroup(item)}/>)}
        {groups.data?.groups.length === 0 && <Note>No customer groups yet.</Note>}
      </>}
    </Page>
    {filters && <Sheet title="Customer filters" onClose={() => setFilters(false)} footer={<Action label="Done" variant="primary" onPress={() => setFilters(false)} flex/>}>
      <Heading>Source</Heading><Choices options={[{ id: '', label: 'All sources' }, ...(customers.data?.sources ?? []).map(id => ({ id, label: displayStatus(id) }))]} value={source} onChange={value => { setSource(value); setPage(1); }}/>
      <Heading>Consent</Heading><Choices options={consentOptions} value={consent} onChange={value => { setConsent(value); setPage(1); }}/>
    </Sheet>}
    {selected && <Sheet title="Customer details" onClose={() => setSelected(undefined)}>
      <Heading>{selected.name}</Heading>{selected.email && <Note>{selected.email}</Note>}{selected.phone && <Note>{selected.phone}</Note>}
      <Card><Note>SMS · {selected.smsConsent ? 'Opted in' : 'No consent'}</Note><Note>Email · {selected.emailConsent ? 'Opted in' : 'No consent'}</Note></Card>
      {selected.source === 'SHOPIFY' && <Card><Heading>Shopify</Heading><Note>{selected.orderCount ?? 0} orders · ${((selected.totalSpentCents ?? 0) / 100).toFixed(2)} spent</Note>
        {!!selected.lastOrderAt && <Note>Last order {new Date(selected.lastOrderAt).toLocaleDateString()}</Note>}{!!selected.tags?.length && <Note>Tags: {selected.tags.join(', ')}</Note>}</Card>}
    </Sheet>}
    {group && <Sheet title={group.name} onClose={() => setGroup(undefined)}>{!!group.description && <Note>{group.description}</Note>}{group.memberCount !== undefined && <Note>{group.memberCount} members</Note>}</Sheet>}
    {addingCustomer && <Sheet title="Add customer" onClose={() => setAddingCustomer(false)} busy={action.busy}
      footer={<Action label="Save customer" variant="primary" flex disabled={!customerName.trim() || action.busy} onPress={() => void action.run(async () => {
        await api({ path: '/api/patients', method: 'POST', body: { name: customerName.trim(), email: customerEmail.trim(), phone: customerPhone.trim() } });
        setAddingCustomer(false); setCustomerName(''); setCustomerEmail(''); setCustomerPhone(''); customers.refresh();
      })}/> }>
      <Field label="Name" value={customerName} onChangeText={setCustomerName}/>
      <Field label="Email" value={customerEmail} onChangeText={setCustomerEmail}/>
      <Field label="Phone" value={customerPhone} onChangeText={setCustomerPhone}/>
      <Result loading={action.busy} error={action.error}/>
    </Sheet>}
    {importing && <CustomerImport upload={upload} close={() => setImporting(false)} done={message => { setNotice(message); customers.refresh(); setImporting(false); }}/>}
  </>;
}
const csvColumns = [{ id: 'name', label: 'Name' }, { id: 'phone', label: 'Phone' }, { id: 'email', label: 'Email' }, { id: 'smsConsent', label: 'SMS consent' }, { id: 'emailConsent', label: 'Email consent' }, { id: 'lastVisit', label: 'Last visit' }, { id: 'lastTreatment', label: 'Last treatment' }];
function CustomerImport({ upload, close, done }: { upload: MediaUpload; close: () => void; done: (message: string) => void }) {
  const [file, setFile] = useState<NativeFile>();
  const [headers, setHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [field, setField] = useState('');
  const [progress, setProgress] = useState(0);
  const action = useAction();
  function pick() {
    void action.run(async () => {
      const result = await Documents.getDocumentAsync({ type: ['text/csv', 'text/plain', 'application/vnd.ms-excel'], copyToCacheDirectory: true });
      if (result.canceled) return;
      const chosen = result.assets[0], local = new File(chosen.uri);
      if (!local.size || local.size > 5 * 1024 * 1024) throw Error('Choose a CSV file between 1 byte and 5 MB.');
      const text = await local.text();
      const [header, first] = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(row => row.trim());
      if (!header || !first) throw Error('The CSV must have a header and at least one customer row.');
      const columns = (header.match(/(?:"[^"]*"|[^,])+/g) || []).map(label => label.replace(/"/g, '').trim()).filter(Boolean);
      if (!columns.length || new Set(columns).size !== columns.length) throw Error('Use unique, named CSV columns.');
      const guessed = Object.fromEntries(csvColumns.flatMap(item => {
        const column = columns.find(name => name.toLowerCase().replace(/[\s_-]/g, '') === item.id.toLowerCase());
        return column ? [[item.id, column]] : [];
      }));
      setFile({ name: chosen.name, uri: chosen.uri, type: 'text/csv', size: local.size }); setHeaders(columns); setMapping(guessed);
    });
  }
  function save() {
    void action.run(async () => {
      if (!file) return;
      const result = await upload(file, { mapping: JSON.stringify(mapping) }, value => setProgress(Math.round(value * 100)), 'customers') as { created: number; updated: number; skipped: number };
      done(result.created + ' created · ' + result.updated + ' updated · ' + result.skipped + ' skipped');
    });
  }
  return <Sheet title="Import customers" onClose={close} busy={action.busy} footer={<><Action label="Cancel" flex onPress={close} disabled={action.busy}/><Action label="Import CSV" flex variant="primary" disabled={!file || !mapping.name || action.busy} onPress={save}/></>}>
    <Action label={file?.name || 'Browse CSV files'} disabled={action.busy} onPress={pick}/>
    {file && <><Note>Map the name column and any contact or consent columns you want to import.</Note>
      {csvColumns.map(column => <Row key={column.id} title={column.label} detail={mapping[column.id] || 'Unmapped'} onPress={() => setField(field === column.id ? '' : column.id)}/>)}
      {!!field && <Choices options={[{ id: '', label: 'Skip column' }, ...headers.map(id => ({ id, label: id }))]} value={mapping[field] || ''} onChange={value => { setMapping(old => ({ ...old, [field]: value })); setField(''); }}/>}
      {progress > 0 && action.busy && <Note>Uploading {progress}%</Note>}</>}
    <Result loading={action.busy} error={action.error}/>
  </Sheet>;
}

type Ticket = { id: string; subject: string; description?: string; status: string; category: string; priority: string; updatedAt: string; replies?: { id: string; author: string; body: string; createdAt: string }[] };
type TicketData = { cases: Ticket[]; counts: { open: number; awaiting_reply: number; resolved: number }; total: number; page: number; pageSize: number };
const ticketStatuses = [{ id: '', label: 'All' }, { id: 'open', label: 'Open' }, { id: 'awaiting_reply', label: 'Awaiting your reply' }, { id: 'resolved', label: 'Resolved' }];
function Support({ api, onBack, view }: Props) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [ticket, setTicket] = useState<string | 'new' | undefined>(view.id);
  const list = useRemote<TicketData>(api, '/api/cases?' + new URLSearchParams({ q: search, status, page: String(page) }));
  return <>
    <Page title="Support" art={artwork.envelope} tone="rose" onBack={onBack}>
      <Action label="New ticket" variant="primary" onPress={() => setTicket('new')}/>
      {list.data && <Card><Text style={styles.rowTitle}>Ticket status</Text><Note>{list.data.counts.open} open · {list.data.counts.awaiting_reply} awaiting your reply · {list.data.counts.resolved} resolved</Note></Card>}
      <SearchField compact label="Search tickets" value={search} onChangeText={value => { setSearch(value); setPage(1); }} maxLength={150}/>
      <Choices options={ticketStatuses} value={status} onChange={value => { setStatus(value); setPage(1); }}/>
      <Result loading={list.loading} error={list.error} onRetry={list.refresh}/>
      {list.data?.cases.map(item => <Row key={item.id} title={item.subject} detail={displayStatus(item.status) + ' · ' + date(item.updatedAt)} onPress={() => setTicket(item.id)}/>)}
      {list.data?.cases.length === 0 && <Card><Note>No matching support tickets.</Note></Card>}
      {list.data && list.data.total > list.data.pageSize && <View style={styles.wrap}>
        <Action label="Previous" disabled={page <= 1} onPress={() => setPage(page - 1)}/><Action label="Next" disabled={page * list.data.pageSize >= list.data.total} onPress={() => setPage(page + 1)}/>
      </View>}
    </Page>
    {ticket === 'new' ? <NewTicket api={api} close={() => setTicket(undefined)} created={id => { list.refresh(); setTicket(id); }}/>
      : ticket && <TicketDetail key={ticket} api={api} id={ticket} close={() => { setTicket(undefined); list.refresh(); }}/>}
  </>;
}
function NewTicket({ api, close, created }: { api: NativeApi; close: () => void; created: (id: string) => void }) {
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('technical');
  const [priority, setPriority] = useState('normal');
  const action = useAction();
  return <Sheet title="New support ticket" onClose={close} busy={action.busy}
    footer={<><Action label="Cancel" flex onPress={close} disabled={action.busy}/><Action label="Create ticket" flex variant="primary" disabled={action.busy || subject.trim().length < 3 || description.trim().length < 10} onPress={() => void action.run(async () => {
      const result = await api<{ case: Ticket }>({ path: '/api/cases', method: 'POST', body: { subject: subject.trim(), description: description.trim(), category, priority } });
      created(result.case.id);
    })}/></>}>
    <Heading>Category</Heading><Choices options={['technical','billing','feature','other'].map(id => ({ id, label: displayStatus(id) }))} value={category} onChange={setCategory}/>
    <Heading>Priority</Heading><Choices options={['low','normal','high','urgent'].map(id => ({ id, label: displayStatus(id) }))} value={priority} onChange={setPriority}/>
    <Field label="Subject" value={subject} onChangeText={setSubject} maxLength={200}/>
    <Field label="How can we help?" value={description} onChangeText={setDescription} maxLength={12000} multiline/>
    <Result loading={action.busy} error={action.error}/>
  </Sheet>;
}
function TicketDetail({ api, id, close }: { api: NativeApi; id: string; close: () => void }) {
  const path = '/api/cases/' + encodeURIComponent(id);
  const details = useRemote<{ case: Ticket }>(api, path);
  const item = details.data?.case;
  const [reply, setReply] = useState('');
  const action = useAction();
  const writable = item && !['closed', 'resolved'].includes(item.status);
  return <Sheet title="Support ticket" onClose={close} busy={action.busy} footer={writable ? <Action variant="primary" flex label="Send reply" disabled={!reply.trim() || action.busy} onPress={() => void action.run(async () => {
    await api({ path, method: 'POST', body: { body: reply.trim() } }); setReply(''); details.refresh();
  })}/> : undefined}>
    <Result loading={details.loading || action.busy} error={details.error || action.error} onRetry={details.error ? details.refresh : undefined}/>
    {item && <><Heading>{item.subject}</Heading><Note>{displayStatus(item.status)} · {date(item.updatedAt)}</Note>
      {item.description && <Card><Note>{item.description}</Note></Card>}
      {item.replies?.map(message => <Card key={message.id}><Text style={styles.rowTitle}>{message.author === 'support' ? 'Support' : 'You'} · {date(message.createdAt)}</Text><Note>{message.body}</Note></Card>)}
      {writable && <Field label="Reply" multiline value={reply} onChangeText={setReply} maxLength={12000}/>}</>}
  </Sheet>;
}

type ProfileData = { user: { name: string; email: string; role: string; createdAt: string; practice?: { name: string } } };
function Profile({ api, onBack, onOpen, onSignOut, onSwitch }: Props) {
  const profile = useRemote<ProfileData>(api, '/api/profile');
  const [edit, setEdit] = useState(false);
  const [pass, setPass] = useState(false);
  const [name, setName] = useState('');
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const action = useAction();
  const info = profile.data?.user;
  return <>
    <Page title="Profile & security" art={artwork.document} onBack={onBack}>
      <Result loading={profile.loading} error={profile.error} onRetry={profile.refresh}/>
      {info && <Card><Heading>{info.name}</Heading><Note>{info.email}</Note><Note>{info.practice?.name} · {displayStatus(info.role)}</Note><Note>Member since {date(info.createdAt)}</Note>
        <Action label="Edit name" onPress={() => { setName(info.name); setEdit(true); }}/></Card>}
      <Row title="Change password" onPress={() => setPass(true)}/><Row title="Subscription & billing" onPress={() => onOpen({ view: 'subscription' })}/>
      <AccountDeletion api={api}/>
      <Action label="Sign out" variant="danger" onPress={onSignOut}/>
    </Page>
    {edit && <Sheet title="Edit profile" onClose={() => setEdit(false)} busy={action.busy} footer={<Action label="Save profile" flex variant="primary" disabled={action.busy || !name.trim()} onPress={() => void action.run(async () => {
      await api({ path: '/api/profile', method: 'PATCH', body: { name: name.trim() } }); setEdit(false); profile.refresh(); onSwitch();
    })}/>}>
      <Field label="Full name" value={name} onChangeText={setName} maxLength={120}/><Result loading={action.busy} error={action.error}/>
    </Sheet>}
    {pass && <Sheet title="Change password" onClose={() => { setPass(false); setCurrent(''); setNext(''); setConfirm(''); }} busy={action.busy}
      footer={<Action label="Save password" flex variant="primary" disabled={action.busy || !current || next.length < 8 || next !== confirm} onPress={() => void action.run(async () => {
        await api({ path: '/api/settings/password', method: 'POST', body: { currentPassword: current, newPassword: next } });
        setPass(false); setCurrent(''); setNext(''); setConfirm('');
      })}/>}>
      <Field label="Current password" secureTextEntry value={current} onChangeText={setCurrent} autoCapitalize="none" maxLength={128}/>
      <Field label="New password" secureTextEntry value={next} onChangeText={setNext} autoCapitalize="none" maxLength={128}/>
      <Field label="Confirm password" secureTextEntry value={confirm} onChangeText={setConfirm} autoCapitalize="none" maxLength={128}/>
      <Result loading={action.busy} error={action.error}/>
    </Sheet>}
  </>;
}
type Notification = { id: string; title: string; body?: string; href?: string; read: boolean; createdAt: string };
function Notifications({ api, onBack, onDestination }: Props) {
  const [unread, setUnread] = useState(false);
  const action = useAction();
  const notice = useRemote<{ notifications: Notification[]; unreadCount: number }>(api, '/api/notifications?all=1' + (unread ? '&unread=1' : ''));
  return <Page title="Notifications" art={artwork.envelope} tone="sun" onBack={onBack}>
    <Segmented options={[{ id: 'all', label: 'All' }, { id: 'unread', label: 'Unread' }]} value={unread ? 'unread' : 'all'} onChange={value => setUnread(value === 'unread')}/>
    {!!notice.data?.unreadCount && <Action label="Mark all as read" disabled={action.busy} onPress={() => void action.run(async () => {
      await api({ path: '/api/notifications', method: 'PATCH', body: {} }); notice.refresh();
    })}/>}
    <Result loading={notice.loading || action.busy} error={notice.error || action.error} onRetry={notice.error ? notice.refresh : undefined}/>
    {notice.data?.notifications.length === 0 && <Note>{unread ? 'No unread notifications.' : 'No recent notifications.'}</Note>}
    {notice.data?.notifications.map(item => <Row key={item.id} title={item.title} detail={(item.read ? '' : 'Unread · ') + date(item.createdAt) + (item.body ? ' · ' + item.body : '')}
      onPress={() => void action.run(async () => {
        if (!item.read) { await api({ path: '/api/notifications', method: 'PATCH', body: { id: item.id } }); notice.refresh(); }
        if (item.href?.startsWith('/') && !item.href.startsWith('//')) onDestination(item.href);
      })}/>)}
  </Page>;
}
function date(value: string) {
  const day = new Date(value);
  return Number.isFinite(day.valueOf()) ? day.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '';
}
const manage = StyleSheet.create({
  workspaceLogo: { width: 38, height: 38, borderRadius: 10, backgroundColor: color.white },
  stack: { gap: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' },
  half: { width: '48.6%' },
  connectionCard: { padding: 11, gap: 5, minHeight: 134, borderWidth: 1, borderRadius: 16, borderColor: color.border, backgroundColor: color.white },
  connectionStatus: { alignSelf: 'flex-start', borderRadius: 14, paddingHorizontal: 9, paddingVertical: 3, backgroundColor: color.gold },
  connected: { backgroundColor: color.mint },
  swatch: { width: 33, height: 33, borderRadius: 9, borderWidth: 1, borderColor: color.border },
  logo: { height: 100, width: '100%', backgroundColor: color.paper, borderRadius: 13 },
});

