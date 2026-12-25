export const workspaceOrigin = 'https://shivkara.ai';

export const moduleGroups = [
  ['operations', 'Daily operations'],
  ['publishing', 'Publishing'],
  ['growth', 'Growth & reporting'],
  ['library', 'Studio & library'],
  ['business', 'Business tools'],
  ['agents', 'AI agents'],
  ['account', 'Account & settings'],
  ['help', 'Help & support'],
  ['admin', 'Administration'],
] as const;

export type Group = typeof moduleGroups[number][0];
type Path = `/${string}`;
type Entry = [title: string, path: Path, detail: string, aliases?: Path[]];
export type Module = { title: string; path: Path; detail: string; group: Group; aliases: readonly Path[] };

const sections: Record<Group, Entry[]> = {
  operations: [
    ['Today', '/dashboard', 'Overview, activity and priorities'],
    ['Unified inbox', '/inbox', 'Conversations, contact history and replies'],
    ['Calls', '/calls', 'Call history, recordings and follow-ups'],
    ['Marketing calendar', '/marketing-calendar', 'Schedule, backlog and upcoming work'],
    ['Approvals', '/approvals', 'Items that need your review'],
    ['Leads', '/leads', 'Search your pipeline and open conversations'],
    ['Reminders', '/reminders', 'Follow-ups and reminders'],
    ['Notifications', '/notifications', 'Updates from your business'],
  ],
  publishing: [
    ['Marketing', '/marketing', 'Channels and upcoming publications'],
    ['Social posts', '/posts', 'Drafts, media and scheduled posts'],
    ['Create post', '/posts/new', 'Create and publish a social post'],
    ['Social settings', '/posts/settings', 'Post and publishing preferences'],
    ['Email campaigns', '/emails', 'Drafts and delivery calendar', ['/emails/my-emails', '/emails/plan']],
    ['Create email', '/emails/new', 'Build, preview and deliver an email'],
    ['Email generator', '/emails/generate-email', 'Generate email content from a prompt'],
    ['Email monthly plan', '/emails/generate-month', 'Generate a month of email campaigns'],
    ['Messages', '/sms', 'SMS campaigns, delivery and history'],
    ['Create SMS', '/sms/new', 'Write and schedule a message'],
    ['SMS monthly plan', '/sms/generate-month', 'Build a message calendar'],
    ['SEO & Blog', '/seo', 'Articles, topics and publishing'],
    ['Create SEO article', '/seo/new', 'Build an article and prepare its images'],
  ],
  growth: [
    ['Ads', '/ads', 'Ad creatives, campaign spend and performance'],
    ['Campaigns', '/campaigns', 'Campaign activity and results'],
    ['Reviews', '/reputation', 'Reputation, feedback and replies', ['/reputation/reviews']],
    ['SEO audit', '/seo-monitor', 'Website findings and search performance'],
    ['Reports', '/reports', 'Channel performance and results'],
    ['Audit history', '/reports/audit', 'Recent business activity'],
  ],
  library: [
    ['Creative studio', '/studio', 'AI creative tools', ['/content']],
    ['Image studio', '/studio/images', 'Create and edit images'],
    ['Media library', '/media', 'Manage images and creative assets'],
    ['Videos', '/media?type=video', 'Browse video projects', ['/videos']],
    ['Generate video', '/media?generate=video', 'Start a video project'],
    ['Audio library', '/media/audio', 'Find sound and music assets'],
    ['Website builder', '/website-builder', 'Edit and manage business sites'],
    ['Brand DNA', '/brand-dna', 'Voice, colors and audience'],
    ['Generate Brand DNA', '/brand-dna/generate', 'Create or refresh your brand profile'],
    ['Brand book', '/brand-book', 'Review your brand guidelines', ['/brand-dna/book']],
  ],
  business: [
    ['Customers', '/patients', 'Contacts and customer records'],
    ['Products', '/products', 'Catalog and collections'],
    ['Education', '/education', 'Education resources and programs'],
    ['Forms', '/forms', 'Lead capture, forms and submissions'],
    ['Connections', '/connections', 'Connected platforms and accounts'],
    ['Business system sync', '/pms', 'Practice and business integrations'],
    ['Your businesses', '/businesses', 'Switch or set up a business'],
  ],
  agents: [
    ['AI agents', '/agents', 'Agent setup, activity and usage'],
    ['Agent workflow', '/agents/workflow', 'Review how your agents work together'],
    ['Social agent', '/agents/social', 'Social content and scheduling'],
    ['SEO agent', '/agents/seo', 'Search and content automation'],
    ['Email agent', '/agents/email', 'Email drafts and campaigns'],
    ['Inbox agent', '/agents/messaging', 'Message assistance and replies'],
    ['Calls agent', '/agents/voice', 'Call handling and follow-ups'],
    ['Lead coordinator', '/agents/coordinator', 'Lead assignment and follow-ups', ['/agents/lead']],
  ],
  account: [
    ['Profile', '/profile', 'Account details and preferences', ['/account', '/settings']],
    ['Business settings', '/settings/business', 'Business details and configuration'],
    ['Subscription', '/subscription', 'Plan, usage and billing'],
    ['Billing & plans', '/settings/billing', 'Manage plans and billing', ['/upgrade']],
    ['Credits', '/subscription?view=credits', 'Review your AI credits', ['/credits']],
    ['AI models', '/settings/ai-models', 'Model choices and capabilities', ['/ai-models']],
    ['AI providers', '/settings/ai-providers', 'Generation provider preferences'],
  ],
  help: [
    ['Help center', '/help', 'Find answers and product information'],
    ['Support', '/support', 'Contact support and view requests'],
    ['Setup guide', '/docs/setup-guide', 'Get your business connected'],
  ],
  admin: [
    ['Admin dashboard', '/admin', 'Platform and business overview'],
    ['Admin notifications', '/admin/notifications', 'Platform updates'],
    ['Accounts', '/admin/accounts', 'Manage account access'],
    ['Admin businesses', '/admin/businesses', 'Business configuration and status'],
    ['Admin support', '/admin/support', 'Support queue'],
    ['Support cases', '/admin/cases', 'Manage case history'],
    ['Inquiries', '/admin/inquiries', 'Review incoming inquiries'],
    ['Post templates', '/admin/social-templates', 'Manage social templates'],
    ['Website templates', '/admin/website-templates', 'Manage website templates'],
    ['AI providers & models', '/admin/ai-providers', 'Manage platform AI providers'],
    ['Admin AI models', '/admin/ai-models', 'Manage the model catalog'],
    ['AI keys & funding', '/admin/ai-keys', 'Manage provider credentials and funding'],
    ['Generation contract', '/admin/generator-contract', 'Review content generator configuration'],
    ['Subscription plans', '/admin/plans', 'Manage plans'],
    ['Subscriptions', '/admin/subscriptions', 'Review account subscriptions'],
    ['Credit administration', '/admin/credits', 'Review and manage credit usage'],
    ['Payments', '/admin/payments', 'Review payment activity'],
    ['Invoices', '/admin/invoices', 'Manage billing invoices'],
    ['Provider billing', '/admin/provider-billing', 'Review AI provider charges'],
    ['Admin profile', '/admin/profile', 'Manage your admin profile'],
    ['Admin settings', '/admin/settings', 'Platform settings'],
  ],
};

