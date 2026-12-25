import AsyncStorage from '@react-native-async-storage/async-storage';
import { Bot } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { Action, Card, Note, Page, Result, Segmented, styles as ui, useAction, useRemote } from './NativeUI';
import { isNativeCall, type NativeApi } from './native-api';
import { color } from './theme';

const periods = [
  { id: '7d', label: 'Last 7 days' },
  { id: '30d', label: 'Last 30 days' },
  { id: 'all', label: 'All time' },
] as const;
type Period = typeof periods[number]['id'];

const setupLabel = { ready: 'Ready', setup: 'Needs setup', unknown: 'Setup unavailable' } as const;
const number = new Intl.NumberFormat();
type Usage = { runs: number; totalTokens: number | null; scheduledChecks?: number | null };
type Agent = {
  id: string; name: string; status: keyof typeof setupLabel; enabled: boolean | null; working?: boolean;
  version?: number; next: string; nextAt?: string; usage: Usage;
};
type Report = { workspaceName: string; timezone: string; agents: Agent[]; totals: Usage };

export function MobileAgents({ api, canEdit, workspace, workspaceId, onBack, onDestination }: {
  api: NativeApi; canEdit: boolean; workspace?: string; workspaceId?: string; onBack: () => void; onDestination: (path: string) => void;
}) {
  const preference = workspaceId && `shivkara.home-agents-period:${workspaceId}`;
  const [period, setPeriod] = useState<Period>();
  const [confirmed, setConfirmed] = useState<Record<string, { enabled: boolean; version: number }>>({});
  const report = useRemote<Report>(api, period ? `/api/agents?period=${period}` : null);
  const update = useAction();
  const agents = report.data?.agents.map(agent => {
    const current = confirmed[agent.id];
    return current && agent.version != null && current.version > agent.version ? { ...agent, ...current } : agent;
  });
  const tokens = report.data?.totals.totalTokens;

  useEffect(() => {
    if (!preference) { setPeriod('30d'); return; }
    let active = true;
    void AsyncStorage.getItem(preference).then(value => {
      if (active) setPeriod(periods.find(option => option.id === value)?.id ?? '30d');
    }).catch(() => { if (active) setPeriod('30d'); });
    return () => { active = false; };
  }, [preference]);

  function changePeriod(next: Period) {
    setPeriod(next);
    if (preference) void AsyncStorage.setItem(preference, next).catch(() => undefined);
  }

  function setEnabled(path: string, id: string, expectedVersion: number, enabled: boolean) {
    void update.run(async () => {
      try {
        await api({ path, method: 'PATCH', body: { enabled, expectedVersion } });
        setConfirmed(previous => ({ ...previous, [id]: { enabled, version: expectedVersion + 1 } }));
      } finally {
        report.refresh();
      }
    });
  }

  return <Page title="Agents" detail={report.data?.workspaceName || workspace} onBack={onBack} compact>
    {period && <Segmented options={periods} value={period} onChange={changePeriod} compact/>}
    <Result loading={!period || report.loading} error={report.error} onRetry={report.refresh}/>
    <Result error={update.error}/>
    {agents && <Card tone="violet" style={styles.summary}>
      <View style={ui.grow}><Text style={ui.rowTitle}>{number.format(agents.filter(agent => agent.enabled === true).length)}</Text><Note>Agents on</Note></View>
      <View style={ui.grow}><Text style={ui.rowTitle}>{tokens == null ? 'Unavailable' : number.format(tokens)}</Text><Note>AI tokens recorded</Note></View>
    </Card>}
    {agents?.length === 0 && <Card><Note>No agents installed for this business.</Note></Card>}
    {agents?.map(agent => {
      const path = `/api/agents/${encodeURIComponent(agent.id)}/control`;
      const version = agent.version;
      const editable = canEdit && agent.enabled != null && version != null && isNativeCall({ path, method: 'PATCH' });
      const usedTokens = agent.usage.totalTokens ?? (agent.usage.runs > 0 && agent.usage.scheduledChecks === agent.usage.runs ? 0 : null);
      const nextDate = agent.nextAt ? new Date(agent.nextAt) : null;
      const formattedDate = nextDate && Number.isFinite(nextDate.getTime()) ? nextDate.toLocaleString(undefined, {
        timeZone: report.data?.timezone, month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
      }) : null;
      return <Card key={agent.id}>
        <View style={styles.agentRow}>
          <View style={ui.iconTile}><Bot size={18} color={color.indigo}/></View>
          <View style={ui.grow}>
            <Text accessibilityRole="header" style={ui.rowTitle}>{agent.name}</Text>
            <Note>{setupLabel[agent.status]}{agent.working ? ' · In progress' : ''}</Note>
          </View>
          {editable ? <Switch accessibilityLabel={`${agent.name} automation`} value={agent.enabled === true} disabled={update.busy}
            trackColor={{ true: color.purple }} onValueChange={enabled => setEnabled(path, agent.id, version, enabled)}/>
            : <Note>{agent.enabled === null ? 'Status unavailable' : agent.enabled ? 'On' : 'Off'}</Note>}
        </View>
        {agent.enabled !== false && agent.next && (agent.status === 'ready' || formattedDate) && <Note>{agent.next}{formattedDate ? ` · ${formattedDate}` : ''}</Note>}
        <Note>{number.format(agent.usage.runs)} runs · {usedTokens == null ? 'AI tokens unavailable' : `${number.format(usedTokens)} AI tokens`}</Note>
        {agent.id === 'monitor' && <Action label="Open Inbox" compact onPress={() => onDestination('/inbox')}/>}
        {agent.id === 'call' && <Action label="Open Calls" compact onPress={() => onDestination('/calls?tab=history')}/>}
        {agent.id === 'seo' && <Action label="Open SEO Agent" compact onPress={() => onDestination('/seo-monitor')}/>}
      </Card>;
    })}
  </Page>;
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row' },
  agentRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
