import { useMemo, useRef, useState } from 'react';
import type { MemberResult } from '../engine/member';
import { DOCS } from '../engine/report/docs';
import { groupFigures } from '../render/figures';
import { loadInputs, saveInputs } from '../state/persist';
import { columnKind } from '../engine/column/design';
import { BeamWorkspace } from './beam/BeamWorkspace';
import { BEAM_KIND_LABELS } from './beam/form';
import { useBeamDesign } from './beam/useBeamDesign';
import { CalcSheet } from './CalcSheet';
import { ColumnWorkspace } from './column/ColumnWorkspace';
import { useColumnDesign } from './column/useColumnDesign';
import { MemberSelector, type MemberId } from './MemberSelector';
import { PdfButton } from './PdfButton';
import { References } from './References';
import { ResultHeader } from './ResultHeader';
import { ResultsSummary } from './ResultsSummary';
import { Rich } from './Rich';
import { KIND_LABELS } from './slab/form';
import { SlabWorkspace } from './slab/SlabWorkspace';
import { useSlabDesign } from './slab/useSlabDesign';
import type { Viewer3DHandle } from './Viewer3D';
import { VisualTabs } from './VisualTabs';

export const MEMBER_KEY = 'ec2-design-studio:member';

/** The member line of the calc sheet header. */
function memberLine(r: MemberResult, kind: string): string {
  if (r.kind === 'column') return `${kind}, b × h = ${r.input.b} × ${r.input.h} mm, l = ${r.input.l} mm`;
  if (r.kind !== 'beam') return `${kind} slab, h = ${r.layout.h} mm`;
  const s = r.input.section;
  return `${kind} beam, ${s.shape === 'rect' ? 'rectangular' : `${s.shape}-section`}, ${s.bw} × ${s.h} mm`;
}

export function App() {
  // every member keeps its inputs while another is shown
  const slab = useSlabDesign();
  const beam = useBeamDesign();
  const column = useColumnDesign();
  const [member, setMemberState] = useState<MemberId>(() => {
    const saved = loadInputs<MemberId>(MEMBER_KEY, 'slab');
    return saved === 'beam' || saved === 'column' ? saved : 'slab';
  });
  const setMember = (m: MemberId) => {
    setMemberState(m);
    saveInputs(MEMBER_KEY, m);
  };
  const result: MemberResult = member === 'column' ? column.result : member === 'beam' ? beam.result : slab.result;
  const inputError = result.status === 'fail' && result.checks.length === 0;
  const viewerRef = useRef<Viewer3DHandle>(null);
  const figures = useMemo(() => groupFigures(result), [result]);
  const kind = member === 'column' ? columnKind(column.form) : member === 'beam' ? BEAM_KIND_LABELS[beam.form.kind] : KIND_LABELS[slab.form.kind];
  const noun = member;

  const results = (
    <>
      {inputError ? (
        <div className="ec2-banner" role="alert">
          <strong>Cannot design this {noun} yet</strong>
          <span><Rich text={result.message ?? ''} /></span>
        </div>
      ) : (
        <ResultHeader result={result} kindLabel={kind} />
      )}
      {result.warnings.length > 0 && (
        <ul className="ec2-warnings" aria-label="Notes on this design">
          {result.warnings.map((w) => <li key={w}><Rich text={w} /></li>)}
        </ul>
      )}
      <div data-slot="visuals" className="ec2-visuals">{!inputError && <VisualTabs result={result} viewerRef={viewerRef} />}</div>
      {!inputError && (
        <>
          <ResultsSummary checks={result.checks} status={result.status} />
          <div data-slot="pdf" className="ec2-pdf-slot">
            <PdfButton result={result} viewerRef={viewerRef} />
          </div>
        </>
      )}
    </>
  );

  return (
    <div className="ec2-shell">
      <MemberSelector value={member} onSelect={setMember} />
      {member === 'column' ? (
        <ColumnWorkspace form={column.form} result={column.result} onChange={column.setForm} storageNotice={column.notice}>{results}</ColumnWorkspace>
      ) : member === 'beam' ? (
        <BeamWorkspace form={beam.form} result={beam.result} onChange={beam.setForm} storageNotice={beam.notice}>{results}</BeamWorkspace>
      ) : (
        <SlabWorkspace form={slab.form} result={slab.result} onChange={slab.setForm} storageNotice={slab.notice}>{results}</SlabWorkspace>
      )}
      {result.groups.length > 0 && (
        <section className="ec2-sheet" aria-labelledby="ec2-sheet-title">
          <div className="ec2-sheet-head">
            <h2 id="ec2-sheet-title">Calculation sheet</h2>
            <p>Every step written out as you would in an exam: the expression, the numbers put in and the value, with the clause it comes from in the margin and the result in the output column.</p>
          </div>
          <CalcSheet
            groups={result.groups}
            figures={figures}
            header={(
              <table className="ec2-pad-head">
                <tbody>
                  <tr>
                    <th scope="row">Member</th>
                    <td>{memberLine(result, kind)}</td>
                    <th scope="row">Result</th>
                    <td className={`is-${result.status}`}>{result.status === 'pass' ? 'All checks pass' : 'Does not pass'}</td>
                  </tr>
                  <tr>
                    <th scope="row">Annex</th>
                    <td>{result.profileLabel}</td>
                    <th scope="row">Code</th>
                    <td>{DOCS['EN1992-1-1'].full.split(' (')[0]}</td>
                  </tr>
                </tbody>
              </table>
            )}
          />
        </section>
      )}
      <References docs={result.docs} />
    </div>
  );
}
