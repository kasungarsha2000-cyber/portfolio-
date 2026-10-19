# EC2 RC Design Studio — Slab Module Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace `ec2-rc-design-guide.html` with the EC2 RC Design Studio. Its first release designs one-way, continuous, cantilever and two-way RC slabs to EN 1992-1-1, with full step-by-step equations, 3D and 2D visuals, and a PDF calc sheet.

**Architecture:**
- A static Vite + React + TypeScript app lives in `ec2-app/` (never deployed) and builds hashed assets into `ec2-design/`.
- A post-build script injects those assets into the rewritten host page.
- All calculations live in a pure TypeScript engine (`ec2-app/src/engine/`). Every function returns its value plus an ordered list of `Step`s. That one report model feeds the calc sheet, the summary, the drawings and the PDF.

**Tech Stack** (exact versions):
- react@18.3.1, react-dom@18.3.1
- vite@5.4.10, @vitejs/plugin-react@4.3.3, typescript@5.6.3
- vitest@2.1.4, jsdom@25.0.1, @testing-library/react@16.0.1
- three@0.169.0, mathjax-full@3.2.2, pdfmake@0.2.14
- @types/react@18.3.12, @types/react-dom@18.3.1, @types/three@0.169.0, @types/pdfmake@0.2.9

**Spec:** `docs/superpowers/specs/2026-10-19-ec2-rc-design-tool-design.md` (read it first). Standards are in `../standards/` (read `README.md` there first).

All paths below are relative to `Website V2.2/` unless they start with `../standards/`.

## Global Constraints

- **No AI anywhere in a calculation path.** Every number comes from hand-written deterministic code.
- **Verify before coding.** Before coding any equation or table value, open the PDF page named in the task. Read it from the page image (render with PyMuPDF if needed), never from the OCR text. Add an entry to `../standards/VERIFIED-EQUATIONS.md` in its stated format. Engine code and tests cite the entry in a comment: `// VE: EC2-6.2.2-6.2a`. **If the page disagrees with a value in this plan, stop and report; do not silently change the test.**
- **Engine units:** N, mm, MPa (N/mm²). Moments are Nmm (1 kNm = 1e6), forces N.
- **Loads:** `actions/` keeps area loads in kN/m². On a 1 m strip, a line load in N/mm equals the kN/m² value numerically, so beam analysis takes the kN/m² value as N/mm unchanged. The plate solver takes q in N/mm² = kN/m² × 1e-3.
- **Display units:** kN/m², kN/m, kNm/m, kN/m, mm, mm²/m, MPa.
- **Edition strings, verbatim:**
  - EN1990: "EN 1990:2002+A1:2005 (incorporating corrigenda December 2008 and April 2010)"
  - EN1991-1-1: "EN 1991-1-1:2002 (incorporating corrigendum March 2009)"
  - EN1992-1-1: "EN 1992-1-1:2004 (incorporating corrigenda January 2008 and November 2010)"
  - NA-SL-EN1992-1-1: "NA to SLS EN 1992-1-1:2013 + AMD 522:2019"
  - BS8110-1: "BS 8110-1:1997 (cross-check only)"
- **National Annex labels:**
  - Sri Lanka: "Sri Lanka (NA to SLS EN 1992-1-1:2013)".
  - India: "India — Recommended values (no National Annex)".
  - Recommended: "Recommended values (CEN)".
  - United Kingdom: "United Kingdom — awaiting National Annex". It is disabled and cannot be selected.
- **EN 1990 for every profile:** recommended values. Sri Lanka's label adds "EN 1990 recommended values (no Sri Lanka NA to EN 1990)".
- **Concrete classes** C20/25 … C50/60 only.
- **f_yk** capped by the profile (Sri Lanka 500 MPa, recommended 600 MPa). An over-cap value is an input error, never clamped silently.
- **Wind is optional.** `wk: null` and `wk: 0` both mean "no wind": no wind combination appears and no NaN appears anywhere.
- **Styling:** app CSS is scoped under `.ec2-app` and uses the site tokens (`--green #22c55e`, `--green-hover #16a34a`, `--black #111111`, `--gray #6b7280`, `--border #e5e7eb`, fonts Plus Jakarta Sans and Fira Code).
- **Logos:** `images/logo/ks-logo-green-black.svg` on light surfaces, `images/logo/ks-logo-green-white.svg` on dark. Never stretch them (size by height).
- **Disclaimer copy, verbatim:** "Educational tool for learning Eurocode 2 design. Results must be checked by a qualified engineer before use in any real project."
- **No copyrighted standard text** on the site or in the PDF: clause numbers, equations and short paraphrases only.
- **Deployment:**
  - Only `ec2-design/` and the HTML/CSS changes ship.
  - `ec2-app/` and `docs/` are already in `.deployignore`.
  - nginx caches CSS/JS for a year, so app assets must be hashed, and any edit to `style.css` bumps `?v=` on every page that links it.
- **No server code.** The PDF is generated in the browser.
- **Persistence:** `localStorage` access is always wrapped in try/catch.

## Before you start

The new logo, the brand notes, the spec and this plan are uncommitted on `feature/ec2-design-guide`. Commit them there first, with the owner's approval: `chore: new KS logo across the site, EC2 spec and plan`. Task 1 then branches from that commit.

## Review Focus

1. **Wind given as `null` or `0`:** exactly the no-wind combinations, no NaN. Test in Task 6.
2. **Wind uplift larger than the permanent load** (canopy, cantilever roof): the net upward combination must design the opposite face, and the calc sheet must say the load reverses. Test in Task 15.
3. **A slab that cannot pass** (too thin, too long): the result must come back with `status: 'fail'` and a plain message. No exception, no infinite loop in bar selection. Test in Task 15.
4. **Blocked or corrupt `localStorage`, or an import file of the wrong version:** defaults load and a message shows. Test in Task 18.
5. **Edge geometry:** two-way panel with l_y/l_x > 2 (suggest one-way); span > 7 m with brittle partitions (7/l_eff factor); f_yk above the NA cap. Tests in Tasks 16, 12 and 4.

---

### Task 1: Scaffold the app, build pipeline and asset injection

**Files:**
- Create: `ec2-app/package.json`, `ec2-app/tsconfig.json`, `ec2-app/vite.config.ts`, `ec2-app/vitest.config.ts`, `ec2-app/index.html` (dev harness), `ec2-app/src/main.tsx`, `ec2-app/src/ui/App.tsx`, `ec2-app/src/ui/app.css`, `ec2-app/scripts/inject-assets.mjs`, `ec2-app/.gitignore` (`node_modules/`)
- Create: `ec2-app/scripts/inject-assets.test.mjs`
- Modify: `ec2-rc-design-guide.html`. Replace the whole `<main>` content with `<div id="ec2-app" class="ec2-app"></div>`. Add marker comments `<!-- ec2-app:assets:start -->` / `<!-- ec2-app:assets:end -->` before `</body>`. Delete the three KaTeX `<link>`/`<script>` tags and the page's inline `<style>`/`<script>` blocks for the old calculators. Task 22 finishes the page.

**Interfaces:**
- Produces:
  - `npm run build` → `vite build && node scripts/inject-assets.mjs`;
  - `npm test` → `vitest run`;
  - `npm run typecheck` → `tsc --noEmit`;
  - `injectAssets(html: string, manifest: Record<string, {file: string; css?: string[]}>, prefix: string): string` exported from `scripts/inject-assets.mjs`;
  - `mount(el: HTMLElement): void` in `src/main.tsx`, called automatically on `#ec2-app`.

Vite config:
- `base: './'`
- `build.outDir: '../ec2-design'`, `emptyOutDir: true`
- `manifest: true`
- `rollupOptions.input: 'src/main.tsx'`

`vitest.config.ts`:
- `environment: 'jsdom'`
- `include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.mjs']`

The inject script reads `../ec2-design/.vite/manifest.json`. Between the markers it writes:
- `<link rel="stylesheet" href="ec2-design/<css>">` for each CSS file of `src/main.tsx`;
- `<script type="module" src="ec2-design/<file>"></script>`.

It is idempotent: it replaces whatever is already between the markers.

- [ ] **Step 1: Create the branch.** Run `git switch -c feature/ec2-design-studio` (from the branch holding the logo commit).
- [ ] **Step 2: Write the failing test** `inject-assets.test.mjs`:

```js
test('replaces content between markers and is idempotent', () => {
  const html = '<body>\n<!-- ec2-app:assets:start -->old<!-- ec2-app:assets:end -->\n</body>';
  const manifest = { 'src/main.tsx': { file: 'assets/main-ab12.js', css: ['assets/main-cd34.css'] } };
  const once = injectAssets(html, manifest, 'ec2-design/');
  expect(once).toContain('<link rel="stylesheet" href="ec2-design/assets/main-cd34.css">');
  expect(once).toContain('<script type="module" src="ec2-design/assets/main-ab12.js"></script>');
  expect(once).not.toContain('old');
  expect(injectAssets(once, manifest, 'ec2-design/')).toBe(once);
});
test('throws when markers are missing', () => {
  expect(() => injectAssets('<body></body>', {}, 'ec2-design/')).toThrow(/markers/);
});
```

- [ ] **Step 3:** Run `npm test` → FAIL (`injectAssets` not defined).
- [ ] **Step 4:** Implement the scaffold and `injectAssets`. `App.tsx` renders the heading "EC2 RC Design Studio" inside `.ec2-app`.
- [ ] **Step 5:** Run `npm test` → PASS. Run `npm run build`; `ec2-design/` exists and the host page contains the injected tags. Run `npm run typecheck` → no errors.
- [ ] **Step 6:** Serve the site (`python -m http.server 8080` from `Website V2.2/`) and open `/ec2-rc-design-guide.html`. The heading renders under the site navbar, and the console has no errors.
- [ ] **Step 7: Commit:** `git add ec2-app ec2-design ec2-rc-design-guide.html && git commit -m "feat(ec2): scaffold EC2 Design Studio app and asset injection"`

