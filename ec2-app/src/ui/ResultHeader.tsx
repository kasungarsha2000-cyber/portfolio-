import { fmt } from '../engine/report/format';
import type { SlabResult } from '../engine/slab/types';
import { barLabel, isInnerLayer } from '../render/svg/section';
import { Rich } from './Rich';
import { percent } from './format';

/**
 * The answer first: does the slab work, which bars, and which check governs. The bar schedule lists every designed
 * section with its marks, the steel needed and the steel provided.
 */
export function ResultHeader({ result: r, kindLabel }: { result: SlabResult; kindLabel: string }) {
  const governing = r.checks.reduce<SlabResult['checks'][number] | null>((g, c) => (!g || c.utilisation > g.utilisation ? c : g), null);
  const pass = r.status === 'pass';
  return (
    <section className={`ec2-result is-${r.status}`} aria-label="Design result">
      <div className="ec2-result-head">
        <span className={`ec2-result-badge is-${r.status}`}>{pass ? 'Passes' : 'Does not pass'}</span>
        <div className="ec2-result-title">
          <h2>{pass ? 'Every check passes' : 'The design needs changes'}</h2>
          <p>{kindLabel} slab, h = {r.layout.h} mm, {r.input.concrete}, f<sub>yk</sub> = {r.input.fyk} MPa. {r.profileLabel}.</p>
          {r.message && <p className="ec2-result-msg"><Rich text={r.message} /></p>}
        </div>
        {governing && (
          <div className="ec2-result-gov" title="The check with the highest utilisation">
            <span className="ec2-result-gov-num">{percent(governing.utilisation)}</span>
            <span className="ec2-result-gov-label">highest utilisation: <Rich text={governing.title.replace(/\s*\([^)]*\)\s*$/, '')} /></span>
          </div>
        )}
      </div>
      {r.sections.length > 0 && (
        <div className="ec2-schedule-wrap">
          <table className="ec2-schedule">
            <caption>Reinforcement</caption>
            <thead>
              <tr>
                <th scope="col">Where</th>
                <th scope="col">Bars</th>
                <th scope="col">d (mm)</th>
                <th scope="col"><i className="ec2-sym">A</i><sub>s,req</sub></th>
                <th scope="col"><i className="ec2-sym">A</i><sub>s,prov</sub></th>
              </tr>
            </thead>
            <tbody>
              {r.sections.map((s) => (
                <tr key={s.name}>
                  <th scope="row">{s.name}</th>
                  <td className="ec2-schedule-bars">{barLabel(s, isInnerLayer(s, r.layout.h, r.layout.cnom) ? 2 : 1)}</td>
                  <td>{fmt(s.d, 0)}</td>
                  <td>{fmt(s.AsReq, 1)}</td>
                  <td>{fmt(s.AsProv, 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="ec2-hint">Areas in mm² per metre width. B = bottom, T = top; 1 is the outer layer. Cover c<sub>nom</sub> = {r.layout.cnom} mm.</p>
        </div>
      )}
    </section>
  );
}
