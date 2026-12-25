import { createElement } from 'react';
import { emailPreviewDocument } from './email-campaign';
import { color } from './theme';

export function EmailHtmlPreview({ html, height = 540 }: { html: string; height?: number }) {
  return createElement('iframe', {
    title: 'Email preview', srcDoc: emailPreviewDocument(html), sandbox: '', referrerPolicy: 'no-referrer',
    style: { width: '100%', height, backgroundColor: color.white, border: `1px solid ${color.border}`, borderRadius: 14 },
  });
}
