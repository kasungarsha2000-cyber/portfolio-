// The diagrams each calc-sheet group shows before its steps: the analysis diagrams, the diagram with the design value
// marked for bending and shear, and the cross-section for bending. Used by the screen and the PDF.
import { fmt } from '../engine/report/format';
import type { SlabResult } from '../engine/slab/types';
import { diagramSvg, edgeReactionSvg, plateStripSvg } from './svg/diagrams';
import { sectionSvg } from './svg/section';

export interface GroupFigure {
  title: string;
  svg: string;
  caption: string;
}

const W = 640;
const CAP_M = 'Every load arrangement and combination in grey; the envelopes in black (maximum) and green (minimum). Sagging is drawn below the axis, on the tension side; span lengths are between the analysis support lines.';
const CAP_V = 'Every load arrangement and combination in grey; the envelopes in black and green. The design shear is taken at the face of the support.';
const CAP_PLATE = 'Design moments from the plate analysis along the two centre lines of the panel; sagging below the axis, hogging at continuous edges above it.';
const CAP_EDGE = 'The line reaction from the plate along this edge; the design shear is its largest value averaged over a 1 m width.';

/** which section drawing belongs to a bending group */
const SECTION_OF: Record<string, (id: string) => string | null> = {
  one: (id) => {
    const span = /^bending-span-(\d+)$/.exec(id);
    if (span) return `Span ${span[1]}`;
    const sup = /^bending-support-([A-Z])$/.exec(id);
    if (sup) return `Support ${sup[1]}`;
    return id === 'bending-top-reversal' ? 'Top, full length (uplift)' : null;
  },
  two: (id) => {
    if (id === 'bending-x') return 'Short span (x)';
    if (id === 'bending-y') return 'Long span (y)';
    const edge = /^bending-edge-(\w+)$/.exec(id);
    if (edge) return `Edge ${edge[1]}`;
    if (id === 'bending-top-x-reversal') return 'Top, short span (uplift)';
    return id === 'bending-top-y-reversal' ? 'Top, long span (uplift)' : null;
  },
};

export function groupFigures(r: SlabResult): Record<string, GroupFigure[]> {
  const out: Record<string, GroupFigure[]> = {};
  const crossBars = r.kind === 'two-way' ? 'other-direction' : 'distribution';
  const section = (id: string): GroupFigure[] => {
    const name = (r.kind === 'two-way' ? SECTION_OF.two : SECTION_OF.one)(id);
    const s = name ? r.sections.find((x) => x.name === name) : undefined;
    return s ? [{ title: `Cross-section: ${s.name}`, svg: sectionSvg(s, r.layout.h, r.layout.cnom, { crossBars }), caption: 'A 1 m wide strip, drawn to scale; dimensions in mm.' }] : [];
  };
  for (const g of r.groups) {
    const f = g.focus;
    const highlight = f && f.x !== undefined ? { x: f.x, text: `Design value: ${fmt(f.value, 2)} ${f.unit} at x = ${fmt(f.x / 1000, 2)} m` } : undefined;
    if (r.envelope) {
      const bmd = (h = highlight) => ({ title: 'Bending moment diagram', svg: diagramSvg(r.envelope!, 'M', { width: W, height: 340, highlight: h }), caption: CAP_M });
      const sfd = (h = highlight) => ({ title: 'Shear force diagram', svg: diagramSvg(r.envelope!, 'V', { width: W, height: 340, highlight: h }), caption: CAP_V });
      if (g.id === 'analysis') out[g.id] = [bmd(undefined), sfd(undefined)];
      else if (g.id.startsWith('bending-')) out[g.id] = [bmd(), ...section(g.id)];
      else if (g.id === 'shear') out[g.id] = [sfd()];
    } else if (r.plate) {
      const strips = { title: 'Design moments along the panel centre lines', svg: plateStripSvg(r.plate, { width: W, height: 380 }), caption: CAP_PLATE };
      if (g.id === 'analysis') out[g.id] = [strips];
      else if (g.id.startsWith('bending-')) out[g.id] = [strips, ...section(g.id)];
      else if (g.id === 'shear' && f?.edge) out[g.id] = [{ title: `Support reaction along the ${f.edge} edge`, svg: edgeReactionSvg(r.plate, f.edge, { width: W, height: 260 }), caption: CAP_EDGE }];
    }
  }
  return out;
}
