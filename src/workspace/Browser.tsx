import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { ActivityIndicator, AppState, Linking } from 'react-native';
import { cacheDirectory, copyAsync, EncodingType, makeDirectoryAsync, readAsStringAsync, writeAsStringAsync } from 'expo-file-system/legacy';
import { printToFileAsync } from 'expo-print';
import { isAvailableAsync, shareAsync } from 'expo-sharing';
import { WebView } from 'react-native-webview';
import type { BrowserHandle, BrowserProps, LeadSummary } from './browser-types';
import { isComposeRequest } from './compose';
import { readWorkspacePath } from './modules';
import { overviewScript, signOutScript, type OverviewKind } from './overview';
import { workspaceTimeout, workspaceRequestScript } from './requests';
import { embeddedPalette } from './embedded-theme';
import { color } from './theme';
import { credentialsScript, finishUploadScript, isNativeCall, nativeCallScript, uploadChunkScript } from './native-api';
import type { UploadTarget } from './native-api';

const providerStart = /^\/api\/connections\/(?:meta|linkedin|x|shopify|gmail)\/start$/;
const providerHosts = ['facebook.com', 'linkedin.com', 'twitter.com', 'x.com', 'shopify.com', 'myshopify.com', 'accounts.google.com'];
function providerPage(value: string) {
  try {
    const { protocol, hostname } = new URL(value);
    return protocol === 'https:' && providerHosts.some(host => hostname === host || hostname.endsWith('.' + host));
  } catch { return false; }
}

type UploadMessage = { uploadId: number; chunkReady?: boolean; progress?: number; status?: number; data?: unknown };
type Upload = { chunk?: () => void; resolve?: (message: UploadMessage) => void; progress: (fraction: number) => void };

const articleExportTypes = { md: 'text/markdown', html: 'text/html', pdf: 'application/pdf' } as const;
async function shareSeoArticle(value: unknown) {
  const input = value as { format?: unknown; filename?: unknown; content?: unknown } | null;
  const format = input?.format;
  if ((format !== 'html' && format !== 'md' && format !== 'pdf') || typeof input?.filename !== 'string' || typeof input?.content !== 'string'
      || !/^[a-z0-9-]{1,90}\.(?:html|md|pdf)$/.test(input.filename) || !input.filename.endsWith('.' + format)
      || input.content.length > 2_000_000) throw new Error('This article could not be exported.');
  if (!cacheDirectory || !await isAvailableAsync()) throw new Error('File sharing is unavailable on this device.');
  const directory = `${cacheDirectory}seo-export-${Date.now()}/`;
  await makeDirectoryAsync(directory, { intermediates: true });
  const file = directory + input.filename;
  if (format === 'pdf') {
    const pdf = await printToFileAsync({ html: input.content });
    await copyAsync({ from: pdf.uri, to: file });
  } else {
    await writeAsStringAsync(file, input.content);
  }
  await shareAsync(file, { mimeType: articleExportTypes[format], dialogTitle: 'Export article' });
}

function withDeadline<T>(work: Promise<T>, ms: number) {
  let timer: ReturnType<typeof setTimeout>;
  const deadline = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('Upload timed out. Retry this file.')), ms); });
  return Promise.race([work, deadline]).finally(() => clearTimeout(timer));
}

const mobileChrome = `(() => {
  if (location.origin !== 'https://shivkara.ai' || document.getElementById('shivkara-native-chrome')) return;
  document.documentElement.setAttribute('data-shivkara-native', '');
  document.documentElement.setAttribute('data-shivkara-seo-export', '');
  document.documentElement.toggleAttribute('data-shivkara-engage', /^\\/(?:marketing-calendar|inbox|calls|reputation)(?:\\/|$)/.test(location.pathname));
  const style = document.createElement('style');
  style.id = 'shivkara-native-chrome';
  style.textContent = '.workspace-sidebar,.workspace-mobile-navigation,.workspace-header:not(.workspace-shared-header),.workspace-bottom-nav,.admin-sidebar,.admin-topbar{display:none!important}html[data-shivkara-engage] .workspace-shared-header{display:none!important}.workspace-main,.workspace-main.is-compact{margin-left:0!important;min-height:100dvh}.workspace-main>.app-content{padding:12px 8px 16px}.workspace-main>.app-content:has(.marketing-hub){padding:0}.admin-shell{display:block}.admin-content{padding:16px 12px 30px!important}' + ${JSON.stringify(embeddedPalette)};
  (document.head || document.documentElement)?.appendChild(style);
})(); true;`;

