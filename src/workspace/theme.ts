export const color = {
  paper: '#FFFFFF',
  white: '#FFFFFF',
  ink: '#252033',
  muted: '#605B70',
  night: '#4B2D69',
  chromeRaised: '#654484',
  chromeMuted: '#EFE5F3',
  indigo: '#633C88',
  purple: '#633C88',
  lavender: '#F7F4FE',
  border: '#E6E2ED',
  pink: '#F8EAF1',
  sky: '#EDE8FB',
  mint: '#E7EEE1',
  gold: '#F1EAD9',
  peach: '#F4ECE2',
  danger: '#902D45',
  scrim: '#30263885',
} as const;

export const actionGradient = {
  colors: ['#C64A15', '#C72E77', '#8B49BD', '#3563BE'],
  locations: [0, .34, .73, 1],
  sheen: ['#FFFFFF88', '#FFFFFF00', '#FFFFFF00', '#FFFFFF6B'],
  sheenLocations: [0, .2, .8, 1],
  edgeGlow: ['#FFAF758A', '#FFFFFF00', '#FFFFFF00', '#A5D5FF88'],
  edgeLocations: [0, .15, .85, 1],
} as const;

const neutral = { surface: color.white, fill: color.sky, border: color.border, ink: color.purple } as const;

export const tones = {
  violet: { ...neutral, surface: color.lavender },
  rose: { ...neutral, fill: color.pink },
  sage: { ...neutral, fill: color.mint, ink: '#39513B' },
  sun: { ...neutral, fill: color.gold, ink: '#594922' },
  peach: { ...neutral, fill: color.peach },
} as const;

export type Tone = keyof typeof tones;

export const typeSize = { caption: 12, body: 13, field: 16, section: 17, title: 20 } as const;

export const font = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;
