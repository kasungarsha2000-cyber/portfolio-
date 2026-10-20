// Robustness: many beams (shapes, span layouts, ends, annexes, loads, auto and manual bars) never throw, never put NaN
// in a step or a drawing, and every automatic design provides at least the steel it needs.
import { groupFigures } from '../../render/figures';
import { designBeam } from './design';
import { BEAM_EXAMPLES } from './examples';
import type { BeamInput } from './types';

const LAYOUTS = [
  ['single', [5000], { left: 'pin', right: 'pin' }],
  ['single', [8000], { left: 'fixed', right: 'fixed' }],
  ['single', [6000], { left: 'fixed', right: 'pin' }],
  ['continuous', [6000, 4000], { left: 'pin', right: 'free' }],
  ['continuous', [5000, 7000, 5000, 6000], { left: 'fixed', right: 'pin' }],
  ['continuous', [3000, 3000, 3000, 3000, 3000, 3000], { left: 'pin', right: 'pin' }],
  ['cantilever', [3000], { left: 'fixed', right: 'free' }],
  ['cantilever', [1800], { left: 'free', right: 'fixed' }],
] as const;
const LOADS = [[10, 8, null], [40, 30, null], [5, 0, -20], [20, 15, 5]] as const;
const MANUAL = { mode: 'manual', bottom: { n: 3, dia: 20 }, top: { n: 3, dia: 16 }, link: { dia: 10, legs: 2, spacing: 150 } } as const;

test('384 beams: no throw, no NaN, enough steel wherever the tool chose the bars', () => {
  const bad: string[] = [];
  for (const shape of ['rect', 'T', 'L'] as const)
    for (const [kind, spans, ends] of LAYOUTS)
      for (const na of ['sri-lanka', 'recommended'] as const)
        for (const [g, q, w] of LOADS)
          for (const bars of [{ mode: 'auto' } as const, MANUAL]) {
            const n = spans.length;
            const free = (s: number) => (s === 0 && ends.left === 'free') || (s === n && ends.right === 'free');
            const input = {
              ...BEAM_EXAMPLES.continuous, na, kind, clearSpans: [...spans], supportWidths: Array.from({ length: n + 1 }, (_, s) => (free(s) ? 0 : 300)),
              ends: { ...ends }, section: { shape, bw: 300, h: 600, hf: 150, b1: 1200 }, loads: { superimposedG: g, category: 'B', qk: q, wk: w }, bars,
              delta: kind === 'continuous' && na === 'recommended' ? 0.85 : undefined, endFixityNotModelled: true, expression: g > 30 ? '6.10ab' : '6.10',
            } as BeamInput;
            const tag = `${shape} ${kind} ${spans.join('/')} ${na} ${g}/${q}/${w} ${bars.mode}`;
            let r;
            try {
              r = designBeam(input);
            } catch (e) {
              bad.push(`${tag}: throws ${String(e)}`);
              continue;
            }
            const nan = r.groups.flatMap((gr) => gr.steps.flatMap((s) => [s, ...(s.parts ?? []), ...(s.compare ? [s.compare] : [])])).find((x) => x.result && !Number.isFinite(x.result.value));
            if (nan) bad.push(`${tag}: NaN in ${nan.result!.symbol}`);
            if (Object.values(groupFigures(r)).flat().some((f) => /NaN|Infinity/.test(f.svg))) bad.push(`${tag}: NaN in a drawing`);
            if (bars.mode === 'auto') for (const s of r.sections) if (s.AsProv < s.AsReq - 1e-6) bad.push(`${tag}: ${s.name} short of steel`);
          }
  expect(bad).toEqual([]);
});
