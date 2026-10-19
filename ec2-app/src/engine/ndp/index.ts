import { ProfileUnavailableError } from '../errors';
import { refText } from '../report/docs';
import type { Ref } from '../report/types';
import { RECOMMENDED } from './recommended';
import { SRI_LANKA } from './sriLanka';
import type { NaId, NdpProfile } from './types';

export { ProfileUnavailableError };
export type * from './types';

const INDIA: NdpProfile = { ...RECOMMENDED, id: 'india', label: 'India — Recommended values (no National Annex)' };
const UK_LABEL = 'United Kingdom — awaiting National Annex';

const PROFILES: Record<Exclude<NaId, 'uk'>, NdpProfile> = {
  'sri-lanka': SRI_LANKA,
  india: INDIA,
  recommended: RECOMMENDED,
};

export function getProfile(id: NaId): NdpProfile {
  if (id === 'uk') throw new ProfileUnavailableError(UK_LABEL);
  return PROFILES[id];
}

/** The NDP badge shown on a calc-sheet step that uses this profile value. */
export function ndpBadge(p: NdpProfile, key: string, symbol: string, value: string): { symbol: string; value: string; source: string; verified: boolean; ref: Ref } {
  const ref = p.sources[key];
  if (!ref) throw new Error(`No source recorded for NDP "${key}"`);
  const { verified, ...plain } = ref;
  return { symbol, value, source: refText(ref), verified, ref: plain };
}

export function listProfiles(): { id: NaId; label: string; available: boolean }[] {
  return [
    ...Object.values(PROFILES).map((p) => ({ id: p.id, label: p.label, available: true })),
    { id: 'uk', label: UK_LABEL, available: false },
  ];
}