### Task 2: Report model, document registry and formatting

**Files:**
- Create: `ec2-app/src/engine/report/types.ts`, `docs.ts`, `format.ts`, `step.ts`; test `ec2-app/src/engine/report/report.test.ts`

**Interfaces:**
- Produces:
  - `type DocId = 'EN1990' | 'EN1991-1-1' | 'EN1992-1-1' | 'NA-SL-EN1992-1-1' | 'BS8110-1'`
  - `interface Ref { doc: DocId; clause: string; expression?: string; table?: string; figure?: string }`
  - `type Status = 'pass' | 'fail' | 'warn' | 'info'`
  - `interface Quantity { symbol: string; value: number; unit: string; digits: number }` (`symbol` is TeX)
  - `interface Step { id: string; title: string; refs: Ref[]; latexSymbolic?: string; latexSubstituted?: string; result?: Quantity; status?: Status; ndp?: { symbol: string; value: string; source: string }; note?: string }`
  - `interface StepGroup { id: string; title: string; steps: Step[] }`
  - `interface Check { id: string; title: string; demand: Quantity; capacity: Quantity; utilisation: number; status: 'pass' | 'fail'; refs: Ref[] }`
  - `interface Calc<T> { value: T; steps: Step[] }`
  - `DOCS: Record<DocId, { short: string; full: string }>` (`full` = the edition strings in Global Constraints; `short` = `EN 1992-1-1`, etc.)
  - `refText(r: Ref): string` (e.g. `EN 1992-1-1 §6.2.2(1), Eq. (6.2.a)`)
  - `fmt(v: number, digits: number): string` (fixed decimals, U+2212 minus for negatives, `-0` printed as `0`)
  - `texNum(v: number, digits: number): string`
  - `step(partial: Omit<Step, 'refs'> & { refs?: Ref[] }): Step`
  - `makeCheck(id, title, demand: Quantity, capacity: Quantity, refs): Check` (utilisation = demand/capacity; pass if ≤ 1 + 1e-9)

- [ ] **Step 1: Failing tests:**

```ts
expect(refText({ doc: 'EN1992-1-1', clause: '6.2.2(1)', expression: '6.2.a' })).toBe('EN 1992-1-1 §6.2.2(1), Eq. (6.2.a)');
expect(refText({ doc: 'EN1990', clause: 'A1.2.2', table: 'A1.1' })).toBe('EN 1990 §A1.2.2, Table A1.1');
expect(DOCS['EN1992-1-1'].full).toBe('EN 1992-1-1:2004 (incorporating corrigenda January 2008 and November 2010)');
expect(fmt(-17.27206, 2)).toBe('−17.27'); expect(fmt(-0.0001, 2)).toBe('0.00');
expect(makeCheck('c', 'x', q(20.77), q(81.33), []).utilisation).toBeCloseTo(0.2554, 4);
expect(makeCheck('c', 'x', q(81.34), q(81.33), []).status).toBe('fail');
```

- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** Implement. **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Commit:** `feat(ec2): report model and document registry`

### Task 3: National Annex profiles

**Files:**
- Create: `ec2-app/src/engine/ndp/types.ts`, `recommended.ts`, `sriLanka.ts`, `index.ts`; test `ndp.test.ts`

**Verify first (PDF pages):**
- EC2 p26 (Table 2.1N)
- EC2 p36 (3.1.6)
- EC2 p63 (5.5(4))
- EC2 p88 (6.2.2 note)
- EC2 p121 (Table 7.1N)
- EC2 p130 (Table 7.4N)
- EC2 p133 (8.2(2))
- EC2 p160 (9.3.1.1(3))
- EN1990 p54 (Table A1.1), p57 (Table A1.2(B))
- Sri Lanka annex: `../standards/NA-SLS-EN1992-1-1-2013.md` (already transcribed from images; cite its rows)

**Interfaces:**
- Produces:
  - `type NaId = 'recommended' | 'sri-lanka' | 'india' | 'uk'`
  - `type ImposedCategory = 'A' | 'A-stairs' | 'A-balconies' | 'B' | 'C1' | 'C2' | 'C3' | 'C4' | 'C5' | 'D1' | 'D2' | 'H'`
  - `type PsiGroup = 'A' | 'B' | 'C' | 'D' | 'H' | 'wind'`
  - `type Exposure = 'X0' | 'XC1' | 'XC2' | 'XC3' | 'XC4' | 'XD1' | 'XD2' | 'XD3' | 'XS1' | 'XS2' | 'XS3'`
  - `type SpanDepthSystem = 'simply-supported' | 'end-span' | 'interior-span' | 'flat-slab' | 'cantilever'`
  - `interface NdpProfile` with fields:
    - `id`, `label`, `available: boolean`, `en1990Label: string`
    - `gammaGsup`, `gammaGinf`, `gammaQ`, `xi`
    - `psi: Record<PsiGroup, { psi0: number; psi1: number; psi2: number }>`
    - `defaultExpression: '6.10' | '6.10ab'`
    - `gammaC`, `gammaS`, `alphaCC`, `alphaCT`, `fykMax`
    - `deltaCdev`, `deltaCdurGamma`, `deltaCdurSt`, `deltaCdurAdd`
    - `redistribution: { k1: number; k2: (ecu2: number) => number; k3: number; k4: (ecu2: number) => number; k5: number; k6: number }`
    - `loadArrangement: 'ec2-recommended' | 'sri-lanka'`
    - `CRdc: (gammaC: number) => number`, `vmin: (k: number, fck: number) => number`, `k1Shear: number`
    - `wmax: (e: Exposure) => number`
    - `spanDepth: Record<SpanDepthSystem, { K: number; high: number; light: number }>`
    - `asProvRatioCap: number | null`
    - `smax: { mainGeneral: [number, number]; secondaryGeneral: [number, number]; mainPeak: [number, number]; secondaryPeak: [number, number] }` (each pair is [multiplier of h, cap mm])
    - `clearSpacing: { k1: number; k2: number }`
    - `sources: Record<string, Ref>` (one Ref per NDP field)
  - `getProfile(id: NaId): NdpProfile`. It throws `ProfileUnavailableError` for `'uk'`.
  - `listProfiles(): { id: NaId; label: string; available: boolean }[]` (UK included, `available: false`).

**Values:**

| Field | recommended | sri-lanka |
|---|---|---|
| γ_G,sup, γ_G,inf, γ_Q, ξ | 1.35, 1.00, 1.5, 0.85 | same |
| defaultExpression | `'6.10'` | `'6.10'` |
| ψ | A: 0.7/0.5/0.3 · B: 0.7/0.5/0.3 · C: 0.7/0.7/0.6 · D: 0.7/0.7/0.6 · H: 0/0/0 · wind: 0.6/0.2/0 | same |
| γ_c, γ_s | 1.5, 1.15 | same |
| α_cc | 1.0 | 0.85 |
| α_ct | 1.0 | 1.0 |
| f_yk,max | 600 | 500 |
| Δc_dev | 10 mm | 10 mm |
| Δc_dur,γ / Δc_dur,st / Δc_dur,add | 0 / 0 / 0 | same |
| redistribution k1 | 0.44 | 0.4 |
| redistribution k2 | 1.25(0.6 + 0.0014/ε_cu2) | 0.6 + 0.0014/ε_cu2 |
| redistribution k3 | 0.54 | 0.4 |
| redistribution k4 | 1.25(0.6 + 0.0014/ε_cu2) | 0.6 + 0.0014/ε_cu2 |
| redistribution k5, k6 | 0.7, 0.8 | 0.7, 0.8 |
| C_Rd,c, v_min, k1 | 0.18/γ_c; 0.035·k^1.5·√f_ck; 0.15 | same |
| w_max | X0, XC1: 0.4; others 0.3 | all 0.3 |
| spanDepth (K, high, light) | SS 1.0/14/20 · end 1.3/18/26 · interior 1.5/20/30 · flat 1.2/17/24 · cantilever 0.4/6/8 | same values (Table NA.3) |
| asProvRatioCap | null | 1.5 |
| smax | mainGeneral [3, 400] · secondaryGeneral [3.5, 450] · mainPeak [2, 250] · secondaryPeak [3, 400] | mainGeneral [3, 300] · secondaryGeneral [3.5, 300] · mainPeak [2, 250] · secondaryPeak [3, 350] |
| clearSpacing k1, k2 | 1, 5 mm | same |

`india` = the recommended profile with `id: 'india'` and its own label.

- [ ] **Step 1: Verify** each value above against its page. Add `VERIFIED-EQUATIONS.md` entries `NDP-EC2-*` and `NDP-EN1990-*`.
- [ ] **Step 2: Failing tests:**

```ts
const sl = getProfile('sri-lanka'), rec = getProfile('recommended');
expect(sl.alphaCC).toBe(0.85); expect(rec.alphaCC).toBe(1.0);
expect(sl.fykMax).toBe(500); expect(sl.wmax('XC1')).toBe(0.3); expect(rec.wmax('XC1')).toBe(0.4);
expect(rec.redistribution.k2(0.0035)).toBeCloseTo(1.25, 10); expect(sl.redistribution.k2(0.0035)).toBeCloseTo(1.0, 10);
expect(sl.smax.secondaryGeneral).toEqual([3.5, 300]); expect(sl.asProvRatioCap).toBe(1.5);
expect(getProfile('india').label).toBe('India — Recommended values (no National Annex)');
expect(() => getProfile('uk')).toThrow(ProfileUnavailableError);
expect(listProfiles().find(p => p.id === 'uk')).toEqual({ id: 'uk', label: 'United Kingdom — awaiting National Annex', available: false });
for (const p of [sl, rec]) for (const k of ['alphaCC','gammaC','fykMax','wmax','spanDepth','smax']) expect(p.sources[k]).toBeDefined();
```