const workspaceStyling = mobileChrome + `(() => {
  if (location.origin !== 'https://shivkara.ai' || window.__shivkaraWorkspaceBridge) return;
  window.__shivkaraWorkspaceBridge = true;
  const report = () => {
    document.documentElement.toggleAttribute('data-shivkara-engage', /^\\/(?:marketing-calendar|inbox|calls|reputation)(?:\\/|$)/.test(location.pathname));
    window.ReactNativeWebView.postMessage(JSON.stringify({ url: location.href }));
    reportModal();
  };
  for (const method of ['pushState', 'replaceState']) {
    const original = history[method];
    history[method] = function (...args) { const result = original.apply(this, args); report(); return result; };
  }
  window.addEventListener('popstate', report);
  let previous, previousHeader, previousEditor;
  const reportModal = () => {
    const modal = Array.from(document.querySelectorAll('[aria-modal="true"], [data-workspace-overlay]')).some(item => item.getClientRects().length && !item.closest('[hidden]'));
    const editor = Array.from(document.querySelectorAll('[data-marketing-editor]')).some(item => item.getClientRects().length && !item.closest('[hidden]'));
    const sharedHeader = Boolean(document.querySelector('[data-native-workspace-header]')?.getClientRects().length);
    if (modal !== previous || sharedHeader !== previousHeader || editor !== previousEditor) window.ReactNativeWebView.postMessage(JSON.stringify({ modal, sharedHeader, editor }));
    previous = modal;
    previousHeader = sharedHeader;
    previousEditor = editor;
  };
  new MutationObserver(reportModal).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-modal', 'data-marketing-editor', 'hidden'] });
  window.matchMedia('(max-width: 767px)').addEventListener('change', reportModal);
  report();
})(); true;`;

function openSystemLink(url: string, onError: BrowserProps['onError']) {
  if (/^(https:\/\/|mailto:|tel:)/i.test(url)) {
    void Linking.openURL(url).catch(() => onError('This link could not be opened.'));
  }
}

function webHandoff(value: string) {
  if (!readWorkspacePath(value)) return null;
  const url = new URL(value);
  if (url.searchParams.get('openOnWeb') !== '1') return null;
  url.searchParams.delete('openOnWeb');
  return url.href;
}

