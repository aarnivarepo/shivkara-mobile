export type EmailDesign = {
  id: string; name: string; description: string; layout: string; color: string;
  audience: 'all' | 'ecommerce' | 'services'; active: boolean;
};

export type EmailProduct = {
  id: string; title: string; price: string; imageUrl: string; productUrl: string; description: string;
  originalPrice?: string; discountId?: string; discountEndsAt?: string | null; variantId?: string; shopifyProductId?: string;
};

export type EmailContent = {
  subject: string; headline: string; body: string; imageUrl: string;
  ctaText: string; ctaUrl: string; products: EmailProduct[];
};

export function emailCampaignDestination(value: string) {
  if (!value.startsWith('/') || value.startsWith('//')) return null;
  const url = new URL(value, 'https://shivkara.ai');
  const match = url.pathname.match(/^\/emails\/([\w-]+)\/edit\/?$/);
  if (url.origin !== 'https://shivkara.ai' || !match && url.pathname !== '/emails/new' && url.pathname !== '/emails/generate-email') return null;
  const supported = ['campaignId', 'emailType', 'topic', 'scheduledDate', 'date', 'month', 'from', 'step', 'tab'];
  if (Array.from(url.searchParams.keys()).some(key => !supported.includes(key))) return null;
  const campaignId = match?.[1] ?? url.searchParams.get('campaignId');
  if (campaignId && !/^[\w-]{1,100}$/.test(campaignId)) return null;
  const date = url.searchParams.get('scheduledDate') || url.searchParams.get('date') || '';
  const month = url.searchParams.get('month') || '';
  return {
    campaignId: campaignId || undefined,
    brief: url.searchParams.get('topic')?.slice(0, 1000),
    emailType: url.searchParams.get('emailType')?.slice(0, 150),
    date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : undefined,
    month: /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : undefined,
  };
}

const styles = {
  classic: { columns: 1, heading: 'left', fill: '#f7f2fa', compact: false },
  'product-grid': { columns: 2, heading: 'center', fill: '#f5eef9', compact: false },
  'sale-banner': { columns: 2, heading: 'center', fill: '#fff1e8', compact: false },
  catalog: { columns: 3, heading: 'left', fill: '#f5eef9', compact: true },
  story: { columns: 1, heading: 'left', fill: '#faf5ed', compact: false },
  minimal: { columns: 1, heading: 'left', fill: '#ffffff', compact: true },
  newsletter: { columns: 1, heading: 'left', fill: '#eef5f1', compact: false },
  testimonial: { columns: 1, heading: 'center', fill: '#f5eef9', compact: false },
  results: { columns: 2, heading: 'left', fill: '#eef5f1', compact: true },
  announcement: { columns: 1, heading: 'center', fill: '#fff1e8', compact: false },
} as const;

export function fallbackEmailDesign(ecommerce: boolean): EmailDesign {
  return { id: '', name: ecommerce ? 'Product grid' : 'Classic', description: '', layout: ecommerce ? 'product-grid' : 'classic', color: '#5c3980', audience: 'all', active: true };
}

