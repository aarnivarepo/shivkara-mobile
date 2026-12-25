import assert from 'node:assert/strict';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { credentialsScript, finishUploadScript, isNativeCall, nativeCallScript, nativeRequestError, uploadChunkScript } from '../src/workspace/native-api';
import { creationCalendarPath, nativeChannelDestination, nativeCreateDestination, nativeDestination, nativeEngageDestination, nativeMonthlyDestination } from '../src/workspace/native-routing';
import { emailCampaignDestination } from '../src/workspace/email-campaign';
import { overviewScript, signOutScript } from '../src/workspace/overview';
import { initialDefaults, savePlannedSeoDraft, type PlannedSeoDraft, type WorkspaceRequest } from '../src/workspace/compose';
import { workspaceTimeout } from '../src/workspace/requests';
import { contentReadScript } from '../src/workspace/content';
import { seoMonthPlannerPath, socialWorkspacePath } from '../src/workspace/modules';

const origin = 'https://shivkara.ai';
type Packet = Record<string, unknown>;

function bridge(run: (post: (packet: Packet) => void) => void) {
  return new Promise<Packet>(resolve => { run(resolve); });
}

function sandbox(post: (packet: Packet) => void, overrides: Record<string, unknown> = {}) {
  return {
    URL, URLSearchParams, AbortController, setTimeout, clearTimeout, Blob, FormData, atob, Uint8Array,
    location: { origin },
    window: { ReactNativeWebView: { postMessage: (message: string) => post(JSON.parse(message)) } },
    ...overrides,
  };
}
const json = (value: unknown, status = 200) => ({ ok: status < 300, status, json: async () => value });

test('social creation opens the shared mobile editor or month planner with its prefill', () => {
  const editor = new URL(socialWorkspacePath(false, '2027-01', '2027-01-21', 'Cotton & linen'), origin);
  assert.equal(editor.pathname, '/posts/new');
  assert.equal(editor.searchParams.get('date'), '2027-01-21');
  assert.equal(editor.searchParams.get('idea'), 'Cotton & linen');
  const planner = new URL(socialWorkspacePath(true, '2027-01', undefined, 'Cotton & linen'), origin);
  assert.equal(planner.pathname, '/posts');
  assert.equal(planner.searchParams.get('plan'), '1');
  assert.equal(planner.searchParams.get('planMonth'), '2027-01');
  assert.equal(new URLSearchParams(planner.hash.slice(1)).get('idea'), 'Cotton & linen');
});

test('native post and message creation keeps the module calendar and passes date and brief into the shared wizard', () => {
  assert.deepEqual(nativeCreateDestination('/posts/new?date=2027-01-21&idea=Cotton%20bedding'), {
    format: 'post', month: '2027-01', date: '2027-01-21', brief: 'Cotton bedding',
  });
  assert.deepEqual(nativeCreateDestination('/sms/new?date=2027-02-08#idea=Winter+offer'), {
    format: 'message', month: '2027-02', date: '2027-02-08', brief: 'Winter offer',
  });
  assert.equal(nativeCreateDestination('/posts?plan=1'), null);
  assert.equal(nativeCreateDestination('/sms/generate-month'), null);
  assert.equal(nativeCreateDestination('/posts/new?productId=shopify-123'), null);
  assert.equal(nativeCreateDestination('/posts/new?videoUrl=https%3A%2F%2Fexample.com%2Fclip.mp4'), null);
  assert.equal(nativeCreateDestination('/sms/new?templateId=template-123'), null);
  assert.equal(nativeCreateDestination('//example.org/posts/new'), null);
  assert.equal(creationCalendarPath('post'), '/posts');
  assert.equal(creationCalendarPath('message'), '/sms');
  assert.equal(creationCalendarPath('email'), '/emails');
  assert.equal(creationCalendarPath('article'), '/seo');
  assert.equal(creationCalendarPath('month'), null);
});

