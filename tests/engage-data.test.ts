import assert from 'node:assert/strict';
import test from 'node:test';
import {
  completeEngageTask, loadEngageCalendar, loadEngageInbox, loadEngageTask, loadEngageThread,
  loadEngageReviews, markEngageRead, saveEngageReviewReply, sendEngageReply,
} from '../src/workspace/engage-data';
import { isNativeCall, type NativeApi, type NativeCall } from '../src/workspace/native-api';

function fixtureApi(responses: Record<string, unknown>, calls: NativeCall[]): NativeApi {
  return async <T>(call: NativeCall): Promise<T> => {
    assert.ok(isNativeCall(call), `${call.method ?? 'GET'} ${call.path} must be allowed by the native API bridge`);
    calls.push(call);
    const key = `${call.method ?? 'GET'} ${call.path}`;
    assert.ok(Object.hasOwn(responses, key), `Missing fixture for ${key}`);
    return responses[key] as T;
  };
}

test('Engage calendar loads workspace tasks and completes one through the native API bridge', async () => {
  const calls: NativeCall[] = [];
  const api = fixtureApi({
    'GET /api/marketing-calendar?period=month&status=all&month=2027-01': {
      events: [{ id: 'task-1', title: 'Call Maya', dueAt: '2027-01-20T15:00:00Z', status: 'open', state: 'today', action: 'callback',
        source: { kind: 'call', id: 'call-1', name: 'Maya', platform: 'PHONE', summary: 'Requested a callback', openUrl: '/calls?call=call-1' } }],
      counts: { total: 1, backlog: 0, completed: 0, all: { callback: 1 }, today: { callback: 1 }, week: { callback: 1 } },
      range: { start: '2027-01-01', end: '2027-02-01', timezone: 'America/Toronto' },
    },
    'PATCH /api/marketing-calendar/task-1': { ok: true },
  }, calls);

  const calendar = await loadEngageCalendar(api, '2027-01');
  assert.equal(calendar.events[0].source.kind, 'call');
  assert.equal(calendar.events[0].source.id, 'call-1');
  assert.equal(calendar.counts.today.callback, 1);
  await completeEngageTask(api, 'task-1');
  assert.deepEqual(calls[1], { path: '/api/marketing-calendar/task-1', method: 'PATCH', body: { operation: 'complete' } });
});

test('Engage resolves a task outside the visible month with one all-scope lookup', async () => {
  const calls: NativeCall[] = [];
  const api = fixtureApi({
    'GET /api/marketing-calendar?period=month&scope=all&status=all': {
      events: [{ id: 'task-future', title: 'Follow up with Maya', dueAt: '2027-04-10T15:00:00Z', status: 'open', state: 'upcoming', action: 'callback',
        source: { kind: 'call', id: 'call-1', name: 'Maya', platform: 'PHONE', summary: 'Requested a callback' } }],
    },
  }, calls);

  const task = await loadEngageTask(api, 'task-future');
  assert.equal(task?.dueAt, '2027-04-10T15:00:00Z');
  assert.equal(task?.source.id, 'call-1');
  assert.deepEqual(calls, [{ path: '/api/marketing-calendar?period=month&scope=all&status=all' }]);
});

test('Engage inbox and reviews keep customer detail and send actions in native flows', async () => {
  const calls: NativeCall[] = [];
  const api = fixtureApi({
    'GET /api/inbox?limit=25&offset=0': { conversations: [{ id: 'lead-1', name: 'Arjun', preview: 'Is this cotton?', lastActivity: '2027-01-20T14:00:00Z',
      source: 'INSTAGRAM', status: 'OPEN', unread: true, profilePhotoUrl: '/media/arjun.jpg', smsConsent: false, emailConsent: true }] },
    'GET /api/inbox/thread?leadId=lead-1': { conversation: { id: 'lead-1', name: 'Arjun', source: 'INSTAGRAM',
      messages: [{ id: 'message-1', channel: 'instagram', direction: 'in', body: 'Is this cotton?', createdAt: '2027-01-20T14:00:00Z' }] } },
    'POST /api/inbox/mark-read': { ok: true },
    'POST /api/inbox/reply': { message: { id: 'message-2', channel: 'instagram', direction: 'out', body: 'Yes, it is cotton.', createdAt: '2027-01-20T14:05:00Z' } },
    'GET /api/reviews': { reviews: [{ id: 'review-1', author: 'Maya', rating: 5, text: 'Great bedding', reply: null, platform: 'GOOGLE', createdAt: '2027-01-20T12:00:00Z' }] },
    'POST /api/reviews/review-1/reply': { review: { id: 'review-1', author: 'Maya', rating: 5, text: 'Great bedding', reply: 'Thank you!', platform: 'GOOGLE', createdAt: '2027-01-20T12:00:00Z' } },
  }, calls);

  const [conversation] = await loadEngageInbox(api);
  assert.equal(conversation.profilePhotoUrl, '/media/arjun.jpg');
  assert.equal((await loadEngageThread(api, conversation.id))?.messages[0].body, 'Is this cotton?');
  await markEngageRead(api, conversation.id);
  assert.equal((await sendEngageReply(api, { leadId: conversation.id, channel: 'instagram', body: 'Yes, it is cotton.' })).body, 'Yes, it is cotton.');
  const [review] = await loadEngageReviews(api);
  assert.equal(review.rating, 5);
  assert.equal((await saveEngageReviewReply(api, review.id, 'Thank you!')).reply, 'Thank you!');
  assert.equal(calls.filter(call => call.method === 'POST').length, 3);
});
