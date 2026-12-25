import { Megaphone } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { suggestAd, type Request } from './compose';
import type { AdDraft } from './overview';
import { StudioButton, StudioCard } from './Studio';
import { Action, Card, Choices, Heading, Note, Result, useAction, useRemote } from './NativeUI';
import type { NativeApi } from './native-api';
import { color, font, typeSize } from './theme';

const adGoals = { promote_service: 'Promote an offering', lead_gen: 'Get inquiries', special_offer: 'Share an offer' } as const;

function LoadState({ loading, error }: { loading: boolean; error?: string }) {
  return <>{loading && <ActivityIndicator color={color.indigo} accessibilityLabel="Loading" />}
    {error && <Text accessibilityRole="alert" style={styles.detail}>{error}</Text>}</>;
}

type Analysis = { enabled: boolean; frequency: 'hourly' | 'daily' | 'weekly' | 'monthly'; usage: { inputTokens: number; outputTokens: number; runs: number }; lastAttemptAt?: string; result?: { analysis?: string; recommendations?: { priority: string; platform: string; action: string; reason: string }[]; generatedAt?: string } | null };
const frequencies = [{ id: 'hourly', label: 'Hourly' }, { id: 'daily', label: 'Daily' }, { id: 'weekly', label: 'Weekly' }, { id: 'monthly', label: 'Monthly' }];

