// VE: NDP-EC2-8.2(2)
import type { NdpProfile } from '../ndp/types';

export const DIAMETERS = [8, 10, 12, 16, 20, 25, 32];

export const barArea = (dia: number): number => (Math.PI * dia * dia) / 4;

/** Clear spacing between bars, 8.2(2): max(k1·φ, d_g + k2, 20 mm). */
export function minClearSpacing(dia: number, aggregate: number, p: NdpProfile): number {
  return Math.max(p.clearSpacing.k1 * dia, aggregate + p.clearSpacing.k2, 20);
}

/**
 * Largest bar spacing (a multiple of 25 mm, 75–300 mm, ≤ smax) that still gives AsReq per metre width.
 * null when no spacing works for this diameter.
 */
export function spacingFor(AsReq: number, dia: number, smax: number, minClear: number): number | null {
  const sMin = Math.max(75, dia + minClear);
  const cap = Math.floor(Math.min(smax, 300) / 25) * 25;
  const ideal = AsReq > 0 ? (1000 * barArea(dia)) / AsReq : Infinity;
  const s = Math.min(cap, Math.floor(ideal / 25) * 25);
  return s >= sMin ? s : null;
}