test('channel calendar and monthly routes keep navigation context without capturing saved-item editors', () => {
  assert.deepEqual(nativeChannelDestination('/posts?date=2027-01-21&tab=drafts&platform=instagram'), {
    channel: 'social', month: '2027-01', date: '2027-01-21', platform: 'INSTAGRAM', status: 'draft',
  });
  assert.deepEqual(nativeChannelDestination('/sms?tab=upcoming'), { channel: 'messages', status: 'scheduled' });
  assert.deepEqual(nativeChannelDestination('/emails/my-emails?tab=published'), { channel: 'email', status: 'published' });
  assert.deepEqual(nativeChannelDestination('/seo'), { channel: 'seo', status: 'all' });
  assert.deepEqual(nativeMonthlyDestination('/seo?plan=1&planMonth=2027-01#idea=Cotton+guide'), {
    format: 'articleMonth', channel: 'seo', month: '2027-01', brief: 'Cotton guide',
  });
  assert.deepEqual(nativeMonthlyDestination('/emails/generate-month?month=2027-02'), { format: 'emailMonth', channel: 'email', month: '2027-02' });
  assert.equal(nativeChannelDestination('/posts?postId=saved-post'), null);
  assert.equal(nativeChannelDestination('/sms?campaign=saved-message'), null);
  assert.equal(nativeChannelDestination('/seo?planMonth=2027-01&articleId=saved-article'), null);
  assert.equal(nativeMonthlyDestination('/seo?plan=1&articleId=saved-article'), null);
  assert.equal(nativeChannelDestination('//outside.example/posts'), null);
  assert.equal(emailCampaignDestination('/emails/new?campaignId=saved-email')?.campaignId, 'saved-email');
});

test('Engage routes target native detail dialogs without swallowing unrelated nested pages', () => {
  assert.deepEqual(nativeEngageDestination('/marketing-calendar?task=follow-up'), { section: 'calendar', id: 'follow-up' });
  assert.deepEqual(nativeEngageDestination('/marketing-calendar?month=2027-02'), { section: 'calendar', date: '2027-02-01' });
  assert.deepEqual(nativeEngageDestination('/marketing-calendar?day=2027-02-17&task=follow-up'), { section: 'calendar', id: 'follow-up', date: '2027-02-17' });
  assert.deepEqual(nativeEngageDestination('/calls?call=call-1'), { section: 'calls', id: 'call-1' });
  assert.deepEqual(nativeEngageDestination('/inbox?lead=thread-1'), { section: 'inbox', id: 'thread-1' });
  assert.deepEqual(nativeEngageDestination('/reputation/reviews?review=review-1'), { section: 'reviews', id: 'review-1' });
  assert.equal(nativeEngageDestination('/calls/settings'), null);
  assert.equal(nativeEngageDestination('/inbox/automation'), null);
  assert.equal(nativeEngageDestination('/marketing-calendar?articleId=other-record'), null);
});

test('calendar rows retain saved record IDs for native or existing edit flows', async () => {
  const result = await runInNewContext(contentReadScript('2027-01', 'America/Toronto'), {
    text: (value: unknown) => typeof value === 'string' ? value : '',
    read: async (path: string) => path.startsWith('/api/posts?') ? { posts: [{ id: 'post-1', caption: 'Bedding', scheduledAt: '2027-01-10', status: 'DRAFT' }] }
      : path.startsWith('/api/social/topics') ? { topics: [] }
      : path.startsWith('/api/emails/planner/topics') ? { topics: [] }
      : path.startsWith('/api/campaigns') ? { campaigns: [{ id: 'email-1', subject: 'Fresh sheets', date: '2027-01-11', status: 'DRAFT' }] }
      : path.startsWith('/api/sms/workspace') ? { topics: [], campaigns: [{ id: 'sms-1', title: 'Weekend offer', date: '2027-01-12', status: 'DRAFT' }] }
      : { posts: [] },
  });
  assert.equal(result.items.map((item: { path: string }) => item.path).join(','),
    '/posts?postId=post-1,/emails/new?campaignId=email-1,/sms?campaign=sms-1');
});

test('the native SEO month shortcut opens the approved planner and keeps the brief in the fragment', () => {
  const url = new URL(seoMonthPlannerPath('2027-01', 'Cotton & linen'), origin);
  assert.equal(url.pathname, '/seo');
  assert.equal(url.searchParams.get('plan'), '1');
  assert.equal(url.searchParams.get('planMonth'), '2027-01');
  assert.equal(url.searchParams.get('idea'), null);
  assert.equal(new URLSearchParams(url.hash.slice(1)).get('idea'), 'Cotton & linen');
  assert.equal(seoMonthPlannerPath('2027-19'), '/seo?plan=1');
});

