// Column form state: the column input itself, with saved or imported data laid over the example.
import { columnDocs, designColumn, enteredActions } from '../../engine/column/design';
import { COLUMN_EXAMPLES } from '../../engine/column/examples';
import type { ColumnInput, ColumnResult } from '../../engine/column/types';
import { customFrom } from '../../engine/ndp/custom';
import { RECOMMENDED } from '../../engine/ndp/recommended';
import type { NaId } from '../../engine/ndp/types';
import { profileLabel } from '../../engine/slab/oneWay';

export type ColumnForm = ColumnInput;
export const DEFAULT_COLUMN_FORM: ColumnForm = COLUMN_EXAMPLES.characteristic;

/** Field labels, shared by the inputs and the empty-field message. */
export const COLUMN_LABELS = {
  b: 'Width b (mm)',
  h: 'Depth h (mm)',
  l: 'Clear height l (mm)',
  NEd: 'Design axial force N_Ed (kN)',
  Gk: 'Permanent axial load G_k (kN)',
  Qk: 'Imposed axial load Q_k (kN)',
  qpRatio: 'Quasi-permanent share M_0Eqp/M_0Ed',
  fyk: 'Steel f_yk (MPa)',
  aggregate: 'Maximum aggregate size d_g (mm)',
  fireCover: 'Cover for fire, if larger (mm)',
  RH: 'Relative humidity RH (%)',
  t0: 'Age at first loading t₀ (days)',
  linkSpacing: 'Link spacing (mm)',
} as const;
export const momentLabel = (ax: 'z' | 'y', end: 'top' | 'bottom') => `M_${end === 'top' ? 'top' : 'bot'},${ax} (kNm)`;
export const kLabel = (ax: 'z' | 'y', k: 1 | 2) => `k_${k} about ${ax}`;
export const charMomentLabel = (ax: 'z' | 'y', load: 'G' | 'Q', end: 'top' | 'bottom') => `M_${load},${end === 'top' ? 'top' : 'bot'} about ${ax} (kNm)`;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (o: unknown, k: string) => isObj(o) && typeof o[k] === 'number';

function sameShape(base: unknown, v: unknown): boolean {
  if (isObj(base)) return isObj(v);
  return typeof v === typeof base;
}

const validRestraint = (r: unknown) =>
  isObj(r) && ((r.mode === 'k' && typeof r.braced === 'boolean' && num(r, 'k1') && num(r, 'k2')) || (r.mode === 'figure' && typeof r.case === 'string'));
const validMoments = (m: unknown) => isObj(m) && ['z', 'y'].every((ax) => ['gTop', 'gBottom', 'qTop', 'qBottom'].every((k) => num((m as Record<string, unknown>)[ax], k)));
const validLoading = (l: unknown) =>
  isObj(l) && (l.mode === 'design' || (l.mode === 'characteristic' && num(l, 'Gk') && num(l, 'Qk') && typeof l.category === 'string' && typeof l.selfWeight === 'boolean' && typeof l.expression === 'string' && validMoments(l.moments)));
const validBars = (b: unknown) =>
  isObj(b) && (b.mode === 'auto' || (b.mode === 'manual' && num(b, 'dia') && num(b, 'nb') && num(b, 'nh') && num(b.link, 'dia') && num(b.link, 'spacing')));

/** The example with every saved field of the right shape laid over it; anything else keeps the example value. */
function merge<T>(base: T, saved: unknown): T {
  if (!isObj(saved)) return base;
  const b = base as Record<string, unknown>;
  const out = { ...b };
  for (const [k, v] of Object.entries(b)) {
    if (!(k in saved) || !sameShape(v, saved[k])) continue;
    if (k === 'bars') out[k] = validBars(saved[k]) ? saved[k] : v;
    else if (k === 'restraint') {
      const s = saved[k] as Record<string, unknown>;
      const r = v as Record<string, unknown>;
      out[k] = { z: validRestraint(s.z) ? s.z : r.z, y: validRestraint(s.y) ? s.y : r.y };
    } else out[k] = isObj(v) ? merge(v, saved[k]) : saved[k];
  }
  if ('fireCover' in saved && typeof saved.fireCover === 'number') out.fireCover = saved.fireCover;
  if (validLoading(saved.loading)) out.loading = saved.loading;
  if (isObj(saved.customNa)) out.customNa = merge(customFrom(RECOMMENDED, ''), saved.customNa);
  return out as T;
}

