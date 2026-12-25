import { useEffect, useMemo, useState } from 'react';
import { AppState, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { ArrowUpRight, RefreshCw } from 'lucide-react-native';
import { Action, Card, Choices, Note, Result, useAction, useRemote } from './NativeUI';
import { DashboardPlatformIcon, dashboardPlatformColor } from './dashboard-platforms';
import type { NativeApi } from './native-api';
import { color, font, tones } from './theme';

type Platform = { provider: string; label: string; accounts: number };
type Frequency = 'daily' | 'weekly';
type Settings = { enabled: boolean; frequency: Frequency; lastAttemptAt: string | null; lastSuccessAt: string | null; lastOutcome: 'ready' | 'partial' | 'unavailable' | null };
type Account = { provider: string; connectionId: string; accountName: string; status: 'ready' | 'partial' | 'stale' | 'unavailable'; fetchedAt: string | null; reason?: string; requiresReconnect?: boolean;
  metrics: { views?: number; viewLabel?: string; likes?: number; reactions?: number; comments?: number; shares?: number; clicks?: number }; reviews: number | null; rating: number | null;
  period: { start: string; end: string; timezone: string } };
type Data = { settings: Settings; analytics: { accounts: Account[]; asOf: string }; nextCheckAt: string | null; canManage: boolean; check?: { status: 'completed' | 'cooldown'; outcome?: Settings['lastOutcome'] } };

const count = new Intl.NumberFormat();
const checked = (value: string | null) => value ? new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : 'Not checked yet';
const shortDate = (value: string) => new Date(value + 'T12:00:00Z').toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
const adPlatform = (provider: string) => provider.endsWith('_ADS');
const statusText: Record<Account['status'], string> = { ready: 'Updated', partial: 'Limited', stale: 'Saved data', unavailable: 'Unavailable' };
const statusColor: Record<Account['status'], string> = { ready: '#20805D', partial: '#94612B', stale: '#705990', unavailable: '#9C5263' };
function interactions(metrics: Account['metrics']) {
  const values = [metrics.reactions ?? metrics.likes, metrics.comments, metrics.shares];
  return values.some(value => value !== undefined) ? values.reduce<number>((sum, value) => sum + (value ?? 0), 0) : null;
}

export function DashboardPerformance({ api, workspaceId, platforms, onOpen }: { api: NativeApi; workspaceId?: string; platforms: Platform[]; onOpen: (path: string) => void }) {
  // The harmless view key prevents a previous business's metrics appearing during a workspace switch.
  const remote = useRemote<Data>(api, '/api/dashboard/performance?view=' + encodeURIComponent(workspaceId || 'current'));
  const [updated, setUpdated] = useState<{ workspaceId?: string; remoteData?: Data; data: Data }>();
  const [notice, setNotice] = useState<{ workspaceId?: string; message: string }>();
  const action = useAction();
  const refresh = remote.refresh;
  useEffect(() => {
    const timer = setInterval(refresh, 10 * 60 * 1000);
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') refresh(); });
    return () => { clearInterval(timer); subscription.remove(); };
  }, [refresh]);
  const data = updated && updated.workspaceId === workspaceId && updated.remoteData === remote.data ? updated.data : remote.data;
  const visibleNotice = notice && notice.workspaceId === workspaceId ? notice.message : '';
  const rows = useMemo(() => [...new Map(platforms.map(item => [item.provider, item])).values()], [platforms]);

  function save(enabled: boolean, frequency: Frequency) {
    if (!data || !data.canManage) return;
    void action.run(async () => {
      const response = await api<{ settings: Settings }>({ path: '/api/dashboard/performance', method: 'POST', body: { action: 'settings', enabled, frequency } });
      setUpdated({ workspaceId, remoteData: remote.data, data: { ...data, settings: response.settings } });
      setNotice({ workspaceId, message: enabled ? `Automatic ${frequency} checks are on for this business.` : 'Automatic checks are off for this business.' });
      refresh();
    });
  }
  function checkLive() {
    if (!data || !data.canManage) return;
    void action.run(async () => {
      const response = await api<Data>({ path: '/api/dashboard/performance', method: 'POST', body: { action: 'check' } });
      setUpdated({ workspaceId, remoteData: remote.data, data: response });
      setNotice({ workspaceId, message: response.check?.status === 'cooldown'
        ? `A recent check is saved. Try again after ${checked(response.nextCheckAt)}.`
        : response.check?.outcome === 'unavailable' ? 'The platforms did not return fresh metrics. Saved results remain visible.'
          : response.check?.outcome === 'partial' ? 'Some platforms updated; others are unavailable. See each account below.'
            : 'Platform metrics updated.' });
      refresh();
    });
  }

  return <Card style={styles.card}>
    <View style={styles.head}><Text accessibilityRole="header" style={styles.title}>Platform performance</Text>
      <Action label="Check live" compact onPress={checkLive} disabled={!data?.canManage || action.busy} busy={action.busy} icon={<RefreshCw size={15} color={color.indigo}/>} />
    </View>
    <Result loading={remote.loading} error={remote.error || action.error} onRetry={remote.refresh}/>
    {data && <>
      <View style={styles.syncRow}>
        <View style={styles.syncCopy}><Text style={styles.syncLabel}>Auto-sync</Text><Text style={styles.meta}>Runs in the background for this business</Text></View>
        <Switch accessibilityLabel="Automatic platform performance checks" value={data.settings.enabled} disabled={!data.canManage || action.busy}
          onValueChange={enabled => save(enabled, data.settings.frequency)} trackColor={{ false: color.border, true: tones.violet.border }} thumbColor={data.settings.enabled ? color.indigo : color.white}/>
      </View>
      <View pointerEvents={data.canManage && !action.busy ? 'auto' : 'none'} style={data.canManage ? undefined : styles.disabled}>
        <Choices compact options={[{ id: 'daily' as const, label: 'Daily' }, { id: 'weekly' as const, label: 'Weekly' }]} value={data.settings.frequency}
          onChange={frequency => save(data.settings.enabled, frequency)}/>
      </View>
      <Text style={styles.meta}>Last successful check: {checked(data.settings.lastSuccessAt)}{data.settings.lastOutcome === 'partial' ? ' · Some accounts were unavailable' : ''}</Text>
      {!!visibleNotice && <Text accessibilityRole="alert" style={styles.notice}>{visibleNotice}</Text>}
      {!rows.length && <View style={styles.empty}><Note>Connect a social or advertising platform to see performance.</Note><Action label="Connections" compact onPress={() => onOpen('/connections')}/></View>}
      {!!rows.length && <View style={styles.tableHeader}><Text style={styles.columnPlatform}>Platform</Text><Text style={styles.columnMetric}>Views</Text><Text style={styles.columnMetric}>Interactions</Text></View>}
      {rows.map(platform => {
        const accounts = data.analytics.accounts.filter(account => account.provider === platform.provider);
        return <View key={platform.provider} style={[styles.platform, { borderLeftColor: dashboardPlatformColor(platform.provider) }]}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Open ${platform.label} settings`} onPress={() => onOpen(adPlatform(platform.provider) ? '/ads' : '/connections')} style={styles.platformHead}>
            <DashboardPlatformIcon provider={platform.provider} size={32}/>
            <View style={styles.platformName}><Text style={styles.provider}>{platform.label}</Text><Text style={styles.meta}>{platform.accounts} connected account{platform.accounts === 1 ? '' : 's'}</Text></View>
            <ArrowUpRight size={16} color={color.indigo}/>
          </Pressable>
          {accounts.map(account => {
            const engagement = interactions(account.metrics);
            return <View key={account.connectionId} style={styles.account}>
              <View style={styles.accountMetrics}><Text numberOfLines={2} style={styles.accountName}>{account.accountName}</Text>
                <Text style={styles.value}>{account.metrics.views === undefined ? '—' : count.format(account.metrics.views)}</Text>
                <Text style={styles.value}>{engagement === null ? '—' : count.format(engagement)}</Text></View>
              <View style={styles.accountStatus}><View style={[styles.statusDot, { backgroundColor: statusColor[account.status] }]}/><Text style={[styles.status, { color: statusColor[account.status] }]}>{statusText[account.status]}</Text>
                <Text style={styles.meta}>{account.metrics.viewLabel || 'Views'} · {shortDate(account.period.start)}–{shortDate(account.period.end)}</Text></View>
              <Text style={styles.meta}>Checked: {checked(account.fetchedAt)}{account.requiresReconnect ? ' · Reconnect required' : ''}</Text>
              {!!account.reason && <Text style={styles.reason}>{account.reason}</Text>}
              {account.reviews !== null && <Text style={styles.meta}>{account.reviews} review{account.reviews === 1 ? '' : 's'}{account.rating !== null ? ` · ${account.rating.toFixed(1)}/5 rating` : ''}</Text>}
            </View>;
          })}
          {!accounts.length && <Text style={styles.reason}>{adPlatform(platform.provider) ? 'Ad metrics are available in Ads. Account-wide social views are not supplied by this connection.' : 'No account-wide metrics are available for this connection.'}</Text>}
        </View>;
      })}
      {rows.length > 0 && <Text style={styles.foot}>Views and interactions are shown only when the connected platform provides them. They are not a combined reach or engagement rate.</Text>}
    </>}
  </Card>;
}

const styles = StyleSheet.create({
  card: { gap: 10, padding: 14 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, color: color.ink, fontFamily: font.bold, fontSize: 19, letterSpacing: -.4 },
  syncRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 4 },
  syncCopy: { flex: 1, minWidth: 0, gap: 2 },
  syncLabel: { color: color.ink, fontFamily: font.semibold, fontSize: 14 },
  meta: { color: color.muted, fontFamily: font.regular, fontSize: 11, lineHeight: 16 },
  notice: { padding: 8, borderRadius: 10, color: tones.violet.ink, backgroundColor: tones.violet.surface, fontFamily: font.medium, fontSize: 11, lineHeight: 16 },
  empty: { gap: 8 },
  tableHeader: { flexDirection: 'row', borderRadius: 11, backgroundColor: tones.violet.surface, padding: 9 },
  columnPlatform: { flex: 1, color: color.ink, fontFamily: font.semibold, fontSize: 11 },
  columnMetric: { width: 75, textAlign: 'right', color: color.ink, fontFamily: font.semibold, fontSize: 11 },
  platform: { paddingVertical: 8, paddingHorizontal: 10, borderLeftWidth: 3, borderBottomWidth: 1, borderBottomColor: color.border, borderRadius: 10, gap: 4 },
  platformHead: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 44 },
  platformName: { flex: 1, minWidth: 0 },
  provider: { color: color.ink, fontFamily: font.semibold, fontSize: 14 },
  account: { paddingVertical: 6, gap: 3 },
  accountMetrics: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  accountStatus: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 4 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  status: { fontFamily: font.semibold, fontSize: 11, marginRight: 3 },
  accountName: { flex: 1, color: color.ink, fontFamily: font.medium, fontSize: 12 },
  value: { width: 75, textAlign: 'right', color: color.ink, fontFamily: font.semibold, fontSize: 12 },
  reason: { color: tones.sun.ink, fontFamily: font.regular, fontSize: 11, lineHeight: 16 },
  foot: { color: color.muted, fontFamily: font.regular, fontSize: 10.5, lineHeight: 15 },
  disabled: { opacity: .5 },
});
