import { exportInputs, importInputs, loadInputs, readSaved, saveInputs, SAVE_VERSION } from './persist';

const fileOf = (obj: unknown) => new File([typeof obj === 'string' ? obj : JSON.stringify(obj)], 'inputs.json', { type: 'application/json' });

class MemoryStorage {
  store = new Map<string, string>();
  getItem(k: string) { return this.store.get(k) ?? null; }
  setItem(k: string, v: string) { this.store.set(k, v); }
  removeItem(k: string) { this.store.delete(k); }
}

describe('loadInputs / saveInputs', () => {
  afterEach(() => vi.unstubAllGlobals());

  test('round trip', () => {
    vi.stubGlobal('localStorage', new MemoryStorage());
    expect(saveInputs('k', { a: 1 })).toBe(true);
    expect(loadInputs('k', { a: 0 })).toEqual({ a: 1 });
  });
  test('blocked storage falls back to defaults', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } });
    expect(loadInputs('k', { a: 0 })).toEqual({ a: 0 });
    expect(saveInputs('k', { a: 1 })).toBe(false);
  });
  test('corrupt saved data falls back to defaults', () => {
    const m = new MemoryStorage();
    m.setItem('k', '{bad');
    vi.stubGlobal('localStorage', m);
    expect(loadInputs('k', { a: 0 })).toEqual({ a: 0 });
  });
});

describe('export / import', () => {
  test('export writes the app, version and member', async () => {
    const blob = exportInputs({ a: 1 });
    const parsed = JSON.parse(await new Response(blob).text());
    expect(parsed).toEqual({ app: 'ec2-design-studio', version: SAVE_VERSION, member: 'slab', data: { a: 1 } });
  });
  test('import accepts a file from this version', async () => {
    expect(await importInputs(fileOf({ app: 'ec2-design-studio', version: 1, member: 'slab', data: { a: 1 } }))).toEqual({ ok: true, data: { a: 1 } });
  });
  test('import rejects another version', async () => {
    expect(await importInputs(fileOf({ app: 'ec2-design-studio', version: 2, data: {} }))).toEqual({
      ok: false,
      message: 'This file was saved by a different version of the tool (2); expected 1.',
    });
  });
  test('import refuses inputs saved for another member, and says where they belong', async () => {
    expect(await importInputs(fileOf({ app: 'ec2-design-studio', version: 1, member: 'beam', data: { a: 1 } }), 'slab')).toEqual({
      ok: false,
      message: 'This file holds beam inputs. Choose Beam above, then import it.',
    });
    expect(await importInputs(fileOf({ app: 'ec2-design-studio', version: 1, member: 'beam', data: { a: 1 } }), 'beam')).toEqual({ ok: true, data: { a: 1 } });
    // files saved before the member was recorded are still read
    expect(await importInputs(fileOf({ app: 'ec2-design-studio', version: 1, data: { a: 1 } }), 'beam')).toEqual({ ok: true, data: { a: 1 } });
  });
  test('import rejects files that are not saved inputs', async () => {
    expect(await importInputs(fileOf('not json'))).toEqual({ ok: false, message: 'This file could not be read as saved inputs.' });
    expect(await importInputs(fileOf({ hello: 1 }))).toEqual({ ok: false, message: 'This file was not saved by EC2 RC Design Studio.' });
  });
});

describe('readSaved', () => {
  afterEach(() => vi.unstubAllGlobals());
  test('says whether saved inputs are missing, usable, unreadable or blocked', () => {
    const m = new MemoryStorage();
    vi.stubGlobal('localStorage', m);
    expect(readSaved('k')).toEqual({ status: 'none' });
    saveInputs('k', { a: 1 });
    expect(readSaved('k')).toEqual({ status: 'ok', data: { a: 1 } });
    m.setItem('k', '{bad');
    expect(readSaved('k').status).toBe('corrupt');
    m.setItem('k', JSON.stringify({ version: 9, data: {} }));
    expect(readSaved('k').status).toBe('corrupt');
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } });
    expect(readSaved('k').status).toBe('blocked');
  });
});