const Browser = forwardRef<BrowserHandle, BrowserProps>(function Browser({ uri, onLocation, onError, onLeads, onCompose, onOverview, onModal, onEditor, onSharedHeader, onNativeRoute, onConnectionReturn, onProviderPage }, ref) {
  const view = useRef<WebView<unknown>>(null);
  const currentPath = useRef<string | null>(readWorkspacePath(uri));
  const startingConnection = useRef(false);
  const returnToConnections = useRef(false);
  const nativeConnection = useRef(false);
  const nextUpload = useRef(0);
  const uploads = useRef(new Map<number, Upload>());

  function endConnection(error?: string) {
    nativeConnection.current = false;
    onProviderPage?.(false);
    onConnectionReturn?.(error);
  }

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active' && returnToConnections.current && currentPath.current === '/connections') {
        returnToConnections.current = false;
        startingConnection.current = false;
        view.current?.injectJavaScript('location.replace("/connections"); true;');
      }
    });
    return () => subscription.remove();
  }, []);
  useImperativeHandle(ref, () => ({
    back: () => view.current?.goBack(),
    closeModal: () => view.current?.injectJavaScript(`(() => {
      if (location.origin !== 'https://shivkara.ai') return;
      const dialog = [...document.querySelectorAll('[aria-modal="true"]')].filter(item => item.getClientRects().length).at(-1);
      const close = dialog?.querySelector('button[aria-label="Back"], button[aria-label^="Close"]');
      if (close && !close.disabled) close.click();
      else (document.activeElement || document).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    })(); true;`),
    backFromEditor: () => view.current?.injectJavaScript(`(() => {
      if (location.origin !== 'https://shivkara.ai') return;
      const control = [...document.querySelectorAll('[data-marketing-editor] :is(.email-mobile-title, .mobile-post-header) :is(button, a):is([aria-label^="Back"], [aria-label="Close post editor"])')].find(item => item.getClientRects().length && !item.closest('[hidden]'));
      if (control && !control.disabled) control.click();
    })(); true;`),
    reload: () => view.current?.reload(),
    navigate: (url) => {
      if (readWorkspacePath(url)) view.current?.injectJavaScript(`location.assign(${JSON.stringify(url)}); true;`);
    },
    returnTo: (url) => {
      if (readWorkspacePath(url)) view.current?.injectJavaScript(`(() => {
        const target = new URL(${JSON.stringify(url)});
        const oldEditor = [...document.querySelectorAll('[aria-modal="true"], [data-workspace-overlay], [data-marketing-editor]')]
          .some(item => item.getClientRects().length && !item.closest('[hidden]'));
        if (location.origin === target.origin && (location.pathname !== target.pathname || oldEditor)) location.replace(target.href);
      })(); true;`);
    },
    readOverview: (id, kind, offset = 0, query = '') => view.current?.injectJavaScript(overviewScript(id, kind, offset, query)),
    signOut: () => view.current?.injectJavaScript(signOutScript),
    signIn: (id, email, password) => {
      if (!view.current) return false;
      view.current.injectJavaScript(credentialsScript(id, email, password));
      return true;
    },
    nativeCall: (id, call) => {
      if (!view.current || !isNativeCall(call)) return false;
      view.current.injectJavaScript(nativeCallScript(id, call));
      return true;
    },
    upload: async (file, fields, progress, target?: Exclude<UploadTarget, 'media'>) => {
      if (!view.current || !file.size || file.size > 200 * 1024 * 1024 || !file.uri.startsWith('file:')) throw Error('Choose a supported file from this device.');
      const id = ++nextUpload.current;
      const upload: Upload = { progress };
      uploads.current.set(id, upload);
      try {
        const chunkSize = 256 * 1024;
        for (let position = 0; position < file.size; position += chunkSize) {
          const chunk = await readAsStringAsync(file.uri, { encoding: EncodingType.Base64, position, length: Math.min(chunkSize, file.size - position) });
          if (!chunk) throw Error('The file could not be read.');
          await withDeadline(new Promise<void>(resolve => {
            upload.chunk = resolve;
            view.current?.injectJavaScript(uploadChunkScript(id, chunk));
          }), 12000);
        }
        const result = await withDeadline(new Promise<UploadMessage>(resolve => {
          upload.resolve = resolve;
          view.current?.injectJavaScript(finishUploadScript(id, { name: file.name, type: file.type }, fields, target ?? 'media'));
        }), 305000);
        if (!result.status || result.status >= 300) {
          const data = result.data as { error?: string } | null;
          throw Error(data?.error || 'Upload did not finish. Retry this file.');
        }
        return result.data;
      } finally {
        uploads.current.delete(id);
        view.current?.injectJavaScript(`if(location.origin==='https://shivkara.ai') delete window.__shivkaraUploads?.[${id}]; true;`);
      }
    },
    connect: (path) => {
      if (!providerStart.test(path.split('?')[0])) return;
      nativeConnection.current = true;
      view.current?.injectJavaScript(`location.assign(${JSON.stringify(path)}); true;`);
    },
    cancelConnection: (reason) => {
      view.current?.stopLoading();
      endConnection(reason ?? 'Connection cancelled.');
    },
    compose: (id, request) => {
      if (!view.current || !isComposeRequest(request)) return false;
      view.current.injectJavaScript(workspaceRequestScript(id, request, workspaceTimeout(request)));
      return true;
    },
    readLeads: (requestId) => {
      view.current?.injectJavaScript(`(async () => {
        if (location.origin !== 'https://shivkara.ai') return;
        let leads = null;
        try {
          const response = await fetch('/api/leads', { credentials: 'same-origin', redirect: 'error', cache: 'no-store' });
          if (!response.ok) throw Error('Leads unavailable');
          const data = await response.json();
          leads = data.leads.slice(0, 100).map(({ id, name, source, status }) => ({ id, name, source, status }));
        } catch {}
        window.ReactNativeWebView.postMessage(JSON.stringify({ requestId: ${requestId}, leads }));
      })(); true;`);
    },
  }));

  return (
    <WebView<unknown>
      ref={view}
      source={{ uri }}
      style={{ flex: 1, backgroundColor: color.paper }}
      originWhitelist={['https://*', 'http://*', 'mailto:*', 'tel:*']}
      allowsBackForwardNavigationGestures
      allowFileAccess={false}
      incognito={false}
      mixedContentMode="never"
      pullToRefreshEnabled
      startInLoadingState
      renderLoading={() => <ActivityIndicator accessibilityLabel="Loading business" color={color.indigo} style={{ position: 'absolute', top: '48%', alignSelf: 'center' }} />}
      injectedJavaScriptBeforeContentLoaded={mobileChrome}
      injectedJavaScript={workspaceStyling}
      onShouldStartLoadWithRequest={(request) => {
        if (request.isTopFrame === false) return request.url.startsWith('https://') || request.url === 'about:blank';
        const path = readWorkspacePath(request.url);
        if (nativeConnection.current) {
          if (path === '/connections' || path === '/login') {
            const error = new URL(request.url).searchParams.has('error') || path === '/login';
            endConnection(error ? 'The provider did not finish connecting. Try again.' : undefined);
            return true;
          }
          if (path && (providerStart.test(path) || /^\/api\/connections\/[^/]+\/callback$/.test(path))) return true;
          const allowed = providerPage(request.url);
          if (allowed) onProviderPage?.(true);
          else endConnection('The provider could not complete authorization. Try again.');
          return allowed;
        }
        if (path) {
          if (onNativeRoute?.(path + new URL(request.url).search + new URL(request.url).hash)) return false;
          const destination = webHandoff(request.url);
          if (destination) { onError('This setting is unavailable in the mobile app.'); return false; }
          startingConnection.current = currentPath.current === '/connections' && /^\/api\/connections\/[^/]+\/start$/.test(path);
          return true;
        }
        if (startingConnection.current) returnToConnections.current = true;
        openSystemLink(request.url, onError);
        return false;
      }}
      onOpenWindow={({ nativeEvent }) => {
        const target = nativeEvent.targetUrl;
        if (nativeConnection.current) {
          if (providerPage(target)) view.current?.injectJavaScript(`location.assign(${JSON.stringify(target)}); true;`);
          return;
        }
        if (readWorkspacePath(target)) {
          if (onNativeRoute?.(new URL(target).pathname + new URL(target).search + new URL(target).hash)) return;
          if (webHandoff(target)) { onError('This setting is unavailable in the mobile app.'); return; }
          view.current?.injectJavaScript(`location.assign(${JSON.stringify(target)}); true;`);
        }
        else openSystemLink(target, onError);
      }}
      onNavigationStateChange={(state) => {
        const path = readWorkspacePath(state.url);
        if (path) {
          if (!path.startsWith('/api/connections/')) currentPath.current = path;
          onLocation(state.url, state.canGoBack);
        }
      }}
      onMessage={({ nativeEvent }) => {
        if (!readWorkspacePath(nativeEvent.url)) return;
        try {
          const message: { url?: unknown; modal?: unknown; editor?: unknown; sharedHeader?: unknown; requestId?: unknown; leads?: LeadSummary[] | null; composeId?: unknown; overviewId?: unknown; kind?: OverviewKind; status?: unknown; data?: unknown; signOutFailed?: boolean; seoExport?: unknown } = JSON.parse(nativeEvent.data);
          if (message.seoExport && readWorkspacePath(nativeEvent.url) === '/seo') {
            void shareSeoArticle(message.seoExport).catch(error => onError(error instanceof Error ? error.message : 'This article could not be exported.'));
          }
          if (typeof message.url === 'string' && readWorkspacePath(message.url)) {
            currentPath.current = readWorkspacePath(message.url);
            onLocation(message.url);
          }
          if (typeof message.modal === 'boolean') onModal(message.modal);
          if (typeof message.editor === 'boolean') onEditor(message.editor);
          if (typeof message.sharedHeader === 'boolean') onSharedHeader(message.sharedHeader);
          if (typeof message.composeId === 'number' && typeof message.status === 'number') onCompose({ id: message.composeId, status: message.status, data: message.data });
          const packet = message as unknown as UploadMessage;
          if (typeof packet.uploadId === 'number') {
            const transfer = uploads.current.get(packet.uploadId);
            if (packet.chunkReady) transfer?.chunk?.();
            else if (typeof packet.progress === 'number') transfer?.progress(packet.progress);
            else if (typeof packet.status === 'number') transfer?.resolve?.(packet);
          }
          if (typeof message.overviewId === 'number' && typeof message.status === 'number' && message.kind) onOverview({ id: message.overviewId, kind: message.kind, status: message.status, data: message.data });
          if (message.signOutFailed) onError('Shivkara could not sign out. Try again.');
          if (typeof message.requestId === 'number') {
            const leads = message.leads;
            onLeads({ requestId: message.requestId, leads: Array.isArray(leads) ? leads.filter((lead) => lead && [lead.id, lead.name, lead.source, lead.status].every((value) => typeof value === 'string')) : null });
          }
        } catch {
          // Unrelated page messages do not control native navigation.
        }
      }}
      onLoadEnd={({ nativeEvent }) => {
        if (nativeConnection.current && readWorkspacePath(nativeEvent.url)?.startsWith('/api/connections/')) {
          endConnection('The provider could not start or complete authorization. Try again.');
        }
      }}
      onError={() => {
        if (nativeConnection.current) endConnection('Could not load the provider. Check your connection and try again.');
        else onError('The business could not load. Check your connection and try again.');
      }}
      onContentProcessDidTerminate={() => {
        if (nativeConnection.current) endConnection('Provider authorization stopped. Try again.');
        else onError('The page stopped loading. Try opening it again.');
      }}
      onHttpError={({ nativeEvent }) => {
        if (nativeConnection.current && readWorkspacePath(nativeEvent.url)?.startsWith('/api/connections/')) {
          endConnection('This provider is unavailable for your business.');
        } else if (nativeEvent.url === uri && nativeEvent.statusCode >= 500) onError('Shivkara is temporarily unavailable. Try again shortly.');
      }}
    />
  );
});

export default Browser;
