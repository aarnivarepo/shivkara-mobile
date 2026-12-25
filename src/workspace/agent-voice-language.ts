const selectedLanguages: Record<string, string> = {
  en: 'en-US', fr: 'fr-FR', hi: 'hi-IN', gu: 'gu-IN', ta: 'ta-IN', te: 'te-IN',
  zh: 'zh-CN', ja: 'ja-JP', es: 'es-ES', ar: 'ar-SA',
};

/** Use the selected language, or the reply's script when language is set to Auto. */
export function nandiSpeechLanguage(reply: string, selected?: string) {
  if (selected && selected !== 'auto') return selectedLanguages[selected] ?? selected;
  if (/[\u3040-\u30ff\u31f0-\u31ff]/.test(reply)) return 'ja-JP';
  if (/[\u0a80-\u0aff]/.test(reply)) return 'gu-IN';
  if (/[\u0b80-\u0bff]/.test(reply)) return 'ta-IN';
  if (/[\u0c00-\u0c7f]/.test(reply)) return 'te-IN';
  if (/[\u0900-\u097f]/.test(reply)) return 'hi-IN';
  if (/[\u0600-\u06ff]/.test(reply)) return 'ar-SA';
  if (/[\u3400-\u9fff]/.test(reply)) return 'zh-CN';
  return undefined;
}
