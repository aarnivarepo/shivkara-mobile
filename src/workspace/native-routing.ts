import type { ContentEntry } from './MobileContent';
import type { ManageDestination } from './MobileManage';
import type { Format } from './compose';
import type { Channel } from './content';

export type NativeEngageRoute = { section: 'calendar' | 'calls' | 'inbox' | 'reviews'; id?: string; date?: string };

export function nativeEngageDestination(value: string): NativeEngageRoute | null {
  if (!value.startsWith('/') || value.startsWith('//')) return null;
  const url = new URL(value, 'https://shivkara.ai');
  if (url.origin !== 'https://shivkara.ai') return null;
  const path = url.pathname.replace(/\/$/, '');
  const section = path === '/marketing-calendar' ? 'calendar'
    : path === '/calls' ? 'calls'
    : path === '/inbox' ? 'inbox'
    : path === '/reputation' || path === '/reputation/reviews' ? 'reviews' : null;
  if (!section) return null;
  const allowed = section === 'calendar' ? ['task', 'tab', 'layout', 'scope', 'status', 'period', 'month', 'date', 'day']
    : section === 'calls' ? ['call', 'tab', 'period']
    : section === 'inbox' ? ['lead', 'tab', 'status', 'channel']
    : ['review', 'tab', 'status'];
  if ([...url.searchParams.keys()].some(key => !allowed.includes(key))) return null;
  const key = section === 'calendar' ? 'task' : section === 'calls' ? 'call' : section === 'inbox' ? 'lead' : 'review';
  const id = url.searchParams.get(key) || undefined;
  const day = url.searchParams.get('day') || url.searchParams.get('date') || '';
  const month = url.searchParams.get('month') || '';
  const parsedDay = Date.parse(`${day}T12:00:00Z`);
  const date = /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(day) && Number.isFinite(parsedDay) && new Date(parsedDay).toISOString().slice(0, 10) === day ? day
    : /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? `${month}-01` : undefined;
  return { section, ...(id ? { id } : {}), ...(date ? { date } : {}) };
}

export function creationCalendarPath(format: Format) {
  return format === 'post' ? '/posts' : format === 'message' ? '/sms'
    : format === 'email' ? '/emails' : format === 'article' ? '/seo' : null;
}

export type NativeChannelRoute = {
  channel: Channel;
  month?: string;
  date?: string;
  platform?: string;
  status: 'all' | 'draft' | 'scheduled' | 'published' | 'topic' | 'attention';
};

const channelPaths: Record<string, Channel> = {
  '/posts': 'social', '/emails': 'email', '/emails/my-emails': 'email', '/sms': 'messages', '/seo': 'seo',
};

export function nativeChannelDestination(value: string): NativeChannelRoute | null {
  if (!value.startsWith('/') || value.startsWith('//')) return null;
  const url = new URL(value, 'https://shivkara.ai');
  if (url.origin !== 'https://shivkara.ai') return null;
  const channel = channelPaths[url.pathname.replace(/\/$/, '')];
  if (!channel) return null;
  const allowed = new Set(['month', 'date', 'tab', 'platform']);
  if ([...url.searchParams.keys()].some(key => !allowed.has(key))) return null;
  const selectedDate = url.searchParams.get('date') || '';
  const selectedMonth = url.searchParams.get('month') || '';
  const date = /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(selectedDate) ? selectedDate : undefined;
  const month = date?.slice(0, 7) ?? (/^\d{4}-(0[1-9]|1[0-2])$/.test(selectedMonth) ? selectedMonth : undefined);
  const tab = (url.searchParams.get('tab') || '').toLowerCase();
  const selectedPlatform = (url.searchParams.get('platform') || '').toUpperCase();
  const platform = ['INSTAGRAM', 'FACEBOOK', 'LINKEDIN', 'X', 'TIKTOK', 'YOUTUBE', 'GBP'].includes(selectedPlatform) ? selectedPlatform : undefined;
  const status = tab === 'drafts' || tab === 'draft' ? 'draft'
    : tab === 'upcoming' || tab === 'scheduled' ? 'scheduled'
    : tab === 'published' || tab === 'sent' ? 'published'
    : tab === 'topics' || tab === 'topic' ? 'topic'
    : tab === 'attention' ? 'attention' : 'all';
  return { channel, ...(month ? { month } : {}), ...(date ? { date } : {}), ...(platform ? { platform } : {}), status };
}

export function nativeMonthlyDestination(value: string): { format: Format; channel: Channel; month?: string; brief?: string } | null {
  if (!value.startsWith('/') || value.startsWith('//')) return null;
  const url = new URL(value, 'https://shivkara.ai');
  if (url.origin !== 'https://shivkara.ai') return null;
  const path = url.pathname.replace(/\/$/, '');
  const pair = path === '/posts' && url.searchParams.get('plan') === '1' ? { format: 'month', channel: 'social' }
    : path === '/seo' && url.searchParams.get('plan') === '1' ? { format: 'articleMonth', channel: 'seo' }
    : path === '/sms/generate-month' ? { format: 'messageMonth', channel: 'messages' }
    : path === '/emails/generate-month' || path === '/emails/plan' ? { format: 'emailMonth', channel: 'email' }
    : null;
  if (!pair) return null;
  const supported = new Set(path === '/posts' ? ['plan', 'planMonth', 'month', 'idea'] : path === '/seo' ? ['plan', 'planMonth', 'month', 'idea'] : ['planMonth', 'month', 'idea']);
  if ([...url.searchParams.keys()].some(key => !supported.has(key))) return null;
  const selectedMonth = url.searchParams.get('planMonth') || url.searchParams.get('month') || '';
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(selectedMonth) ? selectedMonth : undefined;
  const fragment = new URLSearchParams(url.hash.slice(1));
  const brief = (url.searchParams.get('idea') || fragment.get('idea') || '').trim().slice(0, 3000);
  return { format: pair.format as Format, channel: pair.channel as Channel, ...(month ? { month } : {}), ...(brief ? { brief } : {}) };
}