test('planned SEO generation saves the hero and section images in a private draft and reuses them after a save failure', async () => {
  const calls: WorkspaceRequest[] = [];
  const draft = { title: 'Guest room guide', body: 'Cover bedding and towels.', date: '2027-01-20' };
  let checkpoint: PlannedSeoDraft | undefined;
  const remember = (value: PlannedSeoDraft) => { checkpoint = value; };
  const request = async (input: WorkspaceRequest) => {
    calls.push(input);
    if (input.path === '/api/seo/posts') return { posts: [{ id: 'planned-guide' }] };
    if (input.path === '/api/ai/write-article') return {
      article: '## Bedding\n\nStart with fresh cotton sheets.',
      heroImageUrl: '/hero.png', sectionImageUrls: { '0': '/sheets.png' },
    };
    if (calls.length === 3) throw Error('Save interrupted.');
    return {};
  };
  await assert.rejects(savePlannedSeoDraft(request, draft, initialDefaults, { generateImages: true, remember }), /Save interrupted/);
  assert.equal(await savePlannedSeoDraft(request, draft, initialDefaults, { generateImages: true, remember, checkpoint }), false);
  assert.deepEqual(calls.map(call => call.path), ['/api/seo/posts', '/api/ai/write-article', '/api/seo/posts/planned-guide', '/api/seo/posts/planned-guide']);
  assert.equal(calls[1].body.postId, 'planned-guide');
  assert.ok(workspaceTimeout(calls[1]) > 240000);
  assert.equal(calls[3].body.status, 'draft');
  assert.equal(calls[3].body.embedEnabled, false);
  assert.equal(calls[3].body.heroImageUrl, '/hero.png');
  assert.deepEqual(calls[3].body.sectionImageUrls, { '0': '/sheets.png' });
});

test('mobile calendar distinguishes scheduled and published SEO articles', async () => {
  const result = await runInNewContext(contentReadScript('2027-01', 'America/Toronto'), {
    text: (value: unknown) => typeof value === 'string' ? value : '',
    read: async (path: string) => path.startsWith('/api/seo/posts') ? { posts: [
      { id: 'draft', title: 'Review this', publishDate: '2027-01-10', status: 'draft', publicationStatus: 'Draft' },
      { id: 'scheduled', title: 'Publish later', publishDate: '2027-01-11', status: 'done', publicationStatus: 'Scheduled' },
      { id: 'published', title: 'Already public', publishDate: '2027-01-12', status: 'done', publicationStatus: 'Published' },
      { id: 'immediate', title: 'Published early', publishDate: '2027-01-13', status: 'done', embedEnabled: true },
    ] } : { posts: [], topics: [], campaigns: [] },
  });
  assert.equal(result.items.map((item: { status: string }) => item.status).join(','), 'draft,scheduled,published,published');
});

test('privacy requests and AI reports use only their same-origin endpoints and allowed methods', () => {
  assert.equal(isNativeCall({ path: '/api/profile/deletion' }), true);
  assert.equal(isNativeCall({ path: '/api/profile/deletion', method: 'POST', body: { password: 'example' } }), true);
  assert.equal(isNativeCall({ path: '/api/profile/deletion', method: 'DELETE' }), false);
  assert.equal(isNativeCall({ path: '/api/profile/deletion?userId=another-user', method: 'POST' }), false);
  assert.equal(isNativeCall({ path: '/api/ai/content-reports', method: 'POST' }), true);
  assert.equal(isNativeCall({ path: '/api/ai/content-reports', method: 'GET' }), false);
  assert.equal(isNativeCall({ path: 'https://example.org/api/ai/content-reports', method: 'POST' }), false);
});

test('live Nandi signaling and closure stay on the authenticated bridge', () => {
  assert.equal(isNativeCall({ path: '/api/ai/workspace-agent/live', method: 'POST', body: { sdp: 'offer' } }), true);
  assert.equal(isNativeCall({ path: '/api/ai/workspace-agent/live?sessionId=owned' }), true);
  assert.equal(isNativeCall({ path: '/api/ai/workspace-agent/live/close', method: 'POST', body: { sessionId: 'owned' } }), true);
  assert.equal(isNativeCall({ path: '/api/ai/workspace-agent/live/close?sessionId=other', method: 'POST' }), false);
  assert.equal(isNativeCall({ path: 'https://example.org/api/ai/workspace-agent/live', method: 'POST' }), false);
  assert.equal(isNativeCall({ path: '/api/ai/workspace-agent/live/other', method: 'POST' }), false);
});