export function publicEmailUrl(value: string) {
  try {
    const url = new URL(value.trim());
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}

export function emailPreviewDocument(html: string) {
  const base = '<base href="https://shivkara.ai/">';
  const head = /<head(?:\s[^>]*)?>/i;
  return head.test(html) ? html.replace(head, tag => tag + base)
    : html.replace(/^(?:<!doctype[^>]*>\s*)?/i, prefix => prefix + base);
}

const escapeHtml = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const image = (url: string) => publicEmailUrl(url) ? `<img src="${escapeHtml(publicEmailUrl(url))}" alt="" style="display:block;width:100%;height:auto;border-radius:10px">` : '';

export function emailLayoutColumns(layout: string) {
  return Object.hasOwn(styles, layout) ? styles[layout as keyof typeof styles].columns : 1;
}

export function renderMobileEmail(content: EmailContent, design: EmailDesign, brand: { name: string; logo?: string }) {
  const layout = Object.hasOwn(styles, design.layout) ? styles[design.layout as keyof typeof styles] : styles.classic;
  const accent = /^#[a-f\d]{6}$/i.test(design.color) ? design.color : '#5c3980';
  const padding = layout.compact ? 16 : 24;
  const paragraphs = content.body.trim().split(/\n\s*\n/).filter(Boolean)
    .map(text => `<p style="margin:0 0 15px">${escapeHtml(text).replace(/\n/g, '<br>')}</p>`).join('');
  const cells = content.products.map(product => {
    const link = publicEmailUrl(product.productUrl);
    const title = escapeHtml(product.title);
    return `<td valign="top" width="${100 / layout.columns}%" style="padding:6px"><div style="padding:10px;background:${layout.fill};border-radius:10px">
      ${image(product.imageUrl)}<p style="margin:8px 0 4px"><strong>${link ? `<a href="${escapeHtml(link)}" style="color:${accent}">${title}</a>` : title}</strong></p>
      ${product.originalPrice ? `<del>${escapeHtml(product.originalPrice)}</del> ` : ''}${escapeHtml(product.price)}
      ${product.description ? `<p style="margin:5px 0">${escapeHtml(product.description)}</p>` : ''}</div></td>`;
  });
  const rows = Array.from({ length: Math.ceil(cells.length / layout.columns) }, (_, index) =>
    `<tr>${cells.slice(index * layout.columns, (index + 1) * layout.columns).join('')}</tr>`).join('');
  const cta = publicEmailUrl(content.ctaUrl);
  const logo = brand.logo && publicEmailUrl(brand.logo);
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="color-scheme" content="light"><title>${escapeHtml(content.subject)}</title></head>
  <body style="margin:0;background:#ffffff;color:#241a2b;font:15px/1.55 Arial,sans-serif">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:590px;margin:0 auto">
    <tr><td style="padding:14px ${padding}px;background:${accent};color:#fff;font-weight:700">
      ${logo ? `<img src="${escapeHtml(logo)}" width="120" alt="${escapeHtml(brand.name)}" style="display:block;max-height:46px;width:auto;max-width:120px">` : escapeHtml(brand.name)}</td></tr>
    ${content.imageUrl ? `<tr><td style="padding:${padding}px ${padding}px 0">${image(content.imageUrl)}</td></tr>` : ''}
    <tr><td style="padding:${padding}px;text-align:${layout.heading};background:${layout.fill}"><h1 style="font-size:26px;line-height:1.2;margin:0">${escapeHtml(content.headline || content.subject)}</h1></td></tr>
    <tr><td style="padding:${padding}px">${paragraphs}${rows ? '<table role="presentation" width="100%" cellspacing="0" cellpadding="0">' + rows + '</table>' : ''}
      ${cta && content.ctaText ? `<p><a href="${escapeHtml(cta)}" style="display:inline-block;background:${accent};color:#fff;padding:10px 20px;border-radius:30px;text-decoration:none;font-weight:700">${escapeHtml(content.ctaText)}</a></p>` : ''}</td></tr>
  </table></body></html>`;
}

function formatter(timezone: string) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
}

function scheduleParts(date: Date, format: Intl.DateTimeFormat) {
  const parts = Object.fromEntries(format.formatToParts(date).map(part => [part.type, part.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

export function localEmailSchedule(instant: Date, timezone: string) {
  return scheduleParts(instant, formatter(timezone));
}

export function resolveEmailSchedule(date: string, time: string, timezone: string, now = Date.now()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error('Enter a valid date and time.');
  const target = new Date(`${date}T${time}:00Z`);
  if (!Number.isFinite(target.getTime()) || target.toISOString().slice(0, 10) !== date) throw new Error('Enter a valid delivery date.');
  const format = formatter(timezone);
  let instant = target.getTime();
  for (let attempt = 0; attempt < 3; attempt++) {
    const local = scheduleParts(new Date(instant), format);
    instant += target.getTime() - Date.parse(`${local.date}T${local.time}:00Z`);
  }
  const local = scheduleParts(new Date(instant), format);
  if (local.date !== date || local.time !== time) throw new Error('That time does not exist in the business timezone. Choose another time.');
  if (instant <= now) throw new Error('Choose a future delivery time.');
  return new Date(instant).toISOString();
}
