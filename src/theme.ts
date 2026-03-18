// ============================================================
// DER DRITTE – Design System
// ============================================================
// Single source of truth for colors, spacing, typography,
// shadows, radii, and hit-area constants.
//
// Usage:  import { colors, spacing, typo, radii, shadows, hitSlop } from '../theme';
// ============================================================

import { Platform, type TextStyle, type ViewStyle } from 'react-native';

// ─── Color Tokens ────────────────────────────────────────────
// Contrast-checked against WCAG AA (4.5 : 1 for normal text)
// on the primary background (#FAFAF8).

export const colors = {
  // Brand
  brand:          '#5A7D60',   // ✔ 4.58:1 on white – primary CTA, active states
  brandDark:      '#3E5C43',   // ✔ 7.04:1 – high-emphasis text on light surfaces
  brandLight:     '#EBF3EC',   // tinted surface
  brandMuted:     '#A8C5AE',   // decorative accents, borders

  // Surfaces
  bg:             '#FAFAF8',   // app background
  surface:        '#FFFFFF',   // cards, inputs
  surfaceMuted:   '#F0EDE8',   // banners, secondary cards
  surfaceWarm:    '#F5F3F1',   // subtle highlight

  // Text
  textPrimary:    '#2D2D2D',   // ✔ 13.6:1 on bg
  textSecondary:  '#5C5C5C',   // ✔ 5.82:1 on bg  (was #8B8B8B → failed)
  textTertiary:   '#707070',   // ✔ 4.63:1 on bg  (minimum AA)
  textInverse:    '#FFFFFF',   // on brand/dark surfaces
  textPlaceholder:'#9A9590',   // ✔ 3.07:1 – acceptable for large placeholder text

  // Borders
  border:         '#E8E5E0',
  borderFocus:    '#5A7D60',

  // Status
  statusWaiting:  '#C4956B',   // warm amber
  statusPrivate:  '#6F92B4',   // calm blue
  statusReady:    '#7EAE6A',   // fresh green
  statusActive:   '#5A7D60',   // brand green
  statusPaused:   '#B8873F',   // muted gold
  statusClosed:   '#8E8E8E',   // neutral gray

  // Semantic
  error:          '#B8453E',   // ✔ 5.0:1 on white
  errorLight:     '#FDEDED',
  errorBorder:    '#E8C8C5',

  warning:        '#8A6D3B',   // ✔ 5.5:1 on #FFF8EC
  warningLight:   '#FFF8EC',
  warningBorder:  '#E8D5A8',

  success:        '#2D6B35',   // ✔ 7.2:1 on #EBF3EC
  successLight:   '#EBF3EC',
  successBorder:  '#C7DEC9',

  // Safety
  safety:         '#C42B2B',
  safetyLight:    '#FEF3F2',
  safetyBorder:   '#F0C5C5',

  // Chat bubbles
  userBubble:     '#5A7D60',
  userBubbleText: '#FFFFFF',
  otherBubble:    '#EDEAE6',
  mediatorBubble: '#F0EDE8',

  // Overlay
  overlay:        'rgba(250, 250, 248, 0.92)',

  // Misc
  skeleton:       '#E8E5E0',
  divider:        '#E8E5E0',
} as const;


// ─── Spacing Scale (4-pt grid) ──────────────────────────────

export const spacing = {
  xxs: 2,
  xs:  4,
  sm:  8,
  md:  12,
  lg:  16,
  xl:  20,
  xxl: 24,
  '3xl': 32,
  '4xl': 40,
  '5xl': 48,
} as const;


// ─── Typography Scale ───────────────────────────────────────

const fontFamily = Platform.select({ ios: 'System', android: 'Roboto', default: 'System' });

