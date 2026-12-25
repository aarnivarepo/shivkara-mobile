import { isGenerationRequest, type WorkspaceRequest } from './compose';
import { workspaceOrigin } from './modules';

export function workspaceTimeout(request: WorkspaceRequest) {
  if (request.path === '/api/social/topics/generate' || request.path === '/api/ai/write-article') return 305000;
  return isGenerationRequest(request) ? 185000 : 45000;
}

const monthActions: Record<string, string> = {
  '/api/social/topics/generate': 'Planning your social topics',
  '/api/ai/email-suggest': 'Planning your emails',
  '/api/ai/seo-topics': 'Planning your article topics',
};

const draftActions: Record<string, string> = {
  '/api/ai/post-suggest': 'Writing your social post',
  '/api/ai/generate-email': 'Writing your email',
  '/api/ai/email-full-generate': 'Writing your email',
  '/api/sms/workspace': 'Writing your message',
  '/api/ai/write-article': 'Writing your article and creating images',
  '/api/ai/content-options': 'Preparing your campaign idea',
  '/api/ads/generate-copy': 'Writing your ad copy',
};

export function generationActivity(request: WorkspaceRequest) {
  const { path } = request;
  if (path === '/api/social/topics/drafts') return { title: 'Queuing your social draft', detail: 'You can follow its progress in Planner.' };
  if (path === '/api/sms/workspace' && request.body.operation === 'topics.generate') {
    return { title: 'Planning your SMS topics', detail: 'Completed topics are added to the selected month.' };
  }
  const month = monthActions[path];
  return {
    title: month || draftActions[path] || 'Generating content',
    detail: month ? 'Your ideas will appear together for review.' : 'Your result will open for review when it is ready.',
  };
}

export function workspaceRequestScript(id: number, request: WorkspaceRequest, timeout: number) {
  return `(async () => {
    const origin = ${JSON.stringify(workspaceOrigin)};
    if (location.origin !== origin) return;
    const input = ${JSON.stringify(request)};
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ${timeout});
    let status = 0, data = null;
    try {
      if (${isGenerationRequest(request)}) {
        try {
          const credits = await fetch('/api/credits/summary', { credentials: 'same-origin', redirect: 'manual', cache: 'no-store', signal: controller.signal });
          if (credits.status === 401 || credits.type === 'opaqueredirect') { status = 401; return; }
          if (credits.ok && typeof (data = await credits.json()).balance === 'number' && data.balance <= 0) {
            status = 402;
            data = { error: 'This account has no available AI credits.' };
            return;
          }
        } catch {}
        data = null;
      }
      const response = await fetch(input.path, {
        method: input.method, credentials: 'same-origin', redirect: 'manual', cache: 'no-store',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(input.body),
        signal: controller.signal
      });
      if (response.type === 'opaqueredirect' || (response.status >= 300 && response.status < 400)) {
        status = 401;
      } else {
        status = response.status;
        if ((response.headers.get('content-type') || '').includes('json')) data = await response.json();
      }
    } catch {
      if (controller.signal.aborted) status = 408;
    } finally {
      clearTimeout(timer);
      window.ReactNativeWebView.postMessage(JSON.stringify({ composeId: ${id}, status, data }));
    }
  })(); true;`;
}

export function workspaceError(status: number, data: unknown, writes: boolean, balance?: number) {
  const unconfirmed = writes && (status === 0 || status === 408 || status === 499 || status >= 500 || (status >= 200 && status < 300));
  if (unconfirmed) return 'Couldn’t confirm the save. Check your drafts before trying again.';
  if (status === 401) return 'Your session expired. Sign in again and retry.';
  if (status === 0) return 'The app couldn’t reach Shivkara. Check your connection and retry.';
  if (status === 408 || status === 499 || status === 504) return 'The request took too long. Try again with a shorter brief or fewer topics.';
  if (status === 429) return 'Generation is temporarily rate limited. Wait a moment and try again.';

  const fields = data && typeof data === 'object' ? data as Record<string, unknown> : {};
  const server = [fields.error, fields.message].find((value): value is string => typeof value === 'string' && !!value.trim());
  const creditIssue = Boolean(server && /insufficient.{0,20}credit|no.{0,14}credits|credits? (exhausted|balance too low)|out of credits|needs \d+ AI credits; 0 available/i.test(server));
  if (creditIssue || (status === 402 && balance !== undefined && balance <= 0)) {
    return 'This account has no available AI credits. You can still write drafts and build plans manually.';
  }
  if (status === 402) return server?.slice(0, 280) || 'Check your business plan or AI credit balance, then try again.';
  if (status === 403) return server?.slice(0, 280) || 'Your account does not have permission for this action.';
  if (status === 404) return 'This item or service is unavailable. Refresh and try again.';
  if (!writes && server && /api key|invalid.{0,15}credential|authenticationerror/i.test(server)) {
    return 'The configured AI provider could not authenticate. Check the provider in your business’s AI settings.';
  }
  return server?.slice(0, 280) || (status >= 500 ? 'The generation service ran into a problem. Try again shortly.' : 'Shivkara returned an unexpected response. Try again.');
}