- [ ] **Step 3:** FAIL → **Step 4:** implement → **Step 5:** PASS.
- [ ] **Step 6: Commit:** `feat(ec2): National Annex profiles (recommended, Sri Lanka, India)`

### Task 4: Materials

**Files:**
- Create: `ec2-app/src/engine/materials/concrete.ts`, `steel.ts`; test `materials.test.ts`

**Verify first:** EC2 p31 (Table 3.1, analytical relations column); p30 (3.1.3, ν = 0.2); p36 (3.1.6 Expressions 3.15, 3.16); p36–37 (3.1.7(3) λ, η); p42 (3.2.7, E_s).

**Interfaces:**
- Consumes: `NdpProfile`, `Calc`, `step`
- Produces:
  - `type ConcreteClass = 'C20/25' | 'C25/30' | 'C30/37' | 'C35/45' | 'C40/50' | 'C45/55' | 'C50/60'`
  - `interface Concrete { cls; fck; fckCube; fcm; fctm; fctk005; Ecm; ecu2: 0.0035; lambda: 0.8; eta: 1.0; nu: 0.2 }` (MPa)
  - `concrete(cls: ConcreteClass): Calc<Concrete>`. Use the analytical relations, not the rounded table values. The step notes the rounded table value.
  - `concreteDesign(c: Concrete, p: NdpProfile): Calc<{ fcd: number; fctd: number }>`
  - `steel(fyk: number, p: NdpProfile): Calc<{ fyk: number; fyd: number; Es: 200000 }>`. It throws `InputError` with message `f_yk = 550 MPa exceeds the National Annex limit of 500 MPa (3.2.2(3)P)` for 550 under Sri Lanka.

- [ ] **Step 1:** Verify and record entries `EC2-T3.1`, `EC2-3.15`, `EC2-3.16`, `EC2-3.1.7-lambda-eta`, `EC2-3.2.7`.
- [ ] **Step 2: Failing tests:**

```ts
const c = concrete('C30/37').value;
expectRel(c.fctm, 2.896468); expectRel(c.fctk005, 2.027528); expectRel(c.Ecm, 32836.57); expect(c.fcm).toBe(38);
expectRel(concreteDesign(c, sl).value.fcd, 17.0); expectRel(concreteDesign(c, rec).value.fcd, 20.0);
expectRel(concreteDesign(c, sl).value.fctd, 1.351685);
expectRel(steel(500, sl).value.fyd, 434.7826);
expect(() => steel(550, sl)).toThrow(/exceeds the National Annex limit of 500 MPa/);
expect(steel(550, rec).value.fyk).toBe(550);
```

(`expectRel(a, e, tol = 1e-5)` asserts |a − e| ≤ tol·|e|. Put it in `src/test/expectRel.ts`.)

- [ ] **Steps 3–5:** FAIL → implement → PASS. **Step 6: Commit:** `feat(ec2): concrete and steel properties`

### Task 5: Durability and nominal cover

**Files:**
- Create: `ec2-app/src/engine/durability/cover.ts`; test `cover.test.ts`

**Verify first:** EC2 p50 (Table 4.1); p52 (Table 4.2, Table 4.3N); p53 (Table 4.4N, 4.4.1.2(6)–(8)); p51–54 (Expressions 4.1, 4.2; 4.4.1.3).

Watch the column headings:
- **Table 4.3N** groups XD2 with XS1 and XD3 with XS2/XS3. Its strength thresholds:
  - X0, XC1: C30/37
  - XC2/XC3: C35/45
  - XC4: C40/50
  - XD1: C40/50
  - XD2/XS1: C40/50
  - XD3/XS2/XS3: C45/55
- **Table 4.4N** groups XD1/XS1, XD2/XS2, XD3/XS3.

**Interfaces:**
- Produces:
  - `structuralClass(a: { exposure: Exposure; workingLife: 50 | 100; cls: ConcreteClass; slabGeometry: boolean; qualityControl: boolean }): Calc<{ sClass: 1|2|3|4|5|6 }>`. Start at S4. +2 for 100 years. −1 for each satisfied reduction. Clamp to 1–6 (minimum S1).
  - `nominalCover(a: { exposure: Exposure; sClass: number; barDia: number; aggregateOver32: boolean; fireCover?: number }, p: NdpProfile): Calc<{ cminB: number; cminDur: number; cmin: number; cnom: number }>`
    - c_min = max(c_min,b; c_min,dur + Δc_dur,γ − Δc_dur,st − Δc_dur,add; 10)
    - c_nom = max(c_min + Δc_dev, fireCover ?? 0)
    - c_min,b = barDia (+5 when aggregateOver32)

- [ ] **Step 1:** Verify and record entries `EC2-T4.3N`, `EC2-T4.4N`, `EC2-4.1`, `EC2-4.2`.
- [ ] **Step 2: Failing tests:**

```ts
expect(structuralClass({ exposure: 'XC1', workingLife: 50, cls: 'C30/37', slabGeometry: true, qualityControl: false }).value.sClass).toBe(2);
expect(structuralClass({ exposure: 'XC3', workingLife: 50, cls: 'C30/37', slabGeometry: true, qualityControl: false }).value.sClass).toBe(3);
expect(structuralClass({ exposure: 'XC1', workingLife: 100, cls: 'C25/30', slabGeometry: false, qualityControl: false }).value.sClass).toBe(6);
expect(nominalCover({ exposure: 'XC1', sClass: 2, barDia: 10, aggregateOver32: false }, sl).value).toEqual({ cminB: 10, cminDur: 10, cmin: 10, cnom: 20 });
expect(nominalCover({ exposure: 'XC3', sClass: 3, barDia: 12, aggregateOver32: false }, sl).value.cnom).toBe(30);
expect(nominalCover({ exposure: 'XS1', sClass: 4, barDia: 16, aggregateOver32: true }, sl).value.cminDur).toBe(35);
expect(nominalCover({ exposure: 'XC1', sClass: 2, barDia: 10, aggregateOver32: false, fireCover: 30 }, sl).value.cnom).toBe(30);
```

- [ ] **Steps 3–5:** FAIL → implement → PASS. **Step 6: Commit:** `feat(ec2): structural class and nominal cover`

### Task 6: Actions and combinations

**Files:**
- Create: `ec2-app/src/engine/actions/imposed.ts`, `combinations.ts`; test `actions.test.ts`

**Verify first:**
- EN1991 p24 (Table 6.2 underlined values, already eye-checked during planning: A 2.0/2.0, stairs 2.0/2.0, balconies 2.5/2.0, B 3.0/4.5, C1 3.0/4.0, C2 4.0/4.0, C3 5.0/4.0, C4 5.0/7.0, C5 5.0/4.5, D1 4.0/4.0, D2 5.0/7.0)
- EN1991 p25 (6.3.1.2(8) partitions: ≤1.0 kN/m → 0.5; ≤2.0 → 0.8; ≤3.0 → 1.2 kN/m²)
- EN1991 p31 (Table 6.10, H: q_k = 0.4)
- EN1991 Table A.1 (reinforced concrete 25 kN/m³)
- EN1990 p49 (6.10, 6.10a, 6.10b), p51 (6.14b, 6.15b, 6.16b), p54, p57

**Interfaces:**
- Produces:
  - `imposedLoad(cat: ImposedCategory): Calc<{ qk: number; Qk: number; psiGroup: PsiGroup }>` (kN/m², kN)
  - `PARTITION_ALLOWANCES = [0, 0.5, 0.8, 1.2] as const`
  - `selfWeight(hMm: number): Calc<number>` (kN/m²)
  - `interface UlsCase { id: string; label: string; gammaG: number; gd: number; qd: number; wd: number; leading: 'Q' | 'W' | null; expression: '6.10' | '6.10a' | '6.10b' }`
    - gd = permanent part; qd = all variable parts (imposed + wind, signed); wd = gd + qd
    - kN/m², positive downward
  - `ulsCases(a: { gk: number; qk: number; psiGroup: PsiGroup; wk: number | null; expression: '6.10' | '6.10ab' }, p): Calc<UlsCase[]>`
  - `slsLoads(a: same minus expression, p): Calc<{ characteristic: number; frequent: number; quasiPermanent: number }>` (imposed leading; wind accompanying with ψ0 / ψ2 / ψ2)

Case rules (`wk` null or 0 means no wind):
- **6.10:** `Q-lead` = γG,sup·G + γQ·Q (+ γQ·ψ0,W·W when W > 0). When W > 0, also `W-lead` = γG,sup·G + γQ·W + γQ·ψ0,Q·Q. When W < 0, also `W-uplift` = γG,inf·G + γQ·W.
- **6.10ab:** `6.10a` = γG,sup·G + γQ·ψ0,Q·Q (+ γQ·ψ0,W·W if W > 0); `6.10b-Q` = ξγG,sup·G + γQ·Q (+ γQ·ψ0,W·W if W > 0); `6.10b-W` (W > 0) = ξγG,sup·G + γQ·W + γQ·ψ0,Q·Q; `W-uplift` as above.

- [ ] **Step 1:** Verify and record entries `EN1991-T6.2`, `EN1991-6.3.1.2(8)`, `EN1991-T6.10`, `EN1990-6.10`, `EN1990-6.10a`, `EN1990-6.10b`, `EN1990-6.14b`, `EN1990-6.15b`, `EN1990-6.16b`.
- [ ] **Step 2: Failing tests** (G_k = 25·0.175 + 1.5 = 5.875, Q_k = 2.0, category A):

