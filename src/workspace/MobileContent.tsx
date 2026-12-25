import * as Documents from 'expo-document-picker';
import * as Photos from 'expo-image-picker';
import { File } from 'expo-file-system';
import { VideoView, useVideoPlayer } from 'expo-video';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Ellipsis, Film, Image as Picture, ImagePlus, ListChecks, Music2, Package, Plus, SlidersHorizontal, Upload } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Action, Card, Choices, Field, Heading, IconButton, Note, Page, Result, SearchField, Segmented, Sheet, styles, useAction, useRemote } from './NativeUI';
import { assetUri, displayStatus, errorMessage, type MediaUpload, type NativeApi, type NativeFile } from './native-api';
import { topicKey } from './compose';
import { ReportSheet } from './ReportAiContent';
import { color, font, tones } from './theme';

type Asset = { id: string; url: string; kind: string; productType?: string; description?: string; category?: string; approved: boolean; createdAt: string; duration?: number };
type Job = { id: string; title: string; status: string; duration?: number; errorMessage?: string };
type MediaData = { assets: Asset[]; categories: string[]; jobs: Job[]; total: number; page: number; pages: number; asOf: string };
type MediaType = 'all' | 'photo' | 'video' | 'audio';
type Approval = 'all' | 'approved' | 'unapproved';
type Mode = 'image' | 'video';
export type ContentSection = 'media' | 'products';
export type ContentEntry = { section: ContentSection; mode?: Mode; mediaType?: MediaType };
export type ContentProps = { api: NativeApi; upload: MediaUpload; canEdit: boolean; active: boolean; entry?: ContentEntry; onConnections: () => void; productsAvailable: boolean };
const kinds: readonly { id: MediaType; label: string }[] = [{ id: 'all', label: 'All' }, { id: 'photo', label: 'Images' }, { id: 'video', label: 'Videos' }, { id: 'audio', label: 'Audio' }];
const approvals: readonly { id: Approval; label: string }[] = [{ id: 'all', label: 'Any approval' }, { id: 'approved', label: 'Approved' }, { id: 'unapproved', label: 'Unapproved' }];
const segments = [
  { id: 'products', label: 'Products', icon: <Package size={15} color={color.indigo}/> },
  { id: 'media', label: 'Library', icon: <Picture size={15} color={color.indigo}/> },
] as const;
const titleOf = (asset: Asset) => asset.productType || asset.description || asset.category || displayStatus(asset.kind);
const segmentOptions = (items: readonly string[]) => items.map(id => ({ id, label: id }));