export function nativeCreateDestination(value: string): { format: 'post' | 'message'; month?: string; date?: string; brief?: string } | null {
  if (!value.startsWith('/') || value.startsWith('//')) return null;
  const url = new URL(value, 'https://shivkara.ai');
  if (url.origin !== 'https://shivkara.ai') return null;
  const format = url.pathname === '/posts/new' ? 'post' : url.pathname === '/sms/new' ? 'message' : null;
  if (!format) return null;
  // Keep specialized web create routes (for example a selected Shopify product)
  // in their editor until the native wizard can carry that context through save.
  const supported = new Set(['date', 'month', 'idea', 'topic']);
  if ([...url.searchParams.keys()].some(key => !supported.has(key))) return null;
  const selectedDate = url.searchParams.get('date') ?? '';
  const selectedMonth = url.searchParams.get('month') ?? '';
  const date = /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(selectedDate) ? selectedDate : undefined;
  const month = date?.slice(0, 7) ?? (/^\d{4}-(0[1-9]|1[0-2])$/.test(selectedMonth) ? selectedMonth : undefined);
  const fragment = new URLSearchParams(url.hash.slice(1));
  const brief = (url.searchParams.get('idea') || url.searchParams.get('topic') || fragment.get('idea') || fragment.get('topic') || '').trim().slice(0, 3000);
  return { format, ...(month ? { month } : {}), ...(date ? { date } : {}), ...(brief ? { brief } : {}) };
}

const manageRoutes: Record<string, ManageDestination['view']> = {
  '/manage': 'directory', '/brand-dna': 'brand', '/brand-book': 'brand', '/connections': 'connections', '/agents': 'agents',
  '/patients': 'customers', '/support': 'support', '/subscription': 'subscription', '/profile': 'profile',
  '/account': 'profile', '/settings': 'profile', '/settings/business': 'businesses', '/settings/billing': 'subscription',
  '/credits': 'subscription', '/upgrade': 'subscription', '/businesses': 'businesses', '/notifications': 'notifications',
};

export function nativeDestination(value: string): { screen: 'manage'; destination: ManageDestination } | { screen: 'contentLibrary'; destination: ContentEntry } | { screen: 'ads' } | { screen: 'disabled' } | null {
  if (!value.startsWith('/') || value.startsWith('//')) return null;
  const url = new URL(value, 'https://shivkara.ai');
  if (url.origin !== 'https://shivkara.ai') return null;
  const path = url.pathname.replace(/\/$/, '') || '/';
  if (/^\/onboarding(?:\/|$)/.test(path) || path === '/businesses/new' || path === '/businesses' && url.searchParams.get('new') === '1') {
    return { screen: 'manage', destination: { view: 'add-business' } };
  }
  if (/^\/(?:offerings|services|settings\/ai-training|settings\/ai-learning|training)(?:\/|$)/.test(path) ||
    (path === '/brand-dna' && ['training', 'services'].includes(url.searchParams.get('tab') || ''))) return { screen: 'disabled' };
  if (/^\/(?:media|products|videos|content|studio)(?:\/|$)/.test(path)) {
    const generate = url.searchParams.get('generate') ?? url.searchParams.get('mode');
    return { screen: 'contentLibrary', destination: { section: path.startsWith('/products') ? 'products' : 'media',
      mode: generate === 'image' || generate === 'video' ? generate : path === '/studio/images' ? 'image' : undefined,
      mediaType: path === '/media/audio' ? 'audio' : path === '/videos' || url.searchParams.get('type') === 'video' ? 'video' : undefined } };
  }
  if (path === '/ads') return { screen: 'ads' };
  if (path === '/brand-dna/monthly' || path === '/brand-dna' && (url.searchParams.get('tab') === 'monthly' || url.searchParams.get('section') === 'monthly')) return { screen: 'manage', destination: { view: 'months' } };
  if (path.startsWith('/brand-dna/')) return { screen: 'manage', destination: { view: 'brand', ...(path === '/brand-dna/generate' ? { id: 'generate' } : {}) } };
  const supportId = path.match(/^\/support\/([\w-]+)$/)?.[1] ?? url.searchParams.get('ticket') ?? undefined;
  const view = manageRoutes[path] ?? (supportId && path.startsWith('/support/') ? 'support' : undefined);
  if (view === 'subscription') {
    const tab = url.searchParams.get('view');
    const id = path === '/upgrade' || url.searchParams.has('plan') ? 'plans'
      : path === '/credits' || tab === 'topup' ? 'credits'
      : tab === 'plans' || tab === 'credits' || tab === 'invoices' ? tab : undefined;
    return { screen: 'manage', destination: { view, ...(id ? { id } : {}) } };
  }
  return view ? { screen: 'manage', destination: { view, ...(view === 'support' && supportId && /^[\w-]+$/.test(supportId) ? { id: supportId } : {}) } } : null;
}
