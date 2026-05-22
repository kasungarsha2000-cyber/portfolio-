import React, { useState, useMemo } from 'react';
import { InlineMath, BlockMath } from '@/components/ui/Math';
import { useSteelStore } from '@/store/steelStore';
import { ALL_SECTIONS, SECTIONS_BY_TYPE, SECTION_TYPE_LABELS, type SectionType } from '@/data/steelSections';
import { calculateCompressionResistance } from '@/utils/compressionEngine';
import type { CompressionDesignInputs } from '@/utils/compressionEngine';
import { useResultsStore } from '@/store/resultsStore';
import ValidatedInput from '@/components/ui/ValidatedInput';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { ArrowDownToLine, CheckCircle2, AlertTriangle, Save, ChevronDown, ChevronRight, Layers, Calculator, RefreshCw } from 'lucide-react';
import MemberVisualizer from '@/components/diagrams/MemberVisualizer';
import ReportButton from '@/components/ui/ReportButton';
import { printCompressionReport } from '@/utils/reportPrinter';
import { ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ZAxis, Line } from 'recharts';
import { IMPERFECTION_FACTORS } from '@/utils/bucklingUtils';

// ─── Step wrapper ────────────────────────────────────────────────────────────
interface StepProps { num: number; title: string; clause: string; status?: 'pass'|'fail'; children: React.ReactNode; defaultOpen?: boolean; }
function Step({ num, title, clause, status, children, defaultOpen = true }: StepProps) {
  const [open, setOpen] = useState(defaultOpen);
  const { setActiveClause } = useSteelStore();
  return (
    <div className={cn("rounded-lg border overflow-hidden", status === 'fail' ? "border-red-700/50" : status === 'pass' ? "border-green-700/50" : "border-border")}>
      <button onClick={() => setOpen(!open)} className={cn("w-full flex items-center gap-3 px-4 py-3 text-left transition-colors",
        status === 'fail' ? "bg-red-900/20 hover:bg-red-900/30" : status === 'pass' ? "bg-green-900/20 hover:bg-green-900/30" : "bg-surface hover:bg-surface/80")}>
        <span className="w-6 h-6 rounded bg-surface text-text text-[10px] font-black flex items-center justify-center shrink-0 border border-border">{num}</span>
        <span className="font-bold text-sm text-text flex-1">{title}</span>
        <span onClick={(e) => { e.stopPropagation(); setActiveClause(clause); }}
          className="text-[9px] font-bold text-muted hover:text-white bg-surface/60 hover:bg-surface4 px-2 py-0.5 rounded border border-border cursor-pointer transition-all duration-200"
          title="Click to view Eurocode reference detail">{clause}</span>
        {status === 'pass' && <CheckCircle2 size={15} className="text-success shrink-0" />}
        {status === 'fail' && <AlertTriangle size={15} className="text-danger shrink-0" />}
        {open ? <ChevronDown size={13} className="text-muted shrink-0" /> : <ChevronRight size={13} className="text-muted shrink-0" />}
      </button>
      {open && <div className="px-4 py-4 bg-surface2 space-y-3">{children}</div>}
    </div>
  );
}

// ─── Calc row ────────────────────────────────────────────────────────────────
interface RowProps { formula?: string; sub?: string; result: string; unit?: string; note?: string; isKey?: boolean; }
function Row({ formula, sub, result, unit, note, isKey }: RowProps) {
  return (
    <div className={cn("py-2.5 border-b border-border last:border-0", isKey && "bg-accent/10 -mx-4 px-4 rounded")}>
      <div className="flex items-center justify-between gap-4">
        <div className="flex-1">
          {formula && <div className="text-center"><BlockMath math={formula} /></div>}
          {sub && <div className="text-center opacity-55 scale-90 origin-center -mt-2"><BlockMath math={`= ${sub}`} /></div>}
          {note && <p className="text-[10px] text-muted mt-1">{note}</p>}
        </div>
        <div className={cn("font-mono font-black text-sm px-3 py-1.5 rounded border shrink-0",
          isKey ? "bg-accent/20 text-accent border-accent/40 text-base" : "bg-surface text-text border-border")}>
          {result}{unit && <span className="text-xs font-normal ml-1 opacity-60">{unit}</span>}
        </div>
      </div>
    </div>
  );
}

