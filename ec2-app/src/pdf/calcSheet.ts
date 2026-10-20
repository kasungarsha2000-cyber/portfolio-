// A4 calc sheet as a pdfmake document: cover block, inputs, results, every calc step (vector equations), drawings, references.
import type { Content, ContentTable, TDocumentDefinitions } from 'pdfmake/interfaces';
import { imposedLabel } from '../engine/actions/imposed';
import { EXPOSURE_LABELS } from '../engine/durability/cover';
import { resolveProfile } from '../engine/ndp';
import { DOCS, refText } from '../engine/report/docs';
import { fmt } from '../engine/report/format';
import type { Quantity, Status, Step, StepGroup } from '../engine/report/types';
import type { OneWaySlabInput, SlabResult, TwoWaySlabInput } from '../engine/slab/types';
import { diagramSvg, plateStripSvg } from '../render/svg/diagrams';
import { sectionSvg } from '../render/svg/section';
import { groupFigures, type GroupFigure } from '../render/figures';
import { richParts } from '../render/richText';
import { workingTex } from '../render/working';
import { utilisationSvg } from '../render/svg/utilisation';

export const DISCLAIMER = 'Educational tool for learning Eurocode 2 design. Results must be checked by a qualified engineer before use in any real project.';

export interface PdfMeta { student?: string; project?: string; date: string }
export interface PdfAssets { logoSvg: string; snapshotPng?: string; tex: (s: string, display: boolean) => string }

const W = 515; // A4 width 595 pt − 2 × 40 pt
const COL = { ref: 74, out: 112 };
const CALC_W = W - COL.ref - COL.out - 16; // less cell padding
const EX_PT = 4.3; // MathJax ex at 10 pt text
const INK = '#111111';
const GREY = '#6b7280';
const GREEN_INK = '#15803d';
const RULE = '#e5e7eb';
const STATUS: Record<Status, { text: string; color: string }> = {
  pass: { text: 'PASS', color: GREEN_INK },
  fail: { text: 'FAIL', color: '#dc2626' },
  warn: { text: 'CHECK', color: '#b45309' },
  info: { text: '', color: GREY },
};

/** Engineering shorthand (A_s,req, σ_s) as pdfmake text runs with proper subscripts. */
const rich = (text: string): Content[] => richParts(text).map((p) => (p.sub ? { text: p.text, sub: true } : p.italic ? { text: p.text, italics: true } : { text: p.text })) as Content[];

const valueText = (q: Quantity) => `${fmt(q.value, q.digits)}${q.unit ? ` ${q.unit}` : ''}`;

export function pdfFileName(meta: { project?: string; date: string }): string {
  const slug = (meta.project ?? '').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return `EC2-Slab-${slug || 'design'}-${meta.date}.pdf`;
}

/** MathJax SVG sized in pt (pdfmake reads "12.3ex" as 12.3 pt), shrunk to fit maxWidth. */
function eq(tex: (s: string, d: boolean) => string, s: string, display: boolean, maxWidth: number, scale = 1): Content {
  const svg = tex(s, display);
  const ex = (attr: string) => Number(new RegExp(`${attr}="([\\d.]+)ex"`).exec(svg)?.[1] ?? 0);
  let w = ex('width') * EX_PT * scale;
  let h = ex('height') * EX_PT * scale;
  if (w > maxWidth) { h *= maxWidth / w; w = maxWidth; }
  return { svg, width: Math.max(w, 1), height: Math.max(h, 1), margin: display ? [0, 2, 0, 2] : [0, 0, 0, 0], ...(display ? { alignment: 'center' } : {}) } as Content;
}

/** Roboto's space advance, in em: pdfmake's SVG renderer inserts one at every <tspan> boundary. */
const TSPAN_GAP = 0.2476;

/**
 * A drawing for the PDF: text set in Roboto (the font the PDF embeds). pdfmake's SVG renderer treats every tspan boundary as
 * a space; where the next run does not start with one, a negative dx takes it back, so subscripts sit against their symbol.
 */
