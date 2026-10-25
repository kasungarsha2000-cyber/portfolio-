// Column inputs the standard (or the tool) does not allow. Throws InputError; designColumn turns it into a failed result.
import { IMPOSED_CATEGORIES } from '../actions/imposed';
import { InputError } from '../errors';
import { validateMaterials } from '../slab/common';
import type { ColumnInput } from './types';

export const COLUMN_DIAMETERS = [12, 16, 20, 25, 32, 40];
export const COLUMN_LINK_DIAMETERS = [8, 10, 12];
export const FIG57_CASES = ['a', 'b', 'c', 'd', 'e'] as const;

export function validateColumn(i: ColumnInput): void {
  if (!(i.b >= 150 && i.b <= 2000)) throw new InputError('Width b must be between 150 and 2000 mm.');
  if (!(i.h >= 150 && i.h <= 2000)) throw new InputError('Depth h must be between 150 and 2000 mm.');
  // 9.5.1(1): a column's larger dimension is at most 4 times the smaller
  if (i.h > 4 * i.b) throw new InputError('h is more than 4b: this is a wall (EN 1992-1-1 9.6), not a column.');
  if (i.b > 4 * i.h) throw new InputError('b is more than 4h: this is a wall (EN 1992-1-1 9.6), not a column.');
  if (!(i.l >= 500 && i.l <= 20000)) throw new InputError('The clear height l must be between 500 and 20000 mm.');
  const L = i.loading;
  if (L?.mode === 'characteristic') {
    if (!(L.Gk >= 0 && L.Qk >= 0)) throw new InputError('Loads must be 0 or more.');
    if (!(L.Gk + L.Qk > 0) && !L.selfWeight) throw new InputError('Enter the axial load on the column: G_k or Q_k.');
    if (!(L.Gk + L.Qk <= 50000)) throw new InputError('The axial load must be at most 50000 kN.');
    if (!IMPOSED_CATEGORIES.includes(L.category)) throw new InputError(`Use category ${String(L.category)} is not available.`);
    if (L.expression !== '6.10' && L.expression !== '6.10ab') throw new InputError('Choose Expression 6.10 or 6.10a/b.');
    for (const ax of ['z', 'y'] as const) {
      const m = L.moments?.[ax];
      if (!m || ![m.gTop, m.gBottom, m.qTop, m.qBottom].every(Number.isFinite)) throw new InputError('End moments must be numbers (kNm).');
    }
  } else if (L && L.mode !== 'design') throw new InputError('Choose design values or characteristic loads.');
  else if (!(i.NEd > 0 && i.NEd <= 50000)) throw new InputError('N_Ed must be a compression force greater than 0 kN.');
  for (const ax of ['z', 'y'] as const) {
    const m = i.moments?.[ax];
    if (L?.mode !== 'characteristic' && (!m || !Number.isFinite(m.top) || !Number.isFinite(m.bottom))) throw new InputError('End moments must be numbers (kNm).');
    const r = i.restraint?.[ax];
    if (r?.mode === 'k') {
      if (!(r.k1 >= 0 && r.k1 <= 50 && r.k2 >= 0 && r.k2 <= 50)) throw new InputError('k₁ and k₂ must be 0 or more (0.1 is used below 0.1).');
    } else if (r?.mode !== 'figure' || !(FIG57_CASES as readonly string[]).includes(r.case)) throw new InputError('Choose a Figure 5.7 case from a to e.');
  }
  if (L?.mode !== 'characteristic' && !(i.qpRatio >= 0 && i.qpRatio <= 1)) throw new InputError('M_0Eqp/M_0Ed must be between 0 and 1.');
  validateMaterials(i);

  if (i.bars?.mode === 'manual') {
    const { dia, nb, nh, link } = i.bars;
    if (!COLUMN_DIAMETERS.includes(dia)) throw new InputError(`Manual bars: choose a diameter from ${COLUMN_DIAMETERS.join(', ')} mm.`);
    if (![nb, nh].every((m) => Number.isInteger(m) && m >= 2 && m <= 12)) throw new InputError('Manual bars: use 2 to 12 bars on each face (corners included).');
    if (!COLUMN_LINK_DIAMETERS.includes(link?.dia)) throw new InputError('Manual links: choose a link diameter of 8, 10 or 12 mm.');
    if (!(link.spacing >= 50 && link.spacing <= 400)) throw new InputError('Manual links: the spacing must be between 50 and 400 mm.');
  } else if (i.bars?.mode !== 'auto') throw new InputError('Choose automatic or manual bars.');
}
