export type MonthlyFormat = 'month' | 'emailMonth' | 'articleMonth' | 'messageMonth';
export type Format = 'post' | 'email' | 'article' | 'message' | MonthlyFormat;
export type Platform = 'FACEBOOK' | 'INSTAGRAM' | 'LINKEDIN' | 'X' | 'TIKTOK' | 'YOUTUBE' | 'GBP';
export type MonthCount = 4 | 8 | 12;
export type Defaults = { platform: Platform; count: MonthCount };
export type SocialTopicFields = { brief: Record<string, unknown>; format: string; mediaType: string; publishTime: string; timezone: string; id?: string; updatedAt?: string };
export type Draft = { title: string; body: string; date?: string; category?: string; keywords?: string; ctaText?: string; ctaUrl?: string; context?: Record<string, unknown>; key?: string; social?: SocialTopicFields };
export type MessageReferences = { collections: string[]; productIds: string[]; serviceIds: string[]; educationIds: string[]; newsUrl: string };
export type PlanOptions = { timezone?: string; existing?: string[]; campaignType?: string; occasion?: string; messageReferences?: MessageReferences;
  socialContext?: Record<string, unknown>; messageConfig?: Record<string, unknown> };
export type WorkspaceRequest = { path: string; method: 'POST' | 'PATCH'; body: Record<string, unknown> };
export type Request = (request: WorkspaceRequest) => Promise<unknown>;

export const initialDefaults: Defaults = { platform: 'FACEBOOK', count: 8 };
export const platforms = { FACEBOOK: 'Facebook', INSTAGRAM: 'Instagram', LINKEDIN: 'LinkedIn', X: 'X', TIKTOK: 'TikTok', YOUTUBE: 'YouTube', GBP: 'Google Business' } as const;
export const monthCounts = [4, 8, 12] as const;

export const formats = {
  post: { title: 'Social post', detail: 'Create a caption in your brand voice.', prompt: 'What are you posting about?', field: 'Caption' },
  email: { title: 'Email', detail: 'Draft a subject and email together.', prompt: 'What should this email do?', field: 'Email body' },
  article: { title: 'SEO article', detail: 'Turn a topic into a complete draft.', prompt: 'What should the article cover?', field: 'Article' },
  message: { title: 'SMS message', detail: 'Write a short update or offer.', prompt: 'What should the message say?', field: 'Message' },
  month: { title: 'Social monthly plan', detail: 'Plan a month of social topics.', prompt: 'What should the month focus on?', field: 'Creative brief' },
  emailMonth: { title: 'Email monthly plan', detail: 'Build an email calendar.', prompt: 'What should your emails cover?', field: 'Email brief' },
  articleMonth: { title: 'SEO monthly plan', detail: 'Plan article topics and briefs.', prompt: 'What should your blog cover?', field: 'Article brief' },
  messageMonth: { title: 'SMS monthly plan', detail: 'Build a calendar of message topics.', prompt: 'What should your messages cover?', field: 'Message' },
} as const;

export const draftDestinations: Record<Format, string> = { post: '/posts?tab=drafts', email: '/emails', article: '/seo', message: '/sms', month: '/posts', emailMonth: '/emails', articleMonth: '/seo', messageMonth: '/sms' };
export const monthlyFormats = ['month', 'emailMonth', 'messageMonth', 'articleMonth'] as const;
export const monthlyCounts = [2, 4, 8, 12] as const;

const generationPaths = new Set(['/api/ai/post-suggest', '/api/ai/generate-email', '/api/ai/email-full-generate', '/api/ai/write-article', '/api/ai/email-suggest', '/api/ai/seo-topics', '/api/ai/content-options', '/api/social/topics/generate', '/api/social/topics/drafts', '/api/ads/generate-copy']);
const postPaths = new Set([...generationPaths, '/api/posts', '/api/social/drafts', '/api/campaigns', '/api/emails/planner/topics', '/api/seo/posts', '/api/social/topics', '/api/sms/workspace', '/api/ads/campaigns', '/api/media/bulk']);

export function isGenerationRequest(request: WorkspaceRequest) {
  return generationPaths.has(request.path) || isSavedGeneration(request) || (request.path === '/api/sms/workspace' && request.body.operation === 'copy.generate');
}

export function isSavedGeneration(request: WorkspaceRequest) {
  return request.path === '/api/social/topics/drafts' || (request.path === '/api/sms/workspace' && request.body.operation === 'topics.generate');
}

export function isMonthly(format: Format): format is MonthlyFormat {
  return monthlyFormats.some((monthly) => format === monthly);
}

