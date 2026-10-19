import { DOCS } from '../engine/report/docs';
import type { DocId } from '../engine/report/types';

export function References({ docs }: { docs: DocId[] }) {
  return (
    <section className="ec2-refs" aria-labelledby="ec2-refs-title">
      <h3 id="ec2-refs-title">Standards used</h3>
      <ul>
        {docs.map((d) => <li key={d}>{DOCS[d].full}</li>)}
      </ul>
      <p>Clause, expression and table numbers in the calculation refer to these editions.</p>
    </section>
  );
}