```ts
const g = 5.875, q = 2.0;
const byId = (cs) => Object.fromEntries(cs.value.map(c => [c.id, c.wd]));
expect(byId(ulsCases({ gk: g, qk: q, psiGroup: 'A', wk: null, expression: '6.10' }, rec))).toEqual({ 'Q-lead': expect.closeTo(10.93125, 9) });
expect(byId(ulsCases({ gk: g, qk: q, psiGroup: 'A', wk: 0, expression: '6.10' }, rec))).toEqual({ 'Q-lead': expect.closeTo(10.93125, 9) });
const ab = byId(ulsCases({ gk: g, qk: q, psiGroup: 'A', wk: null, expression: '6.10ab' }, rec));
expect(ab['6.10a']).toBeCloseTo(10.03125, 9); expect(ab['6.10b-Q']).toBeCloseTo(9.7415625, 9);
const w = byId(ulsCases({ gk: g, qk: q, psiGroup: 'A', wk: 0.5, expression: '6.10' }, rec));
expect(w['Q-lead']).toBeCloseTo(11.38125, 9); expect(w['W-lead']).toBeCloseTo(10.78125, 9);
expect(byId(ulsCases({ gk: g, qk: q, psiGroup: 'A', wk: -1.2, expression: '6.10' }, rec))['W-uplift']).toBeCloseTo(4.075, 9);
expect(slsLoads({ gk: g, qk: q, psiGroup: 'A', wk: null }, rec).value).toEqual({ characteristic: 7.875, frequent: 6.875, quasiPermanent: 6.475 });
for (const wk of [null, 0]) expect(JSON.stringify(ulsCases({ gk: g, qk: q, psiGroup: 'A', wk, expression: '6.10' }, rec))).not.toMatch(/NaN|wind|W-/);
expect(imposedLoad('B').value).toEqual({ qk: 3.0, Qk: 4.5, psiGroup: 'B' });
```

- [ ] **Steps 3–5:** FAIL → implement → PASS. **Step 6: Commit:** `feat(ec2): EN 1990 combinations and EN 1991-1-1 imposed loads`

### Task 7: Continuous beam solver

**Files:**
- Create: `ec2-app/src/engine/analysis/beam.ts`; test `beam.test.ts`

**Interfaces:**
- Produces:
  - `type EndSupport = 'pin' | 'fixed' | 'free'`
  - `interface BeamModel { spans: number[]; ends: { left: EndSupport; right: EndSupport }; loads: number[]; stationsPerSpan?: number }`
    - spans: effective spans in mm
    - interior supports are pins
    - loads: UDL per span in N/mm (= kN/m on a 1 m strip, since 1 kN/m² × 1 m = 1 N/mm)
    - stationsPerSpan defaults to 40
  - `interface BeamResult { x: number[]; M: number[]; V: number[]; reactions: number[]; supportX: number[] }`
    - x: global positions in mm
    - M: Nmm, sagging positive
    - V: N
  - `analyseBeam(m: BeamModel): BeamResult` (no steps; the caller documents the method)

Method: direct stiffness, one Euler–Bernoulli element per span, uniform EI. Use fixed-end actions for the UDL. Recover M and V at stations by statics from the end forces. A `free` end requires that span to be a cantilever (the adjacent support must exist).

- [ ] **Step 1: Failing tests** (UDL w = 10 N/mm):
  - single span 4000 pin-pin: M_mid = 2.0e7, |V_end| = 20000;
  - two spans 5000 pin-pin: M at the middle support = −3.125e7, middle reaction = 62500, max span M = 1.7578e7 at x = 1875;
  - cantilever 1500 fixed-free: M_support = −1.125e7, V = 15000;
  - fixed-fixed 6000: M_end = −3.0e7, M_mid = 1.5e7;
  - three spans 4000, w = 16: M_B = −2.56e7, R_A = 25600.

  All checked with `expectRel(…, 1e-6)`.
- [ ] **Steps 2–4:** FAIL → implement → PASS. **Step 5: Commit:** `feat(ec2): continuous beam stiffness solver`

### Task 8: Load arrangements and envelope

**Files:**
- Create: `ec2-app/src/engine/analysis/arrangements.ts`; test `arrangements.test.ts`

**Verify first:** EC2 p56 (5.1.3(1)P, recommended a/b); Sri Lanka annex row 5.1.3(1)P; EC2 p62–63 (5.5(4)).

**Interfaces:**
- Consumes: `analyseBeam`, `BeamModel`, `NdpProfile`
- Produces:
  - `type SlOption = 'a' | 'b' | 'c'`
  - `interface Arrangement { id: string; label: string; full: boolean[]; supportReduction: number }`
    - `full[i]` true → span i carries g_d + q_d, else g_d
    - `supportReduction` is 0, or 0.2 for Sri Lanka (c)
  - `arrangements(n: number, p: NdpProfile, o: { slOption?: SlOption; bayArea?: number; qk: number; gk: number; delta?: number }): Calc<{ list: Arrangement[]; deltaSupports: number; usedOption?: SlOption; optionCRefused?: string[] }>`
    - `delta` is the optional student redistribution ratio δ (default 1.0). It sets `supportReduction = 1 − δ` on every case.
    - δ must lie in [k5, 1.0] (Class B steel assumed, stated); otherwise the function throws `InputError` "δ must be between 0.70 and 1.00 (5.5(4))".
    - Sri Lanka (c) fixes δ = 0.8 and ignores the student value (noted in a step).
  - `interface Envelope { cases: { arrangement: Arrangement; caseId: string; result: BeamResult }[]; x: number[]; Mmax: number[]; Mmin: number[]; Vmax: number[]; Vmin: number[]; spanSagging: { span: number; M: number; x: number; caseId: string }[]; supportHogging: { support: number; M: number; caseId: string }[] }`
  - `envelope(spans: number[], ends: BeamModel['ends'], loadCases: { id: string; gd: number; qd: number; patterned: boolean }[], list: Arrangement[]): Envelope`
    - A `patterned: false` case (wind-leading, uplift) loads all spans with gd + qd and ignores the pattern.
    - The 3-span test below uses a single case `{ id: 'Q-lead', gd: 10, qd: 6, patterned: true }`.

Rules:
- **n = 1:** a single case `all`.
- **recommended / india / Sri Lanka (a):** `alt-odd`, `alt-even` (alternate spans), plus `adj-i-(i+1)` for each adjacent pair.
- **Sri Lanka (b):** `all` + `alt-odd` + `alt-even`.
- **Sri Lanka (c):** only `all`, with `supportReduction` 0.2 and `deltaSupports` 0.8. It is allowed only when bay area > 30 m², Q_k/G_k ≤ 1.25 and Q_k ≤ 5 kN/m². If refused, fall back to (b) and list the failed conditions in `optionCRefused`.
- **Sri Lanka default:** (c) when allowed, else (b).
- **The 20 % reduction** is applied as M′(x) = M(x) − r·[M_L(1 − x/L) + M_R·x/L] and V′ = V − r·(M_R − M_L)/L. Skip ends that are cantilever supports.

- [ ] **Step 1:** Verify and record entries `EC2-5.1.3`, `NA-SL-5.1.3`, `EC2-5.5(4)`.
- [ ] **Step 2: Failing tests.** Three spans of 4000, g_d = 10, q_d = 6 N/mm (all values in kNm, multiply by 1e6):
  - recommended: span-1 sagging 22.445 (case `alt-odd`, x = 1675); span-2 sagging 11.200 (`alt-even`); support-B hogging −27.200 (`adj-1-2`)
  - Sri Lanka (b): support-B hogging −25.600 (`all`); span-1 sagging 22.445
  - Sri Lanka (c) with bayArea 40, qk 2, gk 5.875: support-B −20.480; span-1 22.5792 at x = 1680; deltaSupports 0.8
  - Sri Lanka (c) with bayArea 25: falls back to (b), with `optionCRefused` containing `'bay area 25.0 m² ≤ 30 m²'`
  - n = 1: one case
  - recommended with `delta: 0.85`: every case has `supportReduction` 0.15 and `deltaSupports` 0.85
  - `delta: 0.6` throws `/δ must be between 0.70 and 1.00/`
- [ ] **Steps 3–5:** FAIL → implement → PASS. **Step 6: Commit:** `feat(ec2): EC2 5.1.3 load arrangements with Sri Lanka options`

### Task 9: Plate solver for two-way panels

**Files:**
- Create: `ec2-app/src/engine/analysis/plate.ts`; test `plate.test.ts`; test helper `src/test/navier.ts` (independent Navier double-sine oracle for simply supported plates)

**Interfaces:**
- Produces:
  - `type PlateEdge = 'simple' | 'fixed' | 'free'`
  - `interface PlateModel { lx: number; ly: number; D: number; nu: number; q: number; edges: { left: PlateEdge; right: PlateEdge; bottom: PlateEdge; top: PlateEdge }; nx?: number; ny?: number }`
    - x runs along lx; left/right are the edges x = 0 / x = lx
    - nx and ny default to 24
  - `interface PlateResult { x: number[]; y: number[]; w: number[][]; mx: number[][]; my: number[][]; mxy: number[][]; summary: { wMax: number; mxSpan: number; mySpan: number; mxEdge: { left: number; right: number }; myEdge: { bottom: number; top: number }; mxyCorner: number } }`
    - moments in Nmm/mm, sagging positive
    - edge values are at mid-edge
  - `analysePlate(m: PlateModel): PlateResult`

Method:
- **Element:** the Adini–Clough–Melosh 12-dof rectangular plate element with a regular nx × ny mesh.
- **Shape functions:** P = [1, x, y, x², xy, y², x³, x²y, xy², y³, x³y, xy³] times the inverse of the 12×12 nodal coefficient matrix.
- **Integration:** stiffness and the consistent UDL load by 3×3 Gauss.
- **Solver:** symmetric banded (Cholesky) solve.
- **Moments:** evaluated at nodes and averaged over the adjacent elements.
- **Boundary conditions:**
  - `simple`: w = 0;
  - `fixed`: w = 0 and normal rotation = 0;
  - `free`: none.

