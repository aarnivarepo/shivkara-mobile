import { Check, Package, X } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, BackHandler, Image, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Action, ActionGradient, Card, Choices, Field, Note, Result, Row, SearchField, SectionTitle, Sheet, styles as ui, useAction, useRemote } from './NativeUI';
import { CreationAdd, CreationChips, CreationDetails, CreationHeader, CreationInput, CreationOptions, CreationSummary } from './CreationUI';
import { ContentOptionSheet, type ContentOptionKind } from './ContentOptionSheet';
import { ReportAiContent } from './ReportAiContent';
import { monthOptions, nextPlanDate, type Draft, type Request } from './compose';
import { assetUri, type NativeApi } from './native-api';
import { color, font, tones } from './theme';

type ReferenceKind = 'catalogue' | 'services' | 'url';
export type ReferenceSelections = Record<'contentFocuses' | 'occasions' | 'collections' | 'productIds' | 'serviceIds' | 'educationIds', string[]> & {
  productFeatureMode?: 'auto' | 'selected'; referenceKind?: ReferenceKind; includeNewsLink?: boolean;
};
type Selections = ReferenceSelections;
type ArticleIdea = { title: string; description: string; keywords?: string; context?: { seoBrief?: Partial<Selections> } };
type WrittenArticle = { article: string; richContent?: unknown; heroImageUrl?: string; sectionImageUrls?: Record<string, string>; imageWarning?: string };
type Preferences = { businessTypes?: string[]; focuses: { name: string }[]; occasions: { name: string }[]; monthDna?: { theme?: string; themes?: string[] } };
type Item = { id: string; name: string };
type PickerItem = Item & { image?: string };
type CatalogProduct = { id: string; title: string; imageUrl?: string | null; images?: unknown[] };
export const emptyReferenceSelection: Selections = { contentFocuses: [], occasions: [], collections: [], productIds: [], serviceIds: [], educationIds: [], productFeatureMode: 'auto' };

const referenceGroups = { collections: 'Collection', productIds: 'Featured product', serviceIds: 'Featured service', educationIds: 'Education' } as const;
type ReferenceKey = keyof typeof referenceGroups;
const referenceKeys = Object.keys(referenceGroups) as ReferenceKey[];
type ArticleCta = { ctaText: string; ctaUrl: string };
type ArticleSize = 'small' | 'medium' | 'full';
const articleSizes = [{ id: 'small', label: 'Short · 300 words' }, { id: 'medium', label: 'Medium · 600 words' }, { id: 'full', label: 'Full · 1,200 words' }] as const;
const emptyCta: ArticleCta = { ctaText: '', ctaUrl: '' };
const completeUrl = (url: string) => /^https?:\/\/[^\s/]+[^\s]*$/i.test(url.trim());
type ArticleTemplate = { id: string; name: string; description: string; businessTypes?: string[]; design: {
  accent: string; typography: 'sans' | 'serif'; heading: 'above' | 'below'; columns: 2 | 3;
  headingColor?: 'text' | 'accent'; spacing?: 'standard' | 'compact';
}; references?: { placement: 'inline' | 'section'; collectionLinks: boolean; productLinks: number } };
const defaultTemplate: ArticleTemplate = { id: 'default', name: 'Default Article', description: 'Hero image, product gallery, article sections and a closing call to action.', design: { accent: '#6941c6', typography: 'sans', heading: 'below', columns: 3 } };

const selectedReferenceStyles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 34, paddingHorizontal: 10, paddingVertical: 6,
    borderRadius: 11, borderWidth: 1, borderColor: '#CDBBD8', backgroundColor: tones.violet.surface, maxWidth: '100%' },
  text: { color: color.night, fontFamily: font.semibold, fontSize: 12, flexShrink: 1 },
  pickerChip: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 35, paddingHorizontal: 12, paddingVertical: 7,
    borderRadius: 11, borderWidth: 1, borderColor: '#CDBBD8', backgroundColor: color.white, maxWidth: '100%' },
  pickerChipSelected: { borderColor: '#74135F', backgroundColor: '#74135F' },
  pickerText: { color: color.night, fontFamily: font.semibold, fontSize: 12, flexShrink: 1 },
  pickerTextSelected: { color: color.white },
  productList: { gap: 9 },
  productRow: { flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 76, padding: 7,
    borderRadius: 15, borderWidth: 1, borderColor: '#D9CCE2', backgroundColor: color.white },
  productRowSelected: { borderColor: '#74135F', backgroundColor: tones.violet.surface },
  productImage: { width: 62, height: 62, borderRadius: 10, backgroundColor: tones.violet.fill },
  productPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  productCopy: { flex: 1, gap: 3 },
  productName: { color: color.ink, fontFamily: font.semibold, fontSize: 13 },
  productMeta: { color: color.muted, fontFamily: font.regular, fontSize: 11 },
  productCheck: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: '#B79FCB', alignItems: 'center', justifyContent: 'center' },
  productCheckSelected: { backgroundColor: '#74135F', borderColor: '#74135F' },
});

function productImage(product: CatalogProduct) {
  const primary = assetUri(product.imageUrl);
  if (primary) return primary;
  for (const image of product.images ?? []) {
    const secondary = typeof image === 'string' ? image : image && typeof image === 'object' ? (image as { src?: string }).src : undefined;
    const uri = assetUri(secondary);
    if (uri) return uri;
  }
  return undefined;
}

