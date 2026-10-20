// VE: NDP-EC2-8.2(2) — bars across a beam web in one or two layers, with the 8.2 clear spacing between them.
import { barArea } from '../design/bars';
import { fmt } from '../report/format';
import { BEAM_DIAMETERS } from './validate';

export interface BeamBarChoice {
  n: number;
  dia: number;
  layers: 1 | 2;
  /** bars in the outer layer */
  perLayer: number;
  AsProv: number;
  /** clear gap between the bars of the outer layer, mm */
  clearGap: number;
  /** the arrangements considered, for the note */
  tried: string[];
}

/** Within this margin of the lightest arrangement, the one with fewer (larger) bars is taken. */
const NEAR = 1.05;

/** sideCover = c_nom + φ_link, to the outer face of the main bars */
export const barsFit = (n: number, dia: number, bw: number, sideCover: number, clear: number): boolean =>
  2 * sideCover + n * dia + (n - 1) * clear <= bw + 1e-9;

export const maxPerLayer = (dia: number, bw: number, sideCover: number, clear: number): number =>
  Math.max(0, Math.floor((bw - 2 * sideCover + clear + 1e-9) / (dia + clear)));

const gapOf = (n: number, dia: number, bw: number, sideCover: number) => (n > 1 ? (bw - 2 * sideCover - n * dia) / (n - 1) : bw - 2 * sideCover - dia);

/** Distance from the centre line of the outer layer to the centroid of all the bars (0 for one layer). */
export function layerCentroid(n: number, dia: number, layers: 1 | 2, perLayer: number, clear: number): number {
  return layers === 1 ? 0 : ((n - perLayer) * (dia + clear)) / n;
}

/** outer layer as full as it can be while the inner layer keeps at least two bars */
const split = (n: number, max: number) => (n <= max ? n : Math.min(max, n - 2));

/**
 * The bars for a required area: one layer when any diameter fits in one, otherwise two; the lightest A_s,prov,
 * and among those within 5 % of it the fewest bars. `{ closest }` explains the largest arrangement that fits
 * when none gives the area.
 */
export function chooseBeamBars(a: { As: number; bw: number; sideCover: number; clear: (dia: number) => number; minBars?: number }): BeamBarChoice | { closest: string } {
  const minBars = a.minBars ?? 2;
  const options = BEAM_DIAMETERS.map((dia) => {
    const clear = a.clear(dia);
    const max = maxPerLayer(dia, a.bw, a.sideCover, clear);
    const n = Math.max(minBars, Math.ceil(a.As / barArea(dia) - 1e-9));
    return { dia, clear, max, n };
  });
  const tried: string[] = [];
  const build = (o: (typeof options)[number], layers: 1 | 2): BeamBarChoice => {
    const perLayer = layers === 1 ? o.n : split(o.n, o.max);
    return { n: o.n, dia: o.dia, layers, perLayer, AsProv: o.n * barArea(o.dia), clearGap: gapOf(perLayer, o.dia, a.bw, a.sideCover), tried };
  };
  const one = options.filter((o) => o.max >= 2 && o.n <= o.max).map((o) => build(o, 1));
  const two = options.filter((o) => o.max >= 2 && o.n > o.max && o.n <= 2 * o.max && split(o.n, o.max) >= o.n - split(o.n, o.max)).map((o) => build(o, 2));
  const pool = one.length ? one : two;
  for (const c of pool) tried.push(`${c.n}H${c.dia}${c.layers === 2 ? ' (2 layers)' : ''} (${fmt(c.AsProv, 0)})`);
  if (pool.length) {
    const lightest = Math.min(...pool.map((c) => c.AsProv));
    return pool
      .filter((c) => c.AsProv <= NEAR * lightest + 1e-9)
      .sort((x, y) => x.n - y.n || x.AsProv - y.AsProv)[0];
  }
  // nothing gives the area: the largest arrangement that fits in two layers
  const most = options
    .filter((o) => o.max >= 1)
    .map((o) => {
      const n = 2 * o.max;
      return { dia: o.dia, n, AsProv: n * barArea(o.dia), gap: gapOf(o.max, o.dia, a.bw, a.sideCover) };
    })
    .sort((x, y) => y.AsProv - x.AsProv)[0];
  const need = `No bar arrangement in two layers across b_w = ${fmt(a.bw, 0)} mm gives A_s = ${fmt(a.As, 0)} mm²`;
  return {
    closest: most
      ? `${need}: the largest that fits is ${most.n}H${most.dia} in two layers (${fmt(most.AsProv, 0)} mm²) at a clear spacing of ${fmt(most.gap, 0)} mm — widen the web or deepen the beam.`
      : `${need}: the web is too narrow for two bars with their cover — widen the web.`,
  };
}