- [ ] **Step 1: Failing tests** (q = 1, D = 1, ν = 0.3, a = short side, published Timoshenko values; tolerance 2 %, edge moment 3 %):
  - SS square: w_max = 0.00406·a⁴; mx_span = 0.0479·a²
  - SS a × 2a: w_max = 0.01013·a⁴; mx_span = 0.1017·a²; my_span = 0.0464·a²
  - clamped square: w_max = 0.00126·a⁴; mx_span = 0.0231·a²; mxEdge.left = −0.0513·a²
  - ν = 0.2 SS 4 × 6 against `navier()`: centre w and mx within 1 %
  - symmetry: mx at (x, y) equals mx at (lx − x, y) to 1e-9 relative
- [ ] **Steps 2–4:** FAIL → implement → PASS. Also time the 24 × 24 solve: it must be < 150 ms in Vitest on this machine. **Step 5: Commit:** `feat(ec2): ACM plate finite element solver`

### Task 10: Flexure, reinforcement limits and bar selection

**Files:**
- Create: `ec2-app/src/engine/design/flexure.ts`, `reinforcement.ts`, `bars.ts`; test `flexure.test.ts`

**Verify first:** EC2 p85 (6.1(2)–(3) assumptions); p36–37 (3.1.7(3), Figure 3.5); p62–63 (5.5(4), Expression 5.10a); p154 (9.2.1.1(1), (3)); p160 (9.3.1.1(1)–(3)); p133 (8.2(2)).

**Interfaces:**
- Produces:
  - `designFlexure(a: { MEd: number; b: number; d: number; fcd: number; fyd: number; c: Concrete; delta: number }, p): Calc<{ a: number; x: number; xd: number; xdLimit: number; z: number; AsReq: number; ok: boolean; reason?: string }>`
    - Use the rectangular stress block: a_b = d − √(d² − 2M/(η f_cd b)), x = a_b/λ, z = d − a_b/2, A_s = M/(f_yd z).
    - xdLimit = (δ − k1)/k2(ε_cu2), stated in the step as the 5.5(4) ductility limit with the δ used.
    - If x/d > limit, or the root is negative: `ok: false`, reason `'Compression reinforcement would be needed — increase the slab thickness.'`
    - MEd ≤ 0 → AsReq = 0.
  - `slabSteelLimits(a: { b: number; d: number; h: number; fctm: number; fyk: number }): Calc<{ AsMin: number; AsMax: number }>`: A_s,min = max(0.26 f_ctm/f_yk·b·d, 0.0013·b·d); A_s,max = 0.04·b·h.
  - `slabMaxSpacing(h: number, role: 'main' | 'secondary', p): Calc<number>`: min of the general and peak-moment limits, because a uniform layout must satisfy both zones. The step note says so.
  - `barArea(dia: number): number`; `DIAMETERS = [8, 10, 12, 16, 20, 25, 32]`
  - `spacingFor(AsReq: number, dia: number, smax: number, minClear: number): number | null`: largest multiple of 25 that is ≥ max(75, dia + minClear), ≤ min(smax, 300), and gives ≥ AsReq per metre. null if none.
  - `minClearSpacing(dia: number, aggregate: number, p): number`: max(k1·dia, aggregate + k2, 20).

- [ ] **Step 1:** Verify and record entries `EC2-3.1.7`, `EC2-6.1`, `EC2-5.10a`, `EC2-9.2.1.1`, `EC2-9.3.1.1`, `EC2-8.2`.
- [ ] **Step 2: Failing tests** (b = 1000, d = 150, C30/37, f_yd = 434.7826):

```ts
const r = designFlexure({ MEd: 30e6, b: 1000, d: 150, fcd: 17.0, fyd: 434.7826, c, delta: 1 }, sl).value;
expectRel(r.a, 12.26624); expectRel(r.x, 15.33280); expectRel(r.z, 143.86688); expectRel(r.AsReq, 479.6100); expect(r.xdLimit).toBeCloseTo(0.6, 10);
expectRel(designFlexure({ MEd: 30e6, b: 1000, d: 150, fcd: 20.0, fyd: 434.7826, c, delta: 1 }, rec).value.AsReq, 476.4496);
expect(designFlexure({ ..., delta: 1 }, rec).value.xdLimit).toBeCloseTo(0.448, 10);
expect(designFlexure({ ..., delta: 0.8 }, sl).value.xdLimit).toBeCloseTo(0.4, 10);
expect(designFlexure({ MEd: 200e6, b: 1000, d: 150, fcd: 17.0, fyd: 434.7826, c, delta: 1 }, sl).value.ok).toBe(false);
expectRel(slabSteelLimits({ b: 1000, d: 150, h: 175, fctm: 2.896468, fyk: 500 }).value.AsMin, 225.9245);
expect(slabMaxSpacing(175, 'main', sl).value).toBe(250); expect(slabMaxSpacing(175, 'secondary', sl).value).toBe(300);
expect(slabMaxSpacing(175, 'secondary', rec).value).toBe(400);
expect(spacingFor(479.61, 10, 250, 25)).toBe(150); expect(spacingFor(479.61, 16, 250, 25)).toBe(250);
expect(spacingFor(5000, 8, 250, 25)).toBeNull();
```

- [ ] **Steps 3–5:** FAIL → implement → PASS. **Step 6: Commit:** `feat(ec2): flexure, slab reinforcement limits and bar spacing`

### Task 11: Shear without shear reinforcement

**Files:**
- Create: `ec2-app/src/engine/design/shear.ts`; test `shear.test.ts`

**Verify first:** EC2 p87–88 (6.2.2(1), Expressions 6.2a, 6.2b, 6.3N; ρ_l ≤ 0.02; k ≤ 2.0); p161–162 (9.3.2(1)).

**Interfaces:**
- Produces: `shearNoLinks(a: { VEd: number; bw: number; d: number; AsL: number; fck: number; gammaC: number }, p): Calc<{ k: number; rhoL: number; vmin: number; VRdc: number; ok: boolean }>`
  - When not ok, the last step is a `fail` step noting that slab shear reinforcement needs h ≥ 200 mm (9.3.2(1)) and recommending a thicker slab.

- [ ] **Step 1:** Verify and record entries `EC2-6.2a`, `EC2-6.2b`, `EC2-6.3N`.
- [ ] **Step 2: Failing tests:**
  - d = 150, A_sl = 502.65, C30/37, γ_c 1.5: k = 2.0 (raw 2.1547 capped, with the cap shown in the step), ρ_l = 0.0033510, VRd,c = 81 332.65 N (v_min governs, shown)
  - A_sl = 1340.4: VRd,c = 107 743.39 N
  - VEd = 90 000 with A_sl 502.65: `ok: false`, last step status `fail`
- [ ] **Steps 3–5:** FAIL → implement → PASS. **Step 6: Commit:** `feat(ec2): shear resistance without shear reinforcement`

### Task 12: Deflection by span/effective depth

**Files:**
- Create: `ec2-app/src/engine/design/deflection.ts`; test `deflection.test.ts`

**Verify first:** EC2 p129–130 (7.4.2(2), Expressions 7.16a, 7.16b, 7.17, the 7/l_eff and 8.5/l_eff rules, Table 7.4N); Sri Lanka Table NA.3 note 5.

**Interfaces:**
- Produces: `spanDepthCheck(a: { system: SpanDepthSystem; leff: number; d: number; fck: number; rhoReq: number; rhoCompReq?: number; AsReq: number; AsProv: number; fyk: number; brittlePartitions: boolean }, p): Calc<{ K: number; rho0: number; basic: number; expression: '7.16a' | '7.16b'; f310: number; fSpan: number; allowable: number; actual: number; ok: boolean }>`
  - f310 = 500/(f_yk A_s,req/A_s,prov), capped by `asProvRatioCap` when it is not null
  - fSpan = 7000/leff (leff in mm) when leff > 7000 and brittlePartitions and the system ≠ flat-slab; 8500/leff for flat-slab when leff > 8500; else 1

- [ ] **Step 1:** Verify and record entries `EC2-7.16a`, `EC2-7.16b`, `EC2-7.17`, `EC2-T7.4N`, `NA-SL-T-NA.3`.
- [ ] **Step 2: Failing tests:**
  - ρ = 479.6/150000, K = 1.0 (simply-supported), f_ck 30: basic = 35.6278 (7.16a)
  - ρ = 0.008, end-span (K 1.3): basic = 21.6125 (7.16b)
  - A_s,prov/A_s,req = 2.0, f_yk 500: Sri Lanka f310 = 1.5, recommended f310 = 2.0
  - leff 7500, brittle partitions: fSpan = 0.93333; leff 7500 without partitions: fSpan = 1
- [ ] **Steps 3–5:** FAIL → implement → PASS. **Step 6: Commit:** `feat(ec2): span/effective-depth deflection check`

### Task 13: Creep, cracked-section stress and crack control

**Files:**
- Create: `ec2-app/src/engine/design/creep.ts`, `cracking.ts`; test `cracking.test.ts`

**Verify first:**
- EC2 p204–206 (Annex B.1, Expressions B.1–B.8; take B.9 with α = 0 for class N cement)
- EC2 p131–132 (7.4.3(5), Expression 7.20)
- EC2 p122–123 (7.3.2, Expressions 7.1, 7.2; k and k_c)
- EC2 p124–125 (7.3.3(1)–(2), Tables 7.2N, 7.3N, Expression 7.6N)
- EC2 p121 (Table 7.1N); Sri Lanka Table NA.2

