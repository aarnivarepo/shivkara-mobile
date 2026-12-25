import { WebView } from 'react-native-webview';
import { View } from 'react-native';
import { emailPreviewDocument } from './email-campaign';
import { color } from './theme';

export function EmailHtmlPreview({ html, height = 540 }: { html: string; height?: number }) {
  return <View style={{ height, borderRadius: 14, overflow: 'hidden', borderColor: color.border, borderWidth: 1, backgroundColor: color.white }}>
    <WebView accessibilityLabel="Email preview" source={{ html: emailPreviewDocument(html) }} originWhitelist={['*']} javaScriptEnabled={false}
      allowFileAccess={false} allowUniversalAccessFromFileURLs={false} setSupportMultipleWindows={false}
      mixedContentMode="never" sharedCookiesEnabled={false} thirdPartyCookiesEnabled={false}
      onShouldStartLoadWithRequest={event => event.url === 'about:blank' || event.url.startsWith('data:text/html')}
      nestedScrollEnabled style={{ flex: 1, backgroundColor: color.white }} />
  </View>;
}
