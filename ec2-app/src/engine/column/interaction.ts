// Section resistance to axial force and bending by strain compatibility (6.1(2)–(6), Figure 6.1).
// Concrete: rectangular stress block λ = 0.8, η = 1.0 (3.1.7(3)), depth limited to the section. Strains pivot about
// ε_cu2 at the compressed face while the neutral axis is within the section, and about ε_c2 at (1 − ε_c2/ε_cu2)·D once
// it is outside (Figure 6.1, pivot C). Steel: σ_s = E_s ε ≤ f_yd (Figure 3.8, horizontal top branch).
// VE: EC2-6.1, EC2-T3.1-strains, EC2-3.1.7-lambda-eta, EC2-5.39 (Column module — verified 2026-10-21)
import type { ColumnAxis } from './types';

const LAMBDA = 0.8;
const ETA = 1.0;
const ECU2 = 0.0035;
const EC2 = 0.002;

/** Bars at one depth from the compressed face (mm), with their total area (mm²). */
export interface Layer { depth: number; As: number }

/** A rectangle bending across its depth D: width, steel layers, design strengths (MPa). */
export interface Sec { D: number; width: number; layers: Layer[]; fcd: number; fyd: number; Es: number }

/** Bar centres from the section centre: corners first, then the bars along the b-faces (y = ±Y) and the h-faces (z = ±Z). */
export function barPositions(a: { b: number; h: number; cover: number; nb: number; nh: number }): { y: number; z: number }[] {
  const Y = a.h / 2 - a.cover;
  const Z = a.b / 2 - a.cover;
  const out = [{ y: Y, z: Z }, { y: -Y, z: Z }, { y: -Y, z: -Z }, { y: Y, z: -Z }];
  for (const y of [Y, -Y]) for (let k = 1; k < a.nb - 1; k++) out.push({ y, z: -Z + (2 * Z * k) / (a.nb - 1) });
  for (const z of [Z, -Z]) for (let k = 1; k < a.nh - 1; k++) out.push({ y: -Y + (2 * Y * k) / (a.nh - 1), z });
  return out;
}

/** The bars seen in one bending direction: about z the depth runs along y (across h), about y along z (across b). */
export function layersFor(bars: { y: number; z: number }[], axis: ColumnAxis, b: number, h: number, areaEach: number): Layer[] {
  const map = new Map<number, number>();
  for (const bar of bars) {
    const depth = axis === 'z' ? bar.y + h / 2 : bar.z + b / 2;
    const key = Math.round(depth * 1e6) / 1e6;
    map.set(key, (map.get(key) ?? 0) + areaEach);
  }
  return [...map.entries()].sort((p, q) => p[0] - q[0]).map(([depth, As]) => ({ depth, As }));
}

/** Radius of gyration of the steel about the section's mid-depth (for 5.35). */
export function steelRadius(layers: Layer[], D: number): number {
  const A = layers.reduce((s, l) => s + l.As, 0);
  if (A === 0) return 0;
  return Math.sqrt(layers.reduce((s, l) => s + l.As * (l.depth - D / 2) ** 2, 0) / A);
}

/** Axial force (N, compression positive) and moment about mid-depth (Nmm) for a neutral axis depth x (mm). */
export function sectionForces(sec: Sec, x: number): { N: number; M: number } {
  const { D } = sec;
  const s = Math.min(LAMBDA * x, D);
  const Fc = ETA * sec.fcd * sec.width * s;
  let N = Fc;
  let M = Fc * (D / 2 - s / 2);
  const strain = x <= D ? (y: number) => (ECU2 * (x - y)) / x : (y: number) => (EC2 * (x - y)) / (x - (1 - EC2 / ECU2) * D);
  for (const l of sec.layers) {
    const sigma = Math.max(-sec.fyd, Math.min(sec.fyd, sec.Es * strain(l.depth)));
    N += sigma * l.As;
    M += sigma * l.As * (D / 2 - l.depth);
  }
  return { N, M };
}

