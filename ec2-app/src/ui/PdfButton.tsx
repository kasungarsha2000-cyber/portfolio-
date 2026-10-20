import { useId, useState, type RefObject } from 'react';
import type { SlabResult } from '../engine/slab/types';
import { texToSvg } from '../render/tex';
import { loadInputs, saveInputs } from '../state/persist';
import type { Viewer3DHandle } from './Viewer3D';

const META_KEY = 'ec2-design-studio:pdf-meta';
const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in local time

/** Project and student fields plus the Download PDF button; pdfmake and the logo load on the first click. */
export function PdfButton({ result, viewerRef }: { result: SlabResult; viewerRef?: RefObject<Viewer3DHandle> }) {
  const [meta, setMeta] = useState(() => loadInputs<{ project: string; student: string }>(META_KEY, { project: '', student: '' }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const id = useId();

  const update = (patch: Partial<typeof meta>) => {
    const next = { ...meta, ...patch };
    setMeta(next);
    saveInputs(META_KEY, next);
  };

  const download = async () => {
    setBusy(true);
    setError('');
    try {
      const [{ downloadPdf }, logo] = await Promise.all([
        import('../pdf/calcSheet'),
        import('../../../images/logo/ks-logo-green-black.svg?raw'),
      ]);
      // the student's own 3D view if it is open, otherwise a 3D view drawn off screen for the report
      let snapshotPng = viewerRef?.current?.snapshot() || undefined;
      if (!snapshotPng) {
        try {
          const { renderSnapshot } = await import('../three/stage');
          snapshotPng = renderSnapshot(result) || undefined;
        } catch {
          snapshotPng = undefined;
        }
      }
      await downloadPdf(result, { project: meta.project.trim() || undefined, student: meta.student.trim() || undefined, date: today() }, { logoSvg: logo.default, snapshotPng, tex: texToSvg });
    } catch (e) {
      setError(`The PDF could not be made: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ec2-pdf">
      <div className="ec2-pdf-fields">
        <div className="ec2-field">
          <label htmlFor={`${id}-project`}>Project (optional)</label>
          <input id={`${id}-project`} type="text" value={meta.project} maxLength={80} onChange={(e) => update({ project: e.target.value })} />
        </div>
        <div className="ec2-field">
          <label htmlFor={`${id}-student`}>Your name (optional)</label>
          <input id={`${id}-student`} type="text" value={meta.student} maxLength={80} onChange={(e) => update({ student: e.target.value })} />
        </div>
      </div>
      <div className="ec2-pdf-actions">
        <button type="button" className="ec2-btn ec2-btn--primary ec2-pdf-btn" onClick={download} disabled={busy} aria-busy={busy}>
          {busy ? 'Preparing PDF…' : 'Download PDF'}
        </button>
        <p className="ec2-hint">A4 report: cover, contents, input data with a 3D view, results, every calculation step with its sketches, and references.</p>
      </div>
      {error && <p className="ec2-pdf-error" role="status">{error}</p>}
    </div>
  );
}
