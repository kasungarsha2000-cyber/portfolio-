// Column detailing: longitudinal steel limits (9.5.2), links and ties (9.5.3), clear spacing of the bars (8.2).
// VE: EC2-9.5 (Column module — verified 2026-10-21)
import { ndpBadge } from '../ndp';
import type { NdpProfile } from '../ndp/types';
import { texNum } from '../report/format';
import { step } from '../report/step';
import type { Calc, Quantity, Ref } from '../report/types';
import { COLUMN_LINK_DIAMETERS } from './validate';

const ec2 = (clause: string, extra: Partial<Ref> = {}): Ref => ({ doc: 'EN1992-1-1', clause, ...extra });
const q = (symbol: string, value: number, unit: string, digits = 2): Quantity => ({ symbol, value, unit, digits });
const floor25 = (s: number) => Math.floor(s / 25 + 1e-9) * 25;

/** The smallest link diameter (8, 10 or 12 mm) of at least max(6, φ_max/4) (9.5.3(1)). */
export function linkDiameter(phiMax: number): number {
  const need = Math.max(6, phiMax / 4);
  return COLUMN_LINK_DIAMETERS.find((d) => d >= need) ?? COLUMN_LINK_DIAMETERS[COLUMN_LINK_DIAMETERS.length - 1];
}

/** s_cl,tmax = min(20 φ_min; smaller side; 400) (9.5.3(3)), × 0.6 within max(b, h) of a beam or slab and at laps (9.5.3(4)). */
export function linkSpacing(a: { phiMin: number; b: number; h: number; phiMax: number }): Calc<{ sclTmax: number; spacing: number; spacingEnd: number; endZone: number }> {
  const side = Math.min(a.b, a.h);
  const sclTmax = Math.min(20 * a.phiMin, side, 400);
  const spacing = floor25(sclTmax);
  const spacingEnd = floor25(0.6 * sclTmax);
  const endZone = Math.max(a.b, a.h);
  return {
    value: { sclTmax, spacing, spacingEnd, endZone },
    steps: [
      step({
        id: 'scl-tmax', title: 'Maximum spacing of the links', refs: [ec2('9.5.3(3)')],
        parts: [{ latexSymbolic: '20\\,\\phi_{min} = 20 \\times ' + a.phiMin, result: q('20\\,\\phi_{min}', 20 * a.phiMin, 'mm', 0) }],
        latexSymbolic: 's_{cl,tmax} = \\min(20\\,\\phi_{min};\\ b_{min};\\ 400)',
        latexSubstituted: `s_{cl,tmax} = \\min(${20 * a.phiMin};\\ ${side};\\ 400)`,
        result: q('s_{cl,tmax}', sclTmax, 'mm', 0),
        note: `φ_min is the smallest longitudinal bar, b_min the smaller side of the column. Links at ${spacing} mm (a multiple of 25 mm).`,
      }),
      step({
        id: 'scl-end', title: 'Link spacing near beams and slabs, and at the lap', refs: [ec2('9.5.3(4)')],
        latexSymbolic: 's_{cl,end} = 0.6\\,s_{cl,tmax}', latexSubstituted: `s_{cl,end} = 0.6 \\times ${sclTmax}`,
        result: q('s_{cl,end}', 0.6 * sclTmax, 'mm', 0),
        note: `Over ${endZone} mm (the larger side of the column) above and below each floor${a.phiMax > 14 ? ', and over the lap because the bars are larger than 14 mm (at least 3 links in the lap length)' : ''}. Links at ${spacingEnd} mm there.`,
      }),
    ],
  };
}

/**
 * Which bars along one face are held by a link corner or a tie (9.5.3(6)): the corners always, then the fewest evenly
 * spread bars so that none is more than 150 mm (centre to centre) from a held bar.
 */
export function restrainBars(pos: number[]): boolean[] {
  const n = pos.length;
  for (let K = 1; K < n; K++) {
    const held = new Set<number>();
    for (let k = 0; k <= K; k++) held.add(Math.round((k * (n - 1)) / K));
    const ok = pos.every((p) => [...held].some((i) => Math.abs(p - pos[i]) <= 150 + 1e-9));
    if (ok) return pos.map((_, i) => held.has(i));
  }
  return pos.map(() => true);
}

/** Held bars in barPositions order, and the cross-ties needed: one per held middle bar on each pair of facing sides. */
export function tiesFor(a: { b: number; h: number; cover: number; nb: number; nh: number }): { restrained: boolean[]; ties: number } {
  const face = (n: number, len: number) => restrainBars(Array.from({ length: n }, (_, k) => (len * k) / (n - 1))).slice(1, -1);
  const midB = face(a.nb, a.b - 2 * a.cover);
  const midH = face(a.nh, a.h - 2 * a.cover);
  const count = (f: boolean[]) => f.filter(Boolean).length;
  return { restrained: [true, true, true, true, ...midB, ...midB, ...midH, ...midH], ties: count(midB) + count(midH) };
}

