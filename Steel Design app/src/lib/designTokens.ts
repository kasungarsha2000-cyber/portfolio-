/**
 * Shared design tokens as JS constants.
 * Import these in any component for guaranteed color rendering
 * that doesn't depend on Tailwind's custom color token resolution.
 */

export const COLORS = {
  primary:  '#0B1F3A',
  accent:   '#2563EB',
  accentHover: '#1d4ed8',
  surface:  '#F8FAFC',
  card:     '#FFFFFF',
  border:   '#E2E8F0',
  text:     '#1E293B',
  textSub:  '#475569',
  muted:    '#64748B',
  mutedLight: '#94A3B8',
  success:  '#16A34A',
  successBg: '#ECFDF5',
  successBorder: '#BBF7D0',
  warning:  '#D97706',
  warningBg: '#FFFBEB',
  warningBorder: '#FDE68A',
  danger:   '#DC2626',
  dangerBg: '#FEF2F2',
  dangerBorder: '#FECACA',
} as const;

export const CARD_STYLE: React.CSSProperties = {
  backgroundColor: COLORS.card,
  borderRadius: '12px',
  border: `1px solid ${COLORS.border}`,
  boxShadow: '0 1px 4px rgba(0,0,0,0.04)',
};

export const SECTION_HEADING_STYLE: React.CSSProperties = {
  fontSize: '14px',
  fontWeight: 700,
  color: COLORS.text,
  marginBottom: '16px',
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
};

export const LABEL_STYLE: React.CSSProperties = {
  display: 'block',
  fontSize: '10px',
  fontWeight: 700,
  color: COLORS.muted,
  textTransform: 'uppercase' as const,
  letterSpacing: '0.08em',
  marginBottom: '4px',
};

export const INPUT_STYLE: React.CSSProperties = {
  width: '100%',
  padding: '8px 12px',
  border: `1px solid ${COLORS.border}`,
  borderRadius: '8px',
  fontSize: '14px',
  fontWeight: 600,
  color: COLORS.text,
  backgroundColor: '#fff',
  outline: 'none',
  transition: 'border-color 0.15s ease',
  boxSizing: 'border-box' as const,
};

export const BTN_PRIMARY: React.CSSProperties = {
  backgroundColor: COLORS.accent,
  color: '#fff',
  border: 'none',
  padding: '10px 18px',
  borderRadius: '8px',
  fontSize: '13px',
  fontWeight: 700,
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  boxShadow: '0 2px 8px rgba(37,99,235,0.25)',
  transition: 'background-color 0.15s ease',
};

export const BTN_SECONDARY: React.CSSProperties = {
  backgroundColor: '#fff',
  color: COLORS.text,
  border: `1px solid ${COLORS.border}`,
  padding: '9px 16px',
  borderRadius: '8px',
  fontSize: '13px',
  fontWeight: 600,
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  transition: 'background-color 0.15s ease',
};

export const UTIL_COLORS = {
  pass: { bg: '#ECFDF5', text: '#16A34A', border: '#BBF7D0' },
  warn: { bg: '#FFFBEB', text: '#D97706', border: '#FDE68A' },
  fail: { bg: '#FEF2F2', text: '#DC2626', border: '#FECACA' },
};

export const utilizationColor = (ratio: number) => {
  if (ratio <= 0.9) return UTIL_COLORS.pass.text;
  if (ratio <= 1.0) return UTIL_COLORS.warn.text;
  return UTIL_COLORS.fail.text;
};

export const utilizationBarColor = (ratio: number) => {
  if (ratio <= 0.9) return COLORS.success;
  if (ratio <= 1.0) return COLORS.warning;
  return COLORS.danger;
};