/** Saved or imported data → a complete form, or null when it is not column inputs. Missing fields take the example values. */
export function normaliseColumnForm(data: unknown): ColumnForm | null {
  if (!isObj(data) || data.member !== 'column') return null;
  return { ...merge(DEFAULT_COLUMN_FORM, data), member: 'column' };
}

/** The label of the first number field that is empty or not a number, or null. */
function emptyNumberField(i: ColumnForm): string | null {
  const fields: [unknown, string][] = [
    [i.b, COLUMN_LABELS.b], [i.h, COLUMN_LABELS.h], [i.l, COLUMN_LABELS.l],
    [i.fyk, COLUMN_LABELS.fyk], [i.aggregate, COLUMN_LABELS.aggregate], [i.creep.RH, COLUMN_LABELS.RH], [i.creep.t0, COLUMN_LABELS.t0],
  ];
  const L = i.loading;
  if (L?.mode === 'characteristic') {
    fields.push([L.Gk, COLUMN_LABELS.Gk], [L.Qk, COLUMN_LABELS.Qk]);
    for (const ax of ['z', 'y'] as const) {
      const m = L.moments[ax];
      fields.push([m.gTop, charMomentLabel(ax, 'G', 'top')], [m.gBottom, charMomentLabel(ax, 'G', 'bottom')], [m.qTop, charMomentLabel(ax, 'Q', 'top')], [m.qBottom, charMomentLabel(ax, 'Q', 'bottom')]);
    }
  } else
    fields.push(
      [i.NEd, COLUMN_LABELS.NEd], [i.moments.z.top, momentLabel('z', 'top')], [i.moments.z.bottom, momentLabel('z', 'bottom')],
      [i.moments.y.top, momentLabel('y', 'top')], [i.moments.y.bottom, momentLabel('y', 'bottom')], [i.qpRatio, COLUMN_LABELS.qpRatio],
    );
  for (const ax of ['z', 'y'] as const) {
    const r = i.restraint[ax];
    if (r.mode === 'k') fields.push([r.k1, kLabel(ax, 1)], [r.k2, kLabel(ax, 2)]);
  }
  if (i.fireCover !== undefined) fields.push([i.fireCover, COLUMN_LABELS.fireCover]);
  if (i.bars.mode === 'manual') fields.push([i.bars.link.spacing, COLUMN_LABELS.linkSpacing]);
  const bad = fields.find(([v]) => typeof v !== 'number' || !Number.isFinite(v));
  return bad ? bad[1] : null;
}

const safeNa = (na: unknown): NaId => (['recommended', 'sri-lanka', 'india', 'uk', 'custom'].includes(na as string) ? (na as NaId) : 'sri-lanka');

function failure(i: ColumnForm, message: string): ColumnResult {
  const na = safeNa(i.na);
  return {
    kind: 'column', input: i, profileLabel: profileLabel({ na, customNa: i.customNa }), status: 'fail', message,
    groups: [], checks: [], actions: enteredActions(i), axes: null, biaxial: null,
    layout: {
      b: i.b, h: i.h, l: i.l, cnom: 0, bars: { dia: 0, nb: 0, nh: 0, n: 0, AsProv: 0, at: [] },
      link: { dia: 0, spacing: 0, spacingEnd: 0, endZone: 0, bottomZone: 0, ties: 0 }, lap: 0,
    },
    docs: columnDocs(na), warnings: [],
  };
}

/** Run the engine for the column. Never throws. */
export function runColumnDesign(i: ColumnForm): ColumnResult {
  try {
    const missing = emptyNumberField(i);
    if (missing) return failure(i, `${missing}: enter a number.`);
    return designColumn(i);
  } catch (e) {
    return failure(i, `The inputs could not be designed: ${e instanceof Error ? e.message : String(e)}`);
  }
}