export function isComposeRequest({ method, path, body }: WorkspaceRequest) {
  if (path === '/api/ai/content-options') return method === 'POST' && !!body.draft && typeof body.draft === 'object';
  if (path === '/api/ads/campaigns') return method === 'POST' && body.launchNow === false;
  if (path === '/api/media/bulk') return method === 'POST' && (body.action === 'approve' || body.action === 'unapprove');
  if (path === '/api/social/topics/generate') return method === 'POST' && body.generateDrafts === false && !body.topic;
  if (path === '/api/sms/workspace') return method === 'POST' && (body.operation === 'copy.generate' || body.operation === 'topics.generate' || (body.operation === 'save' && body.action === 'draft'));
  return method === 'POST' ? postPaths.has(path) : method === 'PATCH' && /^\/api\/seo\/posts\/[a-zA-Z0-9_-]+$/.test(path);
}

export async function suggestAd(request: Request, goal: string, service: string) {
  const result = object(await request({ path: '/api/ads/generate-copy', method: 'POST', body: { goal, service, platforms: ['FACEBOOK', 'INSTAGRAM'] } }));
  const copy = object(result.copy);
  const title = text(copy.headline);
  const body = text(copy.description);
  if (!title || !body) throw new Error('No ad copy came back. Try adding details about your offer.');
  return { title, body, cta: text(copy.ctaButton) || 'Learn More' };
}

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? value as Record<string, unknown> : {};
}

function text(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

function list(value: unknown) {
  return Array.isArray(value) ? value.map(object) : [];
}

function listText(value: unknown) {
  return Array.isArray(value) ? value.map(text).filter(Boolean) : [];
}

export function topicKey() {
  // Each review row keeps one opaque ID for the server's idempotent create.
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (symbol) => {
    const nibble = Math.floor(Math.random() * 16);
    return (symbol === 'x' ? nibble : (nibble & 3) | 8).toString(16);
  });
}

function socialBrief(month: string, platform: Platform, campaignType: string, occasion?: string) {
  return { month, platform, platforms: [platform], postType: campaignType, occasions: occasion ? [occasion] : [], imageCount: 1 };
}

export function buildSocialTopic(draft: Draft, defaults: Defaults, date: string, timezone?: string) {
  const brief = draft.social?.brief || socialBrief(date.slice(0, 7), defaults.platform, draft.category || 'Educational / How-to');
  return {
    ...(draft.social?.id ? { id: draft.social.id, updatedAt: draft.social.updatedAt } : { clientKey: draft.key || topicKey() }),
    title: draft.title.trim().slice(0, 250),
    description: draft.body.trim().slice(0, 2000),
    brief: { ...brief, month: date.slice(0, 7) },
    format: draft.social?.format || 'post',
    mediaType: draft.social?.mediaType || 'image',
    publishDate: date,
    publishTime: draft.social?.publishTime || '10:00',
    timezone: draft.social?.timezone || timezone || Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
}

export async function saveSocialPlan(request: Request, drafts: Draft[], defaults: Defaults, timezone?: string) {
  return request({ method: 'POST', path: '/api/social/topics', body: {
    topics: drafts.map((draft) => buildSocialTopic(draft, defaults, draft.date || nextPlanDate(monthOptions()[0].value, 0, 1), timezone)),
  } });
}

export function monthOptions(now = new Date()) {
  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() + index, 1, 12);
    const month = String(date.getMonth() + 1).padStart(2, '0');
    return { value: `${date.getFullYear()}-${month}`, label: date.toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) };
  });
}

export function nextPlanDate(month: string, index: number, count: number, suggested?: unknown, now = new Date()) {
  const [year, number] = month.split('-').map(Number);
  const days = new Date(year, number, 0).getDate();
  const first = month === monthOptions(now)[0].value ? Math.min(days, now.getDate() + 1) : 1;
  const evenlySpaced = first + Math.floor(index * (days - first + 1) / count);
  const day = typeof suggested === 'number' && Number.isInteger(suggested) && suggested >= first && suggested <= days ? suggested : evenlySpaced;
  return `${month}-${String(day).padStart(2, '0')}`;
}

export async function suggestCampaign(request: Request, month: string, goal: string, channel: string) {
  const result = object(await request({ path: '/api/ai/content-options', method: 'POST', body: { month, draft: {
    kind: 'emailTypes', name: '', prompt: `Recommend one doable ${channel} marketing idea and first step for this goal. Keep it short and specific. Goal: ${goal.trim().slice(0, 320)}`,
  } } }));
  const preset = object(result.preset);
  const title = text(preset.name);
  const body = text(preset.prompt);
  if (!title || !body) throw new Error('No idea came back. Try a clearer goal.');
  return { title, body };
}

