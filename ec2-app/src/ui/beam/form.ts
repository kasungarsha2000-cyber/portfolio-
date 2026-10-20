// Beam form state: one input object per beam type, shared fields carried across type changes.
import { designBeam } from '../../engine/beam/design';
import { BEAM_EXAMPLES } from '../../engine/beam/examples';
import type { BeamInput, BeamResult } from '../../engine/beam/types';
import { customFrom } from '../../engine/ndp/custom';
import { RECOMMENDED } from '../../engine/ndp/recommended';
import type { NaId } from '../../engine/ndp/types';
import { docsFor, profileLabel } from '../../engine/slab/oneWay';

export type BeamKind = BeamInput['kind'];
export const BEAM_KINDS: BeamKind[] = ['single', 'continuous', 'cantilever'];
export const BEAM_KIND_LABELS: Record<BeamKind, string> = {
  single: 'Single span',
  continuous: 'Continuous',
  cantilever: 'Cantilever',
};

export interface BeamForm {
  kind: BeamKind;
  byKind: Record<BeamKind, BeamInput>;
}

export const DEFAULT_BEAM_FORM: BeamForm = {
  kind: 'single',
  byKind: { single: BEAM_EXAMPLES.single, continuous: BEAM_EXAMPLES.continuous, cantilever: BEAM_EXAMPLES.cantilever },
};

/** Field labels, shared by the inputs and the empty-field message. */
export const BEAM_LABELS = {
  bw: 'Web width b_w (mm)',
  h: 'Overall depth h (mm)',
  hf: 'Flange thickness h_f (mm)',
  b1: 'Flange outstand b_1 (mm)',
  fyk: 'Steel f_yk (MPa)',
  aggregate: 'Maximum aggregate size d_g (mm)',
  fireCover: 'Cover for fire, if larger (mm)',
  superimposedG: 'Superimposed dead load g_k (kN/m)',
  qk: 'Imposed load q_k (kN/m)',
  wk: 'Wind load w_k (kN/m)',
  RH: 'Relative humidity RH (%)',
  t0: 'Age at first loading t₀ (days)',
  delta: 'Redistribution ratio δ',
  linkSpacing: 'Link spacing (mm)',
} as const;

export const beamSpanLabel = (kind: BeamKind, i: number) =>
  kind === 'cantilever' ? 'Cantilever length l_n (mm)' : kind === 'single' ? 'Clear span l_n (mm)' : `Span ${i + 1} clear span (mm)`;
export const beamSupportLabel = (s: number) => `Support ${String.fromCharCode(65 + s)} width t (mm)`;

export const activeBeam = (f: BeamForm): BeamInput => f.byKind[f.kind];

const SHARED: (keyof BeamInput)[] = [
  'na', 'customNa', 'section', 'concrete', 'fyk', 'exposure', 'workingLife', 'qualityControl', 'fireCover', 'aggregate',
  'loads', 'expression', 'brittlePartitions', 'creep', 'bars',
];