**Interfaces:**
- Produces:
  - `creepCoefficient(a: { fcm: number; h0: number; RH: number; t0: number }): Calc<{ phiRH: number; betaFcm: number; betaT0: number; phi: number }>`. The value is at t = ∞ (β_c = 1). For slabs h0 = h, stated as an assumption (both faces drying).
  - `crackedSteelStress(a: { M: number; As: number; b: number; d: number; Ecm: number; phi: number }): Calc<{ alphaE: number; x: number; sigmaS: number }>`. Use E_c,eff = E_cm/(1 + φ) and the singly reinforced cracked section.
  - `crackControl(a: { h: number; d: number; b: number; fctm: number; fyk: number; sigmaS: number; barDia: number; spacing: number; AsProv: number; exposure: Exposure }, p): Calc<{ exempt: boolean; AsMin: number; wmax: number; maxDia: number; maxSpacing: number; ok: boolean }>`
    - h ≤ 200 → `exempt` (7.3.3(1)) and `ok`
    - otherwise: A_s,min = k_c·k·f_ct,eff·A_ct/f_yk with k_c 0.4, k interpolated between 1.0 at h ≤ 300 and 0.65 at h ≥ 800, A_ct = b·h/2
    - Tables 7.2N and 7.3N are linearly interpolated in σ_s (stated in a note); w_max outside the table columns uses the nearest column
    - φ_s from 7.6N with k_c = 0.4 and h_cr = 0.5h
    - ok = A_s,prov ≥ A_s,min AND (barDia ≤ maxDia OR spacing ≤ maxSpacing)

- [ ] **Step 1:** Verify and record entries `EC2-B.1..B.8`, `EC2-7.20`, `EC2-7.1`, `EC2-T7.2N`, `EC2-T7.3N`, `EC2-7.6N`.
- [ ] **Step 2: Failing tests:**
  - creep C30/37 (f_cm 38), h0 250, RH 50, t0 28: φ_RH 1.720764, β(f_cm) 2.725320, β(t0) 0.488450, φ 2.290648
  - creep C25/30 (f_cm 33 ≤ 35 branch), h0 200, RH 80: φ 1.917004
  - σ_s: M = 20e6, A_s 785.4, d 215, E_cm 32836.57, φ 2.0: α_e 18.27231, x 65.5045, σ_s 131.8288
  - crack control h 250, C30: A_s,min = 289.6468; Sri Lanka w_max(XC1) = 0.3
  - Table 7.2N at σ_s 220 and w_k 0.3: φ* = 20.5; Table 7.3N at 220 and 0.3: 225
  - h 175 → `exempt: true`
- [ ] **Steps 3–5:** FAIL → implement → PASS. **Step 6: Commit:** `feat(ec2): creep, cracked section stress and crack control`

### Task 14: Anchorage, laps and slab detailing

**Files:**
- Create: `ec2-app/src/engine/design/anchorage.ts`, `detailing.ts`; test `detailing.test.ts`

**Verify first:**
- EC2 p135–138 (8.4.2 with Expression 8.2 and Figure 8.2 bond conditions; 8.4.3 with Expression 8.3; 8.4.4 with Expressions 8.4 and 8.6; Table 8.2)
- EC2 p141 (8.7.3, Expressions 8.10, 8.11, Table 8.3 α6)
- EC2 p155–156 (9.2.1.3(2), a_l = d for members without shear reinforcement)
- EC2 p161 (9.3.1.2, 9.3.1.3, 9.3.1.4)

**Interfaces:**
- Produces:
  - `anchorage(a: { dia: number; fctd: number; sigmaSd: number; goodBond: boolean }): Calc<{ fbd: number; lbRqd: number; lbMin: number; lbd: number }>`
    - η1 = 1.0 good, 0.7 poor; η2 = 1.0 for dia ≤ 32
    - α1–α5 = 1.0 (conservative simplification, stated)
    - l_b,min = max(0.3·l_b,rqd, 10φ, 100)
  - `lapLength(a: { dia: number; lbRqd: number; alpha6: number }): Calc<{ l0: number; l0min: number }>`: l_0,min = max(0.3·α6·l_b,rqd, 15φ, 200)
  - `goodBondTop(h: number): boolean`: true when h ≤ 250 (Figure 8.2)
  - `topBarExtension(a: { supportX: number; supportWidth: number; envelopeX: number[]; Mmin: number[]; d: number; lbd: number; side: 'left' | 'right' }): Calc<number>`. The length from the support face is the distance to the furthest hogging zero-crossing on that side, + a_l (= d) + l_bd, rounded up to 25 mm.
  - `partialFixityTop(a: { MspanMax: number; adjacentSpan: number; atEnd: boolean }): Calc<{ M: number; length: number }>`: 0.15 at end supports / 0.25 otherwise × M_span,max, over 0.2 × the adjacent span (9.3.1.2(2))
  - `secondarySteel(AsMain: number): Calc<number>`: 0.2·A_s,main (9.3.1.1(2))

- [ ] **Step 1:** Verify and record entries `EC2-8.2`, `EC2-8.3`, `EC2-8.4`, `EC2-8.6`, `EC2-8.10`, `EC2-8.11`, `EC2-9.2.1.3`, `EC2-9.3.1.2`.
- [ ] **Step 2: Failing tests:**
  - φ10, f_ctd 1.351685, σ_sd 434.7826, good bond: f_bd 3.041292, l_b,rqd 357.3996, l_b,min 107.2199, l_bd 357.3996
  - lap α6 1.5: l_0 536.0995, l_0,min 200
  - two equal spans of 5000 all loaded with w = 10 (from `analyseBeam`), support width 200, d 150, l_bd 357.40, left side of the middle support: extension 1675 (zero-crossing 1250 from the centreline → 1150 from the face, + 150 + 357.40 = 1657.4 → 1675)
  - partial fixity at an end support, M_span 21.59e6, span 3975: M 3.2385e6, length 795
- [ ] **Steps 3–5:** FAIL → implement → PASS. **Step 6: Commit:** `feat(ec2): anchorage, laps and slab detailing rules`

### Task 15: One-way slab design (single, continuous, cantilever)

**Files:**
- Create: `ec2-app/src/engine/slab/types.ts`, `oneWay.ts`, `examples.ts`; test `oneWay.test.ts`

**Verify first:** EC2 p60 (5.3.2.2(1), Figure 5.4: l_eff = l_n + a1 + a2, a_i = min(h/2, t/2); cantilever l_eff = l_n + a).

**Interfaces:**
- Consumes: everything from Tasks 2–14
- Produces:

```ts
interface OneWaySlabInput {
  na: NaId; kind: 'single' | 'continuous' | 'cantilever';
  h: number; clearSpans: number[]; supportWidths: number[]; ends: { left: EndSupport; right: EndSupport };
  endFixityNotModelled: boolean; slabWidth: number;
  concrete: ConcreteClass; fyk: number; exposure: Exposure; workingLife: 50 | 100; qualityControl: boolean;
  fireCover?: number; aggregate: number;
  loads: { superimposedG: number; category: ImposedCategory; qk: number; partitions: 0 | 0.5 | 0.8 | 1.2; wk: number | null };
  expression: '6.10' | '6.10ab'; slOption?: SlOption; delta?: number; brittlePartitions: boolean; creep: { RH: number; t0: number };
  bars: { mode: 'auto' } | { mode: 'manual'; dia: number; spacing: number; topDia: number; topSpacing: number };
}
type PanelEdge = 'simple' | 'continuous' | 'free';
interface TwoWaySlabInput extends Omit<OneWaySlabInput, 'kind' | 'clearSpans' | 'supportWidths' | 'ends' | 'endFixityNotModelled' | 'slabWidth' | 'slOption' | 'delta'> {
  lxClear: number; lyClear: number; supportWidth: number; edges: Record<'left' | 'right' | 'bottom' | 'top', PanelEdge>;
}
interface SectionDesign { name: string; face: 'bottom' | 'top'; MEd: number; d: number; dia: number; spacing: number; AsReq: number; AsProv: number; secondary: { dia: number; spacing: number; AsProv: number } }
interface SlabResult {
  kind: 'one-way' | 'two-way'; input: OneWaySlabInput | TwoWaySlabInput; profileLabel: string;
  status: 'pass' | 'fail'; message?: string; groups: StepGroup[]; checks: Check[];
  sections: SectionDesign[]; envelope?: Envelope; plate?: PlateResult;
  layout: { spans: number[]; supportWidths: number[]; h: number; cnom: number; bottom: { dia: number; spacing: number }; top: { atSupport: number; dia: number; spacing: number; lengthLeft: number; lengthRight: number }[] };
  docs: DocId[]; warnings: string[];
}
designOneWaySlab(input: OneWaySlabInput): SlabResult   // never throws: input errors → status 'fail' + message
EXAMPLES: { singleSpan: OneWaySlabInput; continuous: OneWaySlabInput; cantilever: OneWaySlabInput; canopy: OneWaySlabInput }
```

**Group order and ids:**
1. `materials`
2. `cover`
3. `actions`
4. `analysis` (method, effective spans, arrangements and which are used, governing moments and shears)
5. `bending-<section>`
6. `limits`
7. `shear`
8. `deflection`
9. `cracking`
10. `detailing`

**Design rules:**
- **Input limits:**
  - 1–6 spans for `continuous`;
  - `cantilever` is one span with ends `fixed`/`free`;
  - a `continuous` slab may also have a `free` end, giving an overhang.
  - Out-of-range input → `status 'fail'` with a message naming the field.