export function AdsWorkspace({ api, request, data, loading, error, onRefresh }: {
  api: NativeApi; request: Request; data?: AdDraft[]; loading: boolean; error?: string; onRefresh: () => void;
}) {
  const analysis = useRemote<Analysis>(api, '/api/ads/ai-analysis');
  const analysisAction = useAction();
  const [form, setForm] = useState(false);
  const [goal, setGoal] = useState<keyof typeof adGoals>('promote_service');
  const [offer, setOffer] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [budget, setBudget] = useState('');
  const [cta, setCta] = useState('Learn More');
  const [action, setAction] = useState<'suggest' | 'save'>();
  const [problem, setProblem] = useState('');
  const [uncertain, setUncertain] = useState(false);
  const [selected, setSelected] = useState<AdDraft>();
  const amount = /^\d+(?:[.,]\d{1,2})?$/.test(budget.trim()) ? Math.round(Number(budget.trim().replace(',', '.')) * 100) : 0;

  function saveAnalysis(enabled: boolean, frequency: Analysis['frequency']) {
    void analysisAction.run(async () => {
      await api({ path: '/api/ads/ai-analysis', method: 'PUT', body: { enabled, frequency } });
      analysis.refresh();
    });
  }
  function runAnalysis() {
    void analysisAction.run(async () => {
      await api({ path: '/api/ads/ai-analysis', method: 'POST' });
      analysis.refresh();
    });
  }

  async function run(next: 'suggest' | 'save') {
    if (action || (next === 'save' && uncertain)) return;
    setAction(next);
    setProblem('');
    try {
      if (next === 'suggest') {
        const result = await suggestAd(request, goal, offer.trim());
        setTitle(result.title);
        setBody(result.body);
        setCta(result.cta);
        return;
      }
      await request({ path: '/api/ads/campaigns', method: 'POST', body: {
        goal, platforms: ['FACEBOOK', 'INSTAGRAM'], headline: title.trim(), name: title.trim(), description: body.trim(),
        ctaButton: cta, dailyBudgetCents: amount, radiusMiles: 10, ageMin: 18, ageMax: 65, audienceSource: 'location_interests', launchNow: false,
      } });
      setBody('');
      setTitle('');
      setOffer('');
      setBudget('');
      setForm(false);
      onRefresh();
    } catch (failure) {
      const message = failure instanceof Error ? failure.message : 'Could not complete that action.';
      if (next === 'save' && /couldn.t confirm/i.test(message)) setUncertain(true);
      setProblem(message);
    } finally {
      setAction(undefined);
    }
  }

  return <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
    <View style={styles.hero}>
      <View style={styles.heroIcon}><Megaphone size={22} color={color.indigo} /></View>
      <View style={styles.heroCopy}>
        <Text accessibilityRole="header" style={styles.heroTitle}>Campaigns</Text>
        <Text style={styles.heroDetail}>Draft a Meta ad for Facebook and Instagram.</Text>
      </View>
    </View>
    <Card><Heading>AI performance analysis</Heading>
      <Note>Run now or schedule an automatic analysis of connected ad accounts.</Note>
      <Result loading={analysis.loading || analysisAction.busy} error={analysis.error || analysisAction.error} onRetry={analysis.refresh}/>
      <View style={styles.actions}>
        <Action label={analysis.data?.enabled ? 'Automatic: on' : 'Automatic: off'} compact disabled={!analysis.data || analysisAction.busy} onPress={() => saveAnalysis(!analysis.data!.enabled, analysis.data!.frequency)}/>
        <Action label="Analyse now" compact variant="primary" busy={analysisAction.busy} onPress={runAnalysis}/>
      </View>
      <Choices compact options={frequencies} value={analysis.data?.frequency || 'daily'} onChange={value => saveAnalysis(analysis.data?.enabled || false, value as Analysis['frequency'])}/>
      <Note>{analysis.data?.usage.runs || 0} runs · {(analysis.data?.usage.inputTokens || 0) + (analysis.data?.usage.outputTokens || 0)} total tokens ({analysis.data?.usage.inputTokens || 0} input, {analysis.data?.usage.outputTokens || 0} output)</Note>
      {analysis.data?.lastAttemptAt && <Note>Last attempt: {new Date(analysis.data.lastAttemptAt).toLocaleString()}</Note>}
      {analysis.data?.result?.analysis && <Text style={styles.detail}>{analysis.data.result.analysis}</Text>}
      {analysis.data?.result?.recommendations?.map((item, index) => <View key={index}><Text style={styles.heading}>{item.platform}: {item.action}</Text><Text style={styles.detail}>{item.reason}</Text></View>)}
    </Card>
    {!form ? <StudioButton label="Create ad draft" primary onPress={() => { setForm(true); setSelected(undefined); }} /> : <View style={styles.panel}>
      <Text style={styles.heading}>Campaign goal</Text>
      <View style={styles.actions}>{(Object.keys(adGoals) as (keyof typeof adGoals)[]).map((key) =>
        <StudioButton key={key} label={adGoals[key]} primary={goal === key} disabled={!!action} onPress={() => setGoal(key)} />)}</View>
      <TextInput accessibilityLabel="What are you promoting?" value={offer} onChangeText={setOffer} editable={!action} placeholder="Product, service or offer"
        placeholderTextColor={color.muted} maxLength={320} style={styles.input} />
      <StudioButton label={action === 'suggest' ? 'Generating…' : 'Generate ad copy'} disabled={!!action || offer.trim().length < 3} onPress={() => void run('suggest')} />
      <TextInput accessibilityLabel="Ad headline" value={title} onChangeText={setTitle} editable={!action} placeholder="Headline" maxLength={150} placeholderTextColor={color.muted} style={styles.input} />
      <TextInput accessibilityLabel="Ad copy" value={body} onChangeText={setBody} editable={!action} placeholder="Ad copy" maxLength={1200} multiline placeholderTextColor={color.muted} style={[styles.input, styles.multiline]} />
      <TextInput accessibilityLabel="Proposed daily budget" value={budget} onChangeText={setBudget} editable={!action} placeholder="Proposed daily budget"
        keyboardType="decimal-pad" placeholderTextColor={color.muted} maxLength={9} style={styles.input} />
      <Text style={styles.detail}>Your draft uses a 10-mile audience radius. Saving it does not start a campaign or charge the budget.</Text>
      <LoadState loading={!!action} error={problem} />
      <View style={styles.actions}>
        <StudioButton label="Save ad draft" primary disabled={!!action || uncertain || !title.trim() || !body.trim() || amount < 100} onPress={() => void run('save')} />
        <StudioButton label="Close draft editor" disabled={!!action} onPress={() => setForm(false)} />
      </View>
    </View>}
    <Text accessibilityRole="header" style={styles.heading}>Campaigns</Text>
    <LoadState loading={loading} error={error} />
    {error && <StudioButton label="Retry" onPress={onRefresh} />}
    {data?.length === 0 && <Text style={styles.detail}>No saved campaigns yet.</Text>}
    {data?.map((ad) => <StudioCard key={ad.id} title={ad.name || ad.headline} detail={ad.status} icon={Megaphone} tint={color.lavender}
      onPress={() => setSelected(selected?.id === ad.id ? undefined : ad)} />)}
    {selected && <View style={styles.panel}><Text style={styles.heading}>{selected.headline}</Text><Text style={styles.detail}>{selected.description}</Text></View>}
  </ScrollView>;
}

const styles = StyleSheet.create({
  screen: { width: '100%', maxWidth: 650, alignSelf: 'center', padding: 12, paddingBottom: 18, gap: 8 },
  hero: { padding: 11, borderRadius: 16, gap: 9, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: color.border, backgroundColor: color.white },
  heroIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: color.lavender },
  heroCopy: { flex: 1, gap: 4, minWidth: 0 },
  heroTitle: { fontFamily: font.bold, color: color.ink, fontSize: typeSize.section, letterSpacing: -.25 },
  heroDetail: { fontFamily: font.regular, color: color.muted, fontSize: typeSize.body, lineHeight: 18 },
  heading: { fontFamily: font.bold, color: color.ink, fontSize: 17 },
  detail: { fontFamily: font.regular, color: color.muted, fontSize: 13, lineHeight: 19 },
  actions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  panel: { borderRadius: 16, borderColor: color.border, borderWidth: 1, backgroundColor: color.white, padding: 12, gap: 10 },
  input: { minHeight: 46, borderRadius: 12, borderColor: color.border, borderWidth: 1, color: color.ink, fontFamily: font.regular, fontSize: typeSize.field, paddingHorizontal: 11 },
  multiline: { minHeight: 100, textAlignVertical: 'top', paddingVertical: 11 },
});
