import { useId, useState, type RefObject } from 'react';
import type { MemberResult } from '../engine/member';
import { texToSvg } from '../render/tex';
import { loadInputs, saveInputs } from '../state/persist';
import { Icon } from './icons';
import type { Viewer3DHandle } from './Viewer3D';

const META_KEY = 'ec2-design-studio:pdf-meta';
const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in local time

/** Project and student fields plus the Download PDF button; pdfmake and the logo load on the first click. */
export function PdfButton({ result, viewerRef }: { result: MemberResult; viewerRef?: RefObject<Viewer3DHandle> }) {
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
    <section className="ec2-pdf" aria-labelledby={`${id}-title`}>
      <div className="ec2-pdf-intro">
        <span className="ec2-pdf-icon" aria-hidden="true"><Icon name="document" size={22} /></span>
        <div>
          <h2 id={`${id}-title`}>Download the calculation</h2>
          <p className="ec2-hint">A4 report: cover, contents, input data with a 3D view, results, every calculation step with its sketches, and references.</p>
        </div>
      </div>
      <div className="ec2-pdf-fields">
        <div className="ec2-field">
          <label htmlFor={`${id}-project`}>Project (optional)</label>
          <div className="ec2-input">
            <input id={`${id}-project`} type="text" value={meta.project} maxLength={80} placeholder="e.g. Library extension" onChange={(e) => update({ project: e.target.value })} />
          </div>
        </div>
        <div className="ec2-field">
          <label htmlFor={`${id}-student`}>Your name (optional)</label>
          <div className="ec2-input">
            <input id={`${id}-student`} type="text" value={meta.student} maxLength={80} onChange={(e) => update({ student: e.target.value })} />
          </div>
        </div>
      </div>
      <button type="button" className="ec2-btn ec2-btn--primary ec2-pdf-btn" onClick={download} disabled={busy} aria-busy={busy}>
        <Icon name="download" size={18} />{busy ? 'Preparing PDF…' : 'Download PDF'}
      </button>
      {error && <p className="ec2-pdf-error" role="status">{error}</p>}
    </section>
  );
}