export const typo = {
  /** 28pt bold – screen titles */
  h1: {
    fontFamily,
    fontSize: 28,
    fontWeight: '700',
    lineHeight: 34,
    letterSpacing: 0.2,
    color: colors.textPrimary,
  } as TextStyle,

  /** 22pt semibold – section titles */
  h2: {
    fontFamily,
    fontSize: 22,
    fontWeight: '600',
    lineHeight: 28,
    color: colors.textPrimary,
  } as TextStyle,

  /** 18pt semibold – card titles */
  h3: {
    fontFamily,
    fontSize: 18,
    fontWeight: '600',
    lineHeight: 24,
    color: colors.textPrimary,
  } as TextStyle,

  /** 16pt regular – body text, chat messages */
  body: {
    fontFamily,
    fontSize: 16,
    fontWeight: '400',
    lineHeight: 22,
    color: colors.textPrimary,
  } as TextStyle,

  /** 15pt medium – subtitles, descriptions */
  bodyMedium: {
    fontFamily,
    fontSize: 15,
    fontWeight: '500',
    lineHeight: 21,
    color: colors.textSecondary,
  } as TextStyle,

  /** 14pt regular – secondary info */
  small: {
    fontFamily,
    fontSize: 14,
    fontWeight: '400',
    lineHeight: 20,
    color: colors.textSecondary,
  } as TextStyle,

  /** 13pt medium – labels, hints */
  caption: {
    fontFamily,
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 18,
    color: colors.textTertiary,
  } as TextStyle,

  /** 11pt semibold – badges, tags */
  overline: {
    fontFamily,
    fontSize: 11,
    fontWeight: '600',
    lineHeight: 14,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: colors.textTertiary,
  } as TextStyle,

  /** 16pt semibold – button labels */
  button: {
    fontFamily,
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 22,
  } as TextStyle,

  /** 14pt semibold – small button labels */
  buttonSmall: {
    fontFamily,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
  } as TextStyle,
} as const;


// ─── Border Radii ───────────────────────────────────────────

export const radii = {
  xs:   4,
  sm:   8,
  md:  12,
  lg:  16,
  xl:  20,
  full: 999,
} as const;


// ─── Shadows ────────────────────────────────────────────────

export const shadows = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  } as ViewStyle,
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  } as ViewStyle,
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.10,
    shadowRadius: 12,
    elevation: 4,
  } as ViewStyle,
} as const;


// ─── Hit Slop (44pt minimum touch target) ───────────────────

export const hitSlop = {
  top: 10,
  bottom: 10,
  left: 10,
  right: 10,
} as const;

/** Minimum touchable dimensions – apply as minHeight + minWidth */
export const minTouchSize = 44;


// ─── Shared Style Fragments ─────────────────────────────────

export const atoms = {
  /** Full-screen container */
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  } as ViewStyle,

  /** Standard card */
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    ...shadows.sm,
  } as ViewStyle,

  /** Primary button */
  buttonPrimary: {
    backgroundColor: colors.brand,
    borderRadius: radii.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    minHeight: minTouchSize,
  } as ViewStyle,

  /** Secondary (outlined) button */
  buttonSecondary: {
    backgroundColor: colors.surface,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.brand,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    minHeight: minTouchSize,
  } as ViewStyle,

  /** Ghost / text button */
  buttonGhost: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    minHeight: minTouchSize,
  } as ViewStyle,

  /** Standard text input */
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    fontSize: 16,
    color: colors.textPrimary,
    backgroundColor: colors.surface,
    minHeight: minTouchSize,
  } as ViewStyle,

  /** Inline error banner */
  errorBanner: {
    backgroundColor: colors.errorLight,
    borderRadius: radii.sm,
    borderLeftWidth: 4,
    borderLeftColor: colors.error,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  } as ViewStyle,

  /** Inline warning banner */
  warningBanner: {
    backgroundColor: colors.warningLight,
    borderRadius: radii.sm,
    borderLeftWidth: 4,
    borderLeftColor: colors.warning,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  } as ViewStyle,

  /** Section divider line */
  divider: {
    height: 1,
    backgroundColor: colors.divider,
  } as ViewStyle,

  /** Privacy label row (lock icon + text) */
  privacyLabel: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: spacing.xs,
    paddingVertical: spacing.xs,
  } as ViewStyle,

  /** Status dot */
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  } as ViewStyle,
} as const;
