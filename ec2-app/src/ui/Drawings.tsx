import { useId, useMemo, useState, type KeyboardEvent, type Ref } from 'react';
import type { MemberResult } from '../engine/member';
import type { OneWaySlabInput } from '../engine/slab/types';
import { beamSectionSvg } from '../render/svg/beamSection';
import { interactionSvg } from '../render/svg/columnCharts';
import { columnElevationSvg, columnSectionSvg } from '../render/svg/columnSection';
import { diagramSvg, plateStripSvg } from '../render/svg/diagrams';
import { sectionSvg } from '../render/svg/section';
import { utilisationSvg } from '../render/svg/utilisation';
import { Viewer3D, type Viewer3DHandle } from './Viewer3D';

type Tab = '3d' | 'section' | 'diagrams';
const TABS: { id: Tab; label: string }[] = [
  { id: '3d', label: '3D' },
  { id: 'section', label: 'Section' },
  { id: 'diagrams', label: 'Diagrams' },
];

/** Engine-built SVG (numbers and engine labels only, escaped). */
function Figure({ svg, caption }: { svg: string; caption?: string }) {
  return (
    <figure className="ec2-figure">
      <div className="ec2-figure-svg" dangerouslySetInnerHTML={{ __html: svg }} />
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

function Chips<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="ec2-chips" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.value)} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

/** the links drawn in a beam section: its own span's, or the first span next to a support */
function linksFor(r: Extract<MemberResult, { kind: 'beam' }>, name: string) {
  const span = /^Span (\d+)$/.exec(name);
  const sup = /^Support ([A-Z])$/.exec(name);
  const k = span ? Number(span[1]) - 1 : sup ? Math.min(sup[1].charCodeAt(0) - 65, r.layout.links.length - 1) : 0;
  return r.layout.links[k] ?? r.layout.links[0];
}

function ColumnSectionPanel({ result }: { result: Extract<MemberResult, { kind: 'column' }> }) {
  const [view, setView] = useState<'section' | 'elevation'>('section');
  const svg = useMemo(() => (view === 'section' ? columnSectionSvg(result) : columnElevationSvg(result)), [result, view]);
  if (result.layout.bars.n === 0) return <p className="ec2-empty">No sections to draw.</p>;
  return (
    <>
      <Chips label="Drawing" value={view} options={[{ value: 'section', label: 'Section' }, { value: 'elevation', label: 'Elevation' }]} onChange={setView} />
      <Figure
        svg={svg}
        caption={view === 'section'
          ? 'The column cut across, drawn to scale: the link with c_nom to its outer face, the bars inside it, and cross-ties where a bar is more than 150 mm from a held bar.'
          : 'The column between the floors: the starter bars lap with the column bars at the bottom, and the links close up near both floors and over the lap.'}
      />
    </>
  );
}

function ColumnDiagramPanel({ result }: { result: Extract<MemberResult, { kind: 'column' }> }) {
  const [ax, setAx] = useState<'z' | 'y'>('z');
  const diagram = useMemo(() => (result.axes ? interactionSvg(result.axes[ax], result.actions.NEd) : ''), [result, ax]);
  const util = useMemo(() => utilisationSvg(result.checks), [result.checks]);
  return (
    <>
      <Chips label="Direction" value={ax} options={[{ value: 'z', label: 'About z' }, { value: 'y', label: 'About y' }]} onChange={setAx} />
      {diagram && <Figure svg={diagram} caption="Every pair (M, N) inside the green line is carried by the section with the bars provided; the design point must lie inside it." />}
      <h4 className="ec2-figure-title">Utilisation</h4>
      <Figure svg={util} />
    </>
  );
}

