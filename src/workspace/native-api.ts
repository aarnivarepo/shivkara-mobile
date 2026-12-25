import { workspaceOrigin } from './modules';

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
export type NativeCall = { path: string; method?: Method; body?: Record<string, unknown> };
export type NativeFile = { uri: string; name: string; type: string; size: number };
export type NativeApi = <T>(call: NativeCall) => Promise<T>;
export type MediaUpload = (file: NativeFile, fields: Record<string, string>, onProgress: (fraction: number) => void, target?: 'logo' | 'customers') => Promise<unknown>;

const endpoints: Partial<Record<Method, RegExp>> = {
  GET: /^\/api\/(?:ai\/workspace-agent(?:\/live)?|agents|ads\/ai-analysis|dashboard\/(?:summary|operations|activity|performance)|social\/analytics|marketing-calendar|calls\/logs|inbox(?:\/thread)?|reviews|posts|profile(?:\/deletion)?|business|settings\/practice|credits\/summary|billing\/(?:catalog|invoices)|connections\/list|integrations\/twilio|notifications|brand-dna(?:\/monthly(?:\/\d{1,2})?)?|cases(?:\/[\w-]+)?|patients(?:\/groups)?|products|shopify\/(?:products|collections)|media\/(?:library|generation-options)|video-generator\/[\w-]+|seo\/(?:planner\/preferences|templates|references)|content\/business|campaigns\/[\w-]+|emails\/(?:collections|design-templates|wizard-context|planner\/preferences|audience-count))$/,
  POST: /^\/api\/(?:ai\/(?:workspace-agent(?:\/live(?:\/close)?)?|content-reports|content-options)|ads\/ai-analysis|dashboard\/performance|inbox\/(?:reply|mark-read)|reviews\/[\w-]+\/(?:reply|post-reply)|posts\/[\w-]+\/approve|profile\/deletion|business\/(?:switch|add)|onboarding\/analyze|settings\/password|auth\/forgot-password|cases(?:\/[\w-]+)?|connections\/[\w-]+\/set-default|integrations\/twilio|products(?:\/fetch-url|\/collect-website)?|shopify\/(?:products|customers)|media\/(?:bulk|generate-image)|video-generator\/generate|seo\/planner\/source|sms\/news|brand-dna\/monthly(?:\/options|\/\d{1,2}\/generate)?)$/,
  PATCH: /^\/api\/(?:profile|notifications|agents\/(?:monitor|call|seo)\/control|calls\/[\w-]+|marketing-calendar\/[\w-]+|campaigns\/[\w-]+)$/,
  PUT: /^\/api\/(?:ads\/ai-analysis|brand-dna(?:\/monthly\/\d{1,2})?|products)$/,
  DELETE: /^\/api\/connections\/[\w-]+\/disconnect$/,
};

export function isNativeCall(call: NativeCall) {
  const [path, query, ...extra] = call.path.split('?');
  const method = call.method ?? 'GET';
  if (extra.length || query && method !== 'GET') return false;
  if (method === 'POST' && path === '/api/ai/content-options') return !!call.body?.draft && typeof call.body.draft === 'object';
  if (method === 'PATCH' && /^\/api\/campaigns\/[\w-]+$/.test(path)) return call.body?.status === 'draft' || call.body?.status === 'scheduled';
  if (method === 'POST' && /^\/api\/emails\/(?:[\w-]+\/copy|audience-count|product-pricing|send-now)$/.test(path)) return true;
  return endpoints[method]?.test(path) ?? false;
}

export function nativeRequestError(status: number, data: unknown, path?: string) {
  const serverError = (data as { error?: unknown } | null)?.error;
  if (typeof serverError === 'string' && serverError.trim()) return serverError;
  if (status === 401) return 'Your session has expired. Sign in again.';
  if (status === 403) return 'Your role does not have access to this action.';
  if (status === 0) return 'Could not reach Shivkara. Check your connection and retry.';
  if (status === 408) return 'Shivkara took too long to respond. Try again.';
  if (path === '/api/ai/workspace-agent' && (status === 404 || status === 405)) {
    return 'AI Agent is unavailable on the server. Try again later.';
  }
  if (path === '/api/ai/workspace-agent' && status >= 500) return 'AI Agent could not load. Try again shortly.';
  return 'Shivkara could not confirm the action. Try again.';
}