test('platform performance uses only authenticated dashboard read and update routes', () => {
  assert.equal(isNativeCall({ path: '/api/dashboard/performance?view=business-a' }), true);
  assert.equal(isNativeCall({ path: '/api/dashboard/performance', method: 'POST', body: { action: 'check' } }), true);
  assert.equal(isNativeCall({ path: '/api/dashboard/performance', method: 'POST', body: { action: 'settings', enabled: true, frequency: 'daily' } }), true);
  assert.equal(isNativeCall({ path: '/api/dashboard/performance?view=business-b', method: 'POST', body: { action: 'check' } }), false);
});

test('Manage and Content routes stay in native UI and disabled modules stay hidden', () => {
  assert.deepEqual(nativeDestination('/connections?openOnWeb=1'), { screen: 'manage', destination: { view: 'connections' } });
  assert.deepEqual(nativeDestination('/agents'), { screen: 'manage', destination: { view: 'agents' } });
  assert.deepEqual(nativeDestination('/support/ticket_1'), { screen: 'manage', destination: { view: 'support', id: 'ticket_1' } });
  assert.deepEqual(nativeDestination('/media?generate=video'), { screen: 'contentLibrary', destination: { section: 'media', mode: 'video', mediaType: undefined } });
  assert.equal(nativeDestination('/products')?.screen, 'contentLibrary');
  assert.equal(nativeDestination('/brand-dna?tab=services')?.screen, 'disabled');
  assert.equal(nativeDestination('/settings/ai-training')?.screen, 'disabled');
  assert.equal(nativeDestination('/offerings')?.screen, 'disabled');
  assert.equal(nativeDestination('//example.com/connections'), null);
  assert.equal(nativeDestination('/posts'), null);
});

test('workspace API bridge accepts supported methods and refuses foreign paths and undocumented writes', () => {
  assert.equal(isNativeCall({ path: '/api/media/library?search=brand&page=2' }), true);
  assert.equal(isNativeCall({ path: '/api/connections/account_1/disconnect', method: 'DELETE' }), true);
  assert.equal(isNativeCall({ path: '/api/connections/account_1/disconnect', method: 'GET' }), false);
  assert.equal(isNativeCall({ path: '/api/cases/../admin' }), false);
  assert.equal(isNativeCall({ path: 'https://example.com/api/profile' }), false);
  assert.equal(isNativeCall({ path: '/api/profile?x=1', method: 'PATCH' }), false);
  assert.equal(isNativeCall({ path: '/api/agents?period=7d' }), true);
  for (const id of ['monitor', 'call', 'seo']) {
    assert.equal(isNativeCall({ path: `/api/agents/${id}/control`, method: 'PATCH' }), true);
    assert.equal(isNativeCall({ path: `/api/agents/${id}/control`, method: 'POST' }), false);
  }
  assert.equal(isNativeCall({ path: '/api/agents/email/control', method: 'PATCH' }), false);
});

test('AI Agent posts through the authenticated same-origin bridge', async () => {
  const path = '/api/ai/workspace-agent';
  const body = { mode: 'chat', workspaceId: 'fixture', consent: 'fixture-consent', month: '2026-12', messages: [{ role: 'user', text: 'Draft an email.' }] };
  const call = { path, method: 'POST' as const, body };
  assert.equal(isNativeCall({ path }), true);
  assert.equal(isNativeCall(call), true);
  assert.equal(isNativeCall({ path, method: 'PATCH' }), false);
  assert.equal(isNativeCall({ path: path + '/publish', method: 'POST' }), false);
  const response = { reply: 'Who will receive it?', action: null, balance: 90 };
  const packet = await bridge(post => runInNewContext(nativeCallScript(25, call), sandbox(post, {
    fetch: async (destination: string, options: RequestInit) => {
      assert.equal(destination, path);
      assert.equal(options.method, 'POST');
      assert.equal(options.credentials, 'same-origin');
      assert.deepEqual(JSON.parse(String(options.body)), body);
      return { ...json(response), headers: new Map([['content-type', 'application/json']]) };
    },
  })));
  assert.deepEqual(packet, { composeId: 25, status: 200, data: response });
});

