// Slabs are designed per metre width ("strip"); beams and other members as a whole ("member").
export type Basis = 'strip' | 'member';

export const UNITS: Record<Basis, { load: string; loadTex: string; moment: string; force: string; area: string; areaTex: string; perWidth: string }> = {
  strip: { load: 'kN/m²', loadTex: '\\text{kN/m}^2', moment: 'kNm/m', force: 'kN/m', area: 'mm²/m', areaTex: '\\text{mm}^2/\\text{m}', perWidth: ' (per metre width)' },
  member: { load: 'kN/m', loadTex: '\\text{kN/m}', moment: 'kNm', force: 'kN', area: 'mm²', areaTex: '\\text{mm}^2', perWidth: '' },
};