export const pdfSvg = (svg: string) =>
  svg
    .replace(/font-family="[^"]*"/g, 'font-family="Roboto"')
    .replace(/<text([^>]*)>([\s\S]*?)<\/text>/g, (_m, attrs: string, inner: string) => {
      const size = Number(/font-size="([\d.]+)"/.exec(attrs)?.[1] ?? 13);
      let first = true;
      // the inserted space stands in for a real one where the run starts with a space; elsewhere it is taken back
      const runs = inner.replace(/<tspan([^>]*)>(\s?)/g, (t, at: string, lead: string) => {
        if (first || lead) { first = false; return t; }
        return `<tspan dx="${(-TSPAN_GAP * size).toFixed(2)}"${at}>`;
      });
      return `<text${attrs}>${runs}</text>`;
    });

/** A diagram across the full width of a group's table, before its steps. */
const figureRow = (f: GroupFigure): Content[] => [
  {
    colSpan: 3,
    unbreakable: true,
    stack: [
      { text: f.title, bold: true, fontSize: 9.5, margin: [0, 2, 0, 3] },
      { svg: pdfSvg(f.svg), width: 440, alignment: 'center' },
      { text: rich(f.caption), fontSize: 7.5, color: GREY, margin: [0, 3, 0, 2] },
    ],
  } as Content,
  {} as Content,
  {} as Content,
];

/** A heading kept on the same page as its drawing. */
const figure = (title: string, body: Content): Content => ({ stack: [{ text: title, style: 'h3' }, body], unbreakable: true });

/** An SVG as an auto-width column: pdfmake reads `width` as both the column and the SVG width, so the SVG goes in a stack. */
const inlineCol = (node: Content): Content => ({ width: 'auto', stack: [node] }) as Content;

const logoWidth = (svg: string, height: number) => {
  const vb = /viewBox="[\d.\s-]*?([\d.]+)\s+([\d.]+)"/.exec(svg);
  return vb ? (height * Number(vb[1])) / Number(vb[2]) : height * 1.47;
};

function inputRows(r: SlabResult): [string, string][] {
  const i = r.input;
  const rows: [string, string][] = [];
  if (r.kind === 'two-way') {
    const t = i as TwoWaySlabInput;
    rows.push(['Slab type', 'Two-way panel'], ['Thickness h', `${t.h} mm`], ['Clear spans l_x × l_y', `${t.lxClear} × ${t.lyClear} mm`], ['Support width t', `${t.supportWidth} mm`],
      ['Edges (left, right, bottom, top)', [t.edges.left, t.edges.right, t.edges.bottom, t.edges.top].join(', ')]);
  } else {
    const o = i as OneWaySlabInput;
    const kind = { single: 'One-way, single span', continuous: 'One-way, continuous', cantilever: 'Cantilever' }[o.kind];
    rows.push(['Slab type', kind], ['Thickness h', `${o.h} mm`], ['Clear spans l_n', `${o.clearSpans.join(', ')} mm`], ['Support widths t', `${o.supportWidths.join(', ')} mm`],
      ['End supports (left / right)', `${o.ends.left} / ${o.ends.right}`]);
    if (o.endFixityNotModelled) rows.push(['Pinned ends cast into supports', 'yes (9.3.1.2(2))']);
    if (o.kind === 'continuous') {
      if (o.na === 'sri-lanka') rows.push(['Load arrangement (Sri Lanka NA)', o.slOption ? `option (${o.slOption})` : '(c) when allowed, otherwise (b)'], ['Slab width across the spans', `${o.slabWidth} mm`]);
      rows.push(['Redistribution δ', o.delta !== undefined ? fmt(o.delta, 2) : 'none']);
    }
  }
  rows.push(
    ['Concrete', i.concrete], ['Steel f_yk', `${i.fyk} MPa`], ['Exposure class', EXPOSURE_LABELS[i.exposure]], ['Design working life', `${i.workingLife} years`],
    ['Special quality control', i.qualityControl ? 'yes' : 'no'], ['Cover for fire', i.fireCover !== undefined ? `${i.fireCover} mm` : 'not given'], ['Maximum aggregate d_g', `${i.aggregate} mm`],
    ['Superimposed dead load g_k', `${fmt(i.loads.superimposedG, 2)} kN/m²`], ['Use category', imposedLabel(i.loads.category)], ['Imposed load q_k', `${fmt(i.loads.qk, 2)} kN/m²`],
    ['Movable partitions', i.loads.partitions ? `${fmt(i.loads.partitions, 1)} kN/m²` : 'none'], ['Wind pressure w_k', i.loads.wk ? `${fmt(i.loads.wk, 2)} kN/m²` : 'none'],
    ['ULS combination', i.expression === '6.10' ? 'Expression 6.10' : 'Less favourable of 6.10a and 6.10b'],
    ['Brittle partitions', i.brittlePartitions ? 'yes' : 'no'], ['Relative humidity RH', `${i.creep.RH} %`], ['Age at first loading t₀', `${i.creep.t0} days`],
    ['Bars', i.bars.mode === 'auto' ? 'chosen by the tool' : `bottom H${i.bars.dia} @ ${i.bars.spacing}, top H${i.bars.topDia} @ ${i.bars.topSpacing}`],
  );
  return rows;
}