export function nativeCallScript(id: number, call: NativeCall) {
  const longRequest = ['/api/ai/workspace-agent', '/api/ai/workspace-agent/live', '/api/dashboard/performance', '/api/media/generate-image', '/api/shopify/products', '/api/shopify/customers', '/api/onboarding/analyze', '/api/emails/send-now'].includes(call.path);
  const timeout = call.method === 'POST' && longRequest ? 300000 : call.path.endsWith('/generate') ? 150000 : 90000;
  return `(async () => {
    if (location.origin !== ${JSON.stringify(workspaceOrigin)}) return;
    const input = ${JSON.stringify(call)};
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ${timeout});
    let status = 0, data = null;
    try {
      const response = await fetch(input.path, { method: input.method || 'GET', credentials: 'same-origin', redirect: 'manual', cache: 'no-store', signal: controller.signal,
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: input.body === undefined ? undefined : JSON.stringify(input.body) });
      status = response.type === 'opaqueredirect' ? 401 : response.status;
      if (response.ok && (response.headers.get('content-type') || '').includes('text/event-stream')) {
        const events = (await response.text()).split(/\\r?\\n/).flatMap(line => {
          if (!line.startsWith('data: ')) return [];
          try { return [JSON.parse(line.slice(6))]; } catch { return []; }
        });
        const analysis = input.path === '/api/onboarding/analyze';
        const result = events.reverse().find(event => analysis ? event.done || event.error : event.type === 'done' || event.type === 'error');
        if (analysis ? result?.done && !result.error : result?.type === 'done') data = result;
        else { status = 502; data = { error: analysis ? result?.detail || 'Brand DNA did not report completion.' : result?.message || 'Shopify sync did not report completion.' }; }
      } else data = await response.json().catch(() => null);
    } catch { if (controller.signal.aborted) status = 408; }
    finally { clearTimeout(timer); window.ReactNativeWebView.postMessage(JSON.stringify({ composeId: ${id}, status, data })); }
  })(); true;`;
}

export function credentialsScript(id: number, email: string, password: string) {
  return `(async () => {
    if (location.origin !== ${JSON.stringify(workspaceOrigin)}) return;
    const options = { credentials: 'same-origin', cache: 'no-store' };
    let status = 0, data = null;
    try {
      const csrf = await fetch('/api/auth/csrf', options);
      const { csrfToken } = await csrf.json();
      if (!csrf.ok || typeof csrfToken !== 'string') throw Error('Sign-in unavailable');
      const result = await fetch('/api/auth/callback/credentials', { ...options, method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Auth-Return-Redirect': '1' },
        body: new URLSearchParams({ csrfToken, email: ${JSON.stringify(email)}, password: ${JSON.stringify(password)}, callbackUrl: location.origin + '/dashboard' }) });
      const { url } = await result.json();
      const failed = typeof url === 'string' && new URL(url, location.origin).searchParams.has('error');
      if (!result.ok || failed) { status = 401; data = { error: 'Check your email and password and try again.' }; }
      else {
        const session = await fetch('/api/auth/session', options);
        status = session.status;
        if (session.ok) {
          const user = (await session.json())?.user;
          status = user?.id ? 200 : 401;
          data = user?.id ? { ok: true } : { error: 'Sign-in could not be confirmed. Try again.' };
        }
      }
    } catch {}
    window.ReactNativeWebView.postMessage(JSON.stringify({ composeId: ${id}, status, data }));
  })(); true;`;
}

export const uploadPaths = { media: '/api/media/upload', logo: '/api/brand-dna/logo', customers: '/api/patients/import' } as const;
export type UploadTarget = keyof typeof uploadPaths;

export function uploadChunkScript(id: number, chunk: string) {
  return `(() => {
    if (location.origin !== ${JSON.stringify(workspaceOrigin)}) return;
    const uploads = window.__shivkaraUploads ||= {};
    const raw = atob(${JSON.stringify(chunk)});
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    (uploads[${id}] ||= []).push(bytes);
    window.ReactNativeWebView.postMessage(JSON.stringify({ uploadId: ${id}, chunkReady: true }));
  })(); true;`;
}

export function finishUploadScript(id: number, file: Pick<NativeFile, 'name' | 'type'>, fields: Record<string, string>, target: UploadTarget) {
  return `(() => {
    if (location.origin !== ${JSON.stringify(workspaceOrigin)}) return;
    const parts = window.__shivkaraUploads?.[${id}];
    delete window.__shivkaraUploads?.[${id}];
    const send = (data) => window.ReactNativeWebView.postMessage(JSON.stringify({ uploadId: ${id}, ...data }));
    if (!parts?.length) { send({ status: 400, data: { error: 'The file could not be read.' } }); return; }
    const form = new FormData();
    form.append('file', new Blob(parts, { type: ${JSON.stringify(file.type)} }), ${JSON.stringify(file.name)});
    for (const [key, value] of Object.entries(${JSON.stringify(fields)})) form.append(key, value);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', ${JSON.stringify(uploadPaths[target])});
    xhr.timeout = 300000;
    xhr.upload.onprogress = ({ lengthComputable, loaded, total }) => { if (lengthComputable && total) send({ progress: loaded / total }); };
    xhr.onloadend = () => {
      let data = null;
      try { data = JSON.parse(xhr.responseText); } catch {}
      send({ status: xhr.status, data });
    };
    xhr.send(form);
  })(); true;`;
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'The action could not finish.';
}

export function displayStatus(status: string) {
  const label = status.toLowerCase().replace(/[_-]/g, ' ');
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function assetUri(url?: string | null) {
  if (!url || (!url.startsWith('https://') && (!url.startsWith('/') || url.startsWith('//')))) return undefined;
  return new URL(url, workspaceOrigin).href;
}