/** Change beam type: the new type keeps its own spans and supports and takes the section and every shared input. */
export function switchBeamKind(f: BeamForm, kind: BeamKind): BeamForm {
  if (kind === f.kind) return f;
  const from = activeBeam(f) as unknown as Record<string, unknown>;
  const to = { ...f.byKind[kind] } as unknown as Record<string, unknown>;
  for (const k of SHARED) to[k] = from[k];
  return { kind, byKind: { ...f.byKind, [kind]: to } };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function sameShape(base: unknown, v: unknown): boolean {
  if (base === null) return v === null || typeof v === 'number';
  if (Array.isArray(base)) return Array.isArray(v) && v.every((x) => typeof x === 'number');
  if (isObj(base)) return isObj(v);
  return typeof v === typeof base;
}

const num = (o: unknown, k: string) => isObj(o) && typeof o[k] === 'number';
const validBars = (b: unknown) =>
  isObj(b) && (b.mode === 'auto'
    || (b.mode === 'manual' && num(b.bottom, 'n') && num(b.bottom, 'dia') && num(b.top, 'n') && num(b.top, 'dia') && num(b.link, 'dia') && num(b.link, 'legs') && num(b.link, 'spacing')));

const OPTIONAL: Record<string, 'number' | 'string'> = { fireCover: 'number', slOption: 'string', delta: 'number' };

/** The example with every saved field of the right shape laid over it; anything else keeps the example value. */
function merge<T>(base: T, saved: unknown): T {
  if (!isObj(saved)) return base;
  const b = base as Record<string, unknown>;
  const out = { ...b };
  for (const [k, v] of Object.entries(b)) {
    if (!(k in saved) || !sameShape(v, saved[k])) continue;
    if (k === 'bars') out[k] = validBars(saved[k]) ? saved[k] : v;
    else out[k] = isObj(v) ? merge(v, saved[k]) : saved[k];
  }
  for (const [k, t] of Object.entries(OPTIONAL)) if (k in saved && typeof saved[k] === t) out[k] = saved[k];
  if (isObj(saved.customNa)) out.customNa = merge(customFrom(RECOMMENDED, ''), saved.customNa);
  if (Array.isArray(out.clearSpans) && Array.isArray(out.supportWidths)) {
    const n = out.clearSpans.length;
    if (n < 1 || n > 6 || out.supportWidths.length !== n + 1) {
      out.clearSpans = b.clearSpans;
      out.supportWidths = b.supportWidths;
    }
  }
  return out as T;
}

/** Saved or imported data → a complete form, or null when it is not beam inputs. Missing fields take the example values. */
export function normaliseBeamForm(data: unknown): BeamForm | null {
  if (!isObj(data) || !BEAM_KINDS.includes(data.kind as BeamKind) || !isObj(data.byKind)) return null;
  const saved = data.byKind;
  return {
    kind: data.kind as BeamKind,
    byKind: {
      single: merge(DEFAULT_BEAM_FORM.byKind.single, saved.single),
      continuous: merge(DEFAULT_BEAM_FORM.byKind.continuous, saved.continuous),
      cantilever: merge(DEFAULT_BEAM_FORM.byKind.cantilever, saved.cantilever),
    },
  };
}

/** The label of the first number field that is empty or not a number, or null. */
function emptyNumberField(f: BeamForm): string | null {
  const i = activeBeam(f);
  const s = i.section;
  const fields: [unknown, string][] = [
    [s.bw, BEAM_LABELS.bw], [s.h, BEAM_LABELS.h],
    [i.fyk, BEAM_LABELS.fyk], [i.aggregate, BEAM_LABELS.aggregate],
    [i.loads.superimposedG, BEAM_LABELS.superimposedG], [i.loads.qk, BEAM_LABELS.qk],
    [i.creep.RH, BEAM_LABELS.RH], [i.creep.t0, BEAM_LABELS.t0],
  ];
  if (s.shape !== 'rect') fields.push([s.hf, BEAM_LABELS.hf], [s.b1, BEAM_LABELS.b1]);
  if (i.fireCover !== undefined) fields.push([i.fireCover, BEAM_LABELS.fireCover]);
  if (i.loads.wk !== null) fields.push([i.loads.wk, BEAM_LABELS.wk]);
  if (i.bars.mode === 'manual') fields.push([i.bars.link.spacing, BEAM_LABELS.linkSpacing]);
  i.clearSpans.forEach((l, k) => fields.push([l, beamSpanLabel(f.kind, k)]));
  i.supportWidths.forEach((t, s2) => fields.push([t, beamSupportLabel(s2)]));
  if (i.delta !== undefined) fields.push([i.delta, BEAM_LABELS.delta]);
  const bad = fields.find(([v]) => typeof v !== 'number' || !Number.isFinite(v));
  return bad ? bad[1] : null;
}

const safeNa = (na: unknown): NaId => (['recommended', 'sri-lanka', 'india', 'uk', 'custom'].includes(na as string) ? (na as NaId) : 'sri-lanka');

function failure(f: BeamForm, message: string): BeamResult {
  const input = activeBeam(f) ?? DEFAULT_BEAM_FORM.byKind.single;
  const na = safeNa(input.na);
  const s = input.section;
  return {
    kind: 'beam', input, profileLabel: profileLabel({ na, customNa: input.customNa }), status: 'fail', message,
    groups: [], checks: [], sections: [],
    layout: {
      spans: [], supportWidths: [], section: { shape: s.shape, bw: s.bw, h: s.h, hf: s.hf, beff: s.bw }, cnom: 0,
      links: [], bottom: { n: 0, dia: 0, layers: 1, perLayer: 0 }, top: [], topFull: { n: 0, dia: 0, reversal: false },
    },
    docs: docsFor(na), warnings: [],
  };
}

/** Run the engine for the active beam type. Never throws. */
export function runBeamDesign(f: BeamForm): BeamResult {
  try {
    const missing = emptyNumberField(f);
    if (missing) return failure(f, `${missing}: enter a number.`);
    return designBeam(activeBeam(f));
  } catch (e) {
    return failure(f, `The inputs could not be designed: ${e instanceof Error ? e.message : String(e)}`);
  }
}