const keyValueTable = (rows: [string, string][]): ContentTable => ({
  table: { widths: [180, '*'], body: rows.map(([k, v]) => [{ text: k, color: GREY }, { text: v }]) },
  layout: { hLineWidth: () => 0.5, vLineWidth: () => 0, hLineColor: () => RULE, paddingTop: () => 3, paddingBottom: () => 3 },
  fontSize: 9,
});

function quantityCell(tex: PdfAssets['tex'], q: Quantity, maxWidth: number, right = false): Content {
  const cols = [inlineCol(eq(tex, q.symbol, false, maxWidth * 0.5)), { text: ` = ${valueText(q)}`, width: 'auto', margin: [1, 0, 0, 0] } as Content];
  return { columns: right ? [{ text: '', width: '*' }, ...cols] : cols, columnGap: 0 } as Content;
}

function stepRow(s: Step, tex: PdfAssets['tex']): Content[] {
  const calc: Content[] = [{ text: rich(s.title), bold: true, margin: [0, 0, 0, 2] }];
  const working = workingTex(s);
  if (working) calc.push(eq(tex, working, true, CALC_W, 0.95));
  if (s.ndp)
    calc.push({ columns: [{ text: `NDP — ${s.ndp.source}: `, width: 'auto' }, inlineCol(eq(tex, s.ndp.symbol, false, 80)), { text: ` = ${s.ndp.value}`, width: 'auto' }], columnGap: 0, fontSize: 8, color: GREEN_INK, margin: [0, 2, 0, 2] } as Content);
  if (s.note) calc.push({ text: rich(s.note), fontSize: 8.5, color: '#374151', margin: [0, 2, 0, 0] });
  const status = s.status ? STATUS[s.status] : null;
  const out: Content[] = [];
  if (s.result) out.push(quantityCell(tex, s.result, COL.out - 8, true));
  if (status?.text) out.push({ text: status.text, bold: true, color: status.color, fontSize: 8, alignment: 'right', margin: [0, 3, 0, 0] });
  return [
    { stack: s.refs.map((ref) => ({ text: refText(ref) })), fontSize: 7.5, color: GREEN_INK },
    { stack: calc },
    { stack: out },
  ];
}

function groupBlock(g: StepGroup, index: number, tex: PdfAssets['tex'], figures: GroupFigure[] = []): Content[] {
  const head = ['Ref.', 'Calculation', 'Output'].map((t, k) => ({ text: t, bold: true, fontSize: 8, color: GREY, alignment: k === 2 ? 'right' : 'left' }));
  // the group title is a header row: it repeats on continued pages and is never left alone at a page foot
  const title = [{ text: [{ text: `${index + 1}. ` }, ...rich(g.title)], style: 'h2', colSpan: 3, border: [false, false, false, false], margin: [0, 12, 0, 2] }, {}, {}];
  return [
    {
      table: { widths: [COL.ref, '*', COL.out], headerRows: 2, keepWithHeaderRows: 1, dontBreakRows: true, body: [title, head, ...figures.map(figureRow), ...g.steps.map((s) => stepRow(s, tex))] },
      layout: {
        hLineWidth: (i: number) => (i <= 1 ? 0 : i === 2 ? 0.8 : 0.5),
        vLineWidth: (i: number, node: ContentTable) => (i === 0 || i === node.table.widths!.length ? 0 : 0.5),
        hLineColor: (i: number) => (i === 2 ? INK : RULE),
        vLineColor: () => RULE,
        paddingTop: () => 4,
        paddingBottom: () => 4,
      },
      fontSize: 9,
    } as Content,
  ];
}

