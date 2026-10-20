import { useEffect, useId, useRef } from 'react';
import { clauseNote, equationsOf } from '../engine/report/clauses';
import type { Ref } from '../engine/report/types';
import { Equation } from './Equation';
import { Rich } from './Rich';

export interface ClauseTarget {
  ref: Ref;
  /** the calc-sheet step the reference was opened from */
  from?: string;
}

/**
 * Pop-up for a clause, table, figure or expression reference: a summary written for this tool and the equations it uses.
 * The header and footer stay put; the body scrolls when the note is long, and a wide equation scrolls sideways in its own box.
 */
export function ClauseDialog({ target, onClose }: { target: ClauseTarget | null; onClose: () => void }) {
  const id = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!target) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [target, onClose]);
  if (!target) return null;
  const n = clauseNote(target.ref);
  const eqs = equationsOf(n.item).length ? equationsOf(n.item) : equationsOf(n.clause);
  return (
    <div className="ec2-modal" onClick={onClose}>
      <div className="ec2-dialog" role="dialog" aria-modal="true" aria-labelledby={`${id}-h`} onClick={(e) => e.stopPropagation()}>
        <header className="ec2-dialog-head">
          <div className="ec2-dialog-meta">
            <span className="ec2-dialog-doc">{n.doc}</span>
            <span className="ec2-dialog-where">{n.where}</span>
          </div>
          <h3 id={`${id}-h`}><Rich text={n.item?.title ?? n.clause?.title ?? `Clause ${target.ref.clause}`} /></h3>
          <button type="button" className="ec2-dialog-x" aria-label="Close" onClick={onClose}>×</button>
        </header>
        <div className="ec2-dialog-body">
          {n.clause
            ? (
              <section className="ec2-dialog-section">
                {n.item && <h4><Rich text={n.clause.title} /></h4>}
                <p><Rich text={n.clause.summary} /></p>
              </section>
            )
            : <p>No summary has been written for this reference yet.</p>}
          {n.item && (
            <section className="ec2-dialog-section">
              <h4>In brief</h4>
              <p><Rich text={n.item.summary} /></p>
            </section>
          )}
          {eqs.length > 0 && (
            <section className="ec2-dialog-section">
              <h4>{eqs.length > 1 ? 'Equations the tool uses' : 'Equation the tool uses'}</h4>
              <ul className="ec2-dialog-eqs">
                {eqs.map((t) => <li key={t} className="ec2-dialog-eq"><Equation tex={t} display /></li>)}
              </ul>
            </section>
          )}
          {target.from && <p className="ec2-dialog-from">Cited in: <Rich text={target.from} /></p>}
        </div>
        <footer className="ec2-dialog-foot">
          <p>A short summary written for this tool. The standard’s own wording is copyright, so read the clause itself before relying on it.</p>
          <button ref={closeRef} type="button" className="ec2-btn" onClick={onClose}>Close</button>
        </footer>
      </div>
    </div>
  );
}