// ─── Main component ──────────────────────────────────────────────────────────
export default function CompressionDesign() {
  const { steelGrade, gammaM0, gammaM1 } = useSteelStore();
  const addMemberResult = useResultsStore(s => s.addMemberResult);

  const [inputs, setInputs] = useState<CompressionDesignInputs>({
    nEd: 1200, length: 5.0, kcy: 1.0, kcz: 1.0,
    section: ALL_SECTIONS.find(s => s.id === 'uc-203-203-46') || ALL_SECTIONS[0],
    grade: steelGrade,
  });
  useMemo(() => { setInputs(p => ({ ...p, grade: steelGrade })); }, [steelGrade]);

  // Section type filter
  const [sectionType, setSectionType] = useState<SectionType>('UC');
  const sectionList = useMemo(() => {
    const list = SECTIONS_BY_TYPE[sectionType];
    return list && list.length > 0 ? list : ALL_SECTIONS;
  }, [sectionType]);
  useMemo(() => {
    const list = SECTIONS_BY_TYPE[sectionType];
    if (list && list.length > 0 && !list.find(s => s.id === inputs.section.id)) {
      setInputs(p => ({ ...p, section: list[0] }));
    }
  }, [sectionType, inputs.section.id]);

  const R = useMemo(() => calculateCompressionResistance(inputs, gammaM0, gammaM1), [inputs, gammaM0, gammaM1]);

  // Derive visualizer supports from effective length factor
  const leftSupport = inputs.kcy === 2.0 ? 'fixed' as const : inputs.kcy === 0.5 ? 'fixed' as const : 'pinned' as const;
  const rightSupport = inputs.kcy === 2.0 ? 'roller' as const : inputs.kcy === 0.5 ? 'fixed' as const : 'pinned' as const;

  // Perry-Robertson curve
  const curveData = useMemo(() => {
    const govAxis = R.y.chi <= R.z.chi ? R.y : R.z;
    const alpha = IMPERFECTION_FACTORS[govAxis.curve];
    return Array.from({ length: 26 }, (_, i) => {
      const lb = i * 0.1;
      const phi = 0.5 * (1 + alpha * (lb - 0.2) + lb * lb);
      const chi = Math.min(1.0, 1 / (phi + Math.sqrt(Math.max(0, phi * phi - lb * lb))));
      return { lb, chi };
    });
  }, [R]);
  const scatterData = [
    { lb: R.y.lambdaBar, chi: R.y.chi, name: 'y-y' },
    { lb: R.z.lambdaBar, chi: R.z.chi, name: 'z-z' },
  ];

  const [showCalc, setShowCalc] = useState(false);

  const handleGenerate = () => {
    setShowCalc(true);
    requestAnimationFrame(() => {
      document.getElementById('comp-calc-anchor')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const handleSave = () => {
    addMemberResult({ id: `comp-${Date.now()}`, title: `Compression: ${inputs.section.name}`, type: 'compression', steps: [], timestamp: Date.now() });
    toast.success('Compression design saved.');
  };

  const handleReport = () => { printCompressionReport(inputs, R, gammaM0, gammaM1); };

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-500">

      {/* ── Page header ── */}
      <div className="flex flex-col md:flex-row justify-between items-start gap-4 border-b border-border pb-6">
        <div>
          <h1 className="text-2xl font-bold text-text flex items-center gap-3">
            <div className="w-10 h-10 bg-accent/10 rounded-lg flex items-center justify-center text-accent"><ArrowDownToLine size={22} /></div>
            Compression Member Design
          </h1>
          <p className="text-muted text-sm mt-1">Buckling verification to EN 1993-1-1:2005 Cl 6.3.1</p>
        </div>
        <button onClick={handleSave} className="bg-accent hover:bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 transition-colors">
          <Save size={15} /> Save Design
        </button>
      </div>

      {/* ── Inputs | Visualizer grid ── */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">

        {/* ── LEFT: inputs + result card + Perry-Robertson ── */}
        <div className="xl:col-span-4 space-y-4">

          {/* Parameters */}
          <div className="bg-surface2 rounded-xl border border-border shadow-sm overflow-hidden">
            <div className="p-3 border-b border-border bg-surface text-[10px] font-black uppercase tracking-widest text-muted">Parameters</div>
            <div className="p-4 space-y-4">
              <ValidatedInput label="Design Axial Force $N_{Ed}$" unit="kN" value={inputs.nEd} onChange={v => setInputs({ ...inputs, nEd: v })} min={0} />
              <ValidatedInput label="Member Length $L$" unit="m" value={inputs.length} onChange={v => setInputs({ ...inputs, length: v })} min={0.1} />
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-muted uppercase tracking-wide">Eff. Length <InlineMath math="k_{cr,y}" /></label>
                  <select className="w-full px-2 py-1.5 border border-border rounded text-xs font-bold bg-surface2 text-text"
                    value={inputs.kcy} onChange={e => setInputs({ ...inputs, kcy: +e.target.value })}>
                    <option value={0.5}>0.5 — Fixed-Fixed</option>
                    <option value={0.7}>0.7 — Fixed-Pinned</option>
                    <option value={1.0}>1.0 — Pin-Pin</option>
                    <option value={2.0}>2.0 — Cantilever</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-muted uppercase tracking-wide">Eff. Length <InlineMath math="k_{cr,z}" /></label>
                  <select className="w-full px-2 py-1.5 border border-border rounded text-xs font-bold bg-surface2 text-text"
                    value={inputs.kcz} onChange={e => setInputs({ ...inputs, kcz: +e.target.value })}>
                    <option value={0.5}>0.5</option>
                    <option value={0.7}>0.7</option>
                    <option value={1.0}>1.0</option>
                    <option value={2.0}>2.0</option>
                  </select>
                </div>
              </div>

              {/* Section type filter */}
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-muted uppercase tracking-wide">Section Type</label>
                <div className="grid grid-cols-4 gap-1 p-1 bg-surface border border-border rounded-lg">
                  {(['UB', 'UC', 'SHS', 'RHS', 'CHS', 'L', 'C', 'T'] as SectionType[]).map(t => {
                    const list = SECTIONS_BY_TYPE[t];
                    const disabled = !list || list.length === 0;
                    return (
                      <button key={t} disabled={disabled} onClick={() => setSectionType(t)}
                        title={SECTION_TYPE_LABELS[t]}
                        className={cn("py-1.5 text-[10px] font-black rounded-md transition-all",
                          sectionType === t ? "bg-accent text-white shadow-sm" : disabled ? "text-muted/40 cursor-not-allowed" : "text-muted hover:bg-surface2")}>
                        {t}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-muted uppercase tracking-wide">Section Profile</label>
                <select className="w-full px-3 py-2 border border-border rounded-lg text-sm font-bold text-text bg-surface2"
                  value={inputs.section.id} onChange={e => { const s = sectionList.find(x => x.id === e.target.value); if (s) setInputs({ ...inputs, section: s }); }}>
                  {sectionList.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                <p className="text-[9px]" style={{ color: 'var(--color-text-muted)' }}>{sectionList.length} size{sectionList.length === 1 ? '' : 's'} available</p>
              </div>
            </div>
          </div>

          {/* Utilization card */}
          <div className={cn("p-5 rounded-2xl text-white shadow-lg", R.isPass ? "bg-green-900" : "bg-red-900")}>
            <div className="flex justify-between items-start mb-2">
              <span className="text-[10px] font-black uppercase tracking-widest opacity-70">Buckling Utilization</span>
              <span className={cn("flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black border",
                R.isPass ? "bg-green-400/20 border-green-300/40" : "bg-red-400/20 border-red-300/40")}>
                {R.isPass ? <CheckCircle2 size={11} /> : <AlertTriangle size={11} />} {R.isPass ? 'PASS' : 'FAIL'}
              </span>
            </div>
            <div className="text-5xl font-black italic mb-3">{(R.utilization * 100).toFixed(1)}<span className="text-lg font-normal ml-1 opacity-50">%</span></div>
            <div className="w-full bg-white/10 rounded-full h-1.5 mb-3">
              <div className="h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.min(R.utilization * 100, 100)}%`, background: R.isPass ? '#4ade80' : '#f87171' }} />
            </div>
            <div className="grid grid-cols-2 gap-1 text-[9px] font-bold opacity-60 uppercase">
              <div><InlineMath math="N_{Ed}" /> = {inputs.nEd} kN</div>
              <div><InlineMath math="N_{b,Rd}" /> = {R.nbRd.toFixed(1)} kN</div>
              <div><InlineMath math="\chi_{min}" /> = {R.chi_min.toFixed(3)}</div>
              <div>Gov. axis: {R.governingAxis}-{R.governingAxis}</div>
            </div>
          </div>

          {/* Perry-Robertson curve */}
          <div className="bg-surface2 p-4 rounded-xl border border-border shadow-sm">
            <h3 className="text-[10px] font-black uppercase tracking-widest text-muted mb-3 flex items-center gap-2">
              <Layers size={12} className="text-accent" />Perry–Robertson Curve
            </h3>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 5, right: 10, bottom: 5, left: -15 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis type="number" dataKey="lb" name="λ̄" domain={[0, 2.5]} tick={{ fontSize: 10 }} label={{ value: 'λ̄', position: 'insideBottomRight', offset: -5, fontSize: 11 }} />
                  <YAxis type="number" dataKey="chi" name="χ" domain={[0, 1.1]} tick={{ fontSize: 10 }} label={{ value: 'χ', angle: -90, position: 'insideLeft', fontSize: 11 }} />
                  <ZAxis range={[80, 80]} />
                  <Tooltip formatter={(v: any) => v.toFixed(3)} />
                  <Line data={curveData} type="monotone" dataKey="chi" stroke="#8b949e" strokeWidth={2} dot={false} />
                  <Scatter name="Design Points" data={scatterData} fill="#22c55e" shape="cross" />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
            <div className="flex gap-4 mt-2 text-[9px] text-muted font-bold uppercase">
              <span>● y-y: λ̄={R.y.lambdaBar.toFixed(2)} χ={R.y.chi.toFixed(3)}</span>
              <span>● z-z: λ̄={R.z.lambdaBar.toFixed(2)} χ={R.z.chi.toFixed(3)}</span>
            </div>
          </div>
        </div>

        {/* ── RIGHT: MemberVisualizer + Generate button ── */}
        <div className="xl:col-span-8 space-y-4">
          <MemberVisualizer
            section={inputs.section}
            connectionType="welded"
            boltDiameter={20}
            numBoltRows={1}
            numBoltsPerRow={1}
            e1={40} e2={40} p1={60}
            designForce={inputs.nEd}
            length={inputs.length * 1000}
            orientation="horizontal"
            leftSupport={leftSupport}
            rightSupport={rightSupport}
            loadKind="compression"
          />

          <button onClick={handleGenerate}
            className="w-full flex items-center justify-center gap-3 py-4 rounded-xl font-bold text-white shadow-md transition-all hover:shadow-lg hover:scale-[1.01]"
            style={{ backgroundColor: 'var(--color-accent)', letterSpacing: '0.02em' }}>
            {showCalc ? <RefreshCw size={18} /> : <Calculator size={18} />}
            <span className="text-sm uppercase tracking-widest">
              {showCalc ? 'Regenerate Calculation' : 'Generate Calculation'}
            </span>
          </button>

          {!showCalc && (
            <div className="px-4 py-3 rounded-lg text-[11px] text-center"
              style={{ backgroundColor: 'var(--color-surface)', border: '1px dashed var(--color-border)', color: 'var(--color-text-muted)' }}>
              Configure parameters then click <b style={{ color: 'var(--color-text)' }}>Generate Calculation</b> to produce the verification sheet.
            </div>
          )}
        </div>
      </div>

      {/* ── Full-width Calculation Sheet ── */}
      {showCalc && (
        <div id="comp-calc-anchor" className="animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="bg-surface2 rounded-xl border border-border shadow-sm overflow-hidden">

            {/* Sheet header */}
            <div className="border-t-[6px] border-accent px-6 py-4 border-b border-border bg-surface">
              <div className="flex justify-between items-start">
                <div>
                  <h2 className="text-lg font-black uppercase tracking-tight text-text">Structural Design Verification</h2>
                  <div className="flex gap-4 mt-0.5 text-[10px] font-bold text-muted uppercase tracking-widest">
                    <span>Eurocode 3 — Flexural Buckling</span>
                    <span>EN 1993-1-1:2005</span>
                  </div>
                </div>
                <span className="text-2xl font-black italic select-none" style={{ color: 'rgba(139,148,158,0.2)' }}>SteelEC3</span>
              </div>
              <div className="grid grid-cols-4 gap-4 mt-4 pt-3 border-t border-border">
                {[['Member', inputs.section.name], ['Ref', `EC3-COMP-${inputs.section.name}`], ['Date', new Date().toLocaleDateString()], ['Sheet', '1 of 1']].map(([k, v]) => (
                  <div key={k}>
                    <p className="text-[8px] font-black text-muted uppercase">{k}</p>
                    <p className="text-[11px] font-bold text-text truncate">{v}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-6 space-y-4">

              {/* Step 1 */}
              <Step num={1} title="Material & Section Properties" clause="Cl 3.2 & Table 3.1">
                <div className="grid grid-cols-3 gap-2 text-sm">
                  {[
                    ['Grade', inputs.grade],
                    [<InlineMath math="f_y" />, `${R.fy} N/mm²`],
                    [<InlineMath math="A" />, `${inputs.section.A} mm²`],
                    [<InlineMath math="i_y" />, `${inputs.section.iy} mm`],
                    [<InlineMath math="i_z" />, `${inputs.section.iz} mm`],
                    [<InlineMath math="\varepsilon = \sqrt{235/f_y}" />, R.epsilon.toFixed(3)],
                  ].map(([k, v], i) => (
                    <div key={i} className="flex justify-between py-1.5 border-b border-border">
                      <span className="text-muted text-xs">{k}</span>
                      <span className="font-bold text-xs">{v}</span>
                    </div>
                  ))}
                </div>
              </Step>

              {/* Step 2 */}
              <Step num={2} title="Cross-Section Resistance Check" clause="Cl 6.2.4">
                <Row formula={`N_{c,Rd} = \\frac{A \\cdot f_y}{\\gamma_{M0}}`}
                  sub={`\\frac{${inputs.section.A} \\times ${R.fy}}{${gammaM0} \\times 10^3}`}
                  result={`${R.ncRd.toFixed(1)}`} unit="kN" />
                <div className={cn("mt-2 p-2.5 rounded text-xs font-bold flex justify-between",
                  inputs.nEd <= R.ncRd ? "bg-green-900/30 text-success" : "bg-red-900/30 text-danger")}>
                  <InlineMath math={`N_{Ed} = ${inputs.nEd}\\,\\mathrm{kN} \\; ${inputs.nEd <= R.ncRd ? '\\leq' : '>'} \\; N_{c,Rd} = ${R.ncRd.toFixed(1)}\\,\\mathrm{kN}`} />
                  <span>{inputs.nEd <= R.ncRd ? '✓ OK' : '✗ FAIL'}</span>
                </div>
              </Step>

              {/* Step 3 */}
              <Step num={3} title="Reference Slenderness λ₁" clause="Cl 6.3.1.3">
                <Row formula={`\\lambda_1 = \\pi \\sqrt{\\frac{E}{f_y}}`}
                  sub={`\\pi \\sqrt{\\frac{210000}{${R.fy}}}`}
                  result={R.lambda1.toFixed(2)} unit="—" />
              </Step>

              {/* Step 4 */}
              <Step num={4} title="Buckling Curve Selection & Non-Dimensional Slenderness" clause="Cl 6.3.1.2 Table 6.2">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-surface">
                        {['Axis', 'Lcr,eff (m)', 'i (mm)', 'λ = Lcr/i', 'λ̄ = λ/λ₁', 'Curve', 'α', 'φ', 'χ'].map(h => (
                          <th key={h} className="px-2 py-1.5 text-left font-bold text-muted border border-border">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {[R.y, R.z].map(ax => (
                        <tr key={ax.axis} className={ax.axis === R.governingAxis ? "bg-accent/10 font-bold" : "bg-surface2"}>
                          <td className="px-2 py-1.5 border border-border font-bold">{ax.axis}-{ax.axis} {ax.axis === R.governingAxis && '★'}</td>
                          <td className="px-2 py-1.5 border border-border">{ax.lcr.toFixed(2)}</td>
                          <td className="px-2 py-1.5 border border-border">{ax.axis === 'y' ? inputs.section.iy : inputs.section.iz}</td>
                          <td className="px-2 py-1.5 border border-border">{ax.lambda.toFixed(1)}</td>
                          <td className="px-2 py-1.5 border border-border">{ax.lambdaBar.toFixed(3)}</td>
                          <td className="px-2 py-1.5 border border-border uppercase">{ax.curve}</td>
                          <td className="px-2 py-1.5 border border-border">{ax.alpha}</td>
                          <td className="px-2 py-1.5 border border-border">{ax.phi.toFixed(3)}</td>
                          <td className="px-2 py-1.5 border border-border font-bold text-accent">{ax.chi.toFixed(3)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Step>

              {/* Step 5 */}
              <Step num={5} title="Buckling Reduction Factor — Governing Axis" clause="Cl 6.3.1.2 Eq.(6.49)">
                <Row formula={`\\Phi = 0.5\\left[1 + \\alpha(\\bar{\\lambda} - 0.2) + \\bar{\\lambda}^2\\right]`}
                  sub={`0.5\\left[1 + ${R[R.governingAxis].alpha}\\left(${R[R.governingAxis].lambdaBar.toFixed(3)} - 0.2\\right) + {${R[R.governingAxis].lambdaBar.toFixed(3)}}^{2}\\right]`}
                  result={R[R.governingAxis].phi.toFixed(3)} />
                <Row formula={`\\chi = \\frac{1}{\\Phi + \\sqrt{\\Phi^2 - \\bar{\\lambda}^2}} \\leq 1.0`}
                  sub={`\\frac{1}{{${R[R.governingAxis].phi.toFixed(3)}} + \\sqrt{{${R[R.governingAxis].phi.toFixed(3)}}^{2} - {${R[R.governingAxis].lambdaBar.toFixed(3)}}^{2}}}`}
                  result={R[R.governingAxis].chi.toFixed(3)} isKey />
              </Step>

              {/* Step 6 */}
              <Step num={6} title="Design Buckling Resistance" clause="Cl 6.3.1.1 Eq.(6.47)" status={R.isPass ? 'pass' : 'fail'}>
                <Row formula={`N_{b,Rd} = \\frac{\\chi \\cdot A \\cdot f_y}{\\gamma_{M1}}`}
                  sub={`\\frac{${R.chi_min.toFixed(3)} \\times ${inputs.section.A} \\times ${R.fy}}{${gammaM1} \\times 10^3}`}
                  result={`${R.nbRd.toFixed(1)}`} unit="kN" isKey />
                <div className={cn("mt-3 p-3 rounded-lg text-sm font-bold flex items-center justify-between",
                  R.isPass ? "bg-green-900/30 text-success" : "bg-red-900/30 text-danger")}>
                  <span><InlineMath math={`\\frac{N_{Ed}}{N_{b,Rd}} = \\frac{${inputs.nEd}}{${R.nbRd.toFixed(1)}} = ${R.utilization.toFixed(3)}`} /></span>
                  <span className="flex items-center gap-1">{R.isPass ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />} {R.isPass ? '≤ 1.0  ✓ PASS' : '> 1.0  ✗ FAIL'}</span>
                </div>
              </Step>
            </div>

            {/* Report button */}
            <div className="px-6 pb-6 pt-2">
              <ReportButton onClick={handleReport} label="Generate PDF Report — Compression Design" />
            </div>

            {/* Sheet footer */}
            <div className="px-6 py-3 border-t border-border bg-surface flex justify-between text-[9px] font-bold text-muted uppercase tracking-widest">
              <span>SteelEC3 v1.0 — EN 1993-1-1:2005</span>
              <span>© 2026 Structural Analytics</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
