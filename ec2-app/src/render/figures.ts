// The diagrams and sketches of each calc-sheet group, each placed after the step it illustrates: the loading after the
// design load, the moment diagram after M_Ed, the stress block after A_s,req, the cracked section after σ_s, and the
// reinforcement drawings (the detail and every cross-section) at the end of the detailing. Used by the screen and the PDF.
import type { BeamResult } from '../engine/beam/types';
import type { ColumnResult } from '../engine/column/types';
import { fmt } from '../engine/report/format';
import type { Step, StepGroup } from '../engine/report/types';
import type { OneWaySlabInput, SlabResult } from '../engine/slab/types';
import { beamFigures } from './beamFigures';
import { columnFigures } from './columnFigures';
import { diagramSvg, edgeReactionSvg, plateStripSvg } from './svg/diagrams';
import { detailSvg, effectiveSpanSvg, loadingSvg } from './svg/members';
import { sectionSvg } from './svg/section';
import { crackedSvg, stressBlockSvg } from './svg/stressBlock';

export interface GroupFigure {
  title: string;
  svg: string;
  caption: string;
  /** the id of the step the figure follows; without one (or if that step is missing) it goes at the end of its group */
  after?: string;
}

/** A group's steps with its figures placed after the steps they illustrate, the rest at the end. */
export type Placed = { kind: 'step'; step: Step } | { kind: 'figure'; figure: GroupFigure };

export function placeFigures(steps: Step[], figures: GroupFigure[] = []): Placed[] {
  const ids = new Set(steps.map((s) => s.id));
  const out: Placed[] = [];
  for (const s of steps) {
    out.push({ kind: 'step', step: s });
    for (const f of figures) if (f.after === s.id) out.push({ kind: 'figure', figure: f });
  }
  for (const f of figures) if (!f.after || !ids.has(f.after)) out.push({ kind: 'figure', figure: f });
  return out;
}

/** The id of the last step of a group whose id starts with `prefix` (the last load combination, the last effective span). */
export const lastStepId = (g: StepGroup, prefix: string): string | undefined => g.steps.filter((s) => s.id.startsWith(prefix)).slice(-1)[0]?.id;

const W = 640;
const CAP_M = 'Every load arrangement and combination in grey; the envelopes in black (maximum) and green (minimum). Sagging is drawn below the axis, on the tension side; span lengths are between the analysis support lines.';
const CAP_V = 'Every load arrangement and combination in grey; the envelopes in black and green. The design shear is taken at the face of the support.';
const CAP_PLATE = 'Design moments from the plate analysis along the two centre lines of the panel; sagging below the axis, hogging at continuous edges above it.';
const CAP_EDGE = 'The line reaction from the plate along this edge; the design shear is its largest value averaged over a 1 m width.';
const CAP_LOAD = 'The largest ULS design load, on the supports the analysis uses.';
const CAP_LEFF = 'The effective span runs between the points a_i inside each support face.';
const CAP_BLOCK = 'Rectangular stress block of depth λx at ηf_cd balances the steel force; the couple F·z resists M_Ed.';
const CAP_CRACKED = 'Elastic cracked section under the quasi-permanent load: the steel stress σ_s sets the bar size and spacing limits.';
const CAP_DETAIL = 'Bar marks, layers and lengths as designed; check laps and anchorage against the Detailing steps.';
const CAP_SECTION = 'A 1 m wide strip, drawn to scale; dimensions in mm.';

export function groupFigures(r: SlabResult | BeamResult | ColumnResult): Record<string, GroupFigure[]> {
  if (r.kind === 'beam') return beamFigures(r);
  if (r.kind === 'column') return columnFigures(r);
  const out: Record<string, GroupFigure[]> = {};
  const crossBars = r.kind === 'two-way' ? 'other-direction' : 'distribution';
  const block = (g: StepGroup): GroupFigure[] =>
    g.block ? [{ title: 'Stress block, strains and forces', svg: stressBlockSvg(g.block), caption: CAP_BLOCK, after: 'AsReq' }] : [];
  for (const g of r.groups) {
    const f = g.focus;
    if (g.id === 'actions' && r.layout.spans.length > 0) out[g.id] = [{ title: 'Loading and supports', svg: loadingSvg(r), caption: CAP_LOAD, after: lastStepId(g, 'uls-') }];
    if (g.id === 'detailing' && r.layout.spans.length > 0)
      out[g.id] = [
        { title: 'Reinforcement detail', svg: detailSvg(r), caption: CAP_DETAIL },
        ...r.sections.map((s) => ({ title: `Cross-section: ${s.name}`, svg: sectionSvg(s, r.layout.h, r.layout.cnom, { crossBars }), caption: CAP_SECTION })),
      ];
    if (g.id === 'cracking' && g.cracked) out[g.id] = [{ title: 'Cracked section', svg: crackedSvg(g.cracked), caption: CAP_CRACKED, after: 'sigmaS' }];
    const highlight = f && f.x !== undefined ? { x: f.x, text: `Design value: ${fmt(f.value, 2)} ${f.unit} at x = ${fmt(f.x / 1000, 2)} m` } : undefined;
    if (r.envelope) {
      const ends = (r.input as OneWaySlabInput).ends;
      const bmd = (h = highlight, after?: string): GroupFigure => ({ title: 'Bending moment diagram', svg: diagramSvg(r.envelope!, 'M', { width: W, height: 350, highlight: h, ends }), caption: CAP_M, after });
      const sfd = (h = highlight, after?: string): GroupFigure => ({ title: 'Shear force diagram', svg: diagramSvg(r.envelope!, 'V', { width: W, height: 350, highlight: h, ends }), caption: CAP_V, after });
      if (g.id === 'analysis')
        out[g.id] = [{ title: 'Effective span', svg: effectiveSpanSvg(r), caption: CAP_LEFF, after: lastStepId(g, 'leff-') }, bmd(undefined, 'governing'), sfd(undefined, 'governing')];
      else if (g.id.startsWith('bending-')) out[g.id] = [bmd(highlight, 'MEd'), ...block(g)];
      else if (g.id === 'shear') out[g.id] = [sfd(highlight, 'VEd-d')];
    } else if (r.plate) {
      const strips = (after?: string): GroupFigure => ({ title: 'Design moments along the panel centre lines', svg: plateStripSvg(r.plate!, { width: W, height: 380 }), caption: CAP_PLATE, after });
      if (g.id === 'analysis') out[g.id] = [strips('plate-moments')];
      else if (g.id.startsWith('bending-') || g.id.startsWith('free-edge-')) out[g.id] = [strips('MEd'), ...block(g)];
      else if (g.id === 'shear' && f?.edge) out[g.id] = [{ title: `Support reaction along the ${f.edge} edge`, svg: edgeReactionSvg(r.plate, f.edge, { width: W, height: 260 }), caption: CAP_EDGE, after: 'VEd' }];
    }
  }
  return out;
}
