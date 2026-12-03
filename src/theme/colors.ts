/** Spendy brand palette (see docs/01-introduction-and-architecture.md). */
export const brand = {
  goldenAmber: '#D99A42',
  sunshineYellow: '#F8C65C',
  leatherBrown: '#754326',
  espresso: '#38251C',
  warmCream: '#FFF8EA',
  white: '#FFFFFF',
  green: '#27865A',
  warning: '#E6A23C',
  error: '#D9534F',
} as const;

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textMuted: string;
  textOnPrimary: string;
  primary: string;
  primaryMuted: string;
  accent: string;
  secondary: string;
  positive: string;
  warning: string;
  error: string;
  overlay: string;
  shadow: string;
  tabBar: string;
  chartGrid: string;
  /** Categorical palette for charts — readable on the theme's surface. */
  chart: string[];
}

export const lightColors: ThemeColors = {
  background: brand.warmCream,
  surface: brand.white,
  surfaceAlt: '#FBEFD9',
  border: '#EADBC3',
  text: brand.espresso,
  textMuted: '#7A6556',
  textOnPrimary: '#2A1A10',
  primary: brand.goldenAmber,
  primaryMuted: '#F6E2C2',
  accent: brand.sunshineYellow,
  secondary: brand.leatherBrown,
  positive: brand.green,
  warning: brand.warning,
  error: brand.error,
  overlay: 'rgba(56,37,28,0.45)',
  shadow: '#754326',
  tabBar: brand.white,
  chartGrid: '#EFE3CF',
  chart: ['#D99A42', '#754326', '#27865A', '#4E7AC7', '#C2577A', '#8E6CC0', '#2C9AA0', '#B9A38A'],
};

export const darkColors: ThemeColors = {
  background: '#1E140F',
  surface: '#2B1E17',
  surfaceAlt: '#38281F',
  border: '#4A372B',
  text: '#FFF3DE',
  textMuted: '#C7B29C',
  textOnPrimary: '#2A1A10',
  primary: '#E5A94F',
  primaryMuted: '#4A3523',
  accent: brand.sunshineYellow,
  secondary: '#C08A5E',
  positive: '#4CB884',
  warning: '#F0B657',
  error: '#E57373',
  overlay: 'rgba(0,0,0,0.6)',
  shadow: '#000000',
  tabBar: '#2B1E17',
  chartGrid: '#3D2C22',
  chart: ['#E5A94F', '#D2A17C', '#4CB884', '#7FA4E8', '#E3829F', '#B496E0', '#57C3C9', '#9C8B78'],
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 14, lg: 20, xl: 28, pill: 999 } as const;
export const typography = {
  display: { fontSize: 32, fontWeight: '800' as const, letterSpacing: -0.5 },
  title: { fontSize: 22, fontWeight: '700' as const },
  subtitle: { fontSize: 17, fontWeight: '600' as const },
  body: { fontSize: 15, fontWeight: '400' as const },
  caption: { fontSize: 13, fontWeight: '400' as const },
  small: { fontSize: 11, fontWeight: '500' as const },
};