export function buildDocDefinition(r: SlabResult, meta: PdfMeta, assets: PdfAssets): TDocumentDefinitions {
  const { tex } = assets;
  const profile = resolveProfile(r.input);
  const content: Content[] = [];

  // cover block
  content.push(
    { text: r.kind === 'two-way' ? 'Two-way slab panel' : 'One-way slab', style: 'title' },
    { text: r.status === 'pass' ? 'All checks pass' : 'The design does not pass every check', color: r.status === 'pass' ? GREEN_INK : '#dc2626', bold: true, margin: [0, 2, 0, 10] },
    keyValueTable([
      ['Project', meta.project || '—'],
      ['Student', meta.student || '—'],
      ['Date', meta.date],
      ['National Annex', r.profileLabel],
      ['Basis of design', profile.en1990Label],
    ]),
    { text: 'Inputs', style: 'h2', margin: [0, 16, 0, 6] },
    keyValueTable(inputRows(r).filter(([k]) => k !== 'National Annex')),
  );

  // results summary
  content.push({ text: 'Results summary', style: 'h2', margin: [0, 16, 0, 6], pageBreak: 'before' });
  if (r.checks.length === 0) content.push({ text: r.message ?? 'No checks were run.', color: '#dc2626' });
  else
    content.push({
      table: {
        widths: ['*', 105, 105, 46, 34], headerRows: 1,
        body: [
          ['Check', 'Demand', 'Capacity', 'Use', ''].map((t) => ({ text: t, bold: true, fontSize: 8, color: GREY })),
          ...r.checks.map((k) => [
            { text: rich(k.title) },
            quantityCell(tex, k.demand, 100),
            quantityCell(tex, k.capacity, 100),
            { text: Number.isFinite(k.utilisation) ? `${(k.utilisation * 100).toFixed(1)} %` : '—', alignment: 'right' },
            { text: STATUS[k.status].text, bold: true, color: STATUS[k.status].color, fontSize: 8 },
          ]),
        ],
      },
      layout: { hLineWidth: (i: number) => (i === 1 ? 0.8 : 0.5), vLineWidth: () => 0, hLineColor: (i: number) => (i === 1 ? INK : RULE), paddingTop: () => 4, paddingBottom: () => 4 },
      fontSize: 9,
    } as Content);
  if (r.warnings.length) content.push({ ul: r.warnings.map((w) => ({ text: rich(w) })), fontSize: 9, color: '#b45309', margin: [0, 8, 0, 0] } as Content);
  if (r.checks.length) content.push({ svg: pdfSvg(utilisationSvg(r.checks)), width: W * 0.8, margin: [0, 10, 0, 0] } as Content);

  // calculation
  content.push({ text: 'Calculation', style: 'h1', pageBreak: 'before' });
  const figs = groupFigures(r);
  r.groups.forEach((g, i) => content.push(...groupBlock(g, i, tex, figs[g.id])));

  // drawings
  content.push({ text: 'Drawings', style: 'h1', pageBreak: 'before' });
  const crossBars = r.kind === 'two-way' ? 'other-direction' : 'distribution';
  for (const s of r.sections) content.push({ svg: pdfSvg(sectionSvg(s, r.layout.h, r.layout.cnom, { crossBars })), width: W, margin: [0, 4, 0, 10] } as Content);
  if (r.envelope) {
    const ends = (r.input as OneWaySlabInput).ends;
    content.push(figure('Bending moment (all cases and envelope)', { svg: pdfSvg(diagramSvg(r.envelope, 'M', { width: 640, height: 320, ends })), width: W } as Content));
    content.push(figure('Shear force (all cases and envelope)', { svg: pdfSvg(diagramSvg(r.envelope, 'V', { width: 640, height: 320, ends })), width: W } as Content));
  }
  if (r.plate) content.push(figure('Design moments along the panel centre lines', { svg: pdfSvg(plateStripSvg(r.plate, { width: 640, height: 380 })), width: W } as Content));
  content.push(figure('3D view', assets.snapshotPng
    ? ({ image: assets.snapshotPng, width: W } as Content)
    : { text: '3D view not included: open the 3D tab before downloading the PDF to add it.', color: GREY, fontSize: 9 }));

  // references and disclaimer
  content.push(
    { text: 'Standards used', style: 'h1', margin: [0, 18, 0, 6] },
    { ul: r.docs.map((d) => DOCS[d].full), fontSize: 9.5 },
    { text: 'Clause, expression and table numbers in the calculation refer to these editions.', fontSize: 9, color: GREY, margin: [0, 6, 0, 0] },
    { text: DISCLAIMER, fontSize: 9.5, bold: true, margin: [0, 16, 0, 0] },
  );

  const title = 'EC2 RC Design Studio — Slab design';
  return {
    pageSize: 'A4',
    pageMargins: [40, 64, 40, 56],
    info: { title: `${title}${meta.project ? ` — ${meta.project}` : ''}`, author: meta.student, creator: 'EC2 RC Design Studio, kasunsamarasinghe.com' },
    header: () => ({
      margin: [40, 22, 40, 0],
      columns: [
        { svg: assets.logoSvg, height: 22, width: logoWidth(assets.logoSvg, 22) },
        { text: title, fontSize: 10, bold: true, margin: [10, 6, 0, 0], width: '*' },
        { text: meta.project ?? '', fontSize: 8.5, color: GREY, alignment: 'right', margin: [0, 7, 0, 0], width: 'auto' },
      ],
    }) as Content,
    footer: (page: number, pages: number) => ({
      margin: [40, 14, 40, 0],
      columns: [
        { text: DISCLAIMER, fontSize: 7, color: GREY, width: '*' },
        { text: `Page ${page} of ${pages}`, fontSize: 8, alignment: 'right', width: 70 },
      ],
    }) as Content,
    content,
    styles: {
      title: { fontSize: 18, bold: true },
      h1: { fontSize: 14, bold: true, margin: [0, 0, 0, 4] },
      h2: { fontSize: 11.5, bold: true },
      h3: { fontSize: 10, bold: true, margin: [0, 10, 0, 4] },
    },
    defaultStyle: { fontSize: 9.5, color: INK, lineHeight: 1.15 },
  };
}

