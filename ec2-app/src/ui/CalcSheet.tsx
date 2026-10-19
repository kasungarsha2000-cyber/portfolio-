import { useCallback, useState } from 'react';
import { refText } from '../engine/report/docs';
import type { Ref, Step, StepGroup } from '../engine/report/types';
import type { GroupFigure } from '../render/figures';
import { solvedLines } from '../render/solved';
import { ClauseDialog } from './ClauseDialog';
import { Equation } from './Equation';
import { Rich } from './Rich';
import { STATUS_MARK, valueText } from './format';

function StepRow({ s, onRef }: { s: Step; onRef: (r: Ref) => void }) {
  const status = s.status ?? (s.result ? undefined : 'info');
  const lines = solvedLines(s);
  return (
    <li className={`ec2-step${s.status ? ` is-${s.status}` : ''}`}>
      <div className="ec2-step-ref">
        {s.refs.map((r, i) => (
          <button key={i} type="button" className="ec2-ref" onClick={() => onRef(r)} title="Show what this clause says">{refText(r)}</button>
        ))}
      </div>
      <div className="ec2-step-body">
        <p className="ec2-step-title"><Rich text={s.title} /></p>
        {lines.symbolic && <Equation tex={lines.symbolic} display />}
        {lines.substituted && <Equation tex={lines.substituted} display />}
        {s.ndp && (
          <p className="ec2-ndp" data-testid="ndp-badge" title={s.ndp.verified ? 'Value checked against the source document' : 'Value not yet checked against the source document'}>
            NDP — {s.ndp.ref ? <button type="button" className="ec2-ref ec2-ref--inline" onClick={() => onRef(s.ndp!.ref!)}>{s.ndp.source}</button> : s.ndp.source}: <Equation tex={s.ndp.symbol} /> = {s.ndp.value}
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

function Group({ g, index, open: initiallyOpen, onRef, figures }: { g: StepGroup; index: number; open: boolean; onRef: (r: Ref) => void; figures?: GroupFigure[] }) {
  const [open, setOpen] = useState(initiallyOpen);
  const fails = g.steps.filter((s) => s.status === 'fail').length;
  const warns = g.steps.filter((s) => s.status === 'warn').length;
  const summary = fails ? `${fails} failing` : warns ? `${warns} warning${warns > 1 ? 's' : ''}` : `${g.steps.length} steps`;
  return (
    <section className={`ec2-group${fails ? ' has-fail' : ''}`} data-group={g.id}>
      <h3 className="ec2-group-head">
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span className="ec2-group-no">{index + 1}</span>
          <span className="ec2-group-title"><Rich text={g.title} /></span>
          <span className="ec2-group-sum">{summary}</span>
        </button>
      </h3>
      {open && figures && figures.length > 0 && (
        <div className="ec2-group-figures">
          {figures.map((f) => (
            <figure key={f.title} className="ec2-group-figure">
              <figcaption className="ec2-group-figure-title">{f.title}</figcaption>
              {/* engine-built SVG: numbers and engine labels only, escaped */}
              <div className="ec2-figure-svg" dangerouslySetInnerHTML={{ __html: f.svg }} />
              <p className="ec2-hint">{f.caption}</p>
            </figure>
          ))}
        </div>
      )}
      {open && (
        <ol className="ec2-steps">
          {g.steps.map((s) => <StepRow key={s.id} s={s} onRef={onRef} />)}
        </ol>
      )}
    </section>
  );
}

export function CalcSheet({ groups, openAll = false, figures }: { groups: StepGroup[]; openAll?: boolean; figures?: Record<string, GroupFigure[]> }) {
  const [target, setTarget] = useState<Ref | null>(null);
  const close = useCallback(() => setTarget(null), []);
  return (
    <div className="ec2-calc">
      <div className="ec2-calc-cols" aria-hidden="true">
        <span>Ref.</span>
        <span>Calculation</span>
        <span>Output</span>
      </div>
      {groups.map((g, i) => <Group key={g.id} g={g} index={i} open={openAll} onRef={setTarget} figures={figures?.[g.id]} />)}
      <ClauseDialog target={target} onClose={close} />
    </div>
  );
}
