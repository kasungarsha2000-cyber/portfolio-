import type { ReactNode } from 'react';
import type { Check } from '../engine/report/types';
import { Equation } from './Equation';
import { percent, valueText } from './format';
import { Rich } from './Rich';

/** Every check with its demand, capacity and utilisation. */
export function ResultsSummary({ checks, status, children }: { checks: Check[]; status: 'pass' | 'fail'; message?: string; children?: ReactNode }) {
  return (
    <div className={`ec2-summary is-${status}`}>
      <table className="ec2-checks">
        <caption>Checks</caption>
        <thead>
          <tr>
            <th scope="col">Check</th>
            <th scope="col">Demand</th>
            <th scope="col">Capacity</th>
            <th scope="col">Utilisation</th>
          </tr>
        </thead>
        <tbody>
          {checks.map((c) => (
            <tr key={c.id} className={`is-${c.status}`} data-check={c.id}>
              <th scope="row">
                <span className={`ec2-dot is-${c.status}`} aria-hidden="true" />
                <Rich text={c.title} />
              </th>
              <td><Equation tex={c.demand.symbol} /> {valueText(c.demand)}</td>
              <td><Equation tex={c.capacity.symbol} /> {valueText(c.capacity)}</td>
              <td>
                <span className="ec2-util">
                  <span className="ec2-util-bar" style={{ width: `${Math.min(100, c.utilisation * 100)}%` }} />
                </span>
                <span className="ec2-util-num">{percent(c.utilisation)}</span>
                <span className="ec2-visually-hidden">{c.status === 'pass' ? 'pass' : 'fail'}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {children}
    </div>
  );
}
