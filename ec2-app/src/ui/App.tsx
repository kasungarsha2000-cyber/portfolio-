import { useMemo, useRef } from 'react';
import { groupFigures } from '../render/figures';
import { Rich } from './Rich';
import { CalcSheet } from './CalcSheet';
import { MemberSelector } from './MemberSelector';
import { PdfButton } from './PdfButton';
import { References } from './References';
import { ResultsSummary } from './ResultsSummary';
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

  return (
    <div className="ec2-shell">
      <MemberSelector />
      <SlabWorkspace form={form} result={result} onChange={setForm} storageNotice={notice}>
        <div data-slot="visuals" className="ec2-visuals">{!inputError && <VisualTabs result={result} viewerRef={viewerRef} />}</div>
        {inputError ? (
          <div className="ec2-banner" role="alert">
            <strong>Cannot design this slab yet</strong>
            <span><Rich text={result.message ?? ''} /></span>
          </div>
        ) : (
          <ResultsSummary checks={result.checks} status={result.status} message={result.message}>
            <div data-slot="pdf" className="ec2-pdf-slot">
              <PdfButton result={result} viewerRef={viewerRef} />
            </div>
          </ResultsSummary>
        )}
        {result.warnings.length > 0 && (
          <ul className="ec2-warnings">
            {result.warnings.map((w) => <li key={w}><Rich text={w} /></li>)}
          </ul>
        )}
      </SlabWorkspace>
      {result.groups.length > 0 && (
        <section className="ec2-sheet" aria-labelledby="ec2-sheet-title">
          <div className="ec2-sheet-head">
            <h2 id="ec2-sheet-title">Calculation sheet</h2>
            <p>{KIND_LABELS[form.kind]} slab, {result.profileLabel}. Open a section to see each step: the expression, the numbers put in, and the clause it comes from.</p>
          </div>
          <CalcSheet groups={result.groups} figures={figures} />
        </section>
      )}
      <References docs={result.docs} />
    </div>
  );
}
