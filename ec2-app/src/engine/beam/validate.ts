// Beam inputs the standard (or the tool) does not allow. Throws InputError; designBeam turns it into a failed result.
import { IMPOSED_CATEGORIES } from '../actions/imposed';
import { InputError } from '../errors';
import { supportLetter, validateMaterialsAndOptions } from '../slab/common';
import type { BeamInput } from './types';

export const BEAM_DIAMETERS = [12, 16, 20, 25, 32];
export const LINK_DIAMETERS = [8, 10, 12];
export const LINK_LEGS = [2, 4];

export function validateBeam(i: BeamInput): void {
  const s = i.section;
  if (!['rect', 'T', 'L'].includes(s?.shape)) throw new InputError('Choose a rectangular, T or L section.');
  if (!(s.h >= 150 && s.h <= 1500)) throw new InputError('Depth h must be between 150 and 1500 mm.');
  if (!(s.bw >= 100 && s.bw <= 1000)) throw new InputError('Web width b_w must be between 100 and 1000 mm.');
  if (s.shape !== 'rect') {
    if (!(s.hf > 0 && s.hf < s.h)) throw new InputError('Flange thickness h_f must be greater than 0 and less than h.');
    if (!(s.b1 >= 0)) throw new InputError('The flange outstand b_1 must be 0 mm or more.');
  }

  const n = i.clearSpans?.length ?? 0;
  if (n < 1 || n > 6) throw new InputError('Enter between 1 and 6 spans.');
  i.clearSpans.forEach((l, k) => {
    if (!(l > 0)) throw new InputError(`Span ${k + 1}: the clear span must be greater than 0 mm.`);
  });
  if (i.supportWidths?.length !== n + 1) throw new InputError(`Enter ${n + 1} support widths (one per support).`);
  i.supportWidths.forEach((t, k) => {
    if (!(t >= 0)) throw new InputError(`Support ${supportLetter(k)}: the width must be 0 mm or more.`);
  });
  const { left, right } = i.ends;
  if (i.kind === 'single' && (n !== 1 || left === 'free' || right === 'free'))
    throw new InputError('A single-span beam has one span with pinned or fixed ends.');
  if (i.kind === 'cantilever' && !(n === 1 && ((left === 'fixed' && right === 'free') || (left === 'free' && right === 'fixed'))))
    throw new InputError('A cantilever beam has one span, fixed at one end and free at the other.');
  if (left === 'free' && right === 'free') throw new InputError('Both ends cannot be free.');

  // 5.3.1(3): a beam's span is at least 3h; l_eff as in 5.3.2.2 (a_i = min(h/2; t/2), 0 at a free end)
  const free = (k: number) => (k === 0 && left === 'free') || (k === n && right === 'free');
  const a = i.supportWidths.map((t, k) => (free(k) ? 0 : Math.min(s.h / 2, t / 2)));
  i.clearSpans.forEach((l, k) => {
    if (l + a[k] + a[k + 1] < 3 * s.h - 1e-9)
      throw new InputError(`${n > 1 ? `Span ${k + 1}: ` : ''}A beam's span must be at least 3 times its depth (5.3.1(3)); this is a deep beam.`);
  });

  validateMaterialsAndOptions(i);
  if (!IMPOSED_CATEGORIES.includes(i.loads.category)) throw new InputError(`Use category ${String(i.loads.category)} is not available.`);
  if (!(i.loads.qk >= 0) || !(i.loads.superimposedG >= 0)) throw new InputError('Loads must be 0 or more.');
  if (i.loads.wk !== null && !Number.isFinite(i.loads.wk)) throw new InputError('Wind load must be a number.');

  if (i.bars.mode === 'manual') {
    const { bottom, top, link } = i.bars;
    if (![bottom.dia, top.dia].every((d) => BEAM_DIAMETERS.includes(d))) throw new InputError(`Manual bars: choose diameters from ${BEAM_DIAMETERS.join(', ')} mm.`);
    if (![bottom.n, top.n].every((m) => Number.isInteger(m) && m >= 2 && m <= 12)) throw new InputError('Manual bars: use 2 to 12 bars in each face.');
    if (!LINK_DIAMETERS.includes(link.dia)) throw new InputError('Manual links: choose a link diameter of 8, 10 or 12 mm.');
    if (!LINK_LEGS.includes(link.legs)) throw new InputError('Manual links: use 2 or 4 legs.');
    if (!(link.spacing >= 50)) throw new InputError('Manual links: the spacing must be at least 50 mm.');
  } else if (i.bars.mode !== 'auto') throw new InputError('Choose automatic or manual bars.');
}
