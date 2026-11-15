// Sistema de design do Northline: grafite e azul-noite (65%), superfícies índigo (20%),
// roxo vibrante para ações (10%), lavanda e branco para destaques e texto (5%).
// Verde discreto só para indicadores positivos; vermelho só para alertas e valores negativos.
// Contraste conferido (WCAG AA): o roxo #5046E5 é usado como fundo de botão, nunca como texto.

export const palette = {
  night: '#0B0F1A',
  indigo: '#1E1B4B',
  violet: '#5046E5',
  iris: '#8B7CF6',
  lavender: '#C7C1FF',
  snow: '#F5F7FF',
} as const;

export const colors = {
  bg: palette.night,
  surface: '#13142E',
  surface2: '#181839',
  surface3: palette.indigo,
  border: '#24224F',
  borderStrong: '#34307A',
  text: palette.snow,
  textMuted: '#A9A6D4',
  textFaint: '#8783B2',
  primary: palette.violet,
  primaryPressed: '#4339CC',
  onPrimary: palette.snow,
  accent: palette.iris,
  accentDim: '#6A5FC4',
  lavender: palette.lavender,
  positive: '#4FB286',
  positiveDim: 'rgba(79,178,134,0.16)',
  negative: '#F0625A',
  negativeDim: 'rgba(240,98,90,0.16)',
  warning: '#E0AE52',
  warningDim: 'rgba(224,174,82,0.16)',
  overlay: 'rgba(5,7,14,0.72)',
  category: {
    work: '#7C9CF5',
    study: '#B49CFF',
    personal: '#A9A6D4',
    meeting: '#6FC3E8',
    health: '#6ED3A3',
    other: '#8783B2',
  },
} as const;

export const space = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32, huge: 48 } as const;

export const radius = { sm: 8, md: 12, lg: 16, xl: 22, pill: 999 } as const;

export const font = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

export const type = {
  display: { fontFamily: font.semibold, fontSize: 30, lineHeight: 36, letterSpacing: -0.6 },
  title: { fontFamily: font.semibold, fontSize: 22, lineHeight: 28, letterSpacing: -0.3 },
  heading: { fontFamily: font.semibold, fontSize: 17, lineHeight: 22, letterSpacing: -0.2 },
  body: { fontFamily: font.regular, fontSize: 15, lineHeight: 21 },
  bodyMedium: { fontFamily: font.medium, fontSize: 15, lineHeight: 21 },
  small: { fontFamily: font.regular, fontSize: 13, lineHeight: 18 },
  smallMedium: { fontFamily: font.medium, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: font.medium, fontSize: 11, lineHeight: 14, letterSpacing: 0.6, textTransform: 'uppercase' as const },
  number: { fontFamily: font.semibold, fontSize: 26, lineHeight: 30, letterSpacing: -0.5, fontVariant: ['tabular-nums' as const] },
} as const;

export const shadow = {
  card: { shadowColor: '#05070E', shadowOpacity: 0.35, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 6 },
} as const;

export const motion = { fast: 140, base: 200 } as const;

export const layout = { maxWidth: 720, gutter: 16, maxWidthDesktop: 1040, gutterDesktop: 32 } as const;
