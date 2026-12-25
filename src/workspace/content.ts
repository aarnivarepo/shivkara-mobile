import type { Format, MonthlyFormat, SocialTopicFields } from './compose';

export const channels = {
  social: { title: 'Social posts', short: 'Social', create: 'post', plan: 'month', path: '/posts', detail: 'Captions, creatives and publishing' },
  email: { title: 'Email', short: 'Email', create: 'email', plan: 'emailMonth', path: '/emails', detail: 'Campaigns, templates and automations' },
  messages: { title: 'Messages', short: 'SMS', create: 'message', plan: 'messageMonth', path: '/sms', detail: 'SMS drafts, recipients and delivery' },
  seo: { title: 'SEO & Blog', short: 'SEO', create: 'article', plan: 'articleMonth', path: '/seo', detail: 'Topics, articles and publishing' },
} as const satisfies Record<string, { title: string; short: string; create: Format; plan: MonthlyFormat; path: string; detail: string }>;

export type Channel = keyof typeof channels;
export const channelKeys = Object.keys(channels) as Channel[];
export type PlannedSocial = SocialTopicFields & { description: string; publishDate: string; generation?: { status: string; stage?: string; errorMessage?: string } };
export type ContentItem = { id: string; channel: Channel; title: string; date: string; status: string; path: string; social?: PlannedSocial; platforms?: string[] };
export type ContentData = { month: string; items: ContentItem[]; failed: Channel[]; capped: Channel[] };

