// VE: EC2-5.3.2.1 (5.7, 5.7a, 5.7b; Figures 5.2, 5.3); EN 1991-1-1 Table A.1
import type { EndSupport } from '../analysis/beam';
import { texNum } from '../report/format';
import { step } from '../report/step';
import type { Calc, Ref, Step, Working } from '../report/types';
import { supportLetter } from '../slab/common';
import type { BeamSectionGeometry, BeamSectionInput } from './types';

const REFS: Ref[] = [
  { doc: 'EN1992-1-1', clause: '5.3.2.1(3)', expression: '5.7' },
  { doc: 'EN1992-1-1', clause: '5.3.2.1(2)', figure: '5.2' },
  { doc: 'EN1992-1-1', clause: '5.3.2.1(3)', figure: '5.3' },
];

/** lengths in mm, shown without float noise */
const r6 = (v: number) => Math.round(v * 1e6) / 1e6;
const mm = (v: number) => texNum(v, 0);
/** a length in mm written in metres, e.g. 300 → "0.3" */
const metres = (v: number) => String(+(v / 1000).toFixed(4));

/** Area, centroid depth from the top and second moment of area of the uncracked concrete section (steel ignored). */
export function grossSection(s: Pick<BeamSectionGeometry, 'shape' | 'bw' | 'h' | 'hf' | 'beff'>): { A: number; yTop: number; I: number } {
  const hf = s.shape === 'rect' ? 0 : s.hf;
  const bf = s.shape === 'rect' ? s.bw : s.beff;
  const parts = [
    { b: bf, t: hf, y: hf / 2 },
    { b: s.bw, t: s.h - hf, y: hf + (s.h - hf) / 2 },
  ].filter((p) => p.t > 0);
  const A = parts.reduce((t, p) => t + p.b * p.t, 0);
  const yTop = parts.reduce((t, p) => t + p.b * p.t * p.y, 0) / A;
  const I = parts.reduce((t, p) => t + (p.b * p.t ** 3) / 12 + p.b * p.t * (p.y - yTop) ** 2, 0);
  return { A, yTop, I };
}

/**
 * Effective flange width of each span (flange in compression, sagging) and over each support where the flange
 * is in tension (interior supports, fixed ends, the support of a cantilever). `spans` are effective spans, mm.
 */
