export type ThemeMode = 'dark' | 'light';

export interface ThemePalette {
  mode: ThemeMode;
  canvas: string;
  surface: string;
  surfaceRaised: string;
  surfaceSunken: string;
  border: string;
  borderHairline: string;
  inkPrimary: string;
  inkSecondary: string;
  inkTertiary: string;
  brand: string;
  brandHover: string;
  brandLight: string;
  brandDark: string;
  brandSoft: string;
  seal: string;
  sealSoft: string;
  statusShipped: string;
  statusShippedSoft: string;
  statusDelivered: string;
  statusDeliveredSoft: string;
  statusHold: string;
  statusHoldText: string;
  statusHoldSoft: string;
  statusNeutral: string;
  statusNeutralSoft: string;
  white: string;
}

export const DARK_PALETTE: ThemePalette = {
  mode: 'dark',
  canvas: '#0D110F',
  surface: '#141A17',
  surfaceRaised: '#1B2320',
  surfaceSunken: '#090C0A',
  border: '#324039',
  borderHairline: '#26302C',
  inkPrimary: '#EDEFEC',
  inkSecondary: '#9FAFA6',
  inkTertiary: '#7E8E85',
  brand: '#1F7A5C',
  brandHover: '#278E6B',
  brandLight: '#2F9474',
  brandDark: '#15573F',
  brandSoft: 'rgba(31, 122, 92, 0.16)',
  seal: '#C9A05B',
  sealSoft: 'rgba(201, 160, 91, 0.15)',
  statusShipped: '#4C8DD9',
  statusShippedSoft: 'rgba(76, 141, 217, 0.14)',
  statusDelivered: '#2F9C93',
  statusDeliveredSoft: 'rgba(47, 156, 147, 0.15)',
  statusHold: '#8C2F39',
  statusHoldText: '#E2737E',
  statusHoldSoft: 'rgba(140, 47, 57, 0.22)',
  statusNeutral: '#5B6B64',
  statusNeutralSoft: 'rgba(91, 107, 100, 0.16)',
  white: '#FFFFFF',
};

export const LIGHT_PALETTE: ThemePalette = {
  mode: 'light',
  canvas: '#F2F4F1',
  surface: '#FFFFFF',
  surfaceRaised: '#F8FAF7',
  surfaceSunken: '#E8ECE6',
  border: '#CBD2C8',
  borderHairline: '#E2E6E1',
  inkPrimary: '#10140F',
  inkSecondary: '#4B5B52',
  inkTertiary: '#5B6A61',
  brand: '#176B4F',
  brandHover: '#1F7A5C',
  brandLight: '#2F9474',
  brandDark: '#15573F',
  brandSoft: 'rgba(23, 107, 79, 0.11)',
  seal: '#9C7A3D',
  sealSoft: 'rgba(156, 122, 61, 0.12)',
  statusShipped: '#2E6BB0',
  statusShippedSoft: 'rgba(46, 107, 176, 0.12)',
  statusDelivered: '#1F7A72',
  statusDeliveredSoft: 'rgba(31, 122, 114, 0.12)',
  statusHold: '#7A2A32',
  statusHoldText: '#7A2A32',
  statusHoldSoft: 'rgba(122, 42, 50, 0.11)',
  statusNeutral: '#55645C',
  statusNeutralSoft: 'rgba(85, 100, 92, 0.11)',
  white: '#FFFFFF',
};

export const FONTS = {
  sans: 'PlusJakartaSans_400Regular',
  sansMedium: 'PlusJakartaSans_500Medium',
  sansSemiBold: 'PlusJakartaSans_600SemiBold',
  sansBold: 'PlusJakartaSans_700Bold',
  mono: 'PlusJakartaSans_400Regular',
  monoMedium: 'PlusJakartaSans_500Medium',
  monoSemiBold: 'PlusJakartaSans_600SemiBold',
  bengali: 'NotoSansBengali_400Regular',
  bengaliSemiBold: 'NotoSansBengali_600SemiBold',
} as const;

export const RADII = {
  sm: 4,
  md: 8,
  lg: 12,
  pill: 999,
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;