export function currentMonth(now = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function shiftMonth(month: string, delta: number) {
  const [year, number] = month.split('-').map(Number);
  return currentMonth(new Date(year, number - 1 + delta, 1));
}

export function monthDate(value: string) {
  return new Date(`${value.slice(0, 10)}T12:00:00`);
}

export function contentReadScript(monthInput: string, timezone: string) {
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(monthInput) ? monthInput : currentMonth();
  const [year, number] = month.split('-').map(Number);
  const from = new Date(Date.UTC(year, number - 1, 0)).toISOString().slice(0, 10);
  const to = new Date(Date.UTC(year, number, 1)).toISOString().slice(0, 10);
  return `(async () => {
    const month = ${JSON.stringify(month)};
    const workspaceZone = ${JSON.stringify(timezone)};
    const dayOf = (date, zone) => {
      const value = text(date);
      if (value.length <= 10 || !zone) return value.slice(0, 10);
      try {
        const parts = Object.fromEntries(new Intl.DateTimeFormat('en', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: zone }).formatToParts(new Date(value)).map((part) => [part.type, part.value]));
        return [parts.year, parts.month, parts.day].join('-');
      } catch { return value.slice(0, 10); }
    };
    const queue = [
      ['social', () => Promise.allSettled([read('/api/posts?pageSize=200&fromDate=${from}&toDate=${to}'), read('/api/social/topics?month=' + month)]), ([posts, topics]) => {
        const postRows = posts.status === 'fulfilled' && Array.isArray(posts.value.posts) ? posts.value.posts : null;
        const topicRows = topics.status === 'fulfilled' && Array.isArray(topics.value.topics) ? topics.value.topics : null;
        const linked = new Map((postRows || []).map(r => [r.id, r]));
        const ids = new Set((topicRows || []).map(r => r.postId).filter(Boolean));
        return {
          rows: [...(topicRows || []).map(topic => ({ ...topic, isSocialTopic: true, linked: linked.get(topic.postId) })),
            ...(postRows || []).filter(post => !ids.has(post.id))],
          partial: !postRows || !topicRows,
          capped: (posts.status === 'fulfilled' && posts.value.hasMore) || (topics.status === 'fulfilled' && topicRows?.length >= 200),
          get: (r) => r.isSocialTopic
            ? [r.title, r.linked?.scheduledAt || r.publishDate,
                ['PUBLISHED', 'SCHEDULED', 'NEEDS_APPROVAL'].includes(r.linked?.status) ? r.linked.status : r.generation?.status || r.linked?.status || 'topic',
                '/posts?planMonth=' + month + '&plan=1',
                { id: r.id, updatedAt: text(r.updatedAt), description: text(r.description), brief: r.brief, format: r.format, mediaType: r.mediaType, publishDate: r.publishDate, publishTime: r.publishTime, timezone: r.timezone,
                  generation: r.generation ? { status: text(r.generation.status), stage: text(r.generation.stage), errorMessage: text(r.generation.errorMessage).slice(0, 280) } : undefined },
                r.linked?.platforms || r.brief?.platforms || []]
            : [r.caption, r.scheduledAt, r.status, '/posts?postId=' + encodeURIComponent(r.id), null, r.platforms || []]
        };
      }],
      ['email', () => Promise.allSettled([read('/api/emails/planner/topics?month=' + month), read('/api/campaigns?channel=email&isTemplate=false')]), ([plans, campaigns]) => {
        const topics = plans.status === 'fulfilled' && Array.isArray(plans.value.topics) ? plans.value.topics : null;
        const records = campaigns.status === 'fulfilled' && Array.isArray(campaigns.value.campaigns) ? campaigns.value.campaigns : null;
        const ids = new Set((records || []).map((r) => r.id));
        return {
          rows: [...(topics || []).filter((topic) => !ids.has(topic.campaignId)), ...(records || []).map(campaign => ({ ...campaign, isEmailCampaign: true }))], partial: !topics || !records,
          get: (r) => [r.subject || r.title || r.name, r.date || r.scheduledAt, r.status || 'topic', r.isEmailCampaign ? '/emails/new?campaignId=' + encodeURIComponent(r.id) : '/emails/generate-month?month=' + month]
        };
      }],
      ['messages', () => read('/api/sms/workspace?month=' + month), (value) => ({
        rows: [...(value.topics || []).filter((topic) => !topic.campaignId), ...(value.campaigns || []).map(campaign => ({ ...campaign, isMessageCampaign: true }))], timezone: value.timezone,
        get: (r) => [r.title || r.name, r.date || r.scheduledAt, r.status || r.config?.generationStatus || 'topic', r.isMessageCampaign ? '/sms?campaign=' + encodeURIComponent(r.id) : '/sms/generate-month?month=' + month]
      })],
      ['seo', () => read('/api/seo/posts?year=${year}&month=${number - 1}'), (value) => ({
        rows: value.posts, get: (r) => [r.title, r.publishDate, r.status === 'done' ? r.publicationStatus || (r.embedEnabled ? 'published' : 'scheduled') : r.status, '/seo?planMonth=' + month + '&articleId=' + encodeURIComponent(r.id)]
      })]
    ];
    const result = await Promise.allSettled(queue.map(async ([channel, load, project]) => {
      const { rows, get, capped, timezone, partial } = project(await load());
      if (!Array.isArray(rows)) throw Error('Invalid workspace data');
      const items = rows.flatMap((row) => {
        if (!text(row?.id) || row.status === 'archived') return [];
        const [title, date, state, path, social, platforms] = get(row);
        const day = dayOf(date, timezone || workspaceZone);
        if (!day.startsWith(month)) return [];
        return [{ id: row.id, channel, title: text(title).slice(0, social ? 250 : 160) || 'Untitled', date: day, status: text(state).toLowerCase() || 'draft', path, social, platforms: Array.isArray(platforms) ? platforms.map(text) : [] }];
      });
      return { items: items.slice(0, 200), capped: capped === true || items.length > 200, partial: partial === true };
    }));
    return {
      month, items: result.flatMap((entry) => entry.status === 'fulfilled' ? entry.value.items : []).sort((a, b) => a.date.localeCompare(b.date)),
      failed: queue.filter((_, index) => result[index].status === 'rejected' || result[index].value.partial).map(([channel]) => channel),
      capped: queue.filter((_, index) => result[index].status === 'fulfilled' && result[index].value.capped).map(([channel]) => channel)
    };
  })()`;
}
