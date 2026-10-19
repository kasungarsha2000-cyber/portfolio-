import { fireEvent, render, screen, within } from '@testing-library/react';
import { texToSvg } from '../render/tex';
import { EXAMPLES } from '../engine/slab/examples';
import { designOneWaySlab } from '../engine/slab/oneWay';
import { CalcSheet } from './CalcSheet';
import { References } from './References';
import { ResultsSummary } from './ResultsSummary';

const result = designOneWaySlab(EXAMPLES.singleSpan);

describe('texToSvg', () => {
  test('self-contained SVG paths (no <use>, ready for the PDF)', () => {
    const svg = texToSvg('A_{s,req}=340.96', false);
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain('<path');
    expect(svg).not.toContain('<use');
  });
});

describe('CalcSheet', () => {
  test('shows references, results and NDP badges', () => {
    render(<CalcSheet groups={result.groups} openAll />);
    expect(screen.getAllByText('EN 1992-1-1 §6.2.2(1), Eq. (6.2.a)', { exact: false }).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/340\.96/).length).toBeGreaterThan(0);
    const badges = screen.getAllByTestId('ndp-badge');
    expect(badges.some((b) => (b.textContent ?? '').startsWith('NDP — NA to SLS EN 1992-1-1'))).toBe(true);
  });
  test('opening a group renders its equations', () => {
    const { container } = render(<CalcSheet groups={result.groups} />);
    const shear = container.querySelector('[data-group="shear"]') as HTMLElement;
    expect(shear.querySelectorAll('svg').length).toBe(0);
    fireEvent.click(within(shear).getByRole('button', { name: /Shear/ }));
    expect(shear.querySelectorAll('svg').length).toBeGreaterThan(0);
  });
});

describe('ResultsSummary', () => {
  test('one row per check and the shear utilisation', () => {
    render(<ResultsSummary checks={result.checks} status={result.status} />);
    expect(screen.getAllByRole('row').length).toBe(result.checks.length + 1);
    const shearRow = screen.getByText('Shear (no shear reinforcement)').closest('tr')!;
    expect(shearRow.textContent).toContain('25.5 %');
  });
});

describe('References', () => {
  test('lists full editions', () => {
    render(<References docs={result.docs} />);
    expect(screen.getByText('EN 1992-1-1:2004 (incorporating corrigenda January 2008 and November 2010)')).toBeTruthy();
    expect(screen.getByText('NA to SLS EN 1992-1-1:2013 + AMD 522:2019')).toBeTruthy();
  });
});

describe('calc sheet typography', () => {
  test('notes and titles show proper subscripts, and every calculation ends in its value', () => {
    const { container } = render(<CalcSheet groups={result.groups} openAll />);
    const subs = [...container.querySelectorAll('.ec2-step-note sub')].map((e) => e.textContent);
    expect(subs).toContain('ck,cube');
    const texs = [...container.querySelectorAll('[data-tex]')].map((e) => e.getAttribute('data-tex'));
    expect(texs).toContain('f_{cm} = 30 + 8 = 38\\ \\mathrm{MPa}');
  });
});

