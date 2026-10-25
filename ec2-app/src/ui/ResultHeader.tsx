import type { BeamResult } from '../engine/beam/types';
import { columnBarMark, columnLinkMark } from '../engine/column/design';
import type { MemberResult } from '../engine/member';
import { fmt } from '../engine/report/format';
import type { SlabResult } from '../engine/slab/types';
import { barLabel, isInnerLayer } from '../render/svg/section';
import { Rich } from './Rich';
import { percent } from './format';

const SHAPE: Record<BeamResult['layout']['section']['shape'], string> = { rect: 'rectangular beam', T: 'T-beam', L: 'L-beam' };

/** One line on what was designed. */
function describe(r: MemberResult, kindLabel: string) {
  if (r.kind === 'column')
    return <>{kindLabel}, b × h = {r.input.b} × {r.input.h} mm, l = {r.input.l} mm, N<sub>Ed</sub> = {fmt(r.actions.NEd, 0)} kN, {r.input.concrete}, f<sub>yk</sub> = {r.input.fyk} MPa. {r.profileLabel}.</>;
  if (r.kind !== 'beam') return <>{kindLabel} slab, h = {r.layout.h} mm, {r.input.concrete}, f<sub>yk</sub> = {r.input.fyk} MPa. {r.profileLabel}.</>;
  const s = r.input.section;
  return (
    <>
      {kindLabel}, {SHAPE[s.shape]}, b<sub>w</sub> × h = {s.bw} × {s.h} mm{s.shape !== 'rect' && <>, h<sub>f</sub> = {s.hf} mm</>}, {r.input.concrete}, f<sub>yk</sub> = {r.input.fyk} MPa. {r.profileLabel}.
    </>
  );
}

/** The bar marks of a beam section: the tension bars, and the compression bars when the design uses them. */
const beamBars = (s: BeamResult['sections'][number]) =>
  `${s.bars.n}H${s.bars.dia} ${s.face === 'bottom' ? 'B' : 'T'}${s.bars.layers === 2 ? ' (2 layers)' : ''}${s.comp.used ? ` + ${s.comp.n}H${s.comp.dia} ${s.face === 'bottom' ? 'T' : 'B'} (compression)` : ''}`;

/**
 * The answer first: does the member work, which bars, and which check governs. The bar schedule lists every designed
 * section with its marks, the steel needed and the steel provided.
 */
export function ResultHeader({ result: r, kindLabel }: { result: MemberResult; kindLabel: string }) {
  const governing = r.checks.reduce<SlabResult['checks'][number] | null>((g, c) => (!g || c.utilisation > g.utilisation ? c : g), null);
  const pass = r.status === 'pass';
  const rows = r.kind === 'column'
    ? []
    : r.kind === 'beam'
    ? r.sections.map((s) => ({ name: s.name, bars: beamBars(s), d: s.d, req: s.AsReq, prov: s.AsProv }))
    : r.sections.map((s) => ({ name: s.name, bars: barLabel(s, isInnerLayer(s, r.layout.h, r.layout.cnom) ? 2 : 1), d: s.d, req: s.AsReq, prov: s.AsProv }));
  return (
    <section className={`ec2-result is-${r.status}`} aria-label="Design result">
      <div className="ec2-result-head">
        <span className={`ec2-result-badge is-${r.status}`}>{pass ? 'Passes' : 'Does not pass'}</span>
        <div className="ec2-result-title">
          <h2>{pass ? 'Every check passes' : 'The design needs changes'}</h2>
          <p>{describe(r, kindLabel)}</p>
          {r.message && <p className="ec2-result-msg"><Rich text={r.message} /></p>}
        </div>
        {governing && (
          <div className="ec2-result-gov" title="The check with the highest utilisation">
            <span className="ec2-result-gov-num">{percent(governing.utilisation)}</span>
            <span className="ec2-result-gov-label">highest utilisation: <Rich text={governing.title.replace(/\s*\([^)]*\)\s*$/, '')} /></span>
          </div>
        )}
      </div>
      {r.kind === 'column' && r.axes && (
        <div className="ec2-schedule-wrap">
          <table className="ec2-schedule">
            <caption>Reinforcement</caption>
            <thead>
              <tr>
                <th scope="col">Direction</th>
                <th scope="col"><i className="ec2-sym">M</i><sub>Ed</sub> (kNm)</th>
                <th scope="col"><i className="ec2-sym">M</i><sub>Rd</sub> (kNm)</th>
                <th scope="col"><i className="ec2-sym">A</i><sub>s,req</sub></th>
                <th scope="col"><i className="ec2-sym">A</i><sub>s,prov</sub></th>
              </tr>
            </thead>
            <tbody>
              {(['z', 'y'] as const).map((ax) => {
                const a = r.axes![ax];
                return (
                  <tr key={ax}>
                    <th scope="row">About {ax}{a.slender ? ' (slender)' : ''}</th>
                    <td>{fmt(a.MEd / 1e6, 1)}</td>
                    <td>{fmt(a.MRd / 1e6, 1)}</td>
                    <td>{a.AsReq === null ? '—' : fmt(a.AsReq, 0)}</td>
                    <td>{fmt(r.layout.bars.AsProv, 0)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="ec2-schedule-links">Bars: {columnBarMark(r.layout)}. Links: {columnLinkMark(r.layout)}. Lap at the bottom {fmt(r.layout.lap, 0)} mm.</p>
          <p className="ec2-hint">Areas in mm². Cover to the links c<sub>nom</sub> = {fmt(r.layout.cnom, 0)} mm. A<sub>s,req</sub> is the bar arrangement scaled until M<sub>Rd</sub> = M<sub>Ed</sub> at N<sub>Ed</sub>.</p>
        </div>
      )}
      {rows.length > 0 && r.kind !== 'column' && (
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
              {rows.map((s) => (
                <tr key={s.name}>
                  <th scope="row">{s.name}</th>
                  <td className="ec2-schedule-bars">{s.bars}</td>
                  <td>{fmt(s.d, 0)}</td>
                  <td>{fmt(s.req, 1)}</td>
                  <td>{fmt(s.prov, 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {r.kind === 'beam' ? (
            <>
              <p className="ec2-schedule-links">
                Links: {r.layout.links.map((l, i) => `${r.layout.links.length > 1 ? `span ${i + 1} ` : ''}H${l.dia} @ ${l.spacing}, ${l.legs} legs`).join('; ')}.
                {' '}Top bars over the full length: {r.layout.topFull.n}H{r.layout.topFull.dia}.
              </p>
              <p className="ec2-hint">Areas in mm². B = bottom, T = top. Cover to the links c<sub>nom</sub> = {fmt(r.layout.cnom, 0)} mm.</p>
            </>
          ) : (
            <p className="ec2-hint">Areas in mm² per metre width. B = bottom, T = top; 1 is the outer layer. Cover c<sub>nom</sub> = {r.layout.cnom} mm.</p>
          )}
        </div>
      )}
    </section>
  );
}
