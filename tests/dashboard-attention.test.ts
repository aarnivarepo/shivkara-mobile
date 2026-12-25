import assert from 'node:assert/strict';
import test from 'node:test';
import { businessDateKey, dashboardAttention, type DashboardAttentionTask } from '../src/workspace/dashboard-attention';

const task = (id: string, action: string, dueAt: string, kind = 'inbox', state = 'upcoming'): DashboardAttentionTask => ({
  id, action, dueAt, state, status: 'open', title: id,
  source: { kind, name: id, platform: kind, openUrl: kind === 'call' ? '/calls' : '/inbox' },
});

test('attention queues are disjoint and use the business day for urgency', () => {
  const now = new Date('2026-12-24T02:00:00Z'); // Dec 23 in Toronto.
  assert.equal(businessDateKey(now, 'America/Toronto'), '2026-12-23');
  const rows = [
    task('callback', 'callback', '2026-12-24T04:00:00Z', 'call'),
    task('reply', 'need_info', '2026-12-24T04:00:00Z'),
    task('review', 'need_review', '2026-12-25T16:00:00Z'),
    task('other', 'appointment', '2026-12-24T04:00:00Z'),
    task('future', 'inquiry', '2026-12-24T16:00:00Z'),
    task('closed', 'callback', '2026-12-24T04:00:00Z', 'call'),
    task('backlog', 'callback', '2026-12-25T16:00:00Z', 'call', 'backlog'),
  ];
  rows[5].status = 'completed';
  const result = dashboardAttention(rows, 'America/Toronto', now);
  assert.deepEqual(result.callback.map(row => row.id), ['callback', 'backlog']);
  assert.deepEqual(result.reply.map(row => row.id), ['reply']);
  assert.deepEqual(result.action.map(row => row.id), ['review', 'other']);
});