export function MobileContent({ api, upload, canEdit, active, entry, onConnections, productsAvailable }: ContentProps) {
  const [section, setSection] = useState<ContentSection>(entry?.section ?? (productsAvailable ? 'products' : 'media'));
  const [mode, setMode] = useState<Mode>();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [preview, setPreview] = useState<Asset>();
  const [reporting, setReporting] = useState(false);
  const [reported, setReported] = useState<string>();
  const [type, setType] = useState<MediaType>(entry?.mediaType ?? 'all');
  const [approval, setApproval] = useState<Approval>('all');
  const [category, setCategory] = useState('');
  const [filters, setFilters] = useState(false);
  const [search, setSearch] = useState('');
  const [productQuery, setProductQuery] = useState({ search: '', page: 1 });
  const [page, setPage] = useState(1);
  const [ids, setIds] = useState<string[]>([]);
  const [allMatching, setAllMatching] = useState('');
  const [selecting, setSelecting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const action = useAction();

  useEffect(() => {
    if (!entry) return;
    setSection(entry.section === 'products' && !productsAvailable ? 'media' : entry.section);
    if (entry.mediaType) { setType(entry.mediaType); setPage(1); }
    if (entry.mode && canEdit) setMode(entry.mode);
  }, [entry, canEdit, productsAvailable]);
  const filter = { type, approval, category, search: search.trim() };
  const query = new URLSearchParams({ ...filter, page: String(page), limit: '24', sort: 'mediaType' }).toString();
  const showProducts = productsAvailable && section === 'products';
  const media = useRemote<MediaData>(api, !showProducts ? '/api/media/library?' + query : null);
  const running = media.data?.jobs.some(job => ['pending', 'processing', 'queued'].includes(job.status)) ?? false;
  const reloadMedia = media.refresh;
  useEffect(() => {
    if (!running || !active) return;
    const timer = setInterval(reloadMedia, 6500);
    return () => clearInterval(timer);
  }, [active, running, reloadMedia]);

  function clearSelection() { setIds([]); setAllMatching(''); setSelecting(false); }
  function changeFilter(change: () => void) { change(); setPage(1); clearSelection(); }
  function toggle(id: string) { setIds(prior => prior.includes(id) ? prior.filter(item => item !== id) : [...prior, id]); }
  function mutate(operation: 'approve' | 'unapprove' | 'delete') {
    return action.run(async () => {
      const selection = preview ? { mode: 'ids', ids: [preview.id] }
        : allMatching ? { mode: 'filtered', filter, asOf: allMatching, excludeIds: [] } : { mode: 'ids', ids };
      await api({ path: '/api/media/bulk', method: 'POST', body: { action: operation, selection } });
      clearSelection(); setDeleteOpen(false); setPreview(undefined); media.refresh();
    });
  }

  const totalPicked = allMatching ? media.data?.total ?? 0 : ids.length;
  const selectionLabel = preview ? titleOf(preview) : allMatching ? 'all ' + totalPicked + ' matching assets' : totalPicked + ' selected assets';

  return <>
    <Page title="Content" compact>
      <View style={content.toolbar}>
        <View style={styles.grow}>{showProducts
          ? <SearchField label="Search products" compact value={productQuery.search} onChangeText={value => setProductQuery({ search: value, page: 1 })} maxLength={150}/>
          : <SearchField label="Search media" compact accessibilityHint="Search by filename, tag or collection" value={search} onChangeText={value => changeFilter(() => setSearch(value))} maxLength={150}/>}
        </View>
        {!showProducts && <>
          <IconButton label="Media filters" selected={approval !== 'all' || !!category} tone={approval !== 'all' || category ? 'violet' : undefined} onPress={() => setFilters(true)}><SlidersHorizontal size={19} color={color.indigo}/></IconButton>
          {canEdit && <IconButton label="Upload media" chrome onPress={() => setUploadOpen(true)}><Upload size={19} color={color.white}/></IconButton>}
        </>}
      </View>
      {(productsAvailable || canEdit) && <View style={content.toolbar}>
        <View style={styles.grow}>{productsAvailable && <Segmented compact options={segments} value={section} onChange={setSection}/>}</View>
        {canEdit && !showProducts && <>
          <IconButton label="Generate image" tone="violet" onPress={() => setMode('image')}><ImagePlus size={20} color={color.indigo}/></IconButton>
          <IconButton label="Generate video" tone="rose" onPress={() => setMode('video')}><Film size={20} color={color.indigo}/></IconButton>
        </>}
      </View>}
      {productsAvailable && <ProductCatalog api={api} canEdit={canEdit} active={active && showProducts} visible={showProducts} onConnections={onConnections}
        search={productQuery.search} page={productQuery.page} onPage={page => setProductQuery(current => ({ ...current, page }))}/>}
      {!showProducts && <>
        <View style={content.toolbar}>
          <View style={styles.grow}><Choices compact options={kinds} value={type} onChange={value => changeFilter(() => setType(value))}/></View>
          {canEdit && !!media.data?.assets.length && <IconButton label={selecting ? 'Clear selection' : 'Select media'} tone={selecting ? 'violet' : undefined}
            selected={selecting} onPress={() => selecting ? clearSelection() : setSelecting(true)}><ListChecks size={20} color={color.indigo}/></IconButton>}
        </View>
        <Result loading={media.loading} error={media.error || action.error} onRetry={media.refresh}/>
        {media.data?.jobs.filter(job => job.status !== 'failed').map(job => <Card key={job.id}><Text style={styles.rowTitle}>{job.title || 'Video generation'}</Text><Note>{displayStatus(job.status)}{job.duration ? ' · ' + job.duration + ' sec' : ''}</Note></Card>)}
        {media.data?.jobs.find(job => job.status === 'failed') && <Note>One or more recent video jobs failed. Open Generate video to try again.</Note>}
        {selecting && !allMatching && canEdit && !!media.data?.assets.length && <View style={styles.wrap}>
          <Action label="Select visible" onPress={() => setIds(prior => [...new Set([...prior, ...media.data!.assets.map(asset => asset.id)])])}/>
          {media.data.total > media.data.assets.length && <Action label={'Select all ' + media.data.total + ' matching'} onPress={() => { setAllMatching(media.data!.asOf); setIds([]); }}/>}
        </View>}
        {totalPicked > 0 && <Card><Note>{totalPicked} {allMatching ? 'matching assets' : 'selected assets'}</Note><View style={styles.wrap}>
          <Action label="Approve" disabled={action.busy} onPress={() => void mutate('approve')}/>
          <Action label="Unapprove" disabled={action.busy} onPress={() => void mutate('unapprove')}/>
          <Action label="Delete" variant="danger" disabled={action.busy} onPress={() => setDeleteOpen(true)}/>
        </View></Card>}
        {media.data?.assets.length === 0 && <Card><Heading>{search.trim() || type !== 'all' || category || approval !== 'all' ? 'No matching media' : 'Your media library is empty'}</Heading>
          {canEdit && !search.trim() && type === 'all' && !category && approval === 'all' && <Action label="Upload media" variant="primary" onPress={() => setUploadOpen(true)}/>}
        </Card>}
        <View style={content.grid}>{media.data?.assets.map(asset => {
          const selected = !!allMatching || ids.includes(asset.id);
          const Icon = asset.kind === 'video' ? Film : asset.kind === 'audio' ? Music2 : Picture;
          const palette = asset.kind === 'video' ? tones.rose : asset.kind === 'audio' ? tones.sun : tones.violet;
          return <Pressable accessibilityRole="button" accessibilityLabel={titleOf(asset)} accessibilityState={selecting ? { selected } : undefined}
            key={asset.id} onPress={() => selecting ? !allMatching && toggle(asset.id) : setPreview(asset)} style={[content.tile, selected && content.selected]}>
            {asset.kind === 'photo' && assetUri(asset.url) ? <Image source={{ uri: assetUri(asset.url) }} resizeMode="cover" fadeDuration={0} style={content.thumb}/> : <View style={[content.thumb, content.placeholder, { backgroundColor: palette.surface }]}><Icon color={palette.ink} size={30}/></View>}
            <View style={content.tileCopy}><Text numberOfLines={2} style={content.cardTitle}>{titleOf(asset)}</Text>
              <Text style={content.cardMeta}>{asset.kind === 'photo' ? 'Image' : displayStatus(asset.kind)}{asset.duration ? ' · ' + asset.duration + ' sec' : ''}</Text>
              <Text style={[content.badge, asset.approved && content.approved]}>{asset.approved ? 'Approved' : 'Unapproved'}</Text>
            </View>
          </Pressable>;
        })}</View>
        {media.data && media.data.pages > 1 && <Pagination page={media.data.page} pages={media.data.pages} onPage={setPage}/>}
      </>}
    </Page>
    {filters && <Sheet title="Media filters" tone="sun" onClose={() => setFilters(false)} footer={<Action label="Done" variant="primary" flex onPress={() => setFilters(false)}/>}>
      <Heading>Media type</Heading><Choices options={kinds} value={type} onChange={value => changeFilter(() => setType(value))}/>
      <Heading>Approval</Heading><Choices options={approvals} value={approval} onChange={value => changeFilter(() => setApproval(value))}/>
      <Heading>Category</Heading><Choices options={[{ id: '', label: 'All categories' }, ...(media.data?.categories ?? []).map(id => ({ id, label: displayStatus(id) }))]} value={category} onChange={value => changeFilter(() => setCategory(value))}/>
    </Sheet>}
    {preview && !deleteOpen && !reporting && <Sheet title="Media preview" onClose={() => setPreview(undefined)} busy={action.busy}>
      <Preview asset={preview}/><Heading>{titleOf(preview)}</Heading><Note>{preview.approved ? 'Approved' : 'Unapproved'}</Note><Result error={action.error} loading={action.busy}/>
      {reported === preview.id ? <Note>Report sent.</Note> : <Action label="Report AI-generated media" onPress={() => setReporting(true)}/>}
      {canEdit && <View style={styles.wrap}><Action label={preview.approved ? 'Unapprove' : 'Approve'} variant="primary" disabled={action.busy} onPress={() => void mutate(preview.approved ? 'unapprove' : 'approve')}/>
        <Action label="Delete asset" variant="danger" disabled={action.busy} onPress={() => setDeleteOpen(true)}/></View>}
    </Sheet>}
    {preview && reporting && <ReportSheet api={api} source="media" excerpt={`${titleOf(preview)}\nMedia reference ${preview.id}`}
      onClose={() => setReporting(false)} onSent={() => { setReported(preview.id); setReporting(false); }}/>}
    {deleteOpen && <Sheet title="Delete media" onClose={() => setDeleteOpen(false)} busy={action.busy}
      footer={<><Action label="Cancel" flex disabled={action.busy} onPress={() => setDeleteOpen(false)}/><Action label="Delete" flex variant="danger" disabled={action.busy} onPress={() => void mutate('delete')}/></>}>
      <Note>Delete {selectionLabel} from the Media Library?</Note><Result loading={action.busy} error={action.error}/>
    </Sheet>}
    {uploadOpen && <UploadSheet upload={upload} onDone={() => { media.refresh(); }} onClose={() => setUploadOpen(false)}/>}
    {mode && <Generator api={api} mode={mode} onMode={setMode} onClose={() => setMode(undefined)} onSuccess={() => { setSection('media'); media.refresh(); setMode(undefined); }}/>}
  </>;
}

function VideoPreview({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri);
  return <VideoView player={player} style={content.preview} nativeControls fullscreenOptions={{ enable: true }}/>;
}
function AudioPreview({ uri }: { uri: string }) {
  const player = useAudioPlayer(uri);
  const playerStatus = useAudioPlayerStatus(player);
  return <Action label={playerStatus.playing ? 'Pause audio' : 'Play audio'} onPress={() => playerStatus.playing ? player.pause() : player.play()}/>;
}
function Preview({ asset }: { asset: Asset }) {
  const uri = assetUri(asset.url);
  if (!uri) return <Note>Preview unavailable.</Note>;
  if (asset.kind === 'video') return <VideoPreview uri={uri}/>;
  if (asset.kind === 'audio') return <AudioPreview uri={uri}/>;
  return <Image source={{ uri }} accessibilityLabel={titleOf(asset)} resizeMode="contain" style={content.preview}/>;
}

const mimeByExtension: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm',
  mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', flac: 'audio/flac',
};
const supportedMime = new Set([...Object.values(mimeByExtension), 'audio/mp3', 'audio/x-wav', 'audio/x-m4a', 'audio/webm', 'audio/x-flac']);

