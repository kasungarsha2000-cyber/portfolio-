import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { App } from './App';

beforeEach(() => {
  vi.useFakeTimers();
  try { localStorage.clear(); } catch { /* storage may be blocked */ }
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const tick = () => act(() => { vi.advanceTimersByTime(200); });
const row = (id: string) => document.querySelector(`tr[data-check="${id}"]`);
const openBeam = () => fireEvent.click(screen.getByRole('button', { name: /^Beam/ }));

describe('beam workspace', () => {
  test('Beam is a member you can choose; Column is still to come', () => {
    render(<App />);
    const beam = screen.getByRole('button', { name: /^Beam/ }) as HTMLButtonElement;
    expect(beam.disabled).toBe(false);
    expect(beam.getAttribute('aria-pressed')).toBe('false');
    const column = screen.getByRole('button', { name: /Column/ }) as HTMLButtonElement;
    expect(column.disabled).toBe(true);
  });

  test('clicking Beam shows the beam inputs and a result with bar marks like 4H20', () => {
    render(<App />);
    openBeam();
    expect(screen.getByRole('button', { name: /^Beam/ }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByLabelText('Web width bw (mm)')).toBeTruthy();
    const header = screen.getByRole('region', { name: 'Design result' });
    expect(header.textContent).toContain('Every check passes');
    expect(within(header).getByRole('row', { name: /Span 1/ }).textContent).toMatch(/\dH\d\d B/);
    expect(header.textContent).toMatch(/H8 @ \d+, 2 legs/);
  });

  test('changing b_w recalculates', () => {
    render(<App />);
    openBeam();
    const before = row('flexure-span-1')!.textContent;
    fireEvent.change(screen.getByLabelText('Web width bw (mm)'), { target: { value: '250' } });
    tick();
    expect(row('flexure-span-1')!.textContent).not.toBe(before);
  });

  test('the flange fields appear only for T and L sections', () => {
    render(<App />);
    openBeam();
    expect(screen.queryByLabelText('Flange thickness hf (mm)')).toBeNull();
    fireEvent.click(screen.getByLabelText('T-beam'));
    tick();
    expect(screen.getByLabelText('Flange thickness hf (mm)')).toBeTruthy();
    expect(screen.getByLabelText('Flange outstand b1 (mm)')).toBeTruthy();
    expect(document.querySelector('[data-group="section"]')).toBeTruthy();
  });

  test('manual bars and links are used as entered', () => {
    render(<App />);
    openBeam();
    fireEvent.click(screen.getByLabelText('Enter my own bars'));
    tick();
    fireEvent.change(screen.getByLabelText('Link spacing (mm)'), { target: { value: '150' } });
    tick();
    const header = screen.getByRole('region', { name: 'Design result' });
    expect(header.textContent).toContain('@ 150, 2 legs');
  });

  test('a deep beam is refused with the reason', () => {
    render(<App />);
    openBeam();
    fireEvent.change(screen.getByLabelText('Clear span ln (mm)'), { target: { value: '1000' } });
    tick();
    expect(screen.getByRole('alert').textContent).toContain('deep beam');
  });

  test('the National Annex values sit at the bottom and include β1 and β2', () => {
    render(<App />);
    openBeam();
    fireEvent.change(screen.getByLabelText('National Annex'), { target: { value: 'custom' } });
    tick();
    const groups = [...document.querySelectorAll('.ec2-fgroup-title')].map((e) => e.textContent);
    expect(groups[groups.length - 1]).toBe('National Annex values');
    expect((screen.getByLabelText('β1, support moment share') as HTMLInputElement).value).toBe('0.3');
    expect((screen.getByLabelText('β2, bottom steel at end supports') as HTMLInputElement).value).toBe('0.3');
  });

  test('switching back to Slab keeps the slab inputs, and the member is remembered', () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText('Thickness h (mm)'), { target: { value: '190' } });
    tick();
    openBeam();
    fireEvent.click(screen.getByRole('button', { name: /^Slab/ }));
    expect((screen.getByLabelText('Thickness h (mm)') as HTMLInputElement).value).toBe('190');
    openBeam();
    tick();
    expect(localStorage.getItem('ec2-design-studio:member')).toContain('beam');
  });

  test('the diagrams of a beam are per member', () => {
    render(<App />);
    openBeam();
    fireEvent.click(screen.getByRole('tab', { name: 'Diagrams' }));
    expect(screen.getByRole('tabpanel').innerHTML).toContain('kNm');
    expect(screen.getByRole('tabpanel').innerHTML).not.toContain('kNm/m');
    fireEvent.click(screen.getByRole('tab', { name: 'Section' }));
    expect(screen.getByRole('tabpanel').innerHTML).toMatch(/\dH\d+ B/);
  });
});
