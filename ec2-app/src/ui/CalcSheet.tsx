import { useCallback, useState, type ReactNode } from 'react';
import { refText } from '../engine/report/docs';
import type { Status, Step, StepGroup } from '../engine/report/types';
import { placeFigures, type GroupFigure } from '../render/figures';
import { workingTex } from '../render/working';
import { ClauseDialog, type ClauseTarget } from './ClauseDialog';
import { Equation } from './Equation';
import { Rich } from './Rich';
import { STATUS_MARK, valueText } from './format';

function StepRow({ s, onRef }: { s: Step; onRef: (t: ClauseTarget) => void }) {
  const status = s.status ?? (s.result ? undefined : 'info');
  const working = workingTex(s);
  return (
    <li className={`ec2-step${s.status ? ` is-${s.status}` : ''}`}>
      <div className="ec2-step-ref">
        {s.refs.map((r, i) => (
          <button key={i} type="button" className="ec2-ref" onClick={() => onRef({ ref: r, from: s.title })} title="Show what this clause says">{refText(r)}</button>
        ))}
      </div>
      <div className="ec2-step-body">
        <p className="ec2-step-title"><Rich text={s.title} /></p>
        {working && <div className="ec2-working"><Equation tex={working} display /></div>}
        {s.ndp && (
          <p className="ec2-ndp" data-testid="ndp-badge" title={s.ndp.verified ? 'Value checked against the source document' : 'Value not checked against a source document'}>
            NDP — {s.ndp.ref ? <button type="button" className="ec2-ref ec2-ref--inline" onClick={() => onRef({ ref: s.ndp!.ref!, from: s.title })}>{s.ndp.source}</button> : s.ndp.source}: <Equation tex={s.ndp.symbol} /> = <Rich text={s.ndp.value} />
          </p>
        )}
        {s.note && <p className="ec2-step-note"><Rich text={s.note} /></p>}
      </div>
      <div className="ec2-step-out">
        {s.result && (
          <span className="ec2-out-value">
            <Equation tex={s.result.symbol} /> = {valueText(s.result)}
          </span>
        )}
        {status && (
          <span className={`ec2-mark is-${status}`} aria-label={STATUS_MARK[status].label} title={STATUS_MARK[status].label}>
            {STATUS_MARK[status].mark}
          </span>
        )}
      </div>
    </li>
  );
}

const groupStatus = (g: StepGroup): Status | null =>
  g.steps.some((s) => s.status === 'fail') ? 'fail' : g.steps.some((s) => s.status === 'warn') ? 'warn' : g.steps.some((s) => s.status === 'pass') ? 'pass' : null;

function Group({ g, index, open, onToggle, onRef, figures }: {
  g: StepGroup; index: number; open: boolean; onToggle: () => void; onRef: (t: ClauseTarget) => void; figures?: GroupFigure[];
}) {
  const fails = g.steps.filter((s) => s.status === 'fail').length;
  const warns = g.steps.filter((s) => s.status === 'warn').length;
  const summary = fails ? `${fails} failing` : warns ? `${warns} warning${warns > 1 ? 's' : ''}` : `${g.steps.length} steps`;
  return (
    <section className={`ec2-group${fails ? ' has-fail' : ''}${open ? ' is-open' : ''}`} data-group={g.id} id={`ec2-g-${g.id}`}>
      <h3 className="ec2-group-head">
        <button type="button" aria-expanded={open} onClick={onToggle}>
          <span className="ec2-group-no">{index + 1}</span>
          <span className="ec2-group-title"><Rich text={g.title} /></span>
          <span className="ec2-group-sum">{summary}</span>
        </button>
      </h3>
      {open && (
        <ol className="ec2-steps">
          {/* each sketch follows the step it illustrates; the detailing drawings come after its steps */}
          {placeFigures(g.steps, figures).map((item) => (item.kind === 'step'
            ? <StepRow key={item.step.id} s={item.step} onRef={onRef} />
            : (
              <li key={`figure-${item.figure.title}`} className="ec2-step-figure">
                <figure className="ec2-group-figure">
                  <figcaption className="ec2-group-figure-title">{item.figure.title}</figcaption>
                  {/* engine-built SVG: numbers and engine labels only, escaped */}
                  <div className="ec2-figure-svg" dangerouslySetInnerHTML={{ __html: item.figure.svg }} />
                  <p className="ec2-hint"><Rich text={item.figure.caption} /></p>
                </figure>
              </li>
            )))}
        </ol>
      )}
    </section>
  );
}

/**
 * The calculation as a design-office calc pad: a contents rail, then numbered sections with the Ref. | Calculation | Output
 * columns. `header` is the pad's title block.
 */
export function CalcSheet({ groups, openAll = false, figures, header }: {
  groups: StepGroup[];
  openAll?: boolean;
  figures?: Record<string, GroupFigure[]>;
  header?: ReactNode;
}) {
  const [target, setTarget] = useState<ClauseTarget | null>(null);
  const [open, setOpen] = useState<Set<string>>(() => new Set(openAll ? groups.map((g) => g.id) : []));
  const close = useCallback(() => setTarget(null), []);
  const toggle = (id: string) => setOpen((o) => {
    const n = new Set(o);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    return n;
  });
  const go = (id: string) => {
    setOpen((o) => new Set(o).add(id));
    requestAnimationFrame(() => document.getElementById(`ec2-g-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  return (
    <div className="ec2-calc">
      <nav className="ec2-toc" aria-label="Calculation contents">
        <p className="ec2-toc-head">Contents</p>
        <ol>
          {groups.map((g, i) => {
            const st = groupStatus(g);
            return (
              <li key={g.id}>
                <a href={`#ec2-g-${g.id}`} className={open.has(g.id) ? 'is-open' : undefined} onClick={(e) => { e.preventDefault(); go(g.id); }}>
                  <span className="ec2-toc-no">{i + 1}</span>
                  <span className="ec2-toc-title"><Rich text={g.title} /></span>
                  {st && st !== 'pass' && <span className={`ec2-toc-mark is-${st}`} aria-label={STATUS_MARK[st].label}>{STATUS_MARK[st].mark}</span>}
                </a>
              </li>
            );
          })}
        </ol>
      </nav>
      <div className="ec2-pad">
        {header}
        <div className="ec2-pad-tools">
          <button type="button" className="ec2-btn ec2-btn--quiet" onClick={() => setOpen(new Set(groups.map((g) => g.id)))}>Open all</button>
          <button type="button" className="ec2-btn ec2-btn--quiet" onClick={() => setOpen(new Set())}>Close all</button>
          <span className="ec2-hint">Click a clause, table or expression number to read what it covers.</span>
        </div>
        <div className="ec2-calc-cols" aria-hidden="true">
          <span>Ref.</span>
          <span>Calculation</span>
          <span>Output</span>
        </div>
        {groups.map((g, i) => <Group key={g.id} g={g} index={i} open={open.has(g.id)} onToggle={() => toggle(g.id)} onRef={setTarget} figures={figures?.[g.id]} />)}
      </div>
      <ClauseDialog target={target} onClose={close} />
    </div>
  );
}