- **Structural class:** the Table 4.3N "slab geometry" reduction always applies to slabs (stated).
- **Pattern loading:** run `envelope` once over all ULS cases from `ulsCases`. Imposed-leading cases are `patterned: true`; wind-leading and uplift cases are `patterned: false` (stated in a step).
- **Shear:** V_Ed at the support face governs the check. An extra `info` step shows V_Ed at distance d from the face as the optional 6.2.1(8) refinement; it is not used in the check.
- **Detailing group:** the 9.3.1.2(1) rule "all bottom bars continue to the supports" (the tool does not curtail bottom bars; stated); l_bd of bottom bars at end supports; the lap length; top-bar extensions each side of every continuous support (`topBarExtension`); partial-fixity top steel where it applies; secondary steel (`secondarySteel`) with its bar and spacing.
- **Support moments** at the centreline (noted as conservative).
- **Self-weight** = 25·h.
- **Auto bars:** for each diameter in [8, 10, 12, 16, 20], recompute c_nom, d and A_s,req, take `spacingFor` the governing As (max of A_s,req and A_s,min), then step the spacing down by 25 until deflection also passes. Pick the minimum A_s,prov; on a tie, the larger spacing. No candidate → `status 'fail'`, message `'No bar arrangement up to H20 satisfies all checks — increase the slab thickness.'`
- **Top steel:** designed at each continuous/fixed support from the hogging envelope (δ from `arrangements`). Uplift that makes the cantilever moment positive designs bottom steel. When `endFixityNotModelled`, `partialFixityTop` applies at pin ends.
- **Loads:** `wk` follows Task 6. A combination with net upward wd adds a step titled "Load reversal under wind uplift" with status `warn`.

`EXAMPLES.singleSpan` is the regression input below. "Reset to example" uses it.

- [ ] **Step 1:** Verify and record entry `EC2-5.3.2.2`.
- [ ] **Step 2: Failing regression tests** (hand-checked independently during planning):
  - **singleSpan (Sri Lanka):**
    - Input: h 175, clear span 3800, supports 200/200 pin-pin, C30/37, f_yk 500, XC1, 50 years, slab geometry, superimposed G 1.5, category A (q_k 2.0), no wind, 6.10, auto bars
    - Expect: G_k 5.875, w_Ed 10.93125, l_eff 3975, M_Ed 21.5901 kNm/m, V_Ed 20.7694 kN/m
    - Chosen bars: H10 @ 225 (A_s,prov 349.066), c_nom 20, d 150, A_s,req 340.958, A_s,min 225.925
    - VRd,c 81.333 kN/m; l/d basic 60.131, allowable 61.561, actual 26.5; cracking exempt; status `pass`
  - **Same input with `na: 'recommended'`:** A_s,req 339.395, H10 @ 225, l/d allowable 62.295.
  - **continuous**, 3 equal clear spans 3800 with supports 200 (l_eff 3975), Sri Lanka `slOption: 'b'`: support B −17.2721 kNm/m (case `all`); span-1 sagging 14.7819 (`alt-odd`).
  - **Same with `slOption` omitted and slabWidth 10000:** option (c) used; support B −13.8176; span-1 15.2340; the support x/d limit is 0.4.
  - **cantilever:** clear 1500, support 200, h 200, G 1.0, A: w_Ed 11.1, l_eff 1600, M_Ed −14.208 kNm/m (top steel), V_Ed 16.65.
  - **canopy:**
    - Input: cantilever, h 150, clear 1200, support 200, G 0, category H, w_k −3.0
    - Expect: case `W-uplift` w_d −0.75; bottom section designed for +0.6096 kNm/m (A_s ≥ A_s,min); top section for −4.6026 kNm/m; a `warn` step "Load reversal under wind uplift"
  - **failing:** h 100, single clear span 6000 → `status: 'fail'` with the no-arrangement message, completing in < 200 ms.
  - **input error:** `fyk: 550` with Sri Lanka → `status: 'fail'`, message contains `exceeds the National Annex limit of 500 MPa`.
  - **For every example:** `JSON.stringify(result)` contains no `NaN` or `Infinity`; every step has ≥ 1 ref, except steps with status `info` that only describe the method.
- [ ] **Steps 3–5:** FAIL → implement → PASS. **Step 6: Commit:** `feat(ec2): one-way slab design orchestrator`

### Task 16: Two-way slab design

**Files:**
- Create: `ec2-app/src/engine/slab/twoWay.ts`; test `twoWay.test.ts`

**Interfaces:**
- Consumes: `TwoWaySlabInput`, `PanelEdge`, `SlabResult` (Task 15 `slab/types.ts`), `analysePlate`
- Produces:
  - `designTwoWaySlab(input: TwoWaySlabInput): SlabResult`. lx ≤ ly is enforced: inputs are swapped if needed, with a note. A `continuous` edge maps to `fixed` in the plate model, stated as the single-panel idealisation.
  - `suggestSpanType(lx: number, ly: number): { type: 'one-way' | 'two-way'; reason: string }` (ly/lx > 2 → one-way)

**Rules:**
- **Plate inputs:** l_eff in both directions (Task 15 rule); ν = 0.2; D = E_cm·h³/(12(1 − ν²)); load = governing ULS w_d (and the uplift case if any).
- **Effective depths:** d_x (short span, outer layer) = h − c_nom − φ_x/2; d_y = d_x − φ_x/2 − φ_y/2.
- **Design sections:** short-span mid, long-span mid, and each continuous edge (top).
- **Corners:** for corners between two non-free edges, top-and-bottom corner reinforcement is designed for |m_xy,corner| over 0.2·l_x. This cites 9.3.1.3 with a note that the quantity comes from the elastic plate analysis.
- **Deflection system on the short span:**
  - both long edges continuous → `interior-span`
  - one long edge continuous → `end-span`
  - otherwise `simply-supported`
  - any free edge → `simply-supported` plus warning "Table 7.4N is not intended for panels with a free edge; check deflection by calculation."
- **Free edges** add a 9.3.1.4 detailing step.

- [ ] **Step 1: Failing tests:**
  - SS panel: clear 3800 × 5800, supports 200, h 200 (l_eff 4000 × 6000), G 1.5, A, Sri Lanka, 6.10 → w_Ed 11.775; m_x,span = 0.07836·11.775·16 = 14.763 kNm/m (±2 %); m_y,span = 8.020 kNm/m (±2 %)
  - d_y = d_x − φ_x/2 − φ_y/2
  - `suggestSpanType(3000, 6600).type === 'one-way'`, with a reason mentioning `6600/3000 = 2.20 > 2`
  - panel with one free edge → the warning is present
  - JSON has no NaN
- [ ] **Steps 2–4:** FAIL → implement → PASS. **Step 5: Commit:** `feat(ec2): two-way slab design with plate analysis`

### Task 17: Equation rendering, calc sheet, summary and references

**Files:**
- Create: `ec2-app/src/render/tex.ts`, `ec2-app/src/ui/CalcSheet.tsx`, `ResultsSummary.tsx`, `References.tsx`, `ec2-app/src/ui/format.ts`; test `ec2-app/src/ui/calcSheet.test.tsx`

**Interfaces:**
- Produces:
  - `texToSvg(tex: string, display: boolean): string`: mathjax-full TeX input, SVG output, liteAdaptor, `fontCache: 'none'` so every SVG is self-contained (for the PDF). Memoised.
  - `<CalcSheet groups={StepGroup[]} />`: collapsible groups. Each step shows:
    - title;
    - ref line (`refText`, joined with " · ");
    - an NDP badge "NDP — <source>: <symbol> = <value>";
    - symbolic, then substituted equation (display math);
    - result line `symbol = value unit`;
    - status pill (✓ / ✗ / ! / i);
    - note in grey.
  - `<ResultsSummary checks={Check[]} status message />`: one row per check: title, demand, capacity, utilisation bar (green ≤ 1, red > 1), pass/fail.
  - `<References docs={DocId[]} />`: `DOCS[d].full` list.

- [ ] **Step 1: Failing tests:**
  - `texToSvg('A_{s,req}=340.96', false)` starts with `<svg`, contains `<path`, contains no `<use`
  - rendering `CalcSheet` with the singleSpan result shows the texts `EN 1992-1-1 §6.2.2(1), Eq. (6.2.a)` and `340.96`, and at least one badge whose text starts with `NDP — NA to SLS EN 1992-1-1`
  - `ResultsSummary` shows one row per check, and the shear row shows `25.5 %`
- [ ] **Steps 2–4:** FAIL → implement → PASS. **Step 5: Commit:** `feat(ec2): calc sheet, summary and references UI`

### Task 18: Workspace inputs, member selector and persistence

**Files:**
- Create: `ec2-app/src/ui/MemberSelector.tsx`, `slab/SlabWorkspace.tsx`, `slab/SlabInputs.tsx`, `ec2-app/src/state/persist.ts`; tests `persist.test.ts`, `workspace.test.tsx`
- Modify: `ec2-app/src/ui/App.tsx`. It composes, top to bottom:
  1. `MemberSelector`;
  2. `SlabWorkspace`: inputs on the left, and on the right a `<div data-slot="visuals">` placeholder that Task 19 fills;
  3. `ResultsSummary` with a `<div data-slot="pdf">` placeholder that Task 21 fills;
  4. `CalcSheet`;
  5. `References`.

**Interfaces:**
- Produces:
  - `SAVE_VERSION = 1`
  - `loadInputs<T>(key: string, fallback: T): T` (try/catch; corrupt JSON → fallback)
  - `saveInputs(key, data): boolean`
  - `exportInputs(data): Blob` (`{ app: 'ec2-design-studio', version: 1, member: 'slab', data }`)
  - `importInputs(file: File): Promise<{ ok: true; data } | { ok: false; message: string }>`

**Workspace rules:**
- **Member tiles:** Slab, Beam, Column, Footing, Wall, Pile cap, Stair, Corbel. Only Slab is active; the others are disabled with a "Coming soon" label.
- **National Annex select** from `listProfiles()` (UK disabled).
- **Slab type:** one-way single / continuous / cantilever / two-way. The two-way form shows the `suggestSpanType` hint.
- **Inputs** grouped as General, Geometry, Materials & durability, Loads (wind optional checkbox → numeric field), Reinforcement (auto/manual), Serviceability (brittle partitions, RH, t0).
- **Recalculation:** on change, debounced 150 ms; the engine result is held in state.
- **Engine `status: 'fail'`:** a red banner with the message, while the inputs stay editable.
- **Buttons:** Export inputs, Import inputs, Reset to example.
- **Layout:** two columns ≥ 1024 px (inputs left, visuals right), stacked below.

