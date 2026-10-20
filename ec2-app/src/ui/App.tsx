import { useMemo, useRef } from 'react';
import { DOCS } from '../engine/report/docs';
import { groupFigures } from '../render/figures';
import { CalcSheet } from './CalcSheet';
import { MemberSelector } from './MemberSelector';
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

export function App() {
  const { form, setForm, result, notice } = useSlabDesign();
  const inputError = result.status === 'fail' && result.checks.length === 0;
  const viewerRef = useRef<Viewer3DHandle>(null);
  const figures = useMemo(() => groupFigures(result), [result]);
  const kind = KIND_LABELS[form.kind];

  return (
    <div className="ec2-shell">
      <MemberSelector />
      <SlabWorkspace form={form} result={result} onChange={setForm} storageNotice={notice}>
        {inputError ? (
          <div className="ec2-banner" role="alert">
            <strong>Cannot design this slab yet</strong>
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
      </SlabWorkspace>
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
                    <td>{kind} slab, h = {result.layout.h} mm</td>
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
