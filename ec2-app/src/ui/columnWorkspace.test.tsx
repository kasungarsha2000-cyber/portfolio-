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
const openColumn = () => fireEvent.click(screen.getByRole('button', { name: /^Column/ }));
const header = () => screen.getByRole('region', { name: 'Design result' });

describe('column workspace', () => {
  test('Column is a member you can choose; Footing is still to come', () => {
    render(<App />);
    expect((screen.getByRole('button', { name: /^Column/ }) as HTMLButtonElement).disabled).toBe(false);
    expect((screen.getByRole('button', { name: /Footing/ }) as HTMLButtonElement).disabled).toBe(true);
  });

  test('clicking Column shows its inputs and a result with the bars and links', () => {
    render(<App />);
    openColumn();
    expect(screen.getByRole('button', { name: /^Column/ }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByLabelText('Width b (mm)')).toBeTruthy();
    expect(screen.getByLabelText('Clear height l (mm)')).toBeTruthy();
    expect(header().textContent).toContain('Every check passes');
    expect(header().textContent).toMatch(/\dH\d+ \(\d per b-face, \d per h-face\)/);
    expect(header().textContent).toMatch(/H8 @ \d+, \d+ near the floors/);
    expect(within(header()).getByRole('row', { name: /About z/ })).toBeTruthy();
  });

  test('characteristic loads are the default: changing G_k recalculates, and the sheet shows the combination', () => {
    render(<App />);
    openColumn();
    const before = row('axial')!.textContent;
    fireEvent.change(screen.getByLabelText('Permanent axial load Gk (kN)'), { target: { value: '1100' } });
    tick();
    expect(row('axial')!.textContent).not.toBe(before);
    expect(header().textContent).toMatch(/NEd = \d+ kN/);
  });

  test('design values instead: N_Ed is entered, and switching back keeps the characteristic loads', () => {
    render(<App />);
    openColumn();
    fireEvent.change(screen.getByLabelText('Permanent axial load Gk (kN)'), { target: { value: '950' } });
    tick();
    fireEvent.click(screen.getByLabelText('Design values (my own combination)'));
    tick();
    const before = row('axial')!.textContent;
    fireEvent.change(screen.getByLabelText('Design axial force NEd (kN)'), { target: { value: '2200' } });
    tick();
    expect(row('axial')!.textContent).not.toBe(before);
    fireEvent.click(screen.getByLabelText('Characteristic loads (the tool combines them)'));
    tick();
    expect((screen.getByLabelText('Permanent axial load Gk (kN)') as HTMLInputElement).value).toBe('950');
  });

  test('a Figure 5.7 restraint makes the direction unbraced, and the header says so', () => {
    render(<App />);
    openColumn();
    fireEvent.change(screen.getByLabelText('End restraint about z'), { target: { value: 'figure' } });
    tick();
    fireEvent.change(screen.getByLabelText('Figure 5.7 case about z'), { target: { value: 'b' } });
    tick();
    expect(header().textContent).toContain('Column, braced about y, unbraced about z');
  });

  test('manual bars and links are used as entered', () => {
    render(<App />);
    openColumn();
    fireEvent.click(screen.getByLabelText('Enter my own bars'));
    tick();
    fireEvent.change(screen.getByLabelText('Link spacing (mm)'), { target: { value: '150' } });
    tick();
    expect(header().textContent).toContain('@ 150');
  });

  test('a section more than 4 times as long as it is wide is refused as a wall', () => {
    render(<App />);
    openColumn();
    fireEvent.change(screen.getByLabelText('Depth h (mm)'), { target: { value: '1300' } });
    tick();
    expect(screen.getByRole('alert').textContent).toContain('wall');
  });

  test('the drawings: section and elevation, then the interaction diagrams', () => {
    render(<App />);
    openColumn();
    fireEvent.click(screen.getByRole('tab', { name: 'Section' }));
    expect(screen.getByRole('tabpanel').innerHTML).toContain('Column section');
    fireEvent.click(screen.getByRole('button', { name: 'Elevation' }));
    expect(screen.getByRole('tabpanel').innerHTML).toContain('Column elevation');
    fireEvent.click(screen.getByRole('tab', { name: 'Diagrams' }));
    expect(screen.getByRole('tabpanel').innerHTML).toContain('N–M interaction about z');
    fireEvent.click(screen.getByRole('button', { name: 'About y' }));
    expect(screen.getByRole('tabpanel').innerHTML).toContain('N–M interaction about y');
  });

  test('the National Annex values include the column ones', () => {
    render(<App />);
    openColumn();
    fireEvent.change(screen.getByLabelText('National Annex'), { target: { value: 'custom' } });
    tick();
    expect((screen.getByLabelText('φmin, smallest column bar (mm)') as HTMLInputElement).value).toBe('12');
    expect((screen.getByLabelText('As,max, share of Ac at laps') as HTMLInputElement).value).toBe('0.1');
  });

  test('the member is remembered and the slab keeps its inputs', () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText('Thickness h (mm)'), { target: { value: '190' } });
    tick();
    openColumn();
    tick();
    expect(localStorage.getItem('ec2-design-studio:member')).toContain('column');
    fireEvent.click(screen.getByRole('button', { name: /^Slab/ }));
    expect((screen.getByLabelText('Thickness h (mm)') as HTMLInputElement).value).toBe('190');
  });
});

describe('input hints', () => {
  test('a hint with engineering shorthand shows a proper subscript', () => {
    render(<App />);
    openColumn();
    const input = screen.getByLabelText('Depth h (mm)');
    const hint = document.getElementById(input.getAttribute('aria-describedby')!)!;
    expect(hint.querySelector('sub')?.textContent).toBe('z');
    expect(hint.textContent).not.toContain('_');
  });
});