export function deviceFile(uri: string, name: string, mimeType?: string | null, size?: number) {
  const type = mimeType && supportedMime.has(mimeType) ? mimeType : mimeByExtension[name.split('.').at(-1)?.toLowerCase() || ''] || mimeType || '';
  const bytes = size || new File(uri).size;
  return { uri, name, type, size: bytes };
}
function validateUpload(file: NativeFile) {
  if (!supportedMime.has(file.type)) return 'This file format is unsupported.';
  if (!file.size) return 'This file is empty.';
  const max = file.type.startsWith('video/') ? 200 : 20;
  if (file.size > max * 1024 * 1024) return 'This file exceeds the ' + max + ' MB limit.';
  return '';
}
type Transfer = { id: string; file: NativeFile; state: 'ready' | 'uploading' | 'failed' | 'uploaded'; error?: string; progress?: number; invalid?: boolean };

function UploadSheet({ upload, onDone, onClose }: { upload: MediaUpload; onDone: () => void; onClose: () => void }) {
  const [items, setItems] = useState<Transfer[]>([]);
  const [people, setPeople] = useState(false);
  const [audio, setAudio] = useState('music');
  const picker = useAction();
  const run = useAction();
  function add(files: NativeFile[]) {
    const additions = files.map(file => {
      const error = validateUpload(file);
      return { id: topicKey(), file, state: error ? 'failed' as const : 'ready' as const, error, invalid: !!error };
    });
    setItems(prior => [...prior, ...additions.filter(item => !prior.some(row => row.file.uri === item.file.uri))]);
  }
  function pick(source: 'photos' | 'files') {
    void picker.run(async () => {
      if (source === 'photos') {
        const result = await Photos.launchImageLibraryAsync({ mediaTypes: ['images', 'videos'], allowsMultipleSelection: true, quality: 1,
          preferredAssetRepresentationMode: Photos.UIImagePickerPreferredAssetRepresentationMode.Compatible });
        if (!result.canceled) add(result.assets.map((asset, index) => deviceFile(asset.uri, asset.fileName || ('Media ' + (index + 1) + (asset.type === 'video' ? '.mov' : '.jpg')), asset.mimeType, asset.fileSize)));
      } else {
        const result = await Documents.getDocumentAsync({ multiple: true, type: ['image/*', 'video/*', 'audio/*'], copyToCacheDirectory: true });
        if (!result.canceled) add(result.assets.map(asset => deviceFile(asset.uri, asset.name, asset.mimeType, asset.size)));
      }
    });
  }
  function submit(rows: Transfer[]) {
    void run.run(async () => {
      let succeeded = false;
      for (const row of rows) {
        const update = (patch: Partial<Transfer>) => setItems(current => current.map(item => item.id === row.id ? { ...item, ...patch } : item));
        update({ state: 'uploading', progress: 0, error: undefined });
        try {
          await upload(row.file, { uploadId: row.id, hasPeople: String(people), audioCategory: audio }, fraction => update({ progress: Math.floor(fraction * 100) }));
          succeeded = true; update({ state: 'uploaded', progress: 100 });
        } catch (error) { update({ state: 'failed', error: errorMessage(error) }); }
      }
      if (succeeded) onDone();
    });
  }
  const ready = items.filter(item => item.state === 'ready');
  const busy = picker.busy || run.busy;
  return <Sheet title="Upload media" tone="sage" busy={busy} onClose={onClose} footer={<>
    <Action label={items.some(item => item.state === 'uploaded') ? 'Done' : 'Cancel'} flex disabled={busy} onPress={onClose}/>
    <Action label={ready.length ? 'Upload ' + ready.length + ' ' + (ready.length === 1 ? 'file' : 'files') : 'Upload files'} flex variant="primary" disabled={busy || !ready.length} onPress={() => submit(ready)}/>
  </>}>
    <Note>Images and audio up to 20 MB. Videos up to 200 MB.</Note>
    <Action label="Photo library" icon={<Picture size={17} color={color.ink}/>} disabled={busy} onPress={() => pick('photos')}/>
    <Action label="Browse files" icon={<Upload size={17} color={color.ink}/>} disabled={busy} onPress={() => pick('files')}/>
    <Result error={picker.error} loading={picker.busy}/>
    {items.map(item => <Card key={item.id}><Text style={styles.rowTitle}>{item.file.name}</Text>
      <Note>{item.file.type || 'Unknown type'} · {(item.file.size / 1048576).toFixed(1)} MB</Note>
      <Note error={!!item.error}>{item.error || (item.state === 'ready' ? 'Ready to upload' : item.state === 'uploading' ? (item.progress ? 'Uploading ' + item.progress + '%' : 'Preparing upload') : 'Uploaded')}</Note>
      {!busy && item.state !== 'uploaded' && <View style={styles.wrap}>
        <Action label="Remove" onPress={() => setItems(prior => prior.filter(row => row.id !== item.id))}/>
        {item.state === 'failed' && !item.invalid && <Action label="Retry upload" variant="primary" onPress={() => submit([item])}/>}
      </View>}
    </Card>)}
    <View style={styles.wrap}><Text style={[styles.label, styles.grow]}>These files contain identifiable people</Text><Switch accessibilityLabel="Files contain identifiable people" disabled={busy} value={people} onValueChange={setPeople}/></View>
    {items.some(item => item.file.type.startsWith('audio/')) && <><Heading>Audio category</Heading><Choices options={[{ id: 'music', label: 'Music' }, { id: 'voice', label: 'Voice' }, { id: 'ambience', label: 'Ambience' }]} value={audio} onChange={value => { if (!busy) setAudio(value); }}/></>}
  </Sheet>;
}

