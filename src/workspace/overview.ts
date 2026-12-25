import { contentReadScript, type ContentData } from './content';

export type OverviewKind = 'identity' | 'credits' | 'today' | 'inbox' | 'content' | 'ads' | 'media';
export type Identity = { name: string; business: string; workspaceId: string; role: string; businessTypes: string[]; admin: boolean };
export type TodayData = { business: string; timezone?: string; connectedPlatforms?: string[]; approvals: number; pendingReviews: number; planned: number; connections: number };
export type Thread = { id: string; name: string; preview: string; source: string; unread: boolean; lastActivity: string };
export type InboxData = { threads: Thread[]; total: number; nextOffset: number };
export type AdDraft = { id: string; name: string; headline: string; description: string; status: string };
export type MediaAsset = { id: string; kind: string; name: string; url: string; approved: boolean };
export type MediaData = { assets: MediaAsset[]; page: number; pages: number; total: number };
export type CreditData = { balance: number };
export type OverviewValues = { identity: Identity; credits: CreditData; today: TodayData; inbox: InboxData; content: ContentData; ads: AdDraft[]; media: MediaData };
export type OverviewResult = { id: number; kind: OverviewKind; status: number; data: unknown };

// Runs only on the signed-in first-party page. Return the fields rendered by the app.
export function overviewScript(id: number, kind: OverviewKind, offset: number, query: string) {
  const start = Number.isSafeInteger(offset) && offset > 0 ? offset : 0;
  const separator = query.indexOf('|');
  const filter = separator < 0 ? query : query.slice(0, separator);
  const search = separator < 0 ? '' : query.slice(separator + 1);
  const mediaType = ['all', 'photo', 'video', 'audio', 'product'].includes(filter) ? filter : 'all';
  const endpoint = {
    identity: '/api/auth/session',
    credits: '/api/credits/summary',
    today: '/api/dashboard/summary',
    inbox: '/api/inbox?limit=25&offset=' + start + '&search=' + encodeURIComponent(query.slice(0, 150)),
    content: '',
    ads: '/api/ads/campaigns',
    media: '/api/media/library?limit=24&page=' + Math.max(1, start) + '&type=' + mediaType + '&search=' + encodeURIComponent(search.slice(0, 150)),
  }[kind];
  return `(async () => {
    if (location.origin !== 'https://shivkara.ai') return;
    let status = 0, data = null;
    const kind = ${JSON.stringify(kind)};
    const fetchJson = (path) => fetch(path, { credentials: 'same-origin', redirect: 'error', cache: 'no-store', headers: { Accept: 'application/json' } });
    const read = async (path) => { const response = await fetchJson(path); if (!response.ok) throw Error('Workspace data unavailable'); return response.json(); };
    const count = (value) => Number.isFinite(value) && value >= 0 ? value : 0;
    const text = (value) => typeof value === 'string' ? value : '';
    try {
      if (kind === 'content') {
        data = await ${kind === 'content' ? contentReadScript(filter, search) : 'null'};
        status = 200;
      } else {
      const response = await fetchJson(${JSON.stringify(endpoint)});
      status = response.status;
      if (response.ok) {
        const result = await response.json();
        switch (kind) {
          case 'identity': {
            const user = result?.user;
            if (!user) { status = 401; break; }
            let business = '';
            let businessTypes = [];
            if (user.practiceId) {
              try {
                const settings = await fetchJson('/api/settings/practice');
                if (settings.ok) {
                  const practice = (await settings.json()).practice;
                  business = text(practice?.name);
                  if (Array.isArray(practice?.businessTypes)) businessTypes = practice.businessTypes.filter(value => typeof value === 'string');
                }
              } catch {}
            }
            data = { name: text(user.name), business, workspaceId: text(user.practiceId), role: text(user.role), businessTypes, admin: user.isAdmin === true };
            break;
          }
          case 'today': {
            const week = result.activity?.next7 || {};
            data = { business: text(result.practiceName), timezone: text(result.timezone), approvals: count(result.needsApproval), pendingReviews: count(result.reviewsPending),
              connections: Array.isArray(result.platforms) ? result.platforms.length : 0,
              connectedPlatforms: Array.isArray(result.platforms) ? result.platforms.filter((platform) => count(platform?.accounts) > 0).map((platform) => text(platform.provider)) : [],
              planned: ['posts', 'sms', 'email', 'blog'].reduce((sum, channel) => sum + count(week[channel]), 0) };
            break;
          }
          case 'credits':
            if (typeof result.balance === 'number' && Number.isFinite(result.balance)) data = { balance: result.balance };
            break;
          case 'inbox': {
            const rows = Array.isArray(result.conversations) ? result.conversations.slice(0, 25) : [];
            data = { threads: rows.filter((row) => text(row?.id)).map(({ id, name, preview, source, unread, lastActivity }) => ({ id, name: text(name), preview: text(preview).slice(0, 180), source: text(source), unread: unread === true, lastActivity: text(lastActivity) })),
              total: count(result.total), nextOffset: ${start} + rows.length };
            break;
          }
          case 'ads':
            data = result.campaigns.slice(0, 100).filter((item) => text(item?.id)).map(({ id, name, headline, description, status }) => ({
              id, name: text(name), headline: text(headline), description: text(description), status: text(status)
            }));
            break;
          case 'media':
            data = { page: count(result.page), pages: count(result.pages), total: count(result.total), assets: result.assets.slice(0, 24)
              .filter((item) => text(item?.id) && (text(item.url).startsWith('https://') || (text(item.url).startsWith('/') && !text(item.url).startsWith('//'))))
              .map(({ id, kind, url, description, category, productType, approved }) => ({
                id, kind: text(kind), url: new URL(url, location.origin).href, approved: approved === true, name: text(description || productType || category || kind).slice(0, 90)
              })) };
            break;
        }
      }
      }
    } catch {}
    window.ReactNativeWebView.postMessage(JSON.stringify({ overviewId: ${id}, kind, status, data }));
  })(); true;`;
}

export const signOutScript = `(async () => {
  if (location.origin !== 'https://shivkara.ai') return;
  try {
    const response = await fetch('/api/auth/csrf', { credentials: 'same-origin', cache: 'no-store' });
    if (!response.ok) throw Error('Could not start sign out');
    const { csrfToken } = await response.json();
    if (typeof csrfToken !== 'string' || !csrfToken) throw Error('Missing sign-out token');
    const result = await fetch('/api/auth/signout', { method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Auth-Return-Redirect': '1' },
      body: new URLSearchParams({ csrfToken, callbackUrl: '/login' }) });
    if (!result.ok) throw Error('Could not sign out');
    location.replace('/login');
  } catch {
    window.ReactNativeWebView.postMessage(JSON.stringify({ signOutFailed: true }));
  }
})(); true;`;