test('AI Agent distinguishes a missing server route, an expired session and a provider error', async () => {
  const path = '/api/ai/workspace-agent';
  const packet = await bridge(post => runInNewContext(nativeCallScript(26, { path }), sandbox(post, {
    fetch: async () => ({ ok: false, status: 404, json: async () => { throw new SyntaxError('HTML error page'); } }),
  })));
  assert.deepEqual(packet, { composeId: 26, status: 404, data: null });
  assert.equal(nativeRequestError(404, packet.data, path), 'AI Agent is unavailable on the server. Try again later.');
  assert.equal(nativeRequestError(401, null, path), 'Your session has expired. Sign in again.');
  const detail = 'Ask your administrator to configure the business AI provider.';
  assert.equal(nativeRequestError(503, { error: detail }, path), detail);
});

test('billing links open the shared native screen and billing data is read-only through the bridge', () => {
  for (const path of ['/subscription', '/settings/billing']) {
    assert.deepEqual(nativeDestination(path), { screen: 'manage', destination: { view: 'subscription' } });
  }
  for (const [path, id] of [
    ['/upgrade', 'plans'], ['/subscription?plan=growth', 'plans'], ['/subscription?view=plans', 'plans'],
    ['/credits', 'credits'], ['/settings/billing?view=topup', 'credits'], ['/subscription?view=invoices', 'invoices'],
  ]) {
    assert.deepEqual(nativeDestination(path), { screen: 'manage', destination: { view: 'subscription', id } });
  }
  assert.equal(isNativeCall({ path: '/api/billing/catalog' }), true);
  assert.equal(isNativeCall({ path: '/api/billing/invoices?kind=credits&page=2' }), true);
  assert.equal(isNativeCall({ path: '/api/billing/catalog', method: 'POST' }), false);
  assert.equal(isNativeCall({ path: '/api/billing/topup', method: 'POST' }), false);
});

test('business setup and brand generation stay inside the native app', async () => {
  for (const path of ['/onboarding/industry?new=1', '/onboarding/business', '/onboarding/types?pid=fixture', '/businesses?new=1']) {
    assert.deepEqual(nativeDestination(path), { screen: 'manage', destination: { view: 'add-business' } });
  }
  const call = { path: '/api/onboarding/analyze', method: 'POST' as const, body: {} };
  assert.equal(isNativeCall(call), true);
  assert.equal(isNativeCall({ path: '/api/business/add', method: 'POST' }), true);
  assert.equal(isNativeCall({ path: '/api/business/add', method: 'DELETE' }), false);
  for (const [events, status] of [
    ['data: {"progress":100,"done":true,"detail":"Monthly DNA queued"}\n\n', 200],
    ['data: {"progress":0,"error":true,"detail":"Analysis failed"}\n\n', 502],
    ['data: {"progress":50}\n\n', 502],
  ] as const) {
    const packet = await bridge(post => runInNewContext(nativeCallScript(21, call), sandbox(post, {
      fetch: async () => ({ ok: true, status: 200, headers: new Map([['content-type', 'text/event-stream']]), text: async () => events }),
    })));
    assert.equal(packet.status, status);
  }
});

test('sign-in uses the existing CSRF flow and only confirms a valid session', async () => {
  const calls: string[] = [];
  const packet = await bridge(post => runInNewContext(credentialsScript(17, 'fixture@example.invalid', 'passphrase'), sandbox(post, {
    fetch: async (path: string, options: RequestInit) => {
      calls.push(path);
      assert.equal(options.credentials, 'same-origin');
      if (path === '/api/auth/csrf') return json({ csrfToken: 'fixture-csrf' });
      if (path === '/api/auth/callback/credentials') {
        const form = options.body as URLSearchParams;
        assert.equal(form.get('csrfToken'), 'fixture-csrf');
        assert.equal(form.get('email'), 'fixture@example.invalid');
        return json({ url: origin + '/dashboard' });
      }
      return json({ user: { id: 'fixture-user', workspaceId: 'fixture-workspace' } });
    },
  })));
  assert.deepEqual(calls, ['/api/auth/csrf', '/api/auth/callback/credentials', '/api/auth/session']);
  assert.deepEqual(packet, { composeId: 17, status: 200, data: { ok: true } });
  const bad = await bridge(post => runInNewContext(credentialsScript(18, 'fixture@example.invalid', 'invalid'), sandbox(post, {
    fetch: async (path: string) => path.endsWith('/csrf') ? json({ csrfToken: 'fixture' }) : json({ url: origin + '/login?error=CredentialsSignin' }),
  })));
  assert.equal(bad.status, 401);
  const missingSession = await bridge(post => runInNewContext(credentialsScript(19, 'fixture@example.invalid', 'passphrase'), sandbox(post, {
    fetch: async (path: string) => {
      if (path === '/api/auth/csrf') return json({ csrfToken: 'fixture' });
      if (path === '/api/auth/callback/credentials') return json({ url: origin + '/dashboard' });
      assert.equal(path, '/api/auth/session');
      return json(null);
    },
  })));
  assert.deepEqual(missingSession, { composeId: 19, status: 401, data: { error: 'Sign-in could not be confirmed. Try again.' } });
});

