import type { NativeApi } from './native-api';

type JsonRecord = Record<string, unknown>;

function record(value: unknown): JsonRecord {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as JsonRecord : {};
}

function string(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function optionalString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null;
}

function number(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function list(value: unknown, label: string): unknown[] {
  if (!Array.isArray(value)) throw new Error(`Could not read ${label}. Try refreshing.`);
  return value;
}

function counts(value: unknown): Record<string, number> {
  return Object.fromEntries(Object.entries(record(value)).map(([key, count]) => [key, number(count)]));
}

export type EngageCalendarEvent = {
  id: string;
  title: string;
  description: string | null;
  dueAt: string;
  status: string;
  state: string;
  action: string;
  scheduled: boolean;
  source: {
    kind: 'call' | 'inbox';
    id: string;
    name: string;
    platform: string;
    summary: string;
    phone: string | null;
    email: string | null;
    needsReview: boolean;
    openUrl: string;
  };
};

export type EngageCalendar = {
  events: EngageCalendarEvent[];
  counts: {
    total: number;
    backlog: number;
    completed: number;
    all: Record<string, number>;
    today: Record<string, number>;
    week: Record<string, number>;
  };
  range: { start: string; end: string; timezone: string };
};

export type EngageCall = {
  id: string;
  callerName: string;
  from: string;
  to: string;
  createdAt: string;
  duration: number | null;
  status: string;
  urgency: string;
  callSummary: string | null;
  callConclusion: string | null;
  transcript: string | null;
  recordingUrl: string | null;
  reviewed: boolean;
  handledBy: string | null;
  processingStatus: string;
  aiExtracted: JsonRecord;
  preferredTimes: string[];
  followUps: Array<{ id: string; title: string; status: string; dueAt: string }>;
};

export type EngageMessage = {
  id: string;
  channel: string;
  direction: string;
  body: string;
  createdAt: string;
};

export type EngageConversation = {
  id: string;
  name: string;
  preview: string;
  lastActivity: string;
  source: string;
  status: string;
  unread: boolean;
  profilePhotoUrl: string | null;
  phone: string | null;
  email: string | null;
  smsConsent: boolean;
  emailConsent: boolean;
  aiSummary: string | null;
  actionTaken: string | null;
  reviewStatus: string | null;
  followUps: Array<{ id: string; title: string; status: string; dueAt: string }>;
  messages: EngageMessage[];
  hasOlder?: boolean;
};

export type EngageReview = {
  id: string;
  author: string;
  rating: number;
  text: string;
  reply: string | null;
  publishedAt: string | null;
  createdAt: string;
  platform: string;
  sourceUrl: string | null;
  replyUrl: string | null;
};

function calendarEvent(value: unknown): EngageCalendarEvent {
  const row = record(value);
  const source = record(row.source);
  return {
    id: string(row.id),
    title: string(row.title),
    description: optionalString(row.description),
    dueAt: string(row.dueAt),
    status: string(row.status),
    state: string(row.state),
    action: string(row.action),
    scheduled: row.scheduled === true,
    source: {
      kind: source.kind === 'call' ? 'call' : 'inbox',
      id: string(source.id),
      name: string(source.name),
      platform: string(source.platform),
      summary: string(source.summary),
      phone: optionalString(source.phone),
      email: optionalString(source.email),
      needsReview: source.needsReview === true,
      openUrl: string(source.openUrl),
    },
  };
}

function call(value: unknown): EngageCall {
  const row = record(value);
  return {
    id: string(row.id),
    callerName: string(row.callerName) || string(row.from, 'Unknown caller'),
    from: string(row.from),
    to: string(row.to),
    createdAt: string(row.createdAt),
    duration: typeof row.duration === 'number' ? row.duration : null,
    status: string(row.status),
    urgency: string(row.urgency, 'normal'),
    callSummary: optionalString(row.callSummary),
    callConclusion: optionalString(row.callConclusion),
    transcript: optionalString(row.transcript) || optionalString(row.receptionistTranscript),
    recordingUrl: optionalString(row.recordingUrl),
    reviewed: row.reviewed === true,
    handledBy: optionalString(row.handledBy),
    processingStatus: string(row.processingStatus),
    aiExtracted: record(row.aiExtracted),
    preferredTimes: Array.isArray(row.preferredTimes) ? row.preferredTimes.filter((time): time is string => typeof time === 'string') : [],
    followUps: Array.isArray(row.followUps) ? row.followUps.map(followUp) : [],
  };
}

function message(value: unknown): EngageMessage {
  const row = record(value);
  return {
    id: string(row.id),
    channel: string(row.channel),
    direction: string(row.direction),
    body: string(row.body),
    createdAt: string(row.createdAt),
  };
}

function conversation(value: unknown): EngageConversation {
  const row = record(value);
  return {
    id: string(row.id),
    name: string(row.name, 'Customer'),
    preview: string(row.preview),
    lastActivity: string(row.lastActivity),
    source: string(row.source),
    status: string(row.status),
    unread: row.unread === true,
    profilePhotoUrl: optionalString(row.profilePhotoUrl),
    phone: optionalString(row.phone),
    email: optionalString(row.email),
    smsConsent: row.smsConsent === true,
    emailConsent: row.emailConsent === true,
    aiSummary: optionalString(row.aiSummary),
    actionTaken: optionalString(row.actionTaken),
    reviewStatus: optionalString(row.reviewStatus),
    followUps: Array.isArray(row.followUps) ? row.followUps.map(followUp) : [],
    messages: Array.isArray(row.messages) ? row.messages.map(message) : [],
  };
}

function followUp(value: unknown): { id: string; title: string; status: string; dueAt: string } {
  const row = record(value);
  return { id: string(row.id), title: string(row.title), status: string(row.status), dueAt: string(row.dueAt) };
}

function review(value: unknown): EngageReview {
  const row = record(value);
  return {
    id: string(row.id),
    author: string(row.author, 'Customer'),
    rating: number(row.rating),
    text: string(row.text),
    reply: optionalString(row.reply),
    publishedAt: optionalString(row.publishedAt),
    createdAt: string(row.createdAt),
    platform: string(row.platform),
    sourceUrl: optionalString(row.sourceUrl),
    replyUrl: optionalString(row.replyUrl),
  };
}

export async function loadEngageCalendar(api: NativeApi, month?: string): Promise<EngageCalendar> {
  if (month && !/^\d{4}-\d{2}$/.test(month)) throw new Error('Choose a valid month.');
  const path = `/api/marketing-calendar?period=month&status=all${month ? `&month=${encodeURIComponent(month)}` : ''}`;
  const data = record(await api<unknown>({ path }));
  const rawCounts = record(data.counts);
  const rawRange = record(data.range);
  return {
    events: list(data.events, 'marketing activity').map(calendarEvent),
    counts: {
      total: number(rawCounts.total),
      backlog: number(rawCounts.backlog),
      completed: number(rawCounts.completed),
      all: counts(rawCounts.all),
      today: counts(rawCounts.today),
      week: counts(rawCounts.week),
    },
    range: {
      start: string(rawRange.start),
      end: string(rawRange.end),
      timezone: string(rawRange.timezone),
    },
  };
}

/** Resolve a task deep link once, even when its due date is outside the visible month. */
export async function loadEngageTask(api: NativeApi, id: string): Promise<EngageCalendarEvent | null> {
  if (!id || id.length > 100) throw new Error('Choose a valid marketing task.');
  const data = record(await api<unknown>({ path: '/api/marketing-calendar?period=month&scope=all&status=all' }));
  const found = list(data.events, 'marketing activity').find(value => record(value).id === id);
  return found ? calendarEvent(found) : null;
}

export async function loadEngageCalls(api: NativeApi): Promise<EngageCall[]> {
  const data = record(await api<unknown>({ path: '/api/calls/logs?period=last30&limit=50' }));
  return list(data.logs, 'calls').map(call);
}

export async function loadEngageCall(api: NativeApi, id: string): Promise<EngageCall | null> {
  const data = record(await api<unknown>({ path: `/api/calls/logs?id=${encodeURIComponent(id)}&limit=1` }));
  return list(data.logs, 'call details').map(call)[0] ?? null;
}

export async function loadEngageInbox(api: NativeApi, offset = 0): Promise<EngageConversation[]> {
  const data = record(await api<unknown>({ path: `/api/inbox?limit=25&offset=${Math.max(0, Math.floor(offset))}` }));
  return list(data.conversations, 'conversations').map(conversation);
}

export async function loadEngageThread(api: NativeApi, leadId: string, before?: string): Promise<EngageConversation | null> {
  const data = record(await api<unknown>({ path: `/api/inbox/thread?leadId=${encodeURIComponent(leadId)}${before ? `&before=${encodeURIComponent(before)}` : ''}` }));
  if (!data.conversation) return null;
  return { ...conversation(data.conversation), hasOlder: data.hasOlder === true };
}

export async function loadEngageReviews(api: NativeApi): Promise<EngageReview[]> {
  const data = record(await api<unknown>({ path: '/api/reviews' }));
  return list(data.reviews, 'reviews').map(review);
}

export async function sendEngageReply(api: NativeApi, input: { leadId: string; channel: 'sms' | 'email' | 'facebook' | 'instagram'; body: string }): Promise<EngageMessage> {
  const data = record(await api<unknown>({ path: '/api/inbox/reply', method: 'POST', body: input }));
  if (!data.message) throw new Error('The reply could not be confirmed.');
  return message(data.message);
}

export async function markEngageRead(api: NativeApi, leadId: string): Promise<void> {
  await api<unknown>({ path: '/api/inbox/mark-read', method: 'POST', body: { leadId } });
}

export async function saveEngageReviewReply(api: NativeApi, id: string, reply: string): Promise<EngageReview> {
  const data = record(await api<unknown>({ path: `/api/reviews/${encodeURIComponent(id)}/reply`, method: 'POST', body: { reply } }));
  if (!data.review) throw new Error('The review reply could not be confirmed.');
  return review(data.review);
}

export async function postEngageReviewReply(api: NativeApi, id: string, reply: string): Promise<{ postedToGoogle: boolean; message: string }> {
  const data = record(await api<unknown>({ path: `/api/reviews/${encodeURIComponent(id)}/post-reply`, method: 'POST', body: { reply } }));
  return { postedToGoogle: data.postedToGoogle === true, message: string(data.message) };
}

export async function markEngageCallReviewed(api: NativeApi, id: string, reviewed: boolean): Promise<void> {
  await api<unknown>({ path: `/api/calls/${encodeURIComponent(id)}`, method: 'PATCH', body: { reviewed } });
}

export async function completeEngageTask(api: NativeApi, id: string): Promise<void> {
  await api<unknown>({ path: `/api/marketing-calendar/${encodeURIComponent(id)}`, method: 'PATCH', body: { operation: 'complete' } });
}