export function SelectedReferences({ api, value, url, remove, removeUrl }: {
  api: NativeApi; value: Selections; url?: string; remove?: (key: ReferenceKey, id: string) => void; removeUrl?: () => void;
}) {
  const query = referenceKeys.flatMap(key => key === 'collections' ? [] : value[key].map(id => key + '=' + encodeURIComponent(id))).join('&');
  const names = useRemote<Partial<Record<Exclude<ReferenceKey, 'collections'>, Item[]>>>(api, query ? '/api/seo/references?' + query : null);
  if (!referenceKeys.some(key => value[key].length) && !url?.trim()) return null;
  return <View style={{ gap: 7 }}>
    {names.error && <Note>Some reference names could not be loaded.</Note>}
    <View style={selectedReferenceStyles.wrap}>{referenceKeys.flatMap(key => value[key].map(id => {
      const name = key === 'collections' ? id : names.data?.[key]?.find(item => item.id === id)?.name;
      return <View key={key + id} style={selectedReferenceStyles.chip}>
        <Text style={selectedReferenceStyles.text}>{name ? `${referenceGroups[key]} · ${name}` : referenceGroups[key]}</Text>
        {remove && <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${name || referenceGroups[key]}`} onPress={() => remove(key, id)} hitSlop={8}><X size={15} color={color.indigo}/></Pressable>}
      </View>;
    }))}
      {!!url?.trim() && <View style={selectedReferenceStyles.chip}>
        <Text style={selectedReferenceStyles.text} numberOfLines={1}>News URL · {url.trim()}</Text>
        {removeUrl && <Pressable accessibilityRole="button" accessibilityLabel="Remove news URL" onPress={removeUrl} hitSlop={8}><X size={15} color={color.indigo}/></Pressable>}
      </View>}
    </View>
  </View>;
}

function withoutReference(value: Selections, key: ReferenceKey, id: string) {
  const next = { ...value, [key]: value[key].filter(selected => selected !== id), ...(key === 'collections' ? { productIds: [], productFeatureMode: 'auto' as const } : {}), ...(key === 'productIds' ? { productFeatureMode: 'selected' as const } : {}) };
  if (next.referenceKind === 'catalogue' && !next.collections.length && !next.productIds.length ||
      next.referenceKind === 'services' && !next.serviceIds.length && !next.educationIds.length) next.referenceKind = undefined;
  return next;
}

function clearedReferences(previous: Selections, next: Selections, cleared: ReferenceKey[]) {
  const collectionsChanged = JSON.stringify(previous.collections) !== JSON.stringify(next.collections);
  return referenceKeys.filter(key => {
    if (key === 'productIds') {
      if (next.collections.length) return false;
      if (collectionsChanged) return !next.productIds.length;
      if (next.productFeatureMode === 'auto' && previous.productFeatureMode === 'selected') return false;
    }
    return !next[key].length && (cleared.includes(key) || previous[key].length > 0);
  });
}

function TemplatePreview({ template, products }: { template: ArticleTemplate; products: boolean }) {
  const { accent, typography, heading, columns, headingColor, spacing } = template.design;
  const types = template.businessTypes;
  const showProducts = types?.length ? types.some(type => type === 'trading' || type === 'manufacturing') : products;
  const title = <Text style={{ color: headingColor === 'accent' ? accent : color.ink, fontSize: 9, fontWeight: '700', fontFamily: typography === 'serif' ? Platform.OS === 'ios' ? 'Georgia' : 'serif' : undefined }}>{showProducts ? 'A guide to a welcoming home' : 'What to expect at your first visit'}</Text>;
  const uri = assetUri(showProducts ? '/marketing/channels/preview-seo.webp' : '/marketing/channels/preview-social.webp');
  return <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: 116, padding: 6, gap: spacing === 'compact' ? 2 : 4, backgroundColor: color.white, borderRadius: 8, borderWidth: 1, borderColor: color.border }}>
    {heading === 'above' && title}
    <Image alt="" source={{ uri }} resizeMode="cover" style={{ width: '100%', height: 30, backgroundColor: tones.violet.fill, borderRadius: 4 }}/>
    {heading === 'below' && title}
    {showProducts ? <View style={{ flexDirection: 'row', gap: 3 }}>{Array.from({ length: columns }, (_, index) => <View key={index} style={{ height: 9, flex: 1, backgroundColor: tones.violet.surface, borderRadius: 2 }}/>)}</View>
      : <Text style={{ color: color.muted, fontSize: 8 }}>Services and next steps</Text>}
    <View style={{ height: 3, width: '35%', backgroundColor: accent, borderRadius: 3 }}/>
  </View>;
}

export function SourcePicker({ api, month, initial, initialUrl, done, close, purpose = 'article' }: {
  api: NativeApi; month: string; initial: Selections; initialUrl: string; done: (value: Selections, url: string) => void; close: () => void;
  purpose?: 'article' | 'message' | 'email' | 'social';
}) {
  const [value, change] = useState(initial);
  const [url, setUrl] = useState(initialUrl);
  const [kind, setKind] = useState<ReferenceKind | ''>(() => {
    if (initial.referenceKind) return initial.referenceKind;
    const modes = [initialUrl ? 'url' : '', initial.collections.length || initial.productIds.length ? 'catalogue' : '', initial.serviceIds.length || initial.educationIds.length ? 'services' : ''].filter(Boolean);
    return modes.length === 1 ? modes[0] as ReferenceKind : '';
  });
  const [includeLink, setIncludeLink] = useState(initial.includeNewsLink ?? true);
  const [source, setSource] = useState<{ url: string; title: string; description?: string; body: string }>();
  const { busy, error, run } = useAction();
  const invalid = kind === 'url' && !completeUrl(url);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [collectionSearch, setCollectionSearch] = useState('');
  const [collectionPage, setCollectionPage] = useState(1);
  const profile = useRemote<{ businessTypes: string[]; services: Item[]; education: Item[] }>(api, `/api/content/business?month=${month}`);
  const trading = profile.data?.businessTypes.some(type => type === 'trading' || type === 'manufacturing');
  const collections = useRemote<{ collections: { name: string }[] }>(api, trading && kind === 'catalogue' ? '/api/emails/collections' : null);
  const collectionQuery = value.collections.map(name => '&collection=' + encodeURIComponent(name)).join('');
  const products = useRemote<{ products: CatalogProduct[]; total: number }>(api, trading && kind === 'catalogue'
    ? `/api/shopify/products?status=active&availableForEmail=1&limit=12&page=${page}&q=${encodeURIComponent(search.trim())}${collectionQuery}` : null);
  const allCollections = collections.data?.collections.filter(item => item.name !== 'Unassigned' && item.name.toLocaleLowerCase().includes(collectionSearch.trim().toLocaleLowerCase())) ?? [];
  const groups: { key: ReferenceKey; title: string; show: boolean | undefined; records?: PickerItem[] }[] = [
    { key: 'collections', title: 'Collections', show: trading && kind === 'catalogue', records: allCollections.slice((collectionPage - 1) * 8, collectionPage * 8).map(item => ({ id: item.name, name: item.name })) },
    { key: 'productIds', title: 'Products to feature', show: trading && kind === 'catalogue', records: products.data?.products.map(item => ({ id: item.id, name: item.title, image: productImage(item) })) },
    { key: 'serviceIds', title: 'Services', show: kind === 'services' && profile.data?.businessTypes.includes('service'), records: profile.data?.services },
    { key: 'educationIds', title: 'Classes, events and education', show: kind === 'services' && profile.data?.businessTypes.includes('education'), records: profile.data?.education },
  ] as const;
  const visibleIds = (key: ReferenceKey) => new Set(groups.find(group => group.key === key && group.show)?.records?.map(item => item.id) ?? []);
  const outsidePage: Selections = {
    ...value,
    collections: value.collections.filter(id => !visibleIds('collections').has(id)),
    productIds: value.productIds.filter(id => !visibleIds('productIds').has(id)),
    serviceIds: value.serviceIds.filter(id => !visibleIds('serviceIds').has(id)),
    educationIds: value.educationIds.filter(id => !visibleIds('educationIds').has(id)),
  };

  function choose(next: ReferenceKind | '') {
    setKind(next);
    change({ ...value,
      ...(next === 'catalogue' ? {} : { collections: [], productIds: [], productFeatureMode: 'auto' }),
      ...(next === 'services' ? {} : { serviceIds: [], educationIds: [] }),
    });
    if (next !== 'url') { setUrl(''); setSource(undefined); }
  }
  function toggleReference(key: ReferenceKey, id: string, checked: boolean) {
    if (key === 'collections') { setPage(1); setSearch(''); }
    change(checked ? withoutReference(value, key, id) : { ...value, [key]: [...value[key], id], ...(key === 'collections' ? { productIds: [], productFeatureMode: 'auto' as const } : {}), ...(key === 'productIds' ? { productFeatureMode: 'selected' as const } : {}) });
  }
  const pickedCatalogue = value.collections.length > 0 || value.productIds.length > 0;
  const pickedServices = value.serviceIds.length > 0 || value.educationIds.length > 0;
  const blocked = invalid || kind === 'url' && source?.url !== url.trim() || kind === 'catalogue' && !pickedCatalogue || kind === 'services' && !pickedServices ||
    !kind && (pickedCatalogue || pickedServices || !!url);
  return <Sheet title="Add references" onClose={close} busy={busy} footer={<Action label="Save references" variant="primary" disabled={blocked || busy}
    onPress={() => done({ ...value, referenceKind: kind || undefined, includeNewsLink: kind === 'url' ? includeLink : undefined }, kind === 'url' ? url.trim() : '')} flex/>}>
    <Note>Choose collections, products, services, or a news URL to guide your {purpose}.</Note>
    <CreationChips value={kind} options={[
      ...(trading || kind === 'catalogue' ? [{ id: 'catalogue' as const, label: 'Collections & products' }] : []),
      ...(profile.data?.businessTypes.some(type => type === 'service' || type === 'education') || kind === 'services' ? [{ id: 'services' as const, label: 'Services' }] : []),
      { id: 'url' as const, label: 'News URL' },
    ]} change={next => { if (!busy) choose(next); }}/>
    <Result loading={profile.loading} error={profile.error} onRetry={profile.refresh}/>
    {groups.filter(group => group.show).map(({ key, title, records }) => <Card key={key}>
      <SectionTitle>{title}</SectionTitle>
      {key === 'collections' && <>
        <Note>Choose a collection, then find individual products below. {value.collections.length} selected.</Note>
        <SearchField label="Search collections" value={collectionSearch} maxLength={150} onChangeText={text => { setCollectionSearch(text); setCollectionPage(1); }}/>
        <Result loading={collections.loading} error={collections.error} onRetry={collections.refresh}/>
      </>}
      {key === 'productIds' && <>
        <Note>Search or browse products. {value.productIds.length} selected.</Note>
        <SearchField label="Search products" value={search} maxLength={150} onChangeText={text => { setSearch(text); setPage(1); }}/>
        <Result loading={products.loading} error={products.error} onRetry={products.refresh}/>
      </>}
      <View style={key === 'productIds' ? selectedReferenceStyles.productList : selectedReferenceStyles.wrap}>{records?.map(item => {
        const checked = value[key].includes(item.id);
        const disabled = !checked && value[key].length >= (purpose === 'email' && key === 'productIds' ? 20 : 30);
        if (key === 'productIds') return <Pressable key={item.id} accessibilityRole="checkbox" accessibilityLabel={item.name}
          accessibilityState={{ checked, disabled }} disabled={disabled}
          style={[selectedReferenceStyles.productRow, checked && selectedReferenceStyles.productRowSelected, disabled && { opacity: .5 }]}
          onPress={() => toggleReference(key, item.id, checked)}>
          {item.image ? <Image alt="" source={{ uri: item.image }} resizeMode="cover" fadeDuration={0} accessible={false} style={selectedReferenceStyles.productImage}/>
            : <View style={[selectedReferenceStyles.productImage, selectedReferenceStyles.productPlaceholder]}><Package size={25} color={color.indigo}/></View>}
          <View style={selectedReferenceStyles.productCopy}>
            <Text numberOfLines={2} style={selectedReferenceStyles.productName}>{item.name}</Text>
            <Text style={selectedReferenceStyles.productMeta}>Product</Text>
          </View>
          <View style={[selectedReferenceStyles.productCheck, checked && selectedReferenceStyles.productCheckSelected]}>
            {checked && <Check size={14} color={color.white} accessible={false}/>}
          </View>
        </Pressable>;
        return <Pressable key={item.id} accessibilityRole="checkbox" accessibilityState={{ checked, disabled }} disabled={disabled}
          style={[selectedReferenceStyles.pickerChip, checked && selectedReferenceStyles.pickerChipSelected, disabled && { opacity: .5 }]}
          onPress={() => toggleReference(key, item.id, checked)}>
          {checked && <Check size={14} color={color.white} accessible={false}/>}
          <Text style={[selectedReferenceStyles.pickerText, checked && selectedReferenceStyles.pickerTextSelected]}>{item.name}</Text>
        </Pressable>;
      })}</View>
      {records?.length === 0 && <Note>No matching {title.toLowerCase()}.</Note>}
      {key === 'collections' && <>
        <Note>{allCollections.length ? `Showing ${(collectionPage - 1) * 8 + 1}-${Math.min(collectionPage * 8, allCollections.length)} of ${allCollections.length} collections` : 'No collections match your search.'}</Note>
        <View style={ui.wrap}><Action label="Previous" compact disabled={collectionPage === 1} onPress={() => setCollectionPage(collectionPage - 1)}/>
          <Action label="Next" compact disabled={collectionPage * 8 >= allCollections.length} onPress={() => setCollectionPage(collectionPage + 1)}/></View>
      </>}
      {key === 'productIds' && <View style={ui.wrap}>
        <Note>{(products.data?.total ?? 0) ? `Page ${page} of ${Math.ceil((products.data?.total ?? 0) / 12)} · ${products.data?.total} products` : 'No products match these filters.'}</Note>
        <Action label="Previous" compact disabled={page === 1} onPress={() => setPage(page - 1)}/>
        <Action label="Next" compact disabled={page * 12 >= (products.data?.total ?? 0)} onPress={() => setPage(page + 1)}/>
      </View>}
    </Card>)}
    <SelectedReferences api={api} value={outsidePage}
      remove={(key, id) => { if (key === 'collections') { setPage(1); setSearch(''); } change(withoutReference(value, key, id)); }}/>
    {kind === 'url' && <>
      <Field label="News / product URL" value={url} onChangeText={text => { setUrl(text); setSource(undefined); }} editable={!busy} keyboardType="url" autoCapitalize="none" autoCorrect={false} maxLength={2000}/>
      <Action label="Fetch page" disabled={invalid} busy={busy} onPress={() => void run(async () => {
        const address = url.trim();
        const page = await api<{ title: string; description?: string; body: string }>({ path: purpose === 'message' ? '/api/sms/news' : '/api/seo/planner/source', method: 'POST', body: { url: address } });
        setSource({ ...page, url: address });
      })}/>
      {source?.url === url.trim() && <Card tone="violet"><SectionTitle>{source.title || 'Fetched page'}</SectionTitle>
        {!!source.description && <Note>{source.description}</Note>}
        <Note>{source.body?.slice(0, 700) || 'No readable page content was found.'}</Note></Card>}
      <Result error={error}/>
      {purpose === 'article' && <Pressable style={ui.tile} accessibilityRole="checkbox" accessibilityState={{ checked: includeLink }} onPress={() => setIncludeLink(!includeLink)}>
        <Text style={[ui.grow, ui.label]}>Include the source link in the article</Text>{includeLink && <Check size={18} color={color.indigo}/>}
      </Pressable>}
    </>}
    <Action label="Clear references" disabled={busy} onPress={() => choose('')}/>
  </Sheet>;
}

function ArticleCtaSheet({ initial, close, apply }: { initial: ArticleCta; close: () => void; apply: (cta: ArticleCta) => void }) {
  const [label, setLabel] = useState(initial.ctaText);
  const [url, setUrl] = useState(initial.ctaUrl);
  const [error, setError] = useState('');
  return <Sheet title="Call to action" onClose={close} footer={<Action variant="primary" label="Apply CTA" onPress={() => {
    const ctaText = label.trim(), ctaUrl = url.trim();
    if (ctaText || ctaUrl) {
      if (!ctaText || !ctaUrl) { setError('Enter both a button label and a destination URL.'); return; }
      if (!completeUrl(ctaUrl)) { setError('Enter a complete destination URL starting with https:// or http://.'); return; }
    }
    apply({ ctaText, ctaUrl });
  }}/>}>
    <Note>Add a linked button at the end of the article.</Note>
    <Field label="Button label" placeholder="Book an appointment" value={label} onChangeText={setLabel} maxLength={100}/>
    <Field label="Destination URL" placeholder="https://yourwebsite.com/book" value={url} onChangeText={setUrl} keyboardType="url" autoCapitalize="none" autoCorrect={false} maxLength={2000}/>
    {error && <Note error>{error}</Note>}
    {(initial.ctaText || initial.ctaUrl) && <Action label="Remove CTA" onPress={() => apply(emptyCta)}/>}
  </Sheet>;
}

function ArticleCtaSummary({ value, edit, disabled }: { value: ArticleCta; edit: () => void; disabled: boolean }) {
  return <Card>
    <SectionTitle>Call to action</SectionTitle>
    {value.ctaText && value.ctaUrl ? <><Text style={ui.label}>{value.ctaText}</Text><Note>{value.ctaUrl}</Note></> : <Note>Optional link at the end of the article.</Note>}
    <Action label={value.ctaText || value.ctaUrl ? 'Edit CTA' : 'Add CTA'} compact disabled={disabled} onPress={edit}/>
  </Card>;
}

export function SeoPlanTopicEditor({ api, request, month, draft, close, save }: {
  api: NativeApi; request: Request; month: string; draft: Draft; close: () => void; save: (patch: Partial<Draft>) => void;
}) {
  const original = (draft.context?.seoBrief ?? {}) as Partial<Selections> & { directions?: string; newsUrl?: string; suppressedReferences?: ReferenceKey[]; productVariants?: { productId: string }[]; independentCatalogSources?: boolean; scopeProductsToCollections?: boolean };
  const [value, setValue] = useState<Selections>(() => ({
    contentFocuses: (original.contentFocuses ?? []).slice(0, 1), occasions: (original.occasions ?? []).slice(0, 1),
    collections: original.collections ?? [], productIds: original.productIds ?? [], serviceIds: original.serviceIds ?? [],
    educationIds: original.educationIds ?? [], productFeatureMode: original.productFeatureMode ?? (original.productIds?.length ? 'selected' : 'auto'),
    referenceKind: original.referenceKind, includeNewsLink: original.includeNewsLink,
  }));
  const [title, setTitle] = useState(draft.title), [coverage, setCoverage] = useState(draft.body);
  const [keywords, setKeywords] = useState(draft.keywords);
  const [idea, setIdea] = useState(original.directions ?? ''), [url, setUrl] = useState(original.newsUrl ?? '');
  const [cleared, setCleared] = useState(original.suppressedReferences ?? []);
  const [picker, setPicker] = useState(false);
  const [ctaOpen, setCtaOpen] = useState(false);
  const [optionKind, setOptionKind] = useState<ContentOptionKind | null>(null);
  const [cta, setCta] = useState<ArticleCta>({ ctaText: draft.ctaText ?? '', ctaUrl: draft.ctaUrl ?? '' });
  const { busy, error, run } = useAction();
  const preferences = useRemote<Preferences>(api, `/api/seo/planner/preferences?month=${month}`);
  const key = (selection: Selections, suppressed = cleared) => JSON.stringify([{ ...selection, includeNewsLink: undefined }, idea.trim(), url.trim(), suppressed]);
  const [reviewed, setReviewed] = useState(() => key(value));
  const stale = reviewed !== key(value);
  const complete = !!title.trim() && !!coverage.trim();
  const validUrl = !url.trim() || completeUrl(url);
  function change(next: Selections) {
    setCleared(clearedReferences(value, next, cleared));
    setValue(next);
  }
  function brief(selection: Selections) {
    const sameCollections = JSON.stringify(original.collections ?? []) === JSON.stringify(selection.collections);
    return { ...original, ...selection, month, directions: idea.trim(), newsUrl: url.trim(), suppressedReferences: cleared,
      independentCatalogSources: sameCollections ? original.independentCatalogSources : false,
      scopeProductsToCollections: sameCollections ? original.scopeProductsToCollections ?? !original.independentCatalogSources : true,
      productVariants: sameCollections ? original.productVariants?.filter(variant => selection.productIds.includes(variant.productId)) : undefined };
  }
  function suggest() {
    Keyboard.dismiss();
    void run(async () => {
      if (!validUrl) throw Error('Enter a complete news, product or service URL.');
      const selection = value.productFeatureMode === 'auto' ? { ...value, productIds: [] } : value;
      const data = await request({ path: '/api/ai/seo-topics', method: 'POST', body: {
        month, count: 1, scope: 'article', brief: brief(selection), suppressedReferences: cleared, hint: idea.trim(),
      } }) as { topics?: ArticleIdea[] };
      const suggestion = data?.topics?.[0];
      if (!suggestion?.title.trim() || !suggestion.description.trim()) throw Error('No complete suggestion was returned.');
      const context = suggestion.context?.seoBrief;
      const next = { ...selection,
        contentFocuses: (selection.contentFocuses.length ? selection.contentFocuses : context?.contentFocuses ?? []).slice(0, 1),
        occasions: (selection.occasions.length ? selection.occasions : context?.occasions ?? []).slice(0, 1),
        collections: selection.collections.length ? selection.collections : context?.collections ?? [],
        productIds: selection.productFeatureMode === 'selected' ? selection.productIds : context?.productIds ?? [],
        serviceIds: selection.serviceIds.length ? selection.serviceIds : context?.serviceIds ?? [],
        educationIds: selection.educationIds.length ? selection.educationIds : context?.educationIds ?? [],
      };
      setValue(next);
      setTitle(suggestion.title);
      setCoverage(suggestion.description);
      setKeywords(suggestion.keywords);
      setReviewed(key(next));
    });
  }
  if (picker) return <SourcePicker api={api} month={month} initial={value} initialUrl={url} close={() => setPicker(false)}
    done={(next, sourceUrl) => { change(next); setUrl(sourceUrl); setPicker(false); }}/>;
  if (ctaOpen) return <ArticleCtaSheet initial={cta} close={() => setCtaOpen(false)} apply={next => { setCta(next); setCtaOpen(false); }}/>;
  if (optionKind) return <ContentOptionSheet api={api} request={request} month={month} kind={optionKind} close={() => setOptionKind(null)}
    saved={option => { change({ ...value, [optionKind === 'campaignType' ? 'contentFocuses' : 'occasions']: [option.name] }); preferences.refresh(); setOptionKind(null); }}/>;
  return <Sheet title="Edit article topic" busy={busy} onClose={close} footer={<Action variant="primary" label="Apply topic edits" disabled={busy || stale || !complete || !validUrl} onPress={() => {
    if (!busy && !stale && complete && validUrl) save({ title: title.trim(), body: coverage.trim(), keywords,
      ...cta, category: value.contentFocuses[0] || draft.category, context: { ...draft.context, seoBrief: brief(value), description: coverage.trim() } });
  }}/>}>
    <Action label="Back to monthly plan" compact disabled={busy} onPress={close}/>
    <Result loading={preferences.loading} error={preferences.error} onRetry={preferences.refresh}/>
    <CreationDetails
      topic={<CreationInput accessibilityLabel="Topic / description" placeholder="Describe the article idea" multiline value={idea} onChangeText={setIdea} editable={!busy} maxLength={4000} style={{ minHeight: 54 }}/>}
      campaign={<><CreationChips options={[{ id: '', label: 'Let AI choose' }, ...[...new Set([...(preferences.data?.focuses ?? []).map(item => item.name), ...value.contentFocuses])].map(name => ({ id: name, label: name }))]}
        value={value.contentFocuses[0] ?? ''} change={name => change({ ...value, contentFocuses: name ? [name] : [] })}/>
        <CreationAdd label="Add campaign type" onPress={() => setOptionKind('campaignType')}/></>}
      occasion={<><CreationChips options={[{ id: '', label: 'Any occasion' }, ...[...new Set([...(preferences.data?.occasions ?? []).map(item => item.name), ...value.occasions])].map(name => ({ id: name, label: name }))]}
        value={value.occasions[0] ?? ''} change={name => change({ ...value, occasions: name ? [name] : [] })}/>
        <CreationAdd label="Add occasion" onPress={() => setOptionKind('occasion')}/></>}
      references={<><CreationAdd label="Add reference" onPress={() => setPicker(true)}/>
        <SelectedReferences api={api} value={value} url={url}
          remove={(key, id) => { if (!busy) change(withoutReference(value, key, id)); }}
          removeUrl={() => { if (!busy) { setUrl(''); change({ ...value, referenceKind: undefined, includeNewsLink: undefined }); } }}/></>}/>
    <CreationOptions title="Article topic and content">
      {value.productFeatureMode === 'selected' && value.collections.length > 0 && <Action label="Use AI picks" compact disabled={busy} onPress={() => change({ ...value, productIds: [], productFeatureMode: 'auto' })}/>}
      {url && value.includeNewsLink === false && <Note>The selected source link will be hidden in the article.</Note>}
      {stale && <Note>Your article inputs changed. Regenerate the title and coverage before applying the edits.</Note>}
      <Action label="Regenerate title & coverage" busy={busy} disabled={!validUrl} onPress={suggest}/>
      <Field label="Article title" value={title} onChangeText={setTitle} maxLength={500} editable={!busy}/>
      <Field label="What should the article cover?" value={coverage} onChangeText={setCoverage} multiline maxLength={2000} editable={!busy}/>
      <ArticleCtaSummary value={cta} disabled={busy} edit={() => { Keyboard.dismiss(); setCtaOpen(true); }}/>
    </CreationOptions>
    <Result error={error}/>
  </Sheet>;
}

export function SeoArticle({ api, request, initialMonth, initialBrief = '', initialDate, creditBalance, onBack, onOpen, existing = [], registerBack }: {
  api: NativeApi; request: Request; initialMonth?: string; initialBrief?: string; initialDate?: string;
  timezone?: string; creditBalance?: number; onBack: () => void; onOpen: (path: string) => void; existing?: string[]; registerBack?: (handler: (() => void) | null) => void;
}) {
  const [month, setMonth] = useState(initialDate?.slice(0, 7) || initialMonth || monthOptions()[0].value);
  const [idea, setIdea] = useState(initialBrief);
  const [url, setUrl] = useState('');
  const [value, setValue] = useState<Selections>(emptyReferenceSelection);
  const [picker, setPicker] = useState(false);
  const [ctaOpen, setCtaOpen] = useState(false);
  const [cta, setCta] = useState<ArticleCta>(emptyCta);
  const [review, setReview] = useState<ArticleIdea | null>(null);
  const [size, setSize] = useState<ArticleSize>('small');
  const [keywords, setKeywords] = useState('');
  const [step, setStep] = useState<'sources' | 'options' | 'idea' | 'template' | 'draft'>('sources');
  const [optionKind, setOptionKind] = useState<ContentOptionKind | null>(null);
  const [templateId, setTemplateId] = useState('default');
  const [reviewKey, setReviewKey] = useState('');
  const [lastGenerated, setLastGenerated] = useState<ArticleIdea>();
  const [suppressed, setSuppressed] = useState<ReferenceKey[]>([]);
  const [written, setWritten] = useState<WrittenArticle | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [publishDate, setPublishDate] = useState('');
  const [progress, setProgress] = useState('');
  const articleId = useRef('');
  const { busy, error, run } = useAction();
  const lookup = useRemote<Preferences>(api, `/api/seo/planner/preferences?month=${month}`);
  const catalog = useRemote<{ templates: ArticleTemplate[]; businessTypes?: string[] }>(api, step === 'template' ? '/api/seo/templates' : null);
  const productBusiness = (catalog.data?.businessTypes ?? lookup.data?.businessTypes)?.some(type => type === 'trading' || type === 'manufacturing') ?? true;
  const contextKey = (selection = value, selectedMonth = month, enteredIdea = idea.trim(), sourceUrl = url.trim()) =>
    JSON.stringify([{ ...selection, includeNewsLink: undefined }, selectedMonth, enteredIdea, sourceUrl]);
  const stale = Boolean(review && reviewKey !== contextKey());
  const handEdited = Boolean((review?.title.trim() || review?.description.trim()) && (!lastGenerated || review?.title !== lastGenerated.title || review?.description !== lastGenerated.description));
  const months = monthOptions();
  if (!months.some(item => item.value === month)) months.unshift({ value: month, label: month });
  const summary = [[value.collections, 'collection'], [value.productIds, 'product'], [value.serviceIds, 'service'], [value.educationIds, 'education item']] as const;

  const goBack = useCallback(() => {
    if (busy) return;
    Keyboard.dismiss();
    if (step === 'options') setStep('sources');
    else if (step === 'idea') setStep('options');
    else if (step === 'template') setStep('idea');
    else if (step === 'draft') setStep('template');
    else onBack();
  }, [busy, onBack, step]);
  useEffect(() => {
    if (picker || ctaOpen || optionKind) return;
    if (registerBack) { registerBack(goBack); return () => registerBack(null); }
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      goBack();
      return true;
    });
    return () => back.remove();
  }, [goBack, picker, ctaOpen, optionKind, registerBack]);

  function brief(selection = value, selectedMonth = month, cleared = suppressed) {
    const enteredIdea = idea.trim();
    const ideaIsLink = /^https?:\/\/[^\s]+$/i.test(enteredIdea);
    const useIdeaUrl = !url.trim() && ideaIsLink && !selection.referenceKind && !referenceKeys.some(key => selection[key].length);
    const newsUrl = url.trim() || (useIdeaUrl ? enteredIdea : '');
    if (newsUrl && !/^https?:\/\/[^\s]+$/i.test(newsUrl)) throw new Error('Enter a complete public news or product URL.');
    return { ...selection, ...(useIdeaUrl ? { referenceKind: 'url' as const, includeNewsLink: true } : {}),
      month: selectedMonth, newsUrl, scopeProductsToCollections: true, directions: ideaIsLink ? '' : enteredIdea, suppressedReferences: cleared };
  }

  function suggest() {
    const selection = value.productFeatureMode === 'auto' ? { ...value, productIds: [] } : value;
    const selectedMonth = month;
    const cleared = suppressed;
    Keyboard.dismiss();
    return run(async () => {
      setProgress('Generating your article idea…');
      const articleBrief = brief(selection, selectedMonth, cleared);
      const response = await request({ path: '/api/ai/seo-topics', method: 'POST', body: {
        month: selectedMonth, count: 1, scope: 'article', suppressedReferences: cleared, brief: articleBrief,
        hint: [articleBrief.directions, `Article length: ${size}.`, keywords && `Requested SEO keywords: ${keywords}`].filter(Boolean).join('\n'),
        existing: existing.map(title => title.slice(0, 500)).slice(-20),
      } }) as { topics?: ArticleIdea[] } | undefined;
      const next = response?.topics?.[0];
      if (!next?.title?.trim() || !next.description?.trim()) throw new Error('No article idea came back. Try again.');
      const suggested = next.context?.seoBrief;
      const nextValue: Selections = {
        referenceKind: articleBrief.referenceKind, includeNewsLink: articleBrief.includeNewsLink,
        contentFocuses: selection.contentFocuses.length ? selection.contentFocuses : suggested?.contentFocuses ?? [],
        occasions: selection.occasions.length ? selection.occasions : suggested?.occasions ?? [],
        collections: selection.collections.length ? selection.collections : suggested?.collections ?? [],
        productIds: selection.productIds.length || selection.productFeatureMode === 'selected' ? selection.productIds : suggested?.productIds ?? [],
        productFeatureMode: selection.productFeatureMode ?? 'auto',
        serviceIds: selection.serviceIds.length ? selection.serviceIds : suggested?.serviceIds ?? [],
        educationIds: selection.educationIds.length ? selection.educationIds : suggested?.educationIds ?? [],
      };
      setValue(nextValue);
      const movedUrl = !!articleBrief.newsUrl && !url.trim();
      if (movedUrl) { setUrl(articleBrief.newsUrl); setIdea(''); }
      setReview(next);
      setLastGenerated(next);
      setReviewKey(contextKey(nextValue, selectedMonth, movedUrl ? '' : idea.trim(), articleBrief.newsUrl));
      setStep('idea');
    });
  }

  function changeReferences(next: Selections, selectedMonth = month) {
    if (JSON.stringify(next) === JSON.stringify(value) && selectedMonth === month) return;
    setSuppressed(!next.referenceKind && !referenceKeys.some(key => next[key].length) ? [] : clearedReferences(value, next, suppressed));
    setValue(next);
    setMonth(selectedMonth);
  }

  function requestSuggestion() {
    if (handEdited) {
      Alert.alert('Replace your edits?', 'Use the latest inputs to update the title and article coverage.', [
        { text: 'Cancel', style: 'cancel' }, { text: 'Update idea', onPress: () => void suggest() },
      ]);
    } else void suggest();
  }

  function generate() {
    if (!review?.title.trim() || !review.description.trim() || stale) return;
    Keyboard.dismiss();
    return run(async () => {
      setProgress('Writing your article and creating its images…');
      const title = review.title.trim(), description = review.description.trim();
      let context = brief();
      const selectedKeywords = keywords.trim() || review.keywords || '';
      if (!lastGenerated && !context.referenceKind && !context.newsUrl && !referenceKeys.some(key => context[key].length) && !suppressed.length) {
        setProgress('Choosing article references…');
        const response = await request({ path: '/api/ai/seo-topics', method: 'POST', body: {
          month, count: 1, scope: 'article', brief: context,
          topic: { title, description: description.slice(0, 2000) },
          hint: [context.directions, selectedKeywords].filter(Boolean).join('\n'),
        } }) as { topics?: ArticleIdea[] } | undefined;
        const picked = response?.topics?.[0]?.context?.seoBrief;
        if (picked) context = { ...context,
          collections: picked.collections ?? [], productIds: picked.productIds ?? [], serviceIds: picked.serviceIds ?? [], educationIds: picked.educationIds ?? [] };
      }
      const category = context.contentFocuses[0] || 'Educational';
      const publishDate = initialDate?.startsWith(`${month}-`) ? initialDate : nextPlanDate(month, 0, 1);
      setPublishDate(publishDate);
      const input = { title, description, category, keywords: selectedKeywords, seoTemplateId: templateId, size, publishDate, status: 'draft', autoPublish: false, embedEnabled: false, ...cta,
        context: { seoBrief: context, description } };
      if (articleId.current) {
        await request({ path: `/api/seo/posts/${articleId.current}`, method: 'PATCH', body: input });
      } else {
        const result = await request({ path: '/api/seo/posts', method: 'POST', body: input }) as { posts?: { id: string }[] } | undefined;
        const id = result?.posts?.[0]?.id;
        if (!id || !/^[\w-]+$/.test(id)) throw new Error('Could not confirm the saved article. Check SEO & Blog before retrying.');
        articleId.current = id;
      }
      setProgress('Writing your article and creating its images…');
      const result = await request({ path: '/api/ai/write-article', method: 'POST', body: {
        postId: articleId.current, size, idea: { title, description, category, keywords: selectedKeywords.split(',').map(word => word.trim()).filter(Boolean) },
      } }) as WrittenArticle | undefined;
      if (!result?.article?.trim()) throw new Error('No article text came back. Try again to continue with your saved article.');
      setWritten(result);
      setDraftTitle(title);
      setStep('draft');
    });
  }

  function previewDraft() {
    if (!written || !articleId.current || !publishDate) return;
    Keyboard.dismiss();
    return run(async () => {
      setProgress('Saving your draft…');
      const id = articleId.current;
      const article = written.article.trim();
      await request({ path: `/api/seo/posts/${id}`, method: 'PATCH', body: {
        title: draftTitle, article, wordCount: article.split(/\s+/).length, status: 'draft', autoPublish: false, embedEnabled: false,
        richContent: written.richContent ?? null, heroImageUrl: written.heroImageUrl ?? null,
        sectionImageUrls: written.sectionImageUrls ?? {}, errorMsg: written.imageWarning ?? null,
      } });
      onOpen(`/seo?planMonth=${publishDate.slice(0, 7)}&articleId=${encodeURIComponent(id)}`);
    });
  }

  function openReview() {
    if (!review) { setReview({ title: '', description: '' }); setReviewKey(contextKey()); }
    setStep('idea');
  }

  return <KeyboardAvoidingView style={{ flex: 1, backgroundColor: color.paper }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    {busy && <View>
      <View accessibilityRole="progressbar" accessibilityLabel={progress} style={{ height: 4, overflow: 'hidden' }}><ActionGradient/></View>
      <Text accessibilityLiveRegion="polite" style={[ui.muted, { paddingHorizontal: 16, paddingVertical: 5 }]}>{progress}</Text>
    </View>}
    <ScrollView key={step} style={ui.fill} contentContainerStyle={ui.page} keyboardShouldPersistTaps="handled">
      <CreationHeader kind="seo" stage={step === 'sources' ? 1 : step === 'options' ? 2 : 3} back={goBack}/>
      {error && <Note error>{error}</Note>}
      {step === 'sources' && <>
        <CreationDetails
          topic={<CreationInput accessibilityLabel="Topic / description" placeholder={productBusiness ? "Describe your idea or paste a news or product link" : "Describe your idea or paste a news or service link"}
            multiline value={idea} maxLength={3000} onChangeText={setIdea} editable={!busy} style={{ minHeight: 54 }}/>} 
          campaign={<><CreationChips options={[{ id: '', label: 'Let AI choose' }, ...[...new Set([...(lookup.data?.focuses ?? []).map(item => item.name), ...value.contentFocuses])].map(name => ({ id: name, label: name }))]}
            value={value.contentFocuses[0] ?? ''} change={name => changeReferences({ ...value, contentFocuses: name ? [name] : [] })}/>
            <CreationAdd label="Add campaign type" onPress={() => setOptionKind('campaignType')}/></>}
          occasion={<><CreationChips options={[{ id: '', label: 'Any occasion' }, ...[...new Set([...(lookup.data?.occasions ?? []).map(item => item.name), ...value.occasions])].map(name => ({ id: name, label: name }))]}
            value={value.occasions[0] ?? ''} change={name => changeReferences({ ...value, occasions: name ? [name] : [] })}/>
            <CreationAdd label="Add occasion" onPress={() => setOptionKind('occasion')}/></>}
          references={<><CreationAdd label="Add reference" onPress={() => setPicker(true)}/>
            <SelectedReferences api={api} value={value} url={url}
              remove={(key, id) => changeReferences(withoutReference(value, key, id))}
              removeUrl={() => { setUrl(''); changeReferences({ ...value, referenceKind: undefined, includeNewsLink: undefined }); }}/>
            {productBusiness && value.collections.length > 0 && <Note>Entire collection included; AI can suggest featured products.</Note>}</>}/>
      </>}
      {step === 'options' && <>
        <CreationSummary topic={idea} campaign={value.contentFocuses[0]} occasion={value.occasions[0]}
          references={`${summary.reduce((count, [items]) => count + items.length, 0) + (url ? 1 : 0)} selected`}/>
        <CreationOptions title="SEO & blog options">
          <Text style={ui.label}>Month DNA</Text>
          <Choices options={months.map(item => ({ id: item.value, label: item.label }))} value={month} onChange={next => { if (!busy && next !== month) { changeReferences({ ...value, occasions: [] }, next); } }}/>
          {lookup.data?.monthDna?.theme && <Note>{lookup.data.monthDna.theme}</Note>}
          <Result loading={lookup.loading} error={lookup.error} onRetry={lookup.refresh}/>
        {creditBalance !== undefined && creditBalance <= 0 && <Note>Your account shows 0 AI credits. You can enter the article idea manually.</Note>}
        <Text style={ui.label}>Article length</Text>
        <Choices options={articleSizes.map(item => ({ ...item }))} value={size} onChange={choice => { if (!busy) setSize(choice as ArticleSize); }}/>
        <Field label="SEO keywords (optional)" value={keywords} onChangeText={setKeywords} editable={!busy} maxLength={1000}/>
        <Note>Choose an article template after reviewing the idea. Images are prepared with the article draft; publishing controls appear after the draft is ready.</Note>
          <Row title="Article template" detail="Choose and preview a layout after reviewing the idea" onPress={openReview}/>
          <Row title="Images" detail="Hero and section images are prepared with the draft" onPress={openReview}/>
          <Row title="Publishing" detail="Save a draft, schedule or publish after review" onPress={openReview}/>
        </CreationOptions>
        <ArticleCtaSummary value={cta} disabled={busy} edit={() => setCtaOpen(true)}/>
      </>}
      {step === 'idea' && review && <Card>
        <SectionTitle>Review your article idea</SectionTitle>
        <Note>{[value.contentFocuses[0], value.occasions[0]].filter(Boolean).join(' · ') || 'Content and sources are ready for review.'}</Note>
        <Note>Edit the title and what the article should cover before generating it.</Note>
        <Field label="Article title" value={review.title} maxLength={300} editable={!busy} onChangeText={title => setReview({ ...review, title })}/>
        <Field label="What should the article cover?" multiline value={review.description} maxLength={8000} editable={!busy} onChangeText={description => setReview({ ...review, description })}/>
        {stale && <>
          <Note>Update the title and coverage to use your latest inputs.</Note>
          <Action label="Regenerate article idea" disabled={busy} onPress={requestSuggestion}/>
        </>}
        <Action label="Choose a template" variant="primary" disabled={busy || stale || !review.title.trim() || !review.description.trim()} onPress={() => { Keyboard.dismiss(); setStep('template'); }}/>
      </Card>}
      {step === 'template' && <Card>
        <SectionTitle>Choose an article template</SectionTitle>
        <Result loading={catalog.loading} error={catalog.error} onRetry={catalog.refresh}/>
        {(catalog.data?.templates?.length ? catalog.data.templates : [defaultTemplate]).map(template => <Pressable key={template.id} accessibilityRole="radio"
          accessibilityLabel={template.name} accessibilityState={{ checked: templateId === template.id, disabled: busy }} disabled={busy}
          onPress={() => setTemplateId(template.id)} style={[ui.card, templateId === template.id && { borderColor: color.indigo, backgroundColor: tones.violet.surface }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={[ui.rowTitle, ui.grow]}>{template.name}</Text>
            {templateId === template.id && <Check accessible={false} size={18} color={color.indigo}/>}
          </View>
          <TemplatePreview template={template} products={productBusiness}/>
          <Note>{template.description}</Note>
        </Pressable>)}
        <ArticleCtaSummary value={cta} disabled={busy} edit={() => setCtaOpen(true)}/>
        <Action label="Generate article" variant="primary" busy={busy} disabled={stale} onPress={generate}/>
      </Card>}
      {step === 'draft' && written && <Card>
        <SectionTitle>Review your draft</SectionTitle>
        <Text style={ui.rowTitle}>{draftTitle}</Text>
        <Note>Review the formatted article before saving, scheduling, or publishing it.</Note>
        {written.imageWarning && <Note>{written.imageWarning}</Note>}
        {!busy && <ReportAiContent api={api} source="draft" excerpt={[draftTitle, written.article].join('\n\n')}/>}
      </Card>}
    </ScrollView>
    {step === 'sources' && <View style={[ui.sheetFooter, { flexDirection: 'column', flexWrap: 'nowrap' }]}>
      <Action label="Continue to options" variant="primary" disabled={busy} onPress={() => setStep('options')}/>
    </View>}
    {step === 'options' && <View style={[ui.sheetFooter, { flexDirection: 'column', flexWrap: 'nowrap' }]}>
      <Action label="Continue to review" variant="primary" disabled={busy} onPress={openReview}/>
      <Action label={review ? 'Regenerate idea with AI' : 'Generate idea with AI'} busy={busy} onPress={requestSuggestion}/>
    </View>}
    {step === 'draft' && <View style={ui.sheetFooter}>
      <Action label="Regenerate article text" disabled={busy} onPress={() => Alert.alert('Replace article text?', 'This will write new article text and images from your current idea.', [
        { text: 'Cancel', style: 'cancel' }, { text: 'Regenerate', onPress: () => void generate() },
      ])}/>
      <Action label="Preview article" variant="primary" flex busy={busy} onPress={() => void previewDraft()}/>
    </View>}
    {picker && <SourcePicker api={api} month={month} initial={value} initialUrl={url} done={(next, sourceUrl) => { setPicker(false); changeReferences(next); setUrl(sourceUrl); }} close={() => setPicker(false)}/>}
    {optionKind && <ContentOptionSheet api={api} request={request} month={month} kind={optionKind} close={() => setOptionKind(null)}
      saved={option => { changeReferences({ ...value, [optionKind === 'campaignType' ? 'contentFocuses' : 'occasions']: [option.name] }); lookup.refresh(); setOptionKind(null); }}/>} 
    {ctaOpen && <ArticleCtaSheet initial={cta} close={() => setCtaOpen(false)} apply={next => { setCta(next); setCtaOpen(false); }}/>}
  </KeyboardAvoidingView>;
}
