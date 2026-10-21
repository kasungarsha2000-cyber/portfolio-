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

const row = (id: string) => document.querySelector(`tr[data-check="${id}"]`);
const flexRow = () => row('flexure-bottom')!.textContent;

describe('slab workspace', () => {
  test('changing the thickness recalculates the summary', () => {
    render(<App />);
    const before = flexRow();
    const h = screen.getByLabelText('Thickness h (mm)');
    fireEvent.change(h, { target: { value: '200' } });
    act(() => { vi.advanceTimersByTime(200); });
    expect(flexRow()).not.toBe(before);
  });

  test('the UK annex is listed but cannot be chosen', () => {
    render(<App />);
    const uk = screen.getByRole('option', { name: 'United Kingdom — awaiting National Annex' }) as HTMLOptionElement;
    expect(uk.disabled).toBe(true);
  });

  test('another National Annex can be entered by hand and starts from the annex in use', () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText('National Annex'), { target: { value: 'custom' } });
    act(() => { vi.advanceTimersByTime(200); });
    const acc = screen.getByLabelText('αcc') as HTMLInputElement;
    expect(acc.value).toBe('0.85');
    const before = flexRow();
    fireEvent.change(acc, { target: { value: '1' } });
    fireEvent.change(screen.getByLabelText('Name of the annex'), { target: { value: 'My NA' } });
    act(() => { vi.advanceTimersByTime(200); });
    expect(flexRow()).not.toBe(before);
    expect(document.querySelector('[data-group="na-values"]')!.textContent).toContain('My NA');
    expect(document.body.textContent).not.toMatch(/entered by you/i);
    // the annex values are the last group of inputs
    const groups = [...document.querySelectorAll('.ec2-fgroup-title')].map((e) => e.textContent);
    expect(groups[groups.length - 1]).toBe('National Annex values');
  });

  test('members not yet released are shown as coming soon', () => {
    render(<App />);
    const footing = screen.getByRole('button', { name: /Footing/ }) as HTMLButtonElement;
    expect(footing.disabled).toBe(true);
    expect(footing.textContent).toContain('Coming soon');
  });

  test('an input error shows a banner instead of results', () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText('Thickness h (mm)'), { target: { value: '20' } });
    act(() => { vi.advanceTimersByTime(200); });
    expect(screen.getByRole('alert').textContent).toContain('Thickness h must be between 60 and 600 mm.');
  });

  test('the visuals open on the section and switch to the diagrams', () => {
    render(<App />);
    expect(screen.getByRole('tab', { name: 'Section' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tabpanel').innerHTML).toContain('H10 @ 225 B1');
    fireEvent.click(screen.getByRole('tab', { name: 'Diagrams' }));
    expect(screen.getByRole('tabpanel').innerHTML).toContain('kNm/m');
    expect(screen.getByRole('img', { name: /Utilisation of/ })).toBeTruthy();
  });

  test('the results offer a PDF download with optional project and student names', () => {
    render(<App />);
    expect(screen.getByRole('button', { name: 'Download PDF' })).toBeTruthy();
    expect(screen.getByLabelText('Project (optional)')).toBeTruthy();
    expect(screen.getByLabelText('Your name (optional)')).toBeTruthy();
  });

  test('switching to a two-way panel designs a plate', () => {
    render(<App />);
    fireEvent.click(screen.getByLabelText('Two-way panel'));
    act(() => { vi.advanceTimersByTime(200); });
    expect(row('flexure-x')).toBeTruthy();
  });

  test('unreadable saved inputs load the example and say so', () => {
    localStorage.setItem('ec2-design-studio:slab', '{bad');
    render(<App />);
    expect(screen.getByRole('status').textContent).toContain('could not be read');
    expect((screen.getByLabelText('Thickness h (mm)') as HTMLInputElement).value).toBe('175');
  });

  test('blocked storage still loads the tool and says inputs will not be kept', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } });
    render(<App />);
    expect(screen.getByRole('status').textContent).toContain('blocking storage');
  });
});

describe('result header', () => {
  test('says whether the slab passes and lists the bars designed', () => {
    vi.useFakeTimers();
    render(<App />);
    const header = screen.getByRole('region', { name: 'Design result' });
    expect(header.textContent).toContain('Every check passes');
    const row = within(header).getByRole('row', { name: /Span 1/ });
    expect(row.textContent).toContain('H10 @ 225 B1');
    expect(header.textContent).toContain('highest utilisation');
  });
});