function SectionPanel({ result }: { result: Extract<MemberResult, { kind: 'beam' | 'one-way' | 'two-way' }> }) {
  const [pick, setPick] = useState(0);
  const i = Math.min(pick, result.sections.length - 1);
  const s = result.sections[i];
  const crossBars = result.kind === 'two-way' ? 'other-direction' : 'distribution';
  const svg = useMemo(() => {
    if (!s) return '';
    if (result.kind === 'beam') return beamSectionSvg(result.sections[i], result.layout.cnom, linksFor(result, s.name));
    return sectionSvg(result.sections[i], result.layout.h, result.layout.cnom, { crossBars });
  }, [result, s, i, crossBars]);
  if (!s) return <p className="ec2-empty">No sections to draw.</p>;
  if (result.kind === 'beam')
    return (
      <>
        {result.sections.length > 1 && (
          <Chips label="Section" value={i} options={result.sections.map((x, k) => ({ value: k, label: x.name }))} onChange={setPick} />
        )}
        <Figure svg={svg} caption={`The beam cut across at ${s.name.toLowerCase()}, drawn to scale: the links with c_nom to their outer face, the main bars inside them and the bars on the other face.`} />
      </>
    );
  return (
    <>
      {result.sections.length > 1 && (
        <Chips label="Section" value={i} options={result.sections.map((x, k) => ({ value: k, label: x.name }))} onChange={setPick} />
      )}
      <Figure svg={svg} caption={`A 1 m wide strip cut across the ${s.face} bars, drawn to scale. Circles are the main bars at their spacing; ${crossBars === 'other-direction' ? 'the line is the bottom steel spanning the other way' : 'the line is the distribution steel'}.`} />
    </>
  );
}

function DiagramPanel({ result }: { result: Extract<MemberResult, { kind: 'beam' | 'one-way' | 'two-way' }> }) {
  const [mv, setMv] = useState<'M' | 'V'>('M');
  const diagram = useMemo(() => {
    if (result.envelope) return diagramSvg(result.envelope, mv, { width: 640, height: 320, ends: (result.input as OneWaySlabInput).ends, units: result.kind === 'beam' ? 'member' : 'strip' });
    if (result.kind !== 'beam' && result.plate) return plateStripSvg(result.plate, { width: 640, height: 380 });
    return '';
  }, [result, mv]);
  const util = useMemo(() => utilisationSvg(result.checks), [result.checks]);
  return (
    <>
      {result.envelope && (
        <Chips label="Diagram" value={mv} options={[{ value: 'M', label: 'Bending moment' }, { value: 'V', label: 'Shear force' }]} onChange={setMv} />
      )}
      {diagram && (
        <Figure
          svg={diagram}
          caption={!result.envelope
            ? 'Design moments from the plate analysis along the two centre lines of the panel. Sagging is drawn below the axis; hogging at continuous edges above it.'
            : `Grey lines: every load arrangement and combination. Black: the maximum envelope; green: the minimum. ${mv === 'M' ? 'Sagging moments are drawn below the axis, on the tension side.' : 'Shear forces are taken at the support centrelines.'}`}
        />
      )}
      <h4 className="ec2-figure-title">Utilisation</h4>
      <Figure svg={util} />
    </>
  );
}

export function VisualTabs({ result, viewerRef }: { result: MemberResult; viewerRef?: Ref<Viewer3DHandle> }) {
  const [tab, setTabState] = useState<Tab>('section');
  // once opened, the 3D view stays mounted (hidden) so it keeps its camera and can be captured for the PDF
  const [opened3d, setOpened3d] = useState(false);
  const setTab = (t: Tab) => {
    if (t === '3d') setOpened3d(true);
    setTabState(t);
  };
  const id = useId();
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const k = TABS.findIndex((t) => t.id === tab);
    const next = TABS[(k + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length].id;
    setTab(next);
    document.getElementById(`${id}-tab-${next}`)?.focus();
  };
  return (
    <div className="ec2-tabs">
      <div className="ec2-tablist" role="tablist" aria-label="Drawings" onKeyDown={onKey}>
        {TABS.map((t) => (
          <button
            key={t.id}
            id={`${id}-tab-${t.id}`}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            aria-controls={`${id}-panel`}
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="ec2-tabpanel" role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${tab}`}>
        {opened3d && (
          <div hidden={tab !== '3d'}>
            <Viewer3D ref={viewerRef} result={result} />
          </div>
        )}
        {tab === 'section' && (result.kind === 'column' ? <ColumnSectionPanel result={result} /> : <SectionPanel result={result} />)}
        {tab === 'diagrams' && (result.kind === 'column' ? <ColumnDiagramPanel result={result} /> : <DiagramPanel result={result} />)}
      </div>
    </div>
  );
}