export async function generateDraft(request: Request, format: Format, prompt: string, defaults: Defaults, month: string, count = defaults.count as number, options: PlanOptions = {}): Promise<Draft[]> {
  const brief = prompt.trim();
  const campaignType = options.campaignType || (format === 'month' ? 'Educational / How-to' : 'Newsletter');
  const occasion = options.occasion?.trim() || 'Evergreen';
  let drafts: Draft[];

  switch (format) {
    case 'post': {
      const socialMonth = text(options.socialContext?.scheduleDate).slice(0, 7) || month;
      const socialContext = { ...options.socialContext, month: socialMonth, platform: defaults.platform, platforms: [defaults.platform],
        topic: brief, postType: campaignType, occasions: options.occasion ? [options.occasion] : [] };
      const result = object(await request({ method: 'POST', path: '/api/ai/post-suggest', body: {
        prompt: brief, platform: defaults.platform, postType: campaignType, socialContext,
      } }));
      drafts = list(result.posts).slice(0, 1).map((post) => ({ key: topicKey(), title: brief,
        body: [text(post.caption), text(post.hashtags)].filter(Boolean).join('\n\n'),
        context: { socialBrief: socialContext, scheduleDate: options.socialContext?.scheduleDate, scheduleTime: options.socialContext?.scheduleTime },
      }));
      break;
    }
    case 'email': {
      const result = object(await request({ method: 'POST', path: '/api/ai/generate-email', body: { topic: brief } }));
      drafts = [{ title: text(result.subject), body: text(result.body) }];
      break;
    }
    case 'article': {
      const result = object(await request({ method: 'POST', path: '/api/ai/write-article', body: { idea: { title: brief.slice(0, 150), description: brief }, size: 'small' } }));
      drafts = [{ title: text(object(result.richContent).title) || brief.slice(0, 150), body: text(result.article) }];
      break;
    }
    case 'message': {
      const messageConfig = { channel: 'sms', ...options.messageConfig, direction: brief, ...options.messageReferences,
        emailTypes: [campaignType], occasions: options.occasion ? [options.occasion] : [] };
      const result = object(await request({ method: 'POST', path: '/api/sms/workspace', body: {
        operation: 'copy.generate', title: brief.slice(0, 120), description: brief, config: messageConfig,
      } }));
      drafts = [{ title: text(result.title) || brief.slice(0, 120), body: text(result.body), context: messageConfig }];
      break;
    }
    case 'month': {
      const planBrief = socialBrief(month, defaults.platform, campaignType, options.occasion);
      const result = object(await request({ method: 'POST', path: '/api/social/topics/generate', body: {
        brief: planBrief, count, prompt: brief, generateDrafts: false, mix: { images: count, reels: 0, videos: 0 },
        existing: (options.existing ?? []).map((title) => title.slice(0, 250)).slice(-200),
      } }));
      drafts = list(result.topics).slice(0, count).map((topic, index) => ({
        key: topicKey(), title: text(topic.title), body: text(topic.description),
        date: text(topic.publishDate) || nextPlanDate(month, index, count),
        social: {
          brief: { ...planBrief, ...object(topic.brief) },
          format: text(topic.format) || 'post', mediaType: text(topic.mediaType) || 'image',
          publishTime: text(topic.publishTime) || '10:00', timezone: options.timezone || text(topic.timezone),
        },
      }));
      break;
    }
    case 'emailMonth': {
      const result = object(await request({ method: 'POST', path: '/api/ai/email-suggest', body: {
        planMonth: month, count, prompt: brief.slice(0, 500), autoSelectCatalogue: true,
        topicAssignments: Array.from({ length: count }, () => ({ emailType: campaignType, occasion })),
        excludeSubjects: (options.existing ?? []).map((title) => title.slice(0, 200)).slice(-30),
      } }));
      drafts = list(result.topics).slice(0, count).map((topic, index) => ({
        title: text(topic.subject), body: text(topic.preview), category: campaignType, date: nextPlanDate(month, index, count),
        context: { occasion, collections: listText(topic.collections), productIds: listText(topic.productIds), serviceIds: listText(topic.serviceIds), educationIds: listText(topic.educationIds) },
      }));
      break;
    }
    case 'articleMonth': {
      const result = object(await request({ method: 'POST', path: '/api/ai/seo-topics', body: { month, count, scope: 'plan', hint: brief, existing: (options.existing ?? []).map((title) => title.slice(0, 500)).slice(-200) } }));
      drafts = list(result.topics).slice(0, count).map((topic, index) => ({
        title: text(topic.title), body: text(topic.description) || text(topic.title), category: text(topic.category), keywords: text(topic.keywords), context: object(topic.context),
        date: nextPlanDate(month, index, count),
      }));
      break;
    }
    case 'messageMonth': {
      throw new Error('Use the SMS planner to add monthly topics.');
    }
  }

  const valid = drafts.filter((draft) => format === 'month' ? draft.title : draft.body && (!isMonthly(format) || draft.title));
  if (!valid.length) throw new Error('The generation service returned no usable content. Try again or continue manually.');
  return valid;
}

