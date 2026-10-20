// Saved inputs: browser storage (best effort, per viewer) plus JSON export/import.
export const SAVE_VERSION = 1;
const APP = 'ec2-design-studio';

export function loadInputs<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const v = JSON.parse(raw);
    return v && v.version === SAVE_VERSION ? (v.data as T) : fallback;
  } catch {
    return fallback;
  }
}

/** What is stored under `key`: nothing, usable data, something unreadable, or storage blocked by the browser. */
export function readSaved(key: string): { status: 'none' | 'corrupt' | 'blocked' } | { status: 'ok'; data: unknown } {
  let raw: string | null;
  try {
    raw = localStorage.getItem(key);
  } catch {
    return { status: 'blocked' };
  }
  if (!raw) return { status: 'none' };
  try {
    const v = JSON.parse(raw);
    return v && v.version === SAVE_VERSION ? { status: 'ok', data: v.data } : { status: 'corrupt' };
  } catch {
    return { status: 'corrupt' };
  }
}

export function saveInputs(key: string, data: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify({ version: SAVE_VERSION, data }));
    return true;
  } catch {
    return false;
  }
}

export function exportInputs(data: unknown, member = 'slab'): Blob {
  return new Blob([JSON.stringify({ app: APP, version: SAVE_VERSION, member, data }, null, 2)], { type: 'application/json' });
}

function readText(file: File): Promise<string> {
  if (typeof file.text === 'function') return file.text();
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsText(file);
  });
}

/** Read saved inputs. With `member`, a file saved for another member is refused (files from before members were recorded are read). */
export async function importInputs(file: File, member?: string): Promise<{ ok: true; data: unknown } | { ok: false; message: string }> {
  let parsed: { app?: unknown; version?: unknown; member?: unknown; data?: unknown };
  try {
    parsed = JSON.parse(await readText(file));
  } catch {
    return { ok: false, message: 'This file could not be read as saved inputs.' };
  }
  if (!parsed || parsed.app !== APP) return { ok: false, message: 'This file was not saved by EC2 RC Design Studio.' };
  if (parsed.version !== SAVE_VERSION)
    return { ok: false, message: `This file was saved by a different version of the tool (${String(parsed.version)}); expected ${SAVE_VERSION}.` };
  if (member && typeof parsed.member === 'string' && parsed.member !== member) {
    const name = parsed.member.charAt(0).toUpperCase() + parsed.member.slice(1);
    return { ok: false, message: `This file holds ${parsed.member} inputs. Choose ${name} above, then import it.` };
  }
  return { ok: true, data: parsed.data };
}
