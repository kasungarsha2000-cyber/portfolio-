// Footing inputs the standard (or the tool) does not allow. Throws InputError; designFooting turns it into a failed result.
import { IMPOSED_CATEGORIES } from '../actions/imposed';
import { InputError } from '../errors';
import { validateMaterials } from '../slab/common';
import type { FootingInput } from './types';

export const FOOTING_DIAMETERS = [10, 12, 16, 20, 25, 32];

export function validateFooting(i: FootingInput): void {
  if (i.kind !== 'pad' && i.kind !== 'strip') throw new InputError('Choose a pad or a strip footing.');
  const pad = i.kind === 'pad';
  if (pad && !(i.L >= 500 && i.L <= 8000)) throw new InputError('Length L must be between 500 and 8000 mm.');
  if (!(i.B >= 500 && i.B <= 8000)) throw new InputError('Width B must be between 500 and 8000 mm.');
  if (!(i.h >= 200 && i.h <= 2000)) throw new InputError('Depth h must be between 200 and 2000 mm.');
  const c = i.column;
  if (pad) {
    if (!(c?.cx > 0 && c?.cy > 0)) throw new InputError('Enter the column size c_x × c_y.');
    if (!(c.cx < i.L && c.cy < i.B)) throw new InputError('The column must be smaller than the base in both directions.');
  } else {
    if (!(c?.cx > 0)) throw new InputError('Enter the wall thickness t.');
    if (!(c.cx < i.B)) throw new InputError('The wall must be narrower than the strip.');
  }
  const L = i.loads;
  if (!(L?.Gk >= 0 && L.Qk >= 0)) throw new InputError('Loads must be 0 or more.');
  if (!(L.Gk + L.Qk > 0)) throw new InputError('Enter the load on the footing: G_k or Q_k.');
  if (!IMPOSED_CATEGORIES.includes(L.category)) throw new InputError(`Use category ${String(L.category)} is not available.`);
  if (L.expression !== '6.10' && L.expression !== '6.10ab') throw new InputError('Choose Expression 6.10 or 6.10a/b.');
  const m = L.moments;
  if (!m || ![m.gx, m.qx, m.gy, m.qy].every(Number.isFinite)) throw new InputError('Moments must be numbers (kNm).');
  if (!(i.sigmaRd >= 25 && i.sigmaRd <= 2000)) throw new InputError('The design bearing resistance must be between 25 and 2000 kPa.');
  if (!(i.soil?.cover >= 0 && i.soil.cover <= 5000)) throw new InputError('Soil cover must be between 0 and 5000 mm.');
  if (!(i.soil.gamma >= 10 && i.soil.gamma <= 25)) throw new InputError('The soil unit weight must be between 10 and 25 kN/m³.');
  if (i.cast !== 'blinding' && i.cast !== 'soil') throw new InputError('Choose whether the base is cast on blinding or against soil.');
  validateMaterials(i);
  if (i.bars?.mode === 'manual') {
    const b = i.bars;
    if (![b.diaX, b.diaY].every((d) => FOOTING_DIAMETERS.includes(d))) throw new InputError(`Manual bars: choose diameters from ${FOOTING_DIAMETERS.join(', ')} mm.`);
    if (![b.sX, b.sY].every((s) => s >= 75 && s <= 400)) throw new InputError('Manual bars: spacings must be between 75 and 400 mm.');
  } else if (i.bars?.mode !== 'auto') throw new InputError('Choose automatic or manual bars.');
}