export async function generateMessagePlan(request: Request, month: string, count: number, brief: string, options: PlanOptions) {
  const result = object(await request({ method: 'POST', path: '/api/sms/workspace', body: {
    operation: 'topics.generate', month, count, channels: ['sms'], types: [options.campaignType || 'Customer update'],
    occasions: [options.occasion || 'Evergreen'],
    config: { channel: 'sms', direction: brief, timezone: options.timezone, ...options.messageReferences },
  } }));
  const added = list(result.topics).length;
  if (!added) throw new Error('No topics were returned. Check the SMS month in Planner before trying again.');
  return added;
}

function emailHtml(body: string) {
  return body.split(/\n\s*\n/).map((paragraph) => `<p>${paragraph.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>')}</p>`).join('');
}

export function planTimestamp(date: string, timezone?: string, time = '12:00') {
  const safeTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? time : '12:00';
  if (!timezone) return new Date(`${date}T${safeTime}:00`).toISOString();
  const noon = Date.parse(`${date}T${safeTime}:00Z`);
  try {
    const format = new Intl.DateTimeFormat('en', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    const parts = Object.fromEntries(format.formatToParts(noon).map((part) => [part.type, Number(part.value)]));
    const local = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
    return new Date(noon * 2 - local).toISOString();
  } catch {
    return new Date(`${date}T${safeTime}:00`).toISOString();
  }
}

function plannedSeoFields(draft: Draft, date: string) {
  return { title: draft.title.trim(), description: draft.body.trim(), category: draft.category, keywords: draft.keywords,
    ctaText: draft.ctaText, ctaUrl: draft.ctaUrl, context: { ...draft.context, description: draft.body.trim() },
    status: 'draft', publishDate: date, embedEnabled: false };
}

export async function saveDraft(request: Request, format: Format, draft: Draft, defaults: Defaults, articleId?: string, onArticleCreated?: (id: string) => void, timezone?: string) {
  const body = draft.body.trim();
  if (format === 'month') return saveSocialPlan(request, [draft], defaults, timezone);
  if (!body && format !== 'post') throw new Error('Write something before saving.');
  const name = draft.title.trim() || formats[format].title;
  const next = new Date(Date.now() + 86400000);
  const contextDate = text(draft.context?.scheduleDate);
  const selectedDate = /^\d{4}-\d{2}-\d{2}$/.test(contextDate) ? contextDate
    : draft.date && /^\d{4}-\d{2}-\d{2}$/.test(draft.date) ? draft.date : undefined;
  const selectedTime = text(draft.context?.scheduleTime);
  const scheduledAt = selectedDate ? planTimestamp(selectedDate, timezone, selectedTime || '12:00') : next.toISOString();

  switch (format) {
    case 'post': {
      const socialBrief = object(draft.context?.socialBrief);
      const date = selectedDate || next.toISOString().slice(0, 10);
      const socialFormat = text(socialBrief.contentFormat);
      const video = socialFormat === 'reel' || socialFormat === 'video';
      const brief = { ...socialBrief, month: date.slice(0, 7), platform: defaults.platform, platforms: [defaults.platform],
        topic: text(socialBrief.topic) || name, postType: text(socialBrief.postType) || draft.category || 'Promotion' };
      return request({ method: 'POST', path: '/api/social/drafts', body: { key: draft.key || topicKey(), state: {
        version: 1, brief, caption: body, description: '', hashtags: '', images: [], video: null,
        imagePrompt: '', videoPrompt: '', platforms: [defaults.platform], date,
        time: /^([01]\d|2[0-3]):[0-5]\d$/.test(selectedTime) ? selectedTime : '10:00',
        timezone: timezone || Intl.DateTimeFormat().resolvedOptions().timeZone, requireApproval: false,
        mediaKind: video ? 'video' : 'photo', previewMedia: video ? 'video' : 'photo',
        imageIndex: 0, step: 'content', referenceSeed: '', selectionTopic: name,
        previousSelectionIds: [], removedUrls: [], pendingVideoJob: null,
      } } });
    }
    case 'email':
      return request({ method: 'POST', path: '/api/campaigns', body: { name, subject: name, body, htmlBody: emailHtml(body), channel: 'email', scheduledAt, status: 'draft' } });
    case 'message':
      return request({ method: 'POST', path: '/api/sms/workspace', body: { operation: 'save', name, body, action: 'draft',
        segment: text(draft.context?.audience) || 'all', config: { channel: 'sms', ...draft.context },
        ...(selectedDate ? { scheduledAt } : {}) } });
    case 'messageMonth':
      return request({ method: 'POST', path: '/api/sms/workspace', body: { operation: 'save', name, body, action: 'draft', scheduledAt } });
    case 'emailMonth': {
      const date = selectedDate ?? scheduledAt.slice(0, 10);
      return request({ method: 'POST', path: '/api/emails/planner/topics', body: { month: date.slice(0, 7), topics: [{
        title: name, description: body.slice(0, 3000), date, config: {
          emailTypes: [draft.category?.slice(0, 100) || 'Newsletter'], occasions: [text(draft.context?.occasion) || 'Evergreen'],
          collections: listText(draft.context?.collections), productIds: listText(draft.context?.productIds),
          serviceIds: listText(draft.context?.serviceIds), educationIds: listText(draft.context?.educationIds),
          direction: body.slice(0, 1500), timezone: timezone || Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
      }] } });
    }
    case 'articleMonth':
      return request({ method: 'POST', path: '/api/seo/posts', body: { ...plannedSeoFields(draft, selectedDate ?? scheduledAt.slice(0, 10)), title: name } });
    case 'article': {
      let id = articleId;
      if (!id) {
        const created = object(await request({ method: 'POST', path: '/api/seo/posts', body: { title: name, status: 'draft', publishDate: selectedDate ?? next.toISOString().slice(0, 10), embedEnabled: false } }));
        id = text(list(created.posts)[0]?.id);
        if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) throw new Error('The article draft was created. Open SEO & Blog to find it.');
        onArticleCreated?.(id);
      }
      return request({ method: 'PATCH', path: `/api/seo/posts/${id}`, body: { title: name, article: body, wordCount: body.split(/\s+/).length, status: 'done', autoPublish: false, embedEnabled: false } });
    }
  }
}

export type PlannedSeoDraft = { id: string; input: string; generated?: Record<string, unknown> };

export async function savePlannedSeoDraft(request: Request, draft: Draft, defaults: Defaults, options: {
  generateImages: boolean; timezone?: string; checkpoint?: PlannedSeoDraft;
  remember: (checkpoint: PlannedSeoDraft) => void;
}) {
  const date = draft.date && /^\d{4}-\d{2}-\d{2}$/.test(draft.date) ? draft.date : new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const fields = plannedSeoFields(draft, date);
  const input = JSON.stringify(fields);
  let progress = options.checkpoint;
  if (!progress) {
    const saved = object(await saveDraft(request, 'articleMonth', { ...draft, date }, defaults, undefined, undefined, options.timezone));
    const id = text(list(saved.posts)[0]?.id);
    if (!/^[\w-]+$/.test(id)) throw new Error('Could not confirm the saved topic. Check SEO & Blog before retrying.');
    progress = { id, input };
    options.remember(progress);
  } else if (progress.input !== input) {
    await request({ method: 'PATCH', path: `/api/seo/posts/${progress.id}`, body: fields });
    progress = { id: progress.id, input };
    options.remember(progress);
  }
  if (!options.generateImages) return false;
  const data = progress.generated ?? object(await request({ method: 'POST', path: '/api/ai/write-article', body: {
    postId: progress.id, size: 'full', idea: { title: draft.title.trim() },
  } }));
  const article = text(data.article);
  if (!article) throw new Error('No article text was returned. Retry to continue with the saved topic.');
  if (!progress.generated) options.remember({ ...progress, generated: data });
  const warning = text(data.imageWarning) || (!text(data.heroImageUrl) ? 'Hero image is missing. Open the draft to generate it.' : '');
  await request({ method: 'PATCH', path: `/api/seo/posts/${progress.id}`, body: {
    status: 'draft', embedEnabled: false, autoPublish: false, article, wordCount: article.split(/\s+/).length,
    richContent: data.richContent ?? null, heroImageUrl: data.heroImageUrl ?? null,
    sectionImageUrls: data.sectionImageUrls ?? {}, errorMsg: warning || null,
  } });
  return Boolean(warning);
}
