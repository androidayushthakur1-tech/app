// RapsApp Design System
// Centralized theme configuration for consistent UI

export const COLORS = {
  // Primary Colors
  primary: '#667eea',
  primaryDark: '#5568d3',
  primaryLight: '#8b9bff',
  secondary: '#764ba2',
  
  // Gradient Colors
  gradientStart: '#667eea',
  gradientEnd: '#764ba2',
  
  // Semantic Colors
  success: '#10b981',
  successLight: '#d1fae5',
  warning: '#f59e0b',
  warningLight: '#fef3c7',
  error: '#ef4444',
  errorLight: '#fee2e2',
  info: '#3b82f6',
  infoLight: '#dbeafe',
  
  // Status Colors
  active: '#10b981',
  inactive: '#94a3b8',
  pending: '#f59e0b',
  completed: '#10b981',
  cancelled: '#ef4444',
  
  // Neutral Colors
  white: '#ffffff',
  black: '#000000',
  gray50: '#f8fafc',
  gray100: '#f1f5f9',
  gray200: '#e2e8f0',
  gray300: '#cbd5e1',
  gray400: '#94a3b8',
  gray500: '#64748b',
  gray600: '#475569',
  gray700: '#334155',
  gray800: '#1e293b',
  gray900: '#0f172a',
  
  // Background Colors
  background: '#f8fafc',
  cardBackground: '#ffffff',
  modalBackground: 'rgba(0, 0, 0, 0.5)',
  
  // Text Colors
  textPrimary: '#1e293b',
  textSecondary: '#64748b',
  textTertiary: '#94a3b8',
  textWhite: '#ffffff',
  
  // Border Colors
  border: '#e2e8f0',
  borderDark: '#cbd5e1',
  
  // Icon Colors
  iconPrimary: '#667eea',
  iconSecondary: '#64748b',
  iconTertiary: '#94a3b8',
};

export const TYPOGRAPHY = {
  // Font Families
  fontRegular: 'System',
  fontMedium: 'System',
  fontBold: 'System',
  fontSemiBold: 'System',
  
  // Font Sizes
  h1: 32,
  h2: 28,
  h3: 24,
  h4: 20,
  h5: 18,
  h6: 16,
  
  // Body Text
  body1: 16,
  body2: 14,
  body3: 12,
  
  // Special
  caption: 12,
  button: 16,
  label: 14,
  
  // Font Weights
  weightRegular: '400',
  weightMedium: '500',
  weightSemiBold: '600',
  weightBold: '700',
  weightExtraBold: '800',
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
  
  // Specific Spacing
  paddingHorizontal: 16,
  paddingVertical: 16,
  cardPadding: 16,
  sectionMargin: 24,
  itemMargin: 12,
};

export const BORDER_RADIUS = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  full: 9999,
  
  // Specific Radius
  button: 12,
  card: 16,
  input: 12,
  badge: 8,
};

export const SHADOWS = {
  small: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  medium: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  large: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 8,
  },
  card: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
};

export const SIZES = {
  // Button Heights
  buttonSmall: 36,
  buttonMedium: 44,
  buttonLarge: 52,
  
  // Input Heights
  inputSmall: 36,
  inputMedium: 44,
  inputLarge: 52,
  
  // Icon Sizes
  iconSmall: 16,
  iconMedium: 20,
  iconLarge: 24,
  iconXLarge: 32,
  
  // Avatar Sizes
  avatarSmall: 32,
  avatarMedium: 48,
  avatarLarge: 64,
  avatarXLarge: 96,
  
  // Tab Bar
  tabBarHeight: 65,
  tabBarIconSize: 24,
};

export const LAYOUT = {
  screenPadding: 16,
  maxWidth: 600,
  headerHeight: 56,
  bottomTabHeight: 65,
};

// Pre-configured Gradient Styles
export const GRADIENTS = {
  primary: ['#667eea', '#764ba2'],
  secondary: ['#f093fb', '#f5576c'],
  success: ['#11998e', '#38ef7d'],
  warning: ['#f2994a', '#f2c94c'],
  info: ['#4facfe', '#00f2fe'],
  purple: ['#667eea', '#764ba2'],
  blue: ['#667eea', '#4facfe'],
  green: ['#11998e', '#38ef7d'],
  orange: ['#fa709a', '#fee140'],
};

// Animation Durations
export const ANIMATIONS = {
  fast: 150,
  normal: 300,
  slow: 500,
};

// Common Styles
export const COMMON_STYLES = {
  shadow: SHADOWS.card,
  card: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: BORDER_RADIUS.card,
    padding: SPACING.cardPadding,
    ...SHADOWS.card,
  },
  button: {
    height: SIZES.buttonMedium,
    borderRadius: BORDER_RADIUS.button,
    justifyContent: 'center',
    alignItems: 'center',
  },
  input: {
    height: SIZES.inputMedium,
    borderRadius: BORDER_RADIUS.input,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    fontSize: TYPOGRAPHY.body1,
    color: COLORS.textPrimary,
  },
  flexCenter: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  flexRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  flexBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
};

export default {
  COLORS,
  TYPOGRAPHY,
  SPACING,
  BORDER_RADIUS,
  SHADOWS,
  SIZES,
  LAYOUT,
  GRADIENTS,
  ANIMATIONS,
  COMMON_STYLES,
};