export function flangeWidths(a: {
  spans: number[];
  ends: { left: EndSupport; right: EndSupport };
  section: BeamSectionInput;
}): Calc<{ l0: number[]; beff: number[]; supports: ({ l0: number; beff: number } | null)[] }> {
  const { spans, ends, section: s } = a;
  const n = spans.length;
  const flanged = s.shape !== 'rect';
  const sides = s.shape === 'T' ? 2 : 1;
  const isCant = (i: number) => (i === 0 && ends.left === 'free') || (i === n - 1 && ends.right === 'free');
  const restrained = (k: number) => (k > 0 && k < n) || (k === 0 && ends.left === 'fixed') || (k === n && ends.right === 'fixed');
  /** the span next to cantilever i, if any */
  const nextTo = (i: number): number | undefined => (n < 2 ? undefined : i === 0 ? spans[1] : spans[n - 2]);

  const outstand = (l0: number) => r6(Math.min(0.2 * s.b1 + 0.1 * l0, 0.2 * l0, s.b1));
  const width = (l0: number) => r6(sides * outstand(l0) + s.bw);

  // l0 of each span (Figure 5.2), with its working
  const spanL0 = spans.map((l, i): Working => {
    if (isCant(i)) {
      const l2 = nextTo(i);
      return l2 === undefined
        ? { latexSymbolic: 'l_0 = l_3', latexSubstituted: `l_0 = ${mm(l)}`, result: { symbol: 'l_0', value: r6(l), unit: 'mm', digits: 0 } }
        : { latexSymbolic: 'l_0 = l_3 + 0.15\\,l_2', latexSubstituted: `l_0 = ${mm(l)} + 0.15 \\times ${mm(l2)}`, result: { symbol: 'l_0', value: r6(l + 0.15 * l2), unit: 'mm', digits: 0 } };
    }
    const held = Number(restrained(i)) + Number(restrained(i + 1));
    const k = [1, 0.85, 0.7][held];
    return k === 1
      ? { latexSymbolic: 'l_0 = l', latexSubstituted: `l_0 = ${mm(l)}`, result: { symbol: 'l_0', value: r6(l), unit: 'mm', digits: 0 } }
      : { latexSymbolic: `l_0 = ${k}\\,l`, latexSubstituted: `l_0 = ${k} \\times ${mm(l)}`, result: { symbol: 'l_0', value: r6(k * l), unit: 'mm', digits: 0 } };
  });

  // l0 over each support where the flange is in tension
  const supportL0 = Array.from({ length: n + 1 }, (_, k): Working | null => {
    const left = k > 0 ? k - 1 : undefined;
    const right = k < n ? k : undefined;
    const cant = [left, right].find((i) => i !== undefined && isCant(i));
    if (cant !== undefined) {
      // the free end of a cantilever has no support moment
      if ((k === 0 && ends.left === 'free') || (k === n && ends.right === 'free')) return null;
      return spanL0[cant];
    }
    if (left !== undefined && right !== undefined) {
      const [l1, l2] = [spans[left], spans[right]];
      return { latexSymbolic: 'l_0 = 0.15\\,(l_1 + l_2)', latexSubstituted: `l_0 = 0.15 \\times (${mm(l1)} + ${mm(l2)})`, result: { symbol: 'l_0', value: r6(0.15 * (l1 + l2)), unit: 'mm', digits: 0 } };
    }
    if (!restrained(k)) return null;
    const l = spans[(left ?? right)!];
    // a fixed end acts as continuity into an equal span: 0.15 (l + l)
    return { latexSymbolic: 'l_0 = 0.3\\,l', latexSubstituted: `l_0 = 0.3 \\times ${mm(l)}`, result: { symbol: 'l_0', value: r6(0.3 * l), unit: 'mm', digits: 0 } };
  });

  const l0 = spanL0.map((w) => w.result!.value);
  if (!flanged) return { value: { l0, beff: spans.map(() => s.bw), supports: supportL0.map(() => null) }, steps: [] };

  const b = s.bw + sides * s.b1;
  const working = (id: string, title: string, l0w: Working, note?: string): Step => {
    const L = l0w.result!.value;
    const bi = outstand(L);
    const be = width(L);
    return step({
      id, title, refs: REFS,
      parts: [
        l0w,
        {
          latexSymbolic: 'b_{eff,1} = \\min(0.2\\,b_1 + 0.1\\,l_0;\\ 0.2\\,l_0;\\ b_1)',
          latexSubstituted: `b_{eff,1} = \\min(0.2 \\times ${mm(s.b1)} + 0.1 \\times ${mm(L)};\\ 0.2 \\times ${mm(L)};\\ ${mm(s.b1)}) = \\min(${mm(0.2 * s.b1 + 0.1 * L)};\\ ${mm(0.2 * L)};\\ ${mm(s.b1)})`,
          result: { symbol: 'b_{eff,1}', value: bi, unit: 'mm', digits: 0 },
        },
      ],
      latexSymbolic: sides === 2 ? 'b_{eff} = 2\\,b_{eff,1} + b_w' : 'b_{eff} = b_{eff,1} + b_w',
      latexSubstituted: sides === 2 ? `b_{eff} = 2 \\times ${mm(bi)} + ${mm(s.bw)}` : `b_{eff} = ${mm(bi)} + ${mm(s.bw)}`,
      result: { symbol: 'b_{eff}', value: be, unit: 'mm', digits: 0 },
      compare: { latexSymbolic: 'b_{eff} \\le b', latexSubstituted: `${mm(be)} \\le ${mm(b)}\\ \\text{mm}` },
      note: [
        sides === 2
          ? `b_1 = b_2 = ${mm(s.b1)} mm (half the clear distance to the next web on each side), so b_eff,2 = b_eff,1; b = b_w + 2 b_1 = ${mm(b)} mm.`
          : `An L-beam has its flange on one side: b_1 = ${mm(s.b1)} mm, b = b_w + b_1 = ${mm(b)} mm.`,
        note,
      ].filter(Boolean).join(' '),
    });
  };

  const steps: Step[] = spanL0.map((w, i) =>
    working(`beff-span-${i + 1}`, `Effective flange width, span ${i + 1}${isCant(i) ? ' (cantilever)' : ''}`, w,
      isCant(i) ? 'This l_0 holds for the cantilever and over its support, where the flange is in tension under gravity load.' : undefined),
  );
  supportL0.forEach((w, k) => {
    if (w && !isCant(k > 0 ? k - 1 : 0) && !(k < n && isCant(k)))
      steps.push(working(`beff-support-${supportLetter(k)}`, `Effective flange width over support ${supportLetter(k)}`, w,
        `The flange is in tension here: b_eff sets where the top bars may be spread (9.2.1.2(2)).${k === 0 || k === n ? ' A fixed end is taken as continuity into an equal span.' : ''}`));
  });
  const supports = supportL0.map((w) => (w ? { l0: w.result!.value, beff: width(w.result!.value) } : null));
  return { value: { l0, beff: l0.map(width), supports }, steps };
}

/** Self-weight per metre run: the whole section of a rectangular beam, the web below the flange of a T or L beam. */
export function selfWeightLine(s: BeamSectionInput): Calc<number> {
  const flanged = s.shape !== 'rect';
  const depth = flanged ? s.h - s.hf : s.h;
  const g = (25 * s.bw * depth) / 1e6;
  return {
    value: g,
    steps: [step({
      id: 'self-weight', title: 'Self-weight of the beam',
      refs: [{ doc: 'EN1991-1-1', clause: '5.2.1', table: 'A.1' }],
      latexSymbolic: flanged ? 'g_{sw} = \\gamma_c\\,b_w (h - h_f)' : 'g_{sw} = \\gamma_c\\,b_w h',
      latexSubstituted: flanged
        ? `g_{sw} = 25 \\times ${metres(s.bw)} \\times (${metres(s.h)} - ${metres(s.hf)})`
        : `g_{sw} = 25 \\times ${metres(s.bw)} \\times ${metres(s.h)}`,
      result: { symbol: 'g_{sw}', value: g, unit: 'kN/m', digits: 3 },
      note: 'Reinforced normal-weight concrete: 24 kN/m³ + 1 kN/m³ for reinforcement (Table A.1, footnote 1).'
        + (flanged ? ' Only the web below the flange is counted: the flange is part of the slab, whose weight belongs in g_k.' : ''),
    })],
  };
}