/**
 * The Roboto font table from pdfmake's vfs_fonts.js, read as data. That file assigns to `this.pdfMake`,
 * which is undefined once bundled as a module, so it is imported as text and its object literal parsed.
 */
export function vfsFromSource(src: string): Record<string, string> {
  const start = src.indexOf('{', src.indexOf('.vfs'));
  const end = src.lastIndexOf('}');
  if (start < 0 || end < start) throw new Error('The PDF fonts could not be read.');
  return JSON.parse(src.slice(start, end + 1)) as Record<string, string>;
}

interface PdfMakeLike {
  vfs?: unknown;
  createPdf: (d: TDocumentDefinitions) => { download: (name: string, cb?: () => void) => void };
}

/**
 * pdfmake 0.2 reports layout errors as unhandled promise rejections and never calls the download callback,
 * so listen for them while the PDF is made; the caller then hears about a failure instead of waiting forever.
 */
export function savePdf(pdfMake: PdfMakeLike, def: TDocumentDefinitions, name: string): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const target = globalThis as { addEventListener?: (t: string, f: (e: Event) => void) => void; removeEventListener?: (t: string, f: (e: Event) => void) => void };
    const done = () => target.removeEventListener?.('unhandledrejection', onError);
    function onError(e: Event) {
      const reason = (e as Event & { reason?: unknown }).reason;
      done();
      e.preventDefault();
      reject(reason instanceof Error ? reason : new Error(String(reason)));
    }
    target.addEventListener?.('unhandledrejection', onError);
    try {
      pdfMake.createPdf(def).download(name, () => {
        done();
        resolve();
      });
    } catch (e) {
      done();
      reject(e instanceof Error ? e : new Error(String(e)));
    }
  });
}

/** Build and download the PDF; pdfmake and its fonts load on first use. */
export async function downloadPdf(r: SlabResult, meta: PdfMeta, assets: PdfAssets): Promise<void> {
  const [pm, fonts] = await Promise.all([import('pdfmake/build/pdfmake'), import('pdfmake/build/vfs_fonts.js?raw')]);
  const pdfMake = ((pm as { default?: unknown }).default ?? pm) as PdfMakeLike;
  pdfMake.vfs = vfsFromSource(fonts.default);
  await savePdf(pdfMake, buildDocDefinition(r, meta, assets), pdfFileName(meta));
}