- [ ] **Step 1: Failing tests:**
  - `loadInputs` returns the fallback when `localStorage.getItem` throws, and when the stored text is `'{bad'`
  - `importInputs` of `{ app: 'ec2-design-studio', version: 2, … }` → `{ ok: false, message: 'This file was saved by a different version of the tool (2); expected 1.' }`
  - workspace: change thickness 175 → 200 and wait 200 ms → the summary flexure row updates. Choosing "United Kingdom" is impossible (option disabled).
- [ ] **Steps 2–4:** FAIL → implement → PASS. **Step 5: Commit:** `feat(ec2): slab workspace inputs and persistence`

### Task 19: 2D drawings — sections, diagrams, utilisation

**Files:**
- Create: `ec2-app/src/render/svg/section.ts`, `diagrams.ts`, `utilisation.ts`; `ec2-app/src/ui/VisualTabs.tsx` (tabs 3D | Section | Diagrams; the 3D tab shows "3D view loads here" until Task 20); test `svg.test.ts`
- Modify: `ec2-app/src/ui/slab/SlabWorkspace.tsx`. Replace the `visuals` placeholder with `<VisualTabs result />`, and add the utilisation chart under `ResultsSummary`.

**Interfaces:**
- Produces:
  - `sectionSvg(s: SectionDesign, h: number, cnom: number): string`: a 1000 mm strip at a fixed scale. Main bars are circles at their spacing, distribution bars are shown as a line, with dimension lines for h, d and c_nom. Label `H10 @ 225 B1` (B1/T1 by face).
  - `diagramSvg(env, kind: 'M' | 'V', opts: { width: number; height: number }): string`: one thin grey polyline per case plus two envelope polylines (`#111111` and `#22c55e`), supports as triangles, labels at the governing values formatted `fmt(v/1e6, 2)` with the kNm/m unit.
  - `utilisationSvg(checks: Check[]): string`

- [ ] **Step 1: Failing tests:**
  - singleSpan mid-span section: `(svg.match(/<circle/g) ?? []).length === Math.floor(1000 / 225) + 1` (= 5); contains `H10 @ 225`
  - continuous moment diagram: polylines = cases + 2; contains `−17.27`
  - all outputs are valid XML (parse with `DOMParser` in jsdom without a `parsererror`)
- [ ] **Steps 2–4:** FAIL → implement → PASS. **Step 5: Commit:** `feat(ec2): section and force diagrams`

### Task 20: 3D view

**Files:**
- Create: `ec2-app/src/three/slabScene.ts`, `ec2-app/src/ui/Viewer3D.tsx`; test `slabScene.test.ts`
- Modify: `ec2-app/src/ui/VisualTabs.tsx` (the 3D tab renders `Viewer3D`)

**Interfaces:**
- Produces:
  - `buildSlabScene(r: SlabResult, opts: { showLoads: boolean }): import('three').Group`
    - slab as a translucent box (`#d1d5db`, opacity 0.35)
    - supports as grey boxes
    - reinforcement as `InstancedMesh` cylinders: bottom main `#111111`, distribution `#6b7280`, top bars `#22c55e`
    - load arrows (G, Q, W) when `showLoads`
    - display width = min(slabWidth, 3000) mm for one-way slabs; the full panel for two-way
  - `<Viewer3D result />`
    - lazy `import('three')` and `three/examples/jsm/controls/OrbitControls.js`
    - orbit / zoom / "Reset view" / "Show loads" toggle
    - `snapshot(): string` (PNG data URL) exposed by ref for the PDF
    - loads only when the 3D tab is opened
    - on screens < 768 px wide, shows a "Load 3D view" button first

- [ ] **Step 1: Failing test:** for the singleSpan result, `buildSlabScene` → main bar instance count = floor(3000/225) + 1 = 14; top-bar count 0 (single span, no partial fixity); group bounding box length ≈ l_eff + support widths (±1 mm).
- [ ] **Steps 2–4:** FAIL → implement → PASS. **Step 5:** In the browser, open the 3D tab for each example. Orbit works, bars are visible, and there are no console errors. **Step 6: Commit:** `feat(ec2): 3D slab and reinforcement view`

### Task 21: PDF calc sheet

**Files:**
- Create: `ec2-app/src/pdf/calcSheet.ts`, `ec2-app/src/ui/PdfButton.tsx`; test `calcSheet.pdf.test.ts`
- Modify: `ec2-app/src/ui/App.tsx`. Replace the `pdf` placeholder with `<PdfButton />`. It gets the 3D snapshot through the `Viewer3D` ref when the 3D tab has been opened; otherwise the PDF omits the image and says so.

**Interfaces:**
- Produces:
  - `buildDocDefinition(r: SlabResult, meta: { student?: string; project?: string; date: string }, assets: { logoSvg: string; snapshotPng?: string; tex: (s: string, display: boolean) => string }): TDocumentDefinitions`
    - A4, margins 40
    - header: logo (`ks-logo-green-black.svg`, height 22) + "EC2 RC Design Studio — Slab design"
    - footer: `Page n of N` + disclaimer
    - cover block: project, student, date, National Annex label + EN 1990 label
    - inputs table; results summary table; then each StepGroup with equations as `svg` nodes; diagrams and section SVGs; 3D snapshot image; references with full editions
  - `downloadPdf(r, meta, assets): Promise<void>`: lazy-loads `pdfmake/build/pdfmake` + `vfs_fonts` (Roboto) and downloads `EC2-Slab-<project slug or 'design'>-<YYYY-MM-DD>.pdf`
  - `<PdfButton />` with a loading state and inputs for project and student

- [ ] **Step 1: Failing tests** on the docDefinition for singleSpan:
  - the header text includes `EC2 RC Design Studio`
  - the footer for page 1 of 3 returns text containing `Page 1 of 3`
  - every group title appears in content order
  - each step's `refText` appears
  - the references include all used `DOCS[...].full`
  - the disclaimer string appears verbatim
  - every `svg` node string contains no `<use`
- [ ] **Steps 2–4:** FAIL → implement → PASS. **Step 5:** In the browser, download the singleSpan PDF and open it. Equations stay sharp at 400 % zoom, values match the screen, and the logo is not stretched. **Step 6: Commit:** `feat(ec2): client-side PDF calc sheet`

### Task 22: Host page, Tools card, sitemap and release check

**Files:**
- Modify: `ec2-rc-design-guide.html`
- Modify: `tools.html` (master card → "EC2 RC Design Studio", CTA "Open EC2 Design Studio →", the description of the slab module)
- Modify: `sitemap.xml` (lastmod for the page)
- Modify: `style.css` only if needed (then bump `?v=` on every page)

**Host page `<head>`:**
- title `EC2 RC Design Studio — Eurocode 2 Slab Design | Kasun Samarasinghe`
- description "Design reinforced concrete slabs to Eurocode 2 step by step — load combinations, analysis, bending, shear, deflection and cracking with clause references, 3D views and a PDF calc sheet."
- canonical unchanged
- og/twitter tags using `images/logo/ks-og.png`
- favicon set as on other pages

**Host page body:**
- navbar with both logos
- breadcrumb Home / Tools / EC2 Design Studio
- short hero (h1 "EC2 RC Design Studio", standards badges: EN 1992-1-1:2004, EN 1990:2002+A1:2005, EN 1991-1-1:2002, Sri Lanka NA)
- `#ec2-app` with `<noscript>` text "This tool needs JavaScript."
- disclaimer paragraph
- footer and mobile dock copied from `tools.html`
- `main.js`

- [ ] **Step 1:** Run `npm test` and `npm run typecheck` in `ec2-app` → all PASS. Run `npm run build` → assets are injected.
- [ ] **Step 2:** Browser check at 1280 px and 375 px (`/ec2-rc-design-guide.html`):
  - each example loads and computes;
  - the NA switch changes values;
  - the UK option is disabled;
  - the calc sheet expands;
  - the PDF downloads;
  - the navbar logo swaps on scroll;
  - no horizontal scroll at 375 px;
  - the console has no errors.
- [ ] **Step 3:** Run `grep -rn "katex" ec2-rc-design-guide.html`. It must return nothing.
- [ ] **Step 4: Commit:** `feat(ec2): publish EC2 Design Studio page and update tools listing`

### Task 23 (blocked until the owner uploads BS 8110-1:1997 Tables 3.13 and 3.14): BS 8110 coefficient cross-check

**Files:**
- Create: `ec2-app/src/engine/analysis/bs8110.ts`; test `bs8110.test.ts`
- Modify: `twoWay.ts` (add the cross-check group)

**Interfaces:**
- Produces: `bs8110Coefficients(a: { lx: number; ly: number; edges; cornersRestrained: boolean }): Calc<{ msx: number; msy: number; mxSupport?: number; mySupport?: number; table: '3.13' | '3.14'; case?: number }>`
  - Linear interpolation in l_y/l_x is stated in a note.
  - The two-way group `cross-check` shows the plate result vs BS 8110 and the % difference.
  - Every step is status `info` with the ref `BS8110-1`; it never feeds a `Check`.

- [ ] **Step 1:** Transcribe the uploaded tables into `../standards/BS8110-1-1997-tables-3.13-3.14.md` (from the page images), with VERIFIED entries.
- [ ] **Step 2:** Failing tests use three table cells read from the image (e.g. interior panel, l_y/l_x = 1.0 and 1.5).
- [ ] **Steps 3–5:** FAIL → implement → PASS. **Step 6: Commit:** `feat(ec2): BS 8110 coefficient cross-check for two-way slabs`