export const modules: Module[] = moduleGroups.flatMap(([group]) => sections[group].map(([title, path, detail, aliases = []]) => ({ title, path, detail, aliases, group })));

export function workspaceUrl(path: string) {
  const url = new URL(path, workspaceOrigin);
  if (!path.startsWith('/') || url.origin !== workspaceOrigin) throw new Error('Invalid Shivkara destination.');
  return url.href;
}

export function seoMonthPlannerPath(month?: string, idea?: string) {
  const query = new URLSearchParams({ plan: '1' });
  if (month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month)) query.set('planMonth', month);
  const brief = idea?.trim().slice(0, 4000);
  const fragment = brief ? '#' + new URLSearchParams({ idea: brief }).toString() : '';
  return `/seo?${query}${fragment}`;
}

export function messageWorkspacePath(plan: boolean, date?: string, idea?: string) {
  const query = new URLSearchParams();
  if (date && /^\d{4}-(0[1-9]|1[0-2])(?:-\d{2})?$/.test(date)) {
    if (plan) query.set('month', date.slice(0, 7));
    else if (date.length === 10) query.set('date', date);
  }
  const brief = idea?.trim().slice(0, 1500);
  return `/sms/${plan ? 'generate-month' : 'new'}${query.size ? '?' + query : ''}${brief ? '#' + new URLSearchParams({ idea: brief }) : ''}`;
}

export function socialWorkspacePath(plan: boolean, month: string, date?: string, idea?: string) {
  const query = new URLSearchParams();
  const selectedDate = date && /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(date) ? date : undefined;
  const selectedMonth = selectedDate?.slice(0, 7) ?? month;
  const brief = idea?.trim().slice(0, 1500);
  if (plan) {
    query.set('plan', '1');
    query.set('planMonth', selectedMonth);
    return `/posts?${query}${brief ? '#' + new URLSearchParams({ idea: brief }) : ''}`;
  }
  if (selectedDate) query.set('date', selectedDate);
  else if (/^\d{4}-(0[1-9]|1[0-2])$/.test(selectedMonth)) query.set('month', selectedMonth);
  if (brief) query.set('idea', brief);
  return `/posts/new${query.size ? '?' + query : ''}`;
}

export function readWorkspacePath(value: string) {
  try {
    const url = new URL(value);
    return url.origin === workspaceOrigin ? url.pathname : null;
  } catch {
    return null;
  }
}

export function isMarketingPath(path: string | null) {
  return !!path && /^\/(?:marketing(?:-calendar)?|posts|emails|sms|seo|campaigns)(?:\/|$)/.test(path);
}

export function isAccountScreen(path: string | null) {
  if (!path) return true;
  return path === '/' || /^\/(login|signup|forgot-password|reset-password|onboarding)(?:\/|$)/.test(path);
}

export function moduleForPath(path: string | null) {
  if (!path) return undefined;
  const clean = path.replace(/\/$/, '');
  const exact = modules.find((module) => module.path === clean || module.aliases.includes(clean as Path));
  return exact ?? modules.filter((module) => clean.startsWith(`${module.path}/`)).sort((first, second) => second.path.length - first.path.length)[0];
}

export function findModules(query: string, isAdmin: boolean, group?: Group) {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  return modules.filter((item) => {
    if ((!isAdmin && item.group === 'admin') || (group && item.group !== group)) return false;
    const category = moduleGroups.find(([key]) => key === item.group)?.[1] ?? '';
    const searchable = [item.title, item.detail, item.path, category, ...item.aliases].join(' ').toLowerCase();
    return words.every((word) => searchable.includes(word));
  });
}