type Product = { id: string; title: string; description?: string; priceMin?: string; priceMax?: string; imageUrl?: string; images?: unknown[]; collections?: string[]; tags?: string[]; currency?: string; inventoryQty?: number | null; source: string; status: string; vendor?: string; productType?: string; url?: string; variants?: { sku?: string }[] };
type ProductPage = { products: Product[]; total: number; page: number; limit: number };
type GenerationOptions = { image: { provider: string; model: string; quality?: string; ready: boolean; promptLimit: number; maxReferences: number }; video: { provider: string; model: string; ready: boolean; promptLimit: number; durations: number[]; aspects: string[]; needsReference: boolean } };

function Generator({ api, mode, onMode, onClose, onSuccess }: { api: NativeApi; mode: Mode; onMode: (mode: Mode) => void; onClose: () => void; onSuccess: () => void }) {
  const options = useRemote<GenerationOptions>(api, '/api/media/generation-options');
  const action = useAction();
  const [prompt, setPrompt] = useState('');
  const [aspect, setAspect] = useState('');
  const [duration, setDuration] = useState('');
  const [products, setProducts] = useState<string[]>([]);
  const [references, setReferences] = useState<string[]>([]);
  const [source, setSource] = useState<'products' | 'images'>();
  const [search, setSearch] = useState('');
  const productList = useRemote<ProductPage>(api, source === 'products' ? '/api/shopify/products?limit=24&q=' + encodeURIComponent(search) : null);
  const refList = useRemote<MediaData>(api, source === 'images' ? '/api/media/library?limit=24&type=photo&search=' + encodeURIComponent(search) : null);
  const loaded = options.data;
  const aspects = mode === 'image' ? ['1:1', '4:5', '9:16', '16:9'] : loaded?.video.aspects ?? [];
  const selectedAspect = aspects.includes(aspect) ? aspect : aspects[0];
  const durations = loaded?.video.durations.map(String) ?? [];
  const selectedDuration = durations.includes(duration) ? duration : durations[0];
  const config = loaded?.[mode];
  const imageMax = loaded?.image.maxReferences ?? 0;
  const needsImage = mode === 'video' && loaded?.video.needsReference;
  const disabled = !config?.ready || !selectedAspect || prompt.trim().length < 10 || (needsImage && !references.length) || action.busy;

  function generate() {
    void action.run(async () => {
      if (disabled || !config) return;
      const expectedChoice = { provider: config.provider, model: config.model };
      await api(mode === 'image'
        ? { path: '/api/media/generate-image', method: 'POST', body: { prompt: prompt.trim(), aspectRatio: selectedAspect, referenceIds: references.slice(0, imageMax), productIds: products, expectedChoice: { ...expectedChoice, quality: loaded?.image.quality } } }
        : { path: '/api/video-generator/generate', method: 'POST', body: { prompt: prompt.trim(), style: 'cinematic', platform: 'facebook', aspectRatio: selectedAspect, duration: Number(selectedDuration), referenceAssetId: references[0], expectedChoice } });
      onSuccess();
    });
  }
  function pick(id: string) {
    const max = source === 'products' ? Math.min(3, imageMax - references.length) : mode === 'video' ? 1 : imageMax - products.length;
    const setter = source === 'products' ? setProducts : setReferences;
    setter(prior => prior.includes(id) ? prior.filter(value => value !== id) : max === 1 ? [id] : prior.length >= max ? prior : [...prior, id]);
  }
  if (source) return <Sheet title={source === 'products' ? 'Choose products' : mode === 'video' ? 'Choose first frame' : 'Choose reference images'} onClose={() => setSource(undefined)}
    footer={<Action label="Done" variant="primary" flex onPress={() => setSource(undefined)}/>}>
    <SearchField compact label={source === 'products' ? 'Search products' : 'Search images'} value={search} onChangeText={setSearch} maxLength={150}/>
    <Result loading={productList.loading || refList.loading} error={productList.error || refList.error} onRetry={source === 'products' ? productList.refresh : refList.refresh}/>
    <View style={content.grid}>{(source === 'products'
      ? (productList.data?.products ?? []).map(product => ({ id: product.id, name: product.title, image: product.imageUrl }))
      : (refList.data?.assets ?? []).map(asset => ({ id: asset.id, name: titleOf(asset), image: asset.url }))).map(item => {
      const selected = (source === 'products' ? products : references).includes(item.id);
      return <Pressable key={item.id} accessibilityRole="button" accessibilityState={{ selected }} style={[content.tile, selected && content.selected]} onPress={() => pick(item.id)}>
        {assetUri(item.image) && <Image source={{ uri: assetUri(item.image) }} style={content.thumb}/>}
        <View style={content.tileCopy}><Text style={styles.rowTitle} numberOfLines={2}>{item.name}</Text>{selected && <Note>Selected</Note>}</View>
      </Pressable>;
    })}</View>
  </Sheet>;
  return <Sheet title={mode === 'image' ? 'Generate image' : 'Generate video'} tone={mode === 'image' ? 'violet' : 'rose'} onClose={onClose} busy={action.busy} footer={<Action label={action.busy ? 'Working…' : mode === 'image' ? 'Generate image' : 'Generate video'} flex variant="primary" disabled={disabled} onPress={generate}/>}>
    <Segmented options={[{ id: 'image', label: 'Image' }, { id: 'video', label: 'Video' }]} value={mode} onChange={value => { if (!action.busy) { onMode(value); setReferences([]); setProducts([]); } }}/>
    <Note>Generated assets are saved to Media Library.</Note>
    <Result loading={options.loading || action.busy} error={options.error || action.error} onRetry={options.error ? options.refresh : undefined}/>
    {config && !config.ready && <Note>The configured generator is unavailable for this business.</Note>}
    {mode === 'image' && imageMax > 0 && <Action label={'Products · ' + products.length + ' selected'} onPress={() => { setSearch(''); setSource('products'); }} disabled={action.busy}/>}
    {(mode === 'video' || imageMax > 0) && <Action label={(mode === 'video' ? 'First frame' : 'Reference images') + ' · ' + references.length + ' selected'} onPress={() => { setSearch(''); setSource('images'); }} disabled={action.busy}/>}
    <Field label={mode === 'image' ? 'Image prompt' : 'Video prompt'} value={prompt} onChangeText={setPrompt} multiline maxLength={config?.promptLimit || 8000} editable={!action.busy}/>
    <Heading>Aspect ratio</Heading><Choices options={segmentOptions(aspects)} value={selectedAspect ?? ''} onChange={setAspect}/>
    {mode === 'video' && <><Heading>Duration</Heading><Choices options={durations.map(id => ({ id, label: id + ' seconds' }))} value={selectedDuration ?? ''} onChange={setDuration}/></>}
  </Sheet>;
}

