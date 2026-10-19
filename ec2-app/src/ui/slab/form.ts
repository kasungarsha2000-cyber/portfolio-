// Slab form state: one input object per slab type, shared fields carried across type changes.
import { EXAMPLES, TWO_WAY_EXAMPLE } from '../../engine/slab/examples';
import { designOneWaySlab, docsFor, profileLabel } from '../../engine/slab/oneWay';
import { designTwoWaySlab } from '../../engine/slab/twoWay';
import type { OneWaySlabInput, SlabCommonInput, SlabResult, TwoWaySlabInput } from '../../engine/slab/types';

export type SlabKind = 'single' | 'continuous' | 'cantilever' | 'two-way';
export const SLAB_KINDS: SlabKind[] = ['single', 'continuous', 'cantilever', 'two-way'];
export const KIND_LABELS: Record<SlabKind, string> = {
  single: 'One-way, single span',
  continuous: 'One-way, continuous',
  cantilever: 'Cantilever',
  'two-way': 'Two-way panel',
};

export interface SlabForm {
  kind: SlabKind;
  byKind: { single: OneWaySlabInput; continuous: OneWaySlabInput; cantilever: OneWaySlabInput; 'two-way': TwoWaySlabInput };
}

export const DEFAULT_FORM: SlabForm = {
  kind: 'single',
  byKind: { single: EXAMPLES.singleSpan, continuous: EXAMPLES.continuous, cantilever: EXAMPLES.cantilever, 'two-way': TWO_WAY_EXAMPLE },
};

/** Field labels, shared by the inputs and the empty-field message. */
export const LABELS = {
  h: 'Thickness h (mm)',
  fyk: 'Steel f_yk (MPa)',
  aggregate: 'Maximum aggregate size d_g (mm)',
  fireCover: 'Cover for fire, if larger (mm)',
  superimposedG: 'Superimposed dead load g_k (kN/m²)',
  qk: 'Imposed load q_k (kN/m²)',
  wk: 'Wind pressure w_k (kN/m²)',
  RH: 'Relative humidity RH (%)',
  t0: 'Age at first loading t₀ (days)',
  slabWidth: 'Slab width across the spans (mm)',
  delta: 'Redistribution ratio δ',
  lxClear: 'Clear span l_x (mm)',
  lyClear: 'Clear span l_y (mm)',
  supportWidth: 'Support width t (mm)',
  barSpacing: 'Bottom bar spacing (mm)',
  topSpacing: 'Top bar spacing (mm)',
} as const;

export const spanLabel = (kind: SlabKind, i: number) =>
  kind === 'cantilever' ? 'Cantilever length l_n (mm)' : kind === 'single' ? 'Clear span l_n (mm)' : `Span ${i + 1} clear span (mm)`;
export const supportLabel = (s: number) => `Support ${String.fromCharCode(65 + s)} width t (mm)`;

export const activeInput = (f: SlabForm): OneWaySlabInput | TwoWaySlabInput => f.byKind[f.kind];

const SHARED: (keyof SlabCommonInput)[] = [
  'na', 'concrete', 'fyk', 'exposure', 'workingLife', 'qualityControl', 'fireCover', 'aggregate',
  'loads', 'expression', 'brittlePartitions', 'creep', 'bars',
];

/** Change slab type: the new type keeps its own thickness and geometry and takes every shared input. */
export function switchKind(f: SlabForm, kind: SlabKind): SlabForm {
  if (kind === f.kind) return f;
  const from = activeInput(f) as unknown as Record<string, unknown>;
  const to = { ...f.byKind[kind] } as unknown as Record<string, unknown>;
  for (const k of SHARED) to[k] = from[k];
  return { kind, byKind: { ...f.byKind, [kind]: to } };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function merge<T>(base: T, saved: unknown): T {
  if (!isObj(saved)) return base;
  const out = { ...base } as Record<string, unknown>;
  for (const [k, v] of Object.entries(base as Record<string, unknown>)) {
    if (!(k in saved)) continue;
    out[k] = isObj(v) && k !== 'bars' ? { ...v, ...(isObj(saved[k]) ? saved[k] : {}) } : saved[k];
  }
  for (const k of ['fireCover', 'slOption', 'delta']) if (k in saved && !(k in out)) out[k] = saved[k];
  return out as T;
}

/** Saved or imported data → a complete form, or null when it is not slab inputs. Missing fields take the example values. */
export function normaliseForm(data: unknown): SlabForm | null {
  if (!isObj(data) || !SLAB_KINDS.includes(data.kind as SlabKind) || !isObj(data.byKind)) return null;
  const saved = data.byKind;
  return {
    kind: data.kind as SlabKind,
    byKind: {
      single: merge(DEFAULT_FORM.byKind.single, saved.single),
      continuous: merge(DEFAULT_FORM.byKind.continuous, saved.continuous),
      cantilever: merge(DEFAULT_FORM.byKind.cantilever, saved.cantilever),
      'two-way': merge(DEFAULT_FORM.byKind['two-way'], saved['two-way']),
    },
  };
}

/** The label of the first number field that is empty or not a number, or null. */
function emptyNumberField(f: SlabForm): string | null {
  const i = activeInput(f);
  const fields: [unknown, string][] = [
    [i.h, LABELS.h], [i.fyk, LABELS.fyk], [i.aggregate, LABELS.aggregate],
    [i.loads.superimposedG, LABELS.superimposedG], [i.loads.qk, LABELS.qk],
    [i.creep.RH, LABELS.RH], [i.creep.t0, LABELS.t0],
  ];
  if (i.fireCover !== undefined) fields.push([i.fireCover, LABELS.fireCover]);
  if (i.loads.wk !== null) fields.push([i.loads.wk, LABELS.wk]);
  if (i.bars.mode === 'manual') fields.push([i.bars.spacing, LABELS.barSpacing], [i.bars.topSpacing, LABELS.topSpacing]);
  if (f.kind === 'two-way') {
    const t = i as TwoWaySlabInput;
    fields.push([t.lxClear, LABELS.lxClear], [t.lyClear, LABELS.lyClear], [t.supportWidth, LABELS.supportWidth]);
  } else {
    const o = i as OneWaySlabInput;
    o.clearSpans.forEach((l, k) => fields.push([l, spanLabel(f.kind, k)]));
    o.supportWidths.forEach((t, s) => fields.push([t, supportLabel(s)]));
    fields.push([o.slabWidth, LABELS.slabWidth]);
    if (o.delta !== undefined) fields.push([o.delta, LABELS.delta]);
  }
  const bad = fields.find(([v]) => typeof v !== 'number' || !Number.isFinite(v));
  return bad ? bad[1] : null;
}

/** Run the engine for the active slab type. Never throws. */
export function runDesign(f: SlabForm): SlabResult {
  const input = activeInput(f);
  const missing = emptyNumberField(f);
  if (missing) {
    return {
      kind: f.kind === 'two-way' ? 'two-way' : 'one-way', input, profileLabel: profileLabel(input.na), status: 'fail',
      message: `${missing}: enter a number.`, groups: [], checks: [], sections: [],
      layout: { spans: [], supportWidths: [], h: input.h, cnom: 0, bottom: { dia: 0, spacing: 0 }, top: [] },
      docs: docsFor(input.na), warnings: [],
    };
  }
  return f.kind === 'two-way' ? designTwoWaySlab(input as TwoWaySlabInput) : designOneWaySlab(input as OneWaySlabInput);
}
