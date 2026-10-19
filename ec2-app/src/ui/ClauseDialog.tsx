import { useEffect, useId, useRef } from 'react';
import { clauseNote } from '../engine/report/clauses';
import type { Ref } from '../engine/report/types';
import { Equation } from './Equation';
import { Rich } from './Rich';

/** Pop-up for a clause, table, figure or expression reference: a summary written for this tool, the equation and the page. */
export function ClauseDialog({ target, onClose }: { target: Ref | null; onClose: () => void }) {
  const id = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!target) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [target, onClose]);
  if (!target) return null;
  const n = clauseNote(target);
  return (
    <div className="ec2-modal" onClick={onClose}>
      <div className="ec2-dialog" role="dialog" aria-modal="true" aria-labelledby={`${id}-h`} onClick={(e) => e.stopPropagation()}>
        <p className="ec2-dialog-doc">{n.heading}</p>
        <h3 id={`${id}-h`}><Rich text={n.clause?.title ?? `Clause ${target.clause}`} /></h3>
        {n.clause ? <p><Rich text={n.clause.summary} /></p> : <p>No summary has been written for this reference yet.</p>}
        {n.item && (
          <div className="ec2-dialog-item">
            <h4><Rich text={n.item.title} /></h4>
            <p><Rich text={n.item.summary} /></p>
            {n.item.tex && <Equation tex={n.item.tex} display />}
          </div>
        )}
        {n.page && <p className="ec2-dialog-page">Look it up: PDF page {n.page.pdf} (printed page {n.page.printed}).</p>}
        <p className="ec2-dialog-note">A short summary written for this tool. The standard’s own wording is copyright, so read the clause itself before relying on it.</p>
        <button ref={closeRef} type="button" className="ec2-btn" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}