/** Clear gaps between neighbouring bars along the b-faces and the h-faces. `side` = c_nom + φ_link. */
export function clearGaps(a: { b: number; h: number; side: number; dia: number; nb: number; nh: number }): { gapB: number; gapH: number } {
  return {
    gapB: (a.b - 2 * a.side - a.dia) / (a.nb - 1) - a.dia,
    gapH: (a.h - 2 * a.side - a.dia) / (a.nh - 1) - a.dia,
  };
}

/** A_s,min (9.12N or the NA rule), A_s,max outside laps and at laps (9.5.2(2), (3)). */
export function columnSteelLimits(a: { NEd: number; fyd: number; Ac: number; p: NdpProfile }): Calc<{ AsMin: number; AsMax: number; AsMaxLap: number }> {
  const { p } = a;
  const As1 = (0.1 * a.NEd) / a.fyd;
  const As2 = p.asMinColumnFactor * a.Ac;
  const AsMin = Math.max(As1, As2);
  const AsMax = p.asMaxColumn * a.Ac;
  const AsMaxLap = p.asMaxColumnLap * a.Ac;
  const f = (v: number) => String(Number(v.toFixed(4)));
  return {
    value: { AsMin, AsMax, AsMaxLap },
    steps: [
      step({
        id: 'As-min', title: 'Minimum longitudinal steel', refs: [ec2('9.5.2(2)', { expression: '9.12N' })],
        parts: [
          { latexSymbolic: 'A_{s,min,1} = 0.10\\,N_{Ed}/f_{yd}', latexSubstituted: `A_{s,min,1} = 0.10 \\times ${texNum(a.NEd / 1e3, 0)} \\times 10^3/${texNum(a.fyd, 1)}`, result: q('A_{s,min,1}', As1, 'mm²', 0) },
          { latexSymbolic: `A_{s,min,2} = ${f(p.asMinColumnFactor)}\\,A_c`, latexSubstituted: `A_{s,min,2} = ${f(p.asMinColumnFactor)} \\times ${texNum(a.Ac, 0)}`, result: q('A_{s,min,2}', As2, 'mm²', 0) },
        ],
        latexSymbolic: 'A_{s,min} = \\max(A_{s,min,1};\\ A_{s,min,2})',
        latexSubstituted: `A_{s,min} = \\max(${texNum(As1, 0)};\\ ${texNum(As2, 0)})`,
        result: q('A_{s,min}', AsMin, 'mm²', 0),
        ndp: ndpBadge(p, 'asMinColumnFactor', 'A_{s,min}', `0.10 N_Ed/f_yd or ${f(p.asMinColumnFactor)} A_c`),
      }),
      step({
        id: 'As-max', title: 'Maximum longitudinal steel', refs: [ec2('9.5.2(3)')],
        latexSymbolic: `A_{s,max} = ${f(p.asMaxColumn)}\\,A_c`, latexSubstituted: `A_{s,max} = ${f(p.asMaxColumn)} \\times ${texNum(a.Ac, 0)}`,
        result: q('A_{s,max}', AsMax, 'mm²', 0),
        ndp: ndpBadge(p, 'asMaxColumn', 'A_{s,max}', `${f(p.asMaxColumn)} A_c`),
        note: p.id === 'sri-lanka' ? 'The Sri Lanka NA value for a vertically cast column (0.08 A_c if cast horizontally); the tool assumes vertical casting.' : 'Outside lap locations.',
      }),
      step({
        id: 'As-max-lap', title: 'Maximum longitudinal steel at laps', refs: [ec2('9.5.2(3)')],
        latexSymbolic: `A_{s,max,lap} = ${f(p.asMaxColumnLap)}\\,A_c`, latexSubstituted: `A_{s,max,lap} = ${f(p.asMaxColumnLap)} \\times ${texNum(a.Ac, 0)}`,
        result: q('A_{s,max,lap}', AsMaxLap, 'mm²', 0),
        ndp: ndpBadge(p, 'asMaxColumnLap', 'A_{s,max,lap}', `${f(p.asMaxColumnLap)} A_c`),
        note: 'Where every bar is lapped at one level the steel there is doubled, so 2A_s,prov is compared with this limit.',
      }),
    ],
  };
}

/**
 * Link levels from the top of the floor below (mm): the first and last 50 mm in from the faces of the floors, at the
 * reduced spacing over the bottom zone (end zone, or the lap when it is longer) and over the top end zone, at s between.
 */
export function linkLevels(a: { l: number; spacing: number; spacingEnd: number; endZone: number; bottomZone: number }): number[] {
  if (!(a.spacing > 0 && a.spacingEnd > 0 && a.l > 100)) return [];
  const top = a.l - 50;
  const out = [50];
  let z = 50;
  for (let guard = 0; guard < 2000; guard++) {
    const close = z < a.bottomZone || z + a.spacing > a.l - a.endZone;
    const step = close ? a.spacingEnd : a.spacing;
    if (z + step > top) break;
    z += step;
    out.push(z);
  }
  if (top - z > 1) out.push(top);
  return out;
}