/** The neutral axis depth at which the section carries its largest axial force. */
function xAtMax(sec: Sec): number {
  let best = 1e-3 * sec.D;
  let bestN = -Infinity;
  for (let k = 0; k <= 600; k++) {
    const x = sec.D * 1e-3 * 1e12 ** (k / 600);
    const N = sectionForces(sec, x).N;
    if (N > bestN) { bestN = N; best = x; }
  }
  // golden-section refinement between the neighbouring samples
  let lo = best / 1e12 ** (1 / 600);
  let hi = best * 1e12 ** (1 / 600);
  const g = (Math.sqrt(5) - 1) / 2;
  for (let k = 0; k < 80; k++) {
    const a = hi - g * (hi - lo);
    const b = lo + g * (hi - lo);
    if (sectionForces(sec, a).N >= sectionForces(sec, b).N) hi = b;
    else lo = a;
  }
  const x = (lo + hi) / 2;
  return sectionForces(sec, x).N >= bestN ? x : best;
}

/** The largest axial force the section can carry, N. */
export const nRdMax = (sec: Sec): number => sectionForces(sec, xAtMax(sec)).N;

/** Moment resistance (Nmm) and neutral axis depth (mm) at the axial force N_Ed (N); null beyond the section's range. */
export function resistanceAt(NEd: number, sec: Sec): { MRd: number; x: number } | null {
  let hi = xAtMax(sec);
  let lo = 1e-6 * sec.D;
  if (NEd > sectionForces(sec, hi).N + 1e-6 || NEd < sectionForces(sec, lo).N) return null;
  for (let k = 0; k < 200; k++) {
    const mid = (lo + hi) / 2;
    if (sectionForces(sec, mid).N < NEd) lo = mid;
    else hi = mid;
  }
  const x = (lo + hi) / 2;
  return { MRd: sectionForces(sec, x).M, x };
}

/** The N–M interaction curve (kN, kNm) from pure tension up to N_Rd,max, compressed face at the top. */
export function interactionCurve(sec: Sec): { N: number; M: number }[] {
  const xm = xAtMax(sec);
  const xs: number[] = [1e-3 * sec.D];
  // dense within the section (the balance point and the knee), then out to the squash load
  for (let k = 1; k <= 60; k++) xs.push(sec.D * (k / 60) ** 1.4);
  for (let k = 1; k <= 30 && xm > sec.D; k++) xs.push(sec.D * (xm / sec.D) ** (k / 30));
  return xs.filter((x) => x <= xm * (1 + 1e-9)).map((x) => {
    const f = sectionForces(sec, x);
    return { N: f.N / 1e3, M: f.M / 1e6 };
  });
}

/**
 * The total steel area (mm²) the arrangement needs for M_Rd(N_Ed) ≥ M_Ed: `unit` gives the layers for 1 mm² in all.
 * 0 when the concrete alone is enough; null when even 12 % of the section is not.
 */
export function asRequired(a: { NEd: number; MEd: number; sec: Sec; unit: Layer[] }): number | null {
  const enough = (As: number) => {
    const r = resistanceAt(a.NEd, { ...a.sec, layers: a.unit.map((l) => ({ depth: l.depth, As: l.As * As })) });
    return r !== null && r.MRd >= a.MEd;
  };
  if (enough(0)) return 0;
  let hi = 0.12 * a.sec.D * a.sec.width;
  if (!enough(hi)) return null;
  let lo = 0;
  for (let k = 0; k < 60; k++) {
    const mid = (lo + hi) / 2;
    if (enough(mid)) hi = mid;
    else lo = mid;
  }
  return hi;
}

/** The exponent a of (5.39) for a rectangular section: 1.0 at N_Ed/N_Rd = 0.1, 1.5 at 0.7, 2.0 at 1.0, linear between. */
export function biaxialExponent(ratio: number): number {
  if (ratio <= 0.1) return 1;
  if (ratio <= 0.7) return 1 + ((ratio - 0.1) / 0.6) * 0.5;
  if (ratio <= 1) return 1.5 + ((ratio - 0.7) / 0.3) * 0.5;
  return 2;
}
