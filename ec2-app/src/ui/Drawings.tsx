import { useMemo, useState, type Ref } from 'react';
import type { MemberResult } from '../engine/member';
import type { OneWaySlabInput } from '../engine/slab/types';
import { beamSectionSvg } from '../render/svg/beamSection';
import { interactionSvg } from '../render/svg/columnCharts';
import { columnElevationSvg, columnSectionSvg } from '../render/svg/columnSection';
import { diagramSvg, plateStripSvg } from '../render/svg/diagrams';
import { sectionSvg } from '../render/svg/section';
import { percent } from './format';
import { Rich } from './Rich';
import { Viewer3D, type Viewer3DHandle } from './Viewer3D';

/** Engine-built SVG (numbers and engine labels only, escaped). */
function Figure({ svg, caption }: { svg: string; caption?: string }) {
  return (
    <figure className="ec2-figure">
      <div className="ec2-figure-svg" dangerouslySetInnerHTML={{ __html: svg }} />
      {caption && <figcaption><Rich text={caption} /></figcaption>}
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
      <div className="ec2-drawing-head">
        <h3>{view === 'section' ? 'Cross-section' : 'Elevation'}</h3>
        <Chips label="Drawing" value={view} options={[{ value: 'section', label: 'Section' }, { value: 'elevation', label: 'Elevation' }]} onChange={setView} />
      </div>
      <Figure
        svg={svg}
        caption={view === 'section'
          ? 'Drawn to scale: the link with c_nom to its outer face, the bars inside it, and cross-ties where a bar is more than 150 mm from a held bar.'
          : 'Between the floors: the starter bars lap with the column bars at the bottom, and the links close up near both floors and over the lap.'}
      />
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
  return (
    <>
      <div className="ec2-drawing-head">
        <h3>Cross-section</h3>
        {result.sections.length > 1 && (
          <Chips label="Section" value={i} options={result.sections.map((x, k) => ({ value: k, label: x.name }))} onChange={setPick} />
        )}
      </div>
      <Figure
        svg={svg}
        caption={result.kind === 'beam'
          ? `At ${s.name.toLowerCase()}, drawn to scale: the links with c_nom to their outer face, the main bars inside them and the bars on the other face.`
          : `A 1 m wide strip cut across the ${s.face} bars, drawn to scale. Circles are the main bars at their spacing; ${crossBars === 'other-direction' ? 'the line is the bottom steel spanning the other way' : 'the line is the distribution steel'}.`}
      />
    </>
  );
}

/** The design's headline beside the model, so the effect of each input is seen without scrolling. */
function ModelStatus({ result: r }: { result: MemberResult }) {
  const governing = r.checks.reduce<MemberResult['checks'][number] | null>((g, c) => (!g || c.utilisation > g.utilisation ? c : g), null);
  return (
    <a className={`ec2-model-status is-${r.status}`} href="#ec2-results">
      <span className="ec2-model-status-badge">{r.status === 'pass' ? 'Passes' : 'Does not pass'}</span>
      {governing && (
        <span className="ec2-model-status-gov">
          <strong>{percent(governing.utilisation)}</strong> <Rich text={governing.title.replace(/\s*\([^)]*\)\s*$/, '')} />
        </span>
      )}
    </a>
  );
}

/**
 * The live model beside the inputs: the 3D view and the cross-section (or the column's elevation), both rebuilt from the
 * inputs on every change. An input that cannot be designed shows why here, next to the field.
 */
export function ModelPreview({ result, viewerRef }: { result: MemberResult; viewerRef?: Ref<Viewer3DHandle> }) {
  const inputError = result.status === 'fail' && result.checks.length === 0;
  const noun = result.kind === 'one-way' || result.kind === 'two-way' ? 'slab' : result.kind;
  return (
    <section className="ec2-model" aria-label="Model">
      <div className="ec2-model-head">
        <div>
          <h2>Model</h2>
          <p>Built from your inputs, to scale.</p>
        </div>
        {!inputError && <ModelStatus result={result} />}
      </div>
      {inputError ? (
        <div className="ec2-banner" role="alert">
          <strong>Cannot design this {noun} yet</strong>
          <span><Rich text={result.message ?? ''} /></span>
        </div>
      ) : (
        <>
          <div className="ec2-model-3d">
            <Viewer3D ref={viewerRef} result={result} />
          </div>
          <div className="ec2-model-drawing">
            {result.kind === 'column' ? <ColumnSectionPanel result={result} /> : <SectionPanel result={result} />}
          </div>
        </>
      )}
    </section>
  );
}

/** Bending moment and shear force diagrams (slabs and beams), or the N–M interaction diagrams (columns). */
export function ResultDiagrams({ result }: { result: MemberResult }) {
  const [mv, setMv] = useState<'M' | 'V'>('M');
  const [ax, setAx] = useState<'z' | 'y'>('z');
  const svg = useMemo(() => {
    if (result.kind === 'column') return result.axes ? interactionSvg(result.axes[ax], result.actions.NEd) : '';
    if (result.envelope) return diagramSvg(result.envelope, mv, { width: 640, height: 320, ends: (result.input as OneWaySlabInput).ends, units: result.kind === 'beam' ? 'member' : 'strip' });
    if (result.kind !== 'beam' && result.plate) return plateStripSvg(result.plate, { width: 640, height: 380 });
    return '';
  }, [result, mv, ax]);
  if (!svg) return null;
  if (result.kind === 'column')
    return (
      <section className="ec2-diagrams" aria-label="Interaction diagrams">
        <div className="ec2-drawing-head">
          <h3>N–M interaction</h3>
          <Chips label="Direction" value={ax} options={[{ value: 'z', label: 'About z' }, { value: 'y', label: 'About y' }]} onChange={setAx} />
        </div>
        <Figure svg={svg} caption="Every pair (M, N) inside the green line is carried by the section with the bars provided; the design point must lie inside it." />
      </section>
    );
  return (
    <section className="ec2-diagrams" aria-label={result.envelope ? 'Bending moment and shear force' : 'Design moments'}>
      <div className="ec2-drawing-head">
        <h3>{!result.envelope ? 'Design moments' : mv === 'M' ? 'Bending moment' : 'Shear force'}</h3>
        {result.envelope && (
          <Chips label="Diagram" value={mv} options={[{ value: 'M', label: 'Bending moment' }, { value: 'V', label: 'Shear force' }]} onChange={setMv} />
        )}
      </div>
      <Figure
        svg={svg}
        caption={!result.envelope
          ? 'Design moments from the plate analysis along the two centre lines of the panel. Sagging is drawn below the axis; hogging at continuous edges above it.'
          : `Grey lines: every load arrangement and combination. Black: the maximum envelope; green: the minimum. ${mv === 'M' ? 'Sagging moments are drawn below the axis, on the tension side.' : 'Shear forces are taken at the support centrelines.'}`}
      />
    </section>
  );
}
