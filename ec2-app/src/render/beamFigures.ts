// The diagrams each calc-sheet group of a beam design shows before its steps (screen and PDF).
import type { BeamResult } from '../engine/beam/types';
import { fmt } from '../engine/report/format';
import { lastStepId, type GroupFigure } from './figures';
import { beamSectionSvg } from './svg/beamSection';
import { beamElevationSvg, beamLoadingSvg, flangeWidthSvg, shearTrussSvg } from './svg/beamMembers';
import { diagramSvg } from './svg/diagrams';
import { effectiveSpanOf } from './svg/members';
import { crackedSvg, stressBlockSvg } from './svg/stressBlock';

const W = 640;
const CAP_M = 'Every load arrangement and combination in grey; the envelopes in black (maximum) and green (minimum). Sagging is drawn below the axis, on the tension side.';
const CAP_V = 'Every load arrangement and combination in grey; the envelopes in black and green. The links are designed for the shear at d from the face of the support.';
const CAP_LOAD = 'The largest ULS design load per metre run, on the supports the analysis uses.';
const CAP_LEFF = 'The effective span runs between the points a_i inside each support face.';
const CAP_FLANGE = 'The part of the slab that works with the web in compression, from l₀ of the span (Figure 5.2).';
const CAP_SECTION = 'Drawn to scale: links with c_nom to their outer face, the main bars inside them; dimensions in mm.';
const CAP_BLOCK = 'Rectangular stress block of depth λx at ηf_cd balances the steel force; the couple F·z resists M_Ed.';
const CAP_TRUSS = 'Concrete struts at θ and the links as ties; the flatter the strut (larger cot θ), the fewer links, within the limits of 6.7N.';
const CAP_CRACKED = 'Elastic cracked section under the quasi-permanent load: the steel stress σ_s sets the bar size and spacing limits.';
const CAP_DETAIL = 'Bar marks, layers and lengths as designed; check laps and anchorage against the Detailing steps.';

/** the span whose links go with a section (the span itself, or the first span next to a support) */
function spanOf(r: BeamResult, name: string): number {
  const span = /^Span (\d+)$/.exec(name);
  if (span) return Number(span[1]) - 1;
  const sup = /^Support ([A-Z])$/.exec(name);
  if (sup) return Math.min(sup[1].charCodeAt(0) - 65, r.layout.links.length - 1);
  return 0;
}

export function beamFigures(r: BeamResult): Record<string, GroupFigure[]> {
  const out: Record<string, GroupFigure[]> = {};
  if (r.layout.spans.length === 0) return out;
  const inp = r.input;
  const ends = inp.ends;
  for (const g of r.groups) {
    const f = g.focus;
    const highlight = f && f.x !== undefined ? { x: f.x, text: `Design value: ${fmt(f.value, 2)} ${f.unit} at x = ${fmt(f.x / 1000, 2)} m` } : undefined;
    const env = r.envelope;
    const bmd = (h = highlight, after?: string): GroupFigure => ({ title: 'Bending moment diagram', svg: diagramSvg(env!, 'M', { width: W, height: 350, highlight: h, ends, units: 'member' }), caption: CAP_M, after });
    const sfd = (h = highlight, after?: string): GroupFigure => ({ title: 'Shear force diagram', svg: diagramSvg(env!, 'V', { width: W, height: 350, highlight: h, ends, units: 'member' }), caption: CAP_V, after });
    if (g.id === 'actions') out[g.id] = [{ title: 'Loading and supports', svg: beamLoadingSvg(r), caption: CAP_LOAD, after: lastStepId(g, 'uls-') }];
    else if (g.id === 'analysis' && env)
      out[g.id] = [
        { title: 'Effective span', svg: effectiveSpanOf({ h: inp.section.h, clearSpans: inp.clearSpans, supportWidths: inp.supportWidths, ends }), caption: CAP_LEFF, after: lastStepId(g, 'leff-') },
        bmd(undefined, 'governing'), sfd(undefined, 'governing'),
      ];
    else if (g.id === 'section' && inp.section.shape !== 'rect') {
      const spans = r.sections.filter((s) => s.face === 'bottom' && /^Span/.test(s.name));
      const widest = spans.reduce((a, b) => (b.section.beff > a.section.beff ? b : a), spans[0]);
      if (widest)
        out[g.id] = [{
          title: 'Effective flange width (EN 1992-1-1 Figure 5.3)',
          svg: flangeWidthSvg({ shape: inp.section.shape as 'T' | 'L', bw: inp.section.bw, hf: inp.section.hf, b1: inp.section.b1, beff: widest.section.beff }),
          caption: `${CAP_FLANGE} Drawn for ${widest.name.toLowerCase()}.`,
          after: lastStepId(g, 'beff-span-'),
        }];
    } else if (g.id.startsWith('bending-') && env) {
      // the moment diagram after M_Ed, the stress block after A_s,req; the cross-sections go with the detailing
      const figs: GroupFigure[] = [bmd(highlight, 'MEd')];
      if (g.block) figs.push({ title: 'Stress block, strains and forces', svg: stressBlockSvg(g.block), caption: CAP_BLOCK, after: 'AsReq' });
      out[g.id] = figs;
    } else if (g.id === 'shear' && env) {
      const z = g.steps.find((s) => s.id === 'z-shear')?.result?.value;
      const cot = g.steps.find((s) => s.id === 'theta')?.result?.value ?? 2.5;
      const span = Number(/span (\d+)/.exec(g.title)?.[1] ?? 1) - 1;
      const l = r.layout.links[span] ?? r.layout.links[0];
      const figs: GroupFigure[] = [sfd(highlight, 'VEd-d')];
      const failed = g.steps.some((s) => s.id === 'VRdmax-1');
      if (z && l && !failed) figs.push({ title: 'Truss model for the links', svg: shearTrussSvg({ d: z / 0.9, z, cotTheta: cot, spacing: l.spacing, legs: l.legs, dia: l.dia }), caption: CAP_TRUSS, after: 'links' });
      out[g.id] = figs;
    } else if (g.id === 'cracking' && g.cracked) out[g.id] = [{ title: 'Cracked section', svg: crackedSvg(g.cracked), caption: CAP_CRACKED, after: 'sigmaS' }];
    else if (g.id === 'detailing')
      // after the detailing calculations: the elevation, then every designed section with its links
      out[g.id] = [
        { title: 'Reinforcement detail', svg: beamElevationSvg(r), caption: CAP_DETAIL },
        ...r.sections.map((s) => ({ title: `Cross-section: ${s.name}`, svg: beamSectionSvg(s, r.layout.cnom, r.layout.links[spanOf(r, s.name)] ?? r.layout.links[0]), caption: CAP_SECTION })),
      ];
  }
  return out;
}