function Pagination({ page, pages, onPage }: { page: number; pages: number; onPage: (value: number) => void }) {
  return <View style={styles.wrap}><Action label="Previous" disabled={page <= 1} onPress={() => onPage(page - 1)}/>
    <Note>{page} of {pages}</Note><Action label="Next" disabled={page >= pages} onPress={() => onPage(page + 1)}/></View>;
}

type ProductFields = { name: string; description: string; status: string; price: string; compareAtPrice: string; images: string; category: string; vendor: string; sku: string; tags: string; collections: string; url: string };
type Imported = { title?: string; description?: string; price?: number; priceMax?: number; vendor?: string; sku?: string; productType?: string; tags?: string[]; images?: string[]; url?: string };
const fieldDefaults: ProductFields = { name: '', description: '', status: 'active', price: '', compareAtPrice: '', images: '', category: '', vendor: '', sku: '', tags: '', collections: '', url: '' };
const strings = (text: string) => text.split(/[\n,]+/).map(part => part.trim()).filter(Boolean);
function ProductCatalog({ api, canEdit, active, visible, onConnections, search, page, onPage }: {
  api: NativeApi; canEdit: boolean; active: boolean; visible: boolean; onConnections: () => void;
  search: string; page: number; onPage: (page: number) => void;
}) {
  const [collection, setCollection] = useState('');
  const [inStock, setInStock] = useState(false);
  const [more, setMore] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [editing, setEditing] = useState<Product | 'new'>();
  const action = useAction();
  const [notice, setNotice] = useState('');
  const path = '/api/shopify/products?' + new URLSearchParams({ limit: '24', page: String(page), q: search.trim(),
    ...(collection ? { collection } : {}), ...(inStock ? { availableForEmail: '1', status: 'active' } : {}) });
  const catalog = useRemote<ProductPage>(api, active ? path : null);
  const synced = useRemote<{ connections: { id: string }[] }>(api, active ? '/api/connections/list?providers=SHOPIFY' : null);
  const collections = useRemote<{ collections?: string[]; shopifyCollections?: string[] }>(api, active && more ? '/api/shopify/collections' : null);
  const shopify = !!synced.data?.connections.length;
  function sync(kind: 'products' | 'customers') {
    void action.run(async () => {
      const result = await api<{ synced?: number; total?: number }>({ path: '/api/shopify/' + kind, method: 'POST' });
      catalog.refresh();
      setNotice(kind === 'products' ? (result.synced ?? result.total ?? 0) + ' products synced' : (result.total ?? 0) + ' customers processed');
    });
  }
  if (!visible) return null;
  return <>
    <View style={content.toolbar}>
      <View style={[styles.wrap, styles.grow]}>
        <Action label={collection || 'Collections'} compact icon={<SlidersHorizontal size={15} color={color.indigo}/>} onPress={() => setMore(true)}/>
        <Action label={inStock ? 'In stock ✓' : 'In stock'} compact tone={inStock ? 'violet' : undefined} onPress={() => { setInStock(value => !value); onPage(1); }}/>
      </View>
      {canEdit && <>
        <IconButton label="Add product" chrome onPress={() => setEditing('new')}><Plus size={21} color={color.white}/></IconButton>
        <IconButton label="Product actions" onPress={() => setActionsOpen(true)}><Ellipsis size={20} color={color.indigo}/></IconButton>
      </>}
    </View>
    {!actionsOpen && notice && <Note>{notice}</Note>}
    <Result loading={catalog.loading} error={catalog.error} onRetry={catalog.refresh}/>
    {catalog.data?.products.length === 0 && <Card><Note>No products match this search.</Note></Card>}
    <View style={content.grid}>{catalog.data?.products.map(product => <Pressable accessibilityRole="button" key={product.id} onPress={() => setEditing(product)} style={content.tile}>
      {assetUri(product.imageUrl) ? <Image source={{ uri: assetUri(product.imageUrl) }} resizeMode="cover" fadeDuration={0} style={content.thumb}/> : <View style={[content.thumb, content.placeholder]}><Picture size={27} color={color.indigo}/></View>}
      <View style={content.tileCopy}><Text numberOfLines={2} style={content.cardTitle}>{product.title}</Text><Text style={content.cardMeta}>{displayStatus(product.source)} · {displayStatus(product.status)}</Text>
        <Text style={content.cardMeta}>{money(product.priceMin, product.currency)}</Text>{product.inventoryQty != null && <Text style={[content.badge, product.inventoryQty > 0 && content.approved]}>{product.inventoryQty > 0 ? 'In stock' : 'Out of stock'}</Text>}</View>
    </Pressable>)}</View>
    {catalog.data && catalog.data.total > catalog.data.limit && <Pagination page={catalog.data.page} pages={Math.ceil(catalog.data.total / catalog.data.limit)} onPage={onPage}/>}
    {more && <Sheet title="Product collections" tone="sun" onClose={() => setMore(false)} footer={<Action label="Done" variant="primary" flex onPress={() => setMore(false)}/>}>
      <Result loading={collections.loading} error={collections.error} onRetry={collections.refresh}/>
      <Choices options={[{ id: '', label: 'All collections' }, ...segmentOptions(collections.data?.collections ?? collections.data?.shopifyCollections ?? [])]} value={collection} onChange={value => { setCollection(value); onPage(1); setMore(false); }}/>
    </Sheet>}
    {actionsOpen && <Sheet title="Product actions" onClose={() => setActionsOpen(false)} busy={action.busy}>
      {shopify ? <>
        <Action label="Sync products" disabled={action.busy} onPress={() => sync('products')}/>
        <Action label="Sync customers" disabled={action.busy} onPress={() => sync('customers')}/>
      </> : synced.data && <Action label="Connect Shopify" onPress={() => { setActionsOpen(false); onConnections(); }}/>}
      <Result loading={synced.loading || action.busy} error={synced.error || action.error} onRetry={synced.error ? synced.refresh : undefined}/>
      {notice && <Note>{notice}</Note>}
    </Sheet>}
    {editing && <ProductEditor product={editing === 'new' ? undefined : editing} canEdit={canEdit} api={api} currency={catalog.data?.products.find(product => product.currency)?.currency} close={() => setEditing(undefined)} saved={() => { catalog.refresh(); setEditing(undefined); }}/>}
  </>;
}
function money(price?: string, currency?: string) {
  if (price == null || !Number.isFinite(Number(price))) return 'Price unavailable';
  if (!currency) return Number(price).toFixed(2);
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(Number(price)); } catch { return Number(price).toFixed(2) + ' ' + currency; }
}
function ProductEditor({ product, currency, canEdit, api, close, saved }: { product?: Product; currency?: string; canEdit: boolean; api: NativeApi; close: () => void; saved: () => void }) {
  const [mode, setMode] = useState<'single' | 'multiple'>('single');
  const [form, setForm] = useState<ProductFields>(() => product ? {
    name: product.title, description: product.description || '', status: product.status, price: product.priceMin || '', compareAtPrice: product.priceMax || '',
    images: (product.images ?? []).map(value => typeof value === 'string' ? value : (value as { src?: string })?.src).filter(Boolean).join('\n') || product.imageUrl || '',
    category: product.productType || '', sku: product.variants?.[0]?.sku || '', vendor: product.vendor || '', tags: product.tags?.join(', ') || '', collections: product.collections?.join(', ') || '', url: product.url || '',
  } : fieldDefaults);
  const [details, setDetails] = useState(false);
  const [importUrl, setImportUrl] = useState('');
  const action = useAction();
  const editable = canEdit && (!product || product.source === 'manual');
  const update = (key: keyof ProductFields, value: string) => setForm(prior => ({ ...prior, [key]: value }));
  function fetchProduct() {
    void action.run(async () => {
      const result = await api<Imported>({ path: '/api/products/fetch-url', method: 'POST', body: { url: importUrl.trim() } });
      setForm(prior => ({ ...prior, name: result.title || prior.name, description: result.description || prior.description, price: result.price == null ? prior.price : String(result.price),
        compareAtPrice: result.priceMax == null ? prior.compareAtPrice : String(result.priceMax), category: result.productType || prior.category, vendor: result.vendor || prior.vendor, sku: result.sku || prior.sku,
        images: result.images?.join('\n') || prior.images, tags: result.tags?.join(', ') || prior.tags, url: result.url || importUrl.trim() }));
    });
  }
  function save() {
    void action.run(async () => {
      const price = Number(form.price);
      const compareAtPrice = form.compareAtPrice.trim() ? Number(form.compareAtPrice) : null;
      if (price < 0 || !Number.isFinite(price) || (compareAtPrice !== null && (compareAtPrice < 0 || !Number.isFinite(compareAtPrice)))) throw Error('Enter valid, nonnegative prices.');
      const images = strings(form.images);
      await api({ path: '/api/products', method: product ? 'PUT' : 'POST', body: { ...form, name: form.name.trim(), price, compareAtPrice, image: images[0] || '', images,
        tags: strings(form.tags), collections: strings(form.collections), currency: product?.currency || currency, ...(product ? { id: product.id } : {}) } });
      saved();
    });
  }
  const controls: readonly { id: keyof ProductFields; label: string }[] = [{ id: 'category', label: 'Product type' }, { id: 'vendor', label: 'Vendor' }, { id: 'sku', label: 'SKU' }, { id: 'tags', label: 'Tags' }, { id: 'collections', label: 'Collections' }, { id: 'url', label: 'Product URL' }];
  const primaryImage = assetUri(strings(form.images)[0] || product?.imageUrl);
  const modes = [{ id: 'single', label: 'Single product' }, { id: 'multiple', label: 'Multiple products' }] as const;
  if (!product && mode === 'multiple') return <ProductBatch api={api} currency={currency} close={close} saved={saved}
    tabs={<Segmented options={modes} value={mode} onChange={setMode}/>}/>;
  return <Sheet onClose={close} title={product ? editable ? 'Edit product' : 'Product details' : 'Add product'} tone="sage" busy={action.busy}
    footer={editable ? <><Action label="Cancel" flex onPress={close} disabled={action.busy}/><Action label="Save product" variant="primary" flex onPress={save} disabled={action.busy || !form.name.trim()}/></> : <Action label="Done" flex variant="primary" onPress={close}/>}>
    {!product && <><Segmented options={modes} value={mode} onChange={value => { if (!action.busy) setMode(value); }}/>
      <Card tone="sage"><Field label="Import from URL" value={importUrl} onChangeText={setImportUrl} keyboardType="url" autoCapitalize="none"/><Action label="Fetch product" tone="violet" onPress={fetchProduct} disabled={action.busy || !/^https?:\/\//i.test(importUrl.trim())}/></Card></>}
    {primaryImage && <Image source={{ uri: primaryImage }} resizeMode="contain" fadeDuration={0} accessibilityLabel="Product photo" style={content.productPreview}/>}
    {!editable && <Note>{displayStatus(product?.source || 'catalog')} · {displayStatus(form.status)}</Note>}
    <Field label="Product title" value={form.name} onChangeText={value => update('name', value)} editable={editable && !action.busy}/>
    <Field label="Description" value={form.description} onChangeText={value => update('description', value)} multiline editable={editable && !action.busy}/>
    {editable && <Choices options={[{ id: 'active', label: 'Active' }, { id: 'draft', label: 'Draft' }, { id: 'archived', label: 'Archived' }]} value={form.status} onChange={value => update('status', value)}/>}
    <View style={styles.wrap}><View style={styles.grow}><Field label={'Price' + (currency ? ' (' + currency + ')' : '')} value={form.price} keyboardType="decimal-pad" editable={editable && !action.busy} onChangeText={value => update('price', value)}/></View>
      <View style={styles.grow}><Field label="Compare-at price" value={form.compareAtPrice} keyboardType="decimal-pad" editable={editable && !action.busy} onChangeText={value => update('compareAtPrice', value)}/></View></View>
    <Field label="Image URLs" value={form.images} multiline editable={editable && !action.busy} autoCapitalize="none" onChangeText={value => update('images', value)}/>
    <Action label={details ? 'Hide organization details' : 'Organization & collections'} onPress={() => setDetails(!details)}/>
    {details && controls.map(field => <Field key={field.id} label={field.label} value={form[field.id]} editable={editable && !action.busy} onChangeText={value => update(field.id, value)}/>)}
    <Result loading={action.busy} error={action.error}/>
  </Sheet>;
}

type BatchRow = { url: string; product?: Imported; saved?: boolean; error?: string };
function ProductBatch({ api, currency, close, saved, tabs }: { api: NativeApi; currency?: string; close: () => void; saved: () => void; tabs: React.ReactNode }) {
  const [links, setLinks] = useState('');
  const [rows, setRows] = useState<BatchRow[]>([]);
  const action = useAction();
  const ready = rows.filter(row => row.product?.title && !row.saved);
  function fetchRows() {
    void action.run(async () => {
      const urls = [...new Set(links.split(/\r?\n/).map(value => value.trim()).filter(Boolean))];
      if (!urls.length || urls.length > 20 || urls.some(url => !/^https?:\/\//i.test(url))) throw Error('Enter one to 20 product URLs, one per line.');
      const result: BatchRow[] = [];
      for (const url of urls) {
        const previous = rows.find(row => row.url === url && row.saved);
        if (previous) { result.push(previous); continue; }
        try {
          const product = await api<Imported>({ path: '/api/products/fetch-url', method: 'POST', body: { url } });
          result.push(product.title ? { url, product } : { url, error: 'No product title was found.' });
        } catch (error) { result.push({ url, error: errorMessage(error) }); }
      }
      setRows(result);
    });
  }
  function saveRows() {
    void action.run(async () => {
      const next = [...rows];
      for (const row of ready) {
        try {
          const product = row.product!;
          await api({ path: '/api/products', method: 'POST', body: { name: product.title?.trim(), description: product.description,
            price: product.price || 0, compareAtPrice: product.priceMax, category: product.productType, vendor: product.vendor, sku: product.sku,
            tags: product.tags, images: product.images, image: product.images?.[0], url: product.url || row.url, status: 'active', currency } });
          next[next.indexOf(row)] = { ...row, saved: true, error: undefined };
        } catch (error) { next[next.indexOf(row)] = { ...row, error: errorMessage(error) }; }
        setRows([...next]);
      }
      if (next.length && next.every(row => row.saved)) saved();
    });
  }
  return <Sheet title="Add products" tone="sage" onClose={() => rows.some(row => row.saved) ? saved() : close()} busy={action.busy}
    footer={<Action label={'Save ' + ready.length + ' products'} variant="primary" flex onPress={saveRows} disabled={action.busy || !ready.length}/>}>
    {!action.busy && !rows.some(row => row.saved) && tabs}
    <Field label="Product URLs" value={links} onChangeText={setLinks} autoCapitalize="none" multiline editable={!action.busy}/>
    <Action label="Fetch products" disabled={!links.trim() || action.busy} onPress={fetchRows}/>
    <Result loading={action.busy} error={action.error}/>
    {rows.map(row => <Card key={row.url}><Text style={styles.rowTitle}>{row.product?.title || row.url}</Text>
      <Note error={!!row.error}>{row.error || (row.saved ? 'Saved' : 'Ready to save')}</Note>
      {row.product?.price != null && <Note>{money(String(row.product.price), currency)}</Note>}
      {!row.saved && !action.busy && <Action label="Remove from batch" onPress={() => setRows(previous => previous.filter(item => item.url !== row.url))}/>}
    </Card>)}
  </Sheet>;
}

const content = StyleSheet.create({
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  tile: { width: '48.6%', borderRadius: 16, borderWidth: 1, borderColor: color.border, overflow: 'hidden', backgroundColor: color.white, minHeight: 74 },
  selected: { borderColor: color.indigo, borderWidth: 2 },
  thumb: { width: '100%', aspectRatio: 1.08, backgroundColor: color.lavender },
  placeholder: { alignItems: 'center', justifyContent: 'center' },
  tileCopy: { padding: 10, gap: 4, minWidth: 0 },
  cardTitle: { color: color.ink, fontFamily: font.semibold, fontSize: 13, lineHeight: 17 },
  cardMeta: { color: color.muted, fontFamily: font.regular, fontSize: 12, lineHeight: 16 },
  badge: { alignSelf: 'flex-start', backgroundColor: color.gold, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20, color: color.ink, fontSize: 11, fontFamily: font.semibold },
  approved: { backgroundColor: color.mint },
  preview: { width: '100%', aspectRatio: 1, backgroundColor: color.white, borderRadius: 17 },
  productPreview: { width: '100%', aspectRatio: 1.7, backgroundColor: color.white, borderRadius: 15 },
});