test('startup session probe distinguishes a saved server session from a guest', async () => {
  const active = await bridge(post => runInNewContext(overviewScript(2, 'identity', 0, ''), sandbox(post, {
    fetch: async (path: string) => path === '/api/auth/session'
      ? json({ user: { name: 'Test', id: 'u', practiceId: 'p', role: 'VIEWER' } })
      : json({ practice: { name: 'Fixture', businessTypes: ['trading'] } }),
  })));
  assert.deepEqual(active.data, { name: 'Test', business: 'Fixture', role: 'VIEWER', businessTypes: ['trading'], workspaceId: 'p', admin: false });
  for (const session of [null, {}]) {
    const guest = await bridge(post => runInNewContext(overviewScript(3, 'identity', 0, ''), sandbox(post, {
      fetch: async (path: string, options: RequestInit) => {
        assert.equal(path, '/api/auth/session');
        assert.equal(options.credentials, 'same-origin');
        return json(session);
      },
    })));
    assert.equal(guest.status, 401);
    assert.equal(guest.data, null);
  }
  const unavailable = await bridge(post => runInNewContext(overviewScript(4, 'identity', 0, ''), sandbox(post, {
    fetch: async () => json(null, 503),
  })));
  assert.equal(unavailable.status, 503);
});

test('sign-out clears the server session before going back to the login bridge', async () => {
  let destination: string | undefined;
  let posted: Packet | undefined;
  await runInNewContext(signOutScript.replace(/\s*true;$/, ''), sandbox(packet => { posted = packet; }, {
    location: { origin, replace: (value: string) => { destination = value; } },
    fetch: async (path: string, options: RequestInit) => {
      if (path.endsWith('/csrf')) return json({ csrfToken: 'fixture' });
      assert.equal(path, '/api/auth/signout');
      assert.equal(options.method, 'POST');
      return json({ url: origin + '/login' });
    },
  }));
  assert.equal(destination, '/login');
  assert.equal(posted, undefined);
});

test('Shopify streaming sync is only successful when it reports completion', async () => {
  const result = await bridge(post => runInNewContext(nativeCallScript(4, { path: '/api/shopify/products', method: 'POST' }), sandbox(post, {
    fetch: async () => ({
      ok: true, status: 200, headers: new Map([['content-type', 'text/event-stream']]),
      text: async () => 'data: {"type":"progress","synced":2}\n\ndata: {"type":"done","synced":3}\n\n',
    }),
  })));
  assert.deepEqual(result.data, { type: 'done', synced: 3 });
});

test('multipart transfer acknowledges chunks and preserves upload id and server result', async () => {
  const packets: Packet[] = [];
  let submitted: FormData | undefined;
  class UploadXhr {
    upload: { onprogress?: (event: unknown) => void } = {};
    status = 201;
    responseText = '{"asset":{"id":"asset_1"}}';
    onloadend?: () => void;
    open(method: string, path: string) { assert.equal(method, 'POST'); assert.equal(path, '/api/media/upload'); }
    send(form: FormData) {
      submitted = form;
      this.upload.onprogress?.({ total: 3, loaded: 3, lengthComputable: true });
      this.onloadend?.();
    }
  }
  const environment = sandbox(packet => packets.push(packet), { XMLHttpRequest: UploadXhr });
  runInNewContext(uploadChunkScript(12, 'YWJj'), environment);
  runInNewContext(finishUploadScript(12, { name: 'fixture.png', type: 'image/png' }, { uploadId: 'fixture-upload' }, 'media'), environment);
  assert.equal(submitted?.get('uploadId'), 'fixture-upload');
  assert.equal(await (submitted?.get('file') as Blob).text(), 'abc');
  assert.deepEqual(packets, [{ uploadId: 12, chunkReady: true }, { uploadId: 12, progress: 1 }, { uploadId: 12, status: 201, data: { asset: { id: 'asset_1' } } }]);
});

