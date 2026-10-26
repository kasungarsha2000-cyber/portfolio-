import { fireEvent, render, screen, within } from '@testing-library/react';
import { groupFigures } from '../render/figures';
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
  test('notes and titles show proper subscripts, and each calculation is one aligned block ending in its value', () => {
    const { container } = render(<CalcSheet groups={result.groups} openAll />);
    const subs = [...container.querySelectorAll('.ec2-step-note sub')].map((e) => e.textContent);
    expect(subs).toContain('ck,cube');
    const texs = [...container.querySelectorAll('[data-tex]')].map((e) => e.getAttribute('data-tex'));
    expect(texs).toContain('\\begin{aligned} f_{cm} &= f_{ck} + 8 \\\\[2pt] &= 30 + 8 \\\\[2pt] &= 38\\ \\mathrm{MPa} \\end{aligned}');
  });
});

describe('clause popups', () => {
  test('clicking a reference opens its clause note, one equation per line and no page number; Escape closes it', () => {
    render(<CalcSheet groups={result.groups} openAll />);
    fireEvent.click(screen.getAllByText('EN 1992-1-1 §3.1.2, Table 3.1')[0].closest('button')!);
    const dlg = screen.getByRole('dialog');
    expect(dlg.textContent).toContain('Table 3.1 — strength and deformation of concrete');
    expect(dlg.textContent).toContain('Clause 3.1.2, Table 3.1');
    expect(dlg.textContent).not.toMatch(/page/i);
    expect(dlg.querySelectorAll('.ec2-dialog-eq [data-tex]').length).toBe(4);
    expect(dlg.textContent).toContain('Cited in: Characteristic cylinder strength');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('a National Annex badge opens its NA row', () => {
    render(<CalcSheet groups={result.groups} openAll />);
    fireEvent.click(screen.getAllByText('NA to SLS EN 1992-1-1 §3.1.6(1)P, Table NA.1')[0].closest('button')!);
    expect(screen.getByRole('dialog').textContent).toContain('0.85');
  });
});

describe('diagrams inside the calc sheet', () => {
  test('the shear force diagram marking the design shear follows the design shear steps, not the group heading', () => {
    const { container } = render(<CalcSheet groups={result.groups} figures={groupFigures(result)} openAll />);
    const shear = container.querySelector('[data-group="shear"]')!;
    const fig = shear.querySelector('.ec2-group-figure')!;
    expect(fig.textContent).toContain('Shear force diagram');
    expect(fig.innerHTML).toContain('Design value: 20.77 kN/m');
    const items = [...shear.querySelectorAll('.ec2-steps > li')];
    const at = items.findIndex((li) => li.classList.contains('ec2-step-figure'));
    expect(at).toBeGreaterThan(0);
    expect(items[at - 1].textContent).toContain('Design shear at distance d from the face');
  });

  test('the detailing ends with the reinforcement drawings, cross-sections included', () => {
    const { container } = render(<CalcSheet groups={result.groups} figures={groupFigures(result)} openAll />);
    const items = [...container.querySelectorAll('[data-group="detailing"] .ec2-steps > li')];
    const titles = items.slice(-2).map((li) => li.querySelector('.ec2-group-figure-title')?.textContent);
    expect(titles).toEqual(['Reinforcement detail', 'Cross-section: Span 1']);
  });
});


describe('calc sheet navigation', () => {
  test('Open all and Close all open and close every section', () => {
    const { container } = render(<CalcSheet groups={result.groups} />);
    expect(container.querySelectorAll('.ec2-step').length).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: 'Open all' }));
    expect(container.querySelectorAll('.ec2-step').length).toBe(result.groups.reduce((n, g) => n + g.steps.length, 0));
    fireEvent.click(screen.getByRole('button', { name: 'Close all' }));
    expect(container.querySelectorAll('.ec2-step').length).toBe(0);
  });

  test('the contents list every section and open the one clicked', () => {
    const { container } = render(<CalcSheet groups={result.groups} />);
    const toc = screen.getByRole('navigation', { name: 'Calculation contents' });
    expect(within(toc).getAllByRole('link').length).toBe(result.groups.length);
    fireEvent.click(within(toc).getByRole('link', { name: /Shear/ }));
    expect(container.querySelector('[data-group="shear"] .ec2-step')).not.toBeNull();
    expect(container.querySelector('[data-group="materials"] .ec2-step')).toBeNull();
  });
});
