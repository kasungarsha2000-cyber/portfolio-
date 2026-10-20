// @vitest-environment jsdom
import { EXAMPLES, TWO_WAY_EXAMPLE } from '../../engine/slab/examples';
import { designOneWaySlab } from '../../engine/slab/oneWay';
import { designTwoWaySlab } from '../../engine/slab/twoWay';
import { diagramSvg, edgeReactionSvg, plateStripSvg } from './diagrams';
import { sectionSvg } from './section';
import { utilisationSvg } from './utilisation';
import { groupFigures } from '../figures';

const count = (svg: string, tag: string) => (svg.match(new RegExp(`<${tag}[\\s>]`, 'g')) ?? []).length;
const isXml = (svg: string) => !new DOMParser().parseFromString(svg, 'image/svg+xml').querySelector('parsererror');

const single = designOneWaySlab(EXAMPLES.singleSpan);
const continuous = designOneWaySlab({ ...EXAMPLES.continuous, slOption: 'b' }); // option (b): several patterned cases
const twoWay = designTwoWaySlab(TWO_WAY_EXAMPLE);

describe('sectionSvg', () => {
  test('mid-span section of the single span: one circle per bar across the 1 m strip', () => {
    const svg = sectionSvg(single.sections[0], single.layout.h, single.layout.cnom);
    // bars are the steel-coloured discs (the leader's small dot is r = 1.8)
    expect((svg.match(/<circle[^>]*r="(?!1\.8")[\d.]+" fill="#1f2933"/g) ?? []).length).toBe(Math.floor(1000 / 225) + 1);
    expect(svg).toContain('H10 @ 225 B1');
    expect(svg).toContain('h = 175');
  });

  test('a support section labels its top bars T1', () => {
    const top = continuous.sections.find((s) => s.face === 'top')!;
    expect(sectionSvg(top, continuous.layout.h, continuous.layout.cnom)).toContain(`H${top.dia} @ ${top.spacing} T1`);
  });

  test('a panel section names its cross bars as the other direction, not distribution steel', () => {
    const x = twoWay.sections.find((s) => s.name === 'Short span (x)')!;
    const svg = sectionSvg(x, twoWay.layout.h, twoWay.layout.cnom, { crossBars: 'other-direction' });
    expect(svg).toContain(`Bars in the other direction H${x.secondary.dia} @ ${x.secondary.spacing}`);
    expect(svg).not.toContain('Distribution bars');
  });

  test('the long-span bars of a two-way panel are the inner layer (B2)', () => {
    const y = twoWay.sections.find((s) => s.name === 'Long span (y)')!;
    expect(sectionSvg(y, twoWay.layout.h, twoWay.layout.cnom)).toContain(`H${y.dia} @ ${y.spacing} B2`);
  });
});

describe('diagramSvg', () => {
  test('continuous moment diagram: one polyline per case plus two envelopes, governing values labelled', () => {
    const env = continuous.envelope!;
    const svg = diagramSvg(env, 'M', { width: 640, height: 260 });
    expect(env.cases.length).toBeGreaterThan(1);
    expect(count(svg, 'polyline')).toBe(env.cases.length + 2);
    expect(svg).toContain('−17.27');
    expect(svg).toContain('kNm/m');
  });

  test('shear diagram labels in kN/m', () => {
    const svg = diagramSvg(single.envelope!, 'V', { width: 640, height: 260 });
    expect(svg).toContain('kN/m');
  });
});

describe('valid XML', () => {
  test('every drawing parses as SVG', () => {
    const svgs = [
      ...single.sections.map((s) => sectionSvg(s, single.layout.h, single.layout.cnom)),
      ...continuous.sections.map((s) => sectionSvg(s, continuous.layout.h, continuous.layout.cnom)),
      ...twoWay.sections.map((s) => sectionSvg(s, twoWay.layout.h, twoWay.layout.cnom)),
      diagramSvg(continuous.envelope!, 'M', { width: 640, height: 260 }),
      diagramSvg(continuous.envelope!, 'V', { width: 640, height: 260 }),
      plateStripSvg(twoWay.plate!, { width: 640, height: 260 }),
      utilisationSvg(continuous.checks),
    ];
    for (const s of svgs) {
      expect(s.startsWith('<svg')).toBe(true);
      expect(isXml(s)).toBe(true);
    }
  });
});

describe('utilisationSvg', () => {
  test('one bar per check with its percentage', () => {
    const svg = utilisationSvg(single.checks);
    expect(count(svg, 'rect')).toBeGreaterThanOrEqual(single.checks.length);
    expect(svg).toContain(`${(single.checks[0].utilisation * 100).toFixed(1)} %`);
  });
});

describe('annotations', () => {
  test('a highlighted value is marked and every span is dimensioned', () => {
    const svg = diagramSvg(continuous.envelope!, 'M', { width: 640, height: 340, highlight: { x: 2000, text: 'Design value: 14.78 kNm/m' } });
    expect(svg).toContain('Design value: 14.78 kNm/m');
    expect(svg).toContain('stroke-dasharray');
    expect(svg).toContain('Span 1: ');
    expect(svg).toContain('Span 3: ');
    expect(isXml(svg)).toBe(true);
  });

  test('the edge reaction of a panel is drawn with its 1 m average marked', () => {
    const svg = edgeReactionSvg(twoWay.plate!, 'left', { width: 640, height: 260 });
    expect(svg).toContain('averaged over 1 m');
    expect(isXml(svg)).toBe(true);
  });
});


describe('exam sketches', () => {
  const cases = [
    single,
    continuous,
    designOneWaySlab(EXAMPLES.cantilever),
    designOneWaySlab({ ...EXAMPLES.continuous, h: 300, clearSpans: [7000, 7000, 7000] }),
    designOneWaySlab(EXAMPLES.canopy),
    twoWay,
    designTwoWaySlab({ ...TWO_WAY_EXAMPLE, edges: { left: 'continuous', right: 'simple', bottom: 'continuous', top: 'free' } }),
  ];
  test('every sketch is well-formed SVG with no NaN coordinates and nothing pdfmake cannot draw', () => {
    for (const r of cases) {
      const figs = Object.values(groupFigures(r)).flat();
      expect(figs.length).toBeGreaterThan(4);
      for (const f of figs) {
        expect(isXml(f.svg)).toBe(true);
        expect(f.svg).not.toMatch(/NaN|Infinity|<use|<pattern|<marker|rgba\(/);
      }
    }
  });
});
