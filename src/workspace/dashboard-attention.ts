export type DashboardAttentionTask = {
  id: string;
  action: string;
  dueAt: string;
  title: string;
  description?: string | null;
  status?: string;
  state: string;
  source: {
    kind: string;
    name: string;
    platform: string;
    summary?: string | null;
    openUrl: string;
  };
};

export type DashboardAttention = {
  callback: DashboardAttentionTask[];
  reply: DashboardAttentionTask[];
  action: DashboardAttentionTask[];
};

export function businessDateKey(date: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date);
  const value = (type: string) => parts.find(part => part.type === type)?.value ?? '';
  return `${value('year')}-${value('month')}-${value('day')}`;
}

export function dashboardAttention(events: DashboardAttentionTask[], timezone: string, now = new Date()): DashboardAttention {
  const today = businessDateKey(now, timezone);
  const result: DashboardAttention = { callback: [], reply: [], action: [] };
  for (const event of events) {
    if (event.status && event.status !== 'open') continue;
    const due = event.state === 'backlog' || businessDateKey(new Date(event.dueAt), timezone) <= today;
    if (!due && event.action !== 'need_review') continue;
    if (event.action === 'callback') result.callback.push(event);
    else if (event.source.kind === 'inbox' && (event.action === 'need_info' || event.action === 'inquiry')) result.reply.push(event);
    else result.action.push(event);
  }
  return result;
}
