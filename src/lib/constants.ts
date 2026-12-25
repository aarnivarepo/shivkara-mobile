// Change this to your deployed production URL before submitting to stores
export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3001';
export const MOBILE_API = `${API_BASE_URL}/api/mobile`;

export const COLORS = {
  bg: '#0D0A1E',
  bgSecondary: '#12102B',
  surface: 'rgba(255,255,255,0.07)',
  surfaceHover: 'rgba(255,255,255,0.12)',
  border: 'rgba(255,255,255,0.10)',
  primary: '#7C3AED',
  primaryLight: '#A78BFA',
  primaryGrad: ['#6D28D9', '#9333EA'] as const,
  accent: '#06B6D4',
  success: '#10B981',
  warning: '#F59E0B',
  error: '#EF4444',
  text: '#F9FAFB',
  textSecondary: 'rgba(249,250,251,0.6)',
  textMuted: 'rgba(249,250,251,0.35)',
};
