import React, { useState, useMemo } from 'react';
import { InlineMath, BlockMath } from '@/components/ui/Math';
import { useSteelStore } from '@/store/steelStore';
import { ALL_SECTIONS, SECTIONS_BY_TYPE, SECTION_TYPE_LABELS, type SectionType } from '@/data/steelSections';
import { calculateCombinedActions } from '@/utils/combinedEngine';
import type { CombinedDesignInputs } from '@/utils/combinedEngine';
import { useResultsStore } from '@/store/resultsStore';
import ValidatedInput from '@/components/ui/ValidatedInput';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { Layers, CheckCircle2, AlertTriangle, Save, ChevronDown, ChevronRight, Calculator, RefreshCw } from 'lucide-react';
import MemberVisualizer from '@/components/diagrams/MemberVisualizer';
import ReportButton from '@/components/ui/ReportButton';
import { printCombinedReport } from '@/utils/reportPrinter';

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
        <span className="font-bold text-sm flex-1">{title}</span>
        <span onClick={(e) => { e.stopPropagation(); setActiveClause(clause); }}
          className="text-[9px] font-bold text-muted hover:text-white bg-surface/60 hover:bg-surface4 px-2 py-0.5 rounded border border-border cursor-pointer transition-all duration-200"
          title="Click to view Eurocode reference detail">{clause}</span>
        {status === 'pass' && <CheckCircle2 size={14} className="text-success shrink-0" />}
        {status === 'fail' && <AlertTriangle size={14} className="text-danger shrink-0" />}
        {open ? <ChevronDown size={13} className="text-muted shrink-0" /> : <ChevronRight size={13} className="text-muted shrink-0" />}
      </button>
      {open && <div className="px-4 py-4 bg-surface2 space-y-3">{children}</div>}
    </div>
  );
}

// ─── Calc row ────────────────────────────────────────────────────────────────
function Row({ formula, sub, result, unit, isKey }: { formula?: string; sub?: string; result: string; unit?: string; isKey?: boolean }) {
  return (
    <div className={cn("py-2.5 border-b border-border last:border-0", isKey && "bg-accent/10 -mx-4 px-4 rounded")}>
      <div className="flex items-center justify-between gap-4">
        <div className="flex-1">
          {formula && <div className="text-center"><BlockMath math={formula} /></div>}
          {sub && <div className="text-center opacity-55 scale-90 origin-center -mt-2"><BlockMath math={`= ${sub}`} /></div>}
        </div>
        <div className={cn("font-mono font-black text-sm px-3 py-1.5 rounded border shrink-0 text-center min-w-[80px]",
          isKey ? "bg-accent/20 text-accent border-accent/40" : "bg-surface text-text border-border")}>
          {result}{unit && <span className="text-xs font-normal ml-1 opacity-60">{unit}</span>}
        </div>
      </div>
    </div>
  );
}

// ─── Main component ──────────────────────────────────────────────────────────
export default function CombinedDesign() {
  const { steelGrade, gammaM0, gammaM1 } = useSteelStore();
  const addMemberResult = useResultsStore(s => s.addMemberResult);

  const [inputs, setInputs] = useState<CombinedDesignInputs>({
    nEd: 500, myEd: 80, mzEd: 0,
    length: 5.0, kcy: 1.0, kcz: 1.0, lc: 5.0,
    section: ALL_SECTIONS.find(s => s.id === 'uc-203-203-46') || ALL_SECTIONS[0],
    grade: steelGrade,
  });
  useMemo(() => setInputs(p => ({ ...p, grade: steelGrade })), [steelGrade]);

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

  const R = useMemo(() => calculateCombinedActions(inputs, gammaM0, gammaM1), [inputs, gammaM0, gammaM1]);
  const compRes = R.compRes;

  // Derive supports from effective length factor
  const leftSupport = inputs.kcy === 2.0 ? 'fixed' as const : inputs.kcy === 0.5 ? 'fixed' as const : 'pinned' as const;
  const rightSupport = inputs.kcy === 2.0 ? 'roller' as const : inputs.kcy === 0.5 ? 'fixed' as const : 'pinned' as const;

  const [showCalc, setShowCalc] = useState(false);

  const handleGenerate = () => {
    setShowCalc(true);
    requestAnimationFrame(() => {
      document.getElementById('comb-calc-anchor')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const handleSave = () => {
    addMemberResult({ id: `comb-${Date.now()}`, title: `Combined: ${inputs.section.name}`, type: 'combined', steps: [], timestamp: Date.now() });
    toast.success('Combined design saved.');
  };

  const handleReport = () => { printCombinedReport(inputs, R, gammaM0, gammaM1); };

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-500">

      {/* ── Page header ── */}
      <div className="flex flex-col md:flex-row justify-between items-start gap-4 border-b border-border pb-6">
        <div>
          <h1 className="text-2xl font-bold text-text flex items-center gap-3">
            <div className="w-10 h-10 bg-accent/10 rounded-lg flex items-center justify-center text-accent"><Layers size={22} /></div>
            Combined Axial + Bending
          </h1>
          <p className="text-muted text-sm mt-1">Beam-column interaction — EN 1993-1-1:2005 Cl 6.3.3 (Method 2, Annex B)</p>
        </div>
        <button onClick={handleSave} className="bg-accent hover:bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 transition-colors">
          <Save size={15} /> Save Design
        </button>
      </div>

      {/* ── Inputs | Visualizer grid ── */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">

        {/* ── LEFT: inputs + result card ── */}
        <div className="xl:col-span-4 space-y-4">

          {/* Applied actions */}
          <div className="bg-surface2 rounded-xl border border-border shadow-sm overflow-hidden">
            <div className="p-3 border-b border-border bg-surface text-[10px] font-black uppercase tracking-widest text-muted">Applied Actions</div>
            <div className="p-4 space-y-4">
              <ValidatedInput label="Axial Force $N_{Ed}$" unit="kN" value={inputs.nEd} onChange={v => setInputs({ ...inputs, nEd: v })} min={0} />
              <div className="grid grid-cols-2 gap-3">
                <ValidatedInput label="Major Moment $M_{y,Ed}$" unit="kNm" value={inputs.myEd} onChange={v => setInputs({ ...inputs, myEd: v })} min={0} />
                <ValidatedInput label="Minor Moment $M_{z,Ed}$" unit="kNm" value={inputs.mzEd} onChange={v => setInputs({ ...inputs, mzEd: v })} min={0} />
              </div>
            </div>
          </div>

          {/* Member data */}
          <div className="bg-surface2 rounded-xl border border-border shadow-sm overflow-hidden">
            <div className="p-3 border-b border-border bg-surface text-[10px] font-black uppercase tracking-widest text-muted">Member Data</div>
            <div className="p-4 space-y-4">
              <ValidatedInput label="Member Length $L$" unit="m" value={inputs.length} onChange={v => setInputs({ ...inputs, length: v, lc: v })} min={0.1} />
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-muted uppercase tracking-wide">Eff. Length <InlineMath math="k_y" /></label>
                  <select className="w-full px-2 py-1.5 border border-border rounded text-xs font-bold bg-surface2 text-text"
                    value={inputs.kcy} onChange={e => setInputs({ ...inputs, kcy: +e.target.value })}>
                    <option value={0.5}>0.5 — Fixed-Fixed</option>
                    <option value={0.7}>0.7 — Fixed-Pinned</option>
                    <option value={1.0}>1.0 — Pin-Pin</option>
                    <option value={2.0}>2.0 — Cantilever</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-muted uppercase tracking-wide">Eff. Length <InlineMath math="k_z" /></label>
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
              <span className="text-[10px] font-black uppercase tracking-widest opacity-70">Max Interaction</span>
              <span className={cn("flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black border",
                R.isPass ? "bg-green-400/20 border-green-300/40" : "bg-red-400/20 border-red-300/40")}>
                {R.isPass ? <CheckCircle2 size={11} /> : <AlertTriangle size={11} />} {R.isPass ? 'PASS' : 'FAIL'}
              </span>
            </div>
            <div className="text-5xl font-black italic mb-3">{(R.overallUtilization * 100).toFixed(1)}<span className="text-lg font-normal ml-1 opacity-50">%</span></div>
            <div className="w-full bg-white/10 rounded-full h-1.5 mb-3">
              <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(R.overallUtilization * 100, 100)}%`, background: R.isPass ? '#4ade80' : '#f87171' }} />
            </div>
            <div className="grid grid-cols-2 gap-1 text-[9px] font-bold opacity-60 uppercase">
              <div>Eq.6.61: {(R.utilization1 * 100).toFixed(1)}%</div>
              <div>Eq.6.62: {(R.utilization2 * 100).toFixed(1)}%</div>
              <div><InlineMath math="N_{b,Rd,y}" />: {R.NbRd_y.toFixed(1)} kN</div>
              <div><InlineMath math="M_{b,Rd}" />: {R.MbRd.toFixed(1)} kNm</div>
            </div>
          </div>

          {/* Quick resistance summary */}
          <div className="bg-surface2 rounded-xl border border-border p-4 space-y-2">
            <p className="text-[10px] font-black uppercase tracking-widest text-muted mb-1">Resistance Summary</p>
            {[
              [<InlineMath math="N_{b,Rd,y}" />, `${R.NbRd_y.toFixed(1)} kN`],
              [<InlineMath math="N_{b,Rd,z}" />, `${R.NbRd_z.toFixed(1)} kN`],
              [<InlineMath math="M_{c,Rd}" />, `${R.McRd.toFixed(1)} kNm`],
              [<InlineMath math="M_{b,Rd}" />, `${R.MbRd.toFixed(1)} kNm`],
              [<InlineMath math="M_{z,Rd}" />, `${R.MzRd.toFixed(1)} kNm`],
              [<InlineMath math="\chi_{LT}" />, R.chiLT.toFixed(3)],
            ].map(([k, v], i) => (
              <div key={i} className="flex justify-between text-xs py-1 border-b border-border last:border-0">
                <span className="text-muted">{k}</span>
                <span className="font-bold">{v}</span>
              </div>
            ))}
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
        <div id="comb-calc-anchor" className="animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="bg-surface2 rounded-xl border border-border shadow-sm overflow-hidden">

            {/* Sheet header */}
            <div className="border-t-[6px] border-accent px-6 py-4 border-b border-border bg-surface">
              <div className="flex justify-between items-start">
                <div>
                  <h2 className="text-lg font-black uppercase tracking-tight text-text">Structural Design Verification</h2>
                  <div className="flex gap-4 mt-0.5 text-[10px] font-bold text-muted uppercase tracking-widest">
                    <span>Beam-Column — EC3 Cl 6.3.3</span>
                    <span>Annex B Method 2</span>
                  </div>
                </div>
                <span className="text-2xl font-black italic select-none" style={{ color: 'rgba(139,148,158,0.2)' }}>SteelEC3</span>
              </div>
              <div className="grid grid-cols-4 gap-4 mt-4 pt-3 border-t border-border">
                {[['Member', inputs.section.name], ['Ref', `EC3-COMB-${inputs.section.name}`], ['Date', new Date().toLocaleDateString()], ['Sheet', '1 of 1']].map(([k, v]) => (
                  <div key={k}>
                    <p className="text-[8px] font-black text-muted uppercase">{k}</p>
                    <p className="text-[11px] font-bold text-text truncate">{v}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-6 space-y-4">

              {/* Step 1 */}
              <Step num={1} title="Design Actions & Material Properties" clause="Cl 3.2">
                <div className="grid grid-cols-3 gap-2 text-sm">
                  {[
                    [<InlineMath math="N_{Ed}" />, `${inputs.nEd} kN`],
                    [<InlineMath math="M_{y,Ed}" />, `${inputs.myEd} kNm`],
                    [<InlineMath math="M_{z,Ed}" />, `${inputs.mzEd} kNm`],
                    [<InlineMath math="f_y" />, `${R.fy} N/mm²`],
                    ['Section', inputs.section.name],
                    [<InlineMath math="A" />, `${inputs.section.A} mm²`],
                    [<InlineMath math="W_{pl,y}" />, `${inputs.section.Wpl_y} mm³`],
                    [<InlineMath math="I_y" />, `${(inputs.section.Iy / 1e6).toFixed(1)}×10⁶ mm⁴`],
                    ['Grade', inputs.grade],
                  ].map(([k, v], i) => (
                    <div key={i} className="flex justify-between py-1.5 border-b border-border">
                      <span className="text-muted text-xs">{k}</span>
                      <span className="font-bold text-xs">{v}</span>
                    </div>
                  ))}
                </div>
              </Step>

              {/* Step 2 – Buckling resistances */}
              <Step num={2} title="Flexural Buckling Resistances (y-y and z-z)" clause="Cl 6.3.1">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-surface">
                        {['Axis', 'Lcr (m)', 'λ̄', 'Curve', 'α', 'χ', 'Nb,Rd (kN)'].map(h => (
                          <th key={h} className="px-2 py-1.5 text-left font-bold text-muted border border-border">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {[compRes.y, compRes.z].map((ax: any) => (
                        <tr key={ax.axis} className="bg-surface2">
                          <td className="px-2 py-1.5 border border-border font-bold">{ax.axis}-{ax.axis}</td>
                          <td className="px-2 py-1.5 border border-border">{ax.lcr.toFixed(2)}</td>
                          <td className="px-2 py-1.5 border border-border">{ax.lambdaBar.toFixed(3)}</td>
                          <td className="px-2 py-1.5 border border-border uppercase">{ax.curve}</td>
                          <td className="px-2 py-1.5 border border-border">{ax.alpha}</td>
                          <td className="px-2 py-1.5 border border-border">{ax.chi.toFixed(3)}</td>
                          <td className="px-2 py-1.5 border border-border font-bold text-accent">{ax.nbRd_axis.toFixed(1)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Step>

              {/* Step 3 – LTB */}
              <Step num={3} title="Lateral-Torsional Buckling Resistance" clause="Cl 6.3.2">
                <Row formula={`\\bar{\\lambda}_{LT} = ${R.lambdaBarLT.toFixed(3)}`} result={R.lambdaBarLT.toFixed(3)} />
                <Row formula={`\\chi_{LT} = ${R.chiLT.toFixed(3)}`} result={R.chiLT.toFixed(3)} />
                <Row formula={`M_{b,Rd} = \\frac{\\chi_{LT} W_{pl,y} f_y}{\\gamma_{M1}}`}
                  sub={`\\frac{${R.chiLT.toFixed(3)} \\times ${inputs.section.Wpl_y} \\times ${R.fy}}{${gammaM1} \\times 10^6}`}
                  result={`${R.MbRd.toFixed(1)}`} unit="kNm" isKey />
              </Step>

              {/* Step 4 – Interaction factors */}
              <Step num={4} title="Interaction Factors (Annex B, Method 2, Table B.1)" clause="Annex B">
                <div className="p-3 rounded border text-xs mb-3"
                  style={{ backgroundColor: 'var(--color-accent-bg)', borderColor: 'var(--color-accent)', color: 'var(--color-accent)' }}>
                  Method 2 (Annex B) — Class {compRes.sectionClass} section &nbsp;|&nbsp;
                  <InlineMath math={`C_{my} = ${R.Cmy},\\quad C_{mz} = ${R.Cmz}`} />
                </div>
                <Row formula={`k_{yy} = C_{my}\\left[1 + (\\bar{\\lambda}_y - 0.2)\\frac{N_{Ed}}{\\chi_y N_{Rk}/\\gamma_{M1}}\\right]`}
                  result={R.kyy.toFixed(3)} />
                <Row formula={`k_{zz} = C_{mz}\\left[1 + (2\\bar{\\lambda}_z - 0.2)\\frac{N_{Ed}}{\\chi_z N_{Rk}/\\gamma_{M1}}\\right]`}
                  result={R.kzz.toFixed(3)} />
                <Row formula={`k_{zy} = 0.6\\,k_{zz}`} sub={`0.6 \\times ${R.kzz.toFixed(3)}`} result={R.kzy.toFixed(3)} />
                <Row formula={`k_{yz} = 0.6\\,k_{yy}`} sub={`0.6 \\times ${R.kyy.toFixed(3)}`} result={R.kyz.toFixed(3)} />
              </Step>

              {/* Step 5 – Interaction equations */}
              <Step num={5} title="Interaction Equations" clause="Cl 6.3.3 Eq.(6.61) & (6.62)" status={R.isPass ? 'pass' : 'fail'}>
                <div className="space-y-5">
                  {/* Eq 6.61 */}
                  <div>
                    <p className="text-[10px] font-bold text-muted uppercase mb-2 tracking-wider">Equation 6.61 — y-y axis</p>
                    <div className="text-center py-2">
                      <BlockMath math={`\\frac{N_{Ed}}{\\chi_y N_{Rk}/\\gamma_{M1}} + k_{yy}\\frac{M_{y,Ed}}{\\chi_{LT} M_{y,Rk}/\\gamma_{M1}} + k_{yz}\\frac{M_{z,Ed}}{M_{z,Rk}/\\gamma_{M1}} \\leq 1.0`} />
                    </div>
                    <div className="text-center -mt-2 opacity-60 scale-90 origin-center">
                      <BlockMath math={`= \\frac{${inputs.nEd}}{${R.NbRd_y.toFixed(1)}\\times 10^3/1} + ${R.kyy.toFixed(3)}\\frac{${inputs.myEd}}{${R.MbRd.toFixed(1)}} + ${R.kyz.toFixed(3)}\\frac{${inputs.mzEd}}{${R.MzRd.toFixed(1)}}`} />
                    </div>
                    <div className={cn("mt-2 p-3 rounded-lg text-sm font-bold flex items-center justify-between",
                      R.utilization1 <= 1 ? "bg-green-900/30 text-success" : "bg-red-900/30 text-danger")}>
                      <span>= {R.utilization1.toFixed(4)}</span>
                      <span className="flex items-center gap-1">
                        {R.utilization1 <= 1 ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
                        {R.utilization1 <= 1 ? '≤ 1.0  ✓ OK' : '> 1.0  ✗ FAIL'}
                      </span>
                    </div>
                  </div>

                  {/* Eq 6.62 */}
                  <div>
                    <p className="text-[10px] font-bold text-muted uppercase mb-2 tracking-wider">Equation 6.62 — z-z axis</p>
                    <div className="text-center py-2">
                      <BlockMath math={`\\frac{N_{Ed}}{\\chi_z N_{Rk}/\\gamma_{M1}} + k_{zy}\\frac{M_{y,Ed}}{\\chi_{LT} M_{y,Rk}/\\gamma_{M1}} + k_{zz}\\frac{M_{z,Ed}}{M_{z,Rk}/\\gamma_{M1}} \\leq 1.0`} />
                    </div>
                    <div className="text-center -mt-2 opacity-60 scale-90 origin-center">
                      <BlockMath math={`= \\frac{${inputs.nEd}}{${R.NbRd_z.toFixed(1)}\\times 10^3/1} + ${R.kzy.toFixed(3)}\\frac{${inputs.myEd}}{${R.MbRd.toFixed(1)}} + ${R.kzz.toFixed(3)}\\frac{${inputs.mzEd}}{${R.MzRd.toFixed(1)}}`} />
                    </div>
                    <div className={cn("mt-2 p-3 rounded-lg text-sm font-bold flex items-center justify-between",
                      R.utilization2 <= 1 ? "bg-green-900/30 text-success" : "bg-red-900/30 text-danger")}>
                      <span>= {R.utilization2.toFixed(4)}</span>
                      <span className="flex items-center gap-1">
                        {R.utilization2 <= 1 ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
                        {R.utilization2 <= 1 ? '≤ 1.0  ✓ OK' : '> 1.0  ✗ FAIL'}
                      </span>
                    </div>
                  </div>

                  {/* Overall verdict */}
                  <div className={cn("p-4 rounded-xl font-black text-lg flex justify-between items-center",
                    R.isPass ? "bg-green-600 text-white" : "bg-red-600 text-white")}>
                    <span>Overall Utilization: {(R.overallUtilization * 100).toFixed(1)}%</span>
                    <span className="flex items-center gap-2">
                      {R.isPass ? <CheckCircle2 size={20} /> : <AlertTriangle size={20} />}
                      {R.isPass ? 'PASS' : 'FAIL'}
                    </span>
                  </div>
                </div>
              </Step>
            </div>

            {/* Report button */}
            <div className="px-6 pb-6 pt-2">
              <ReportButton onClick={handleReport} label="Generate PDF Report — Combined Actions" />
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
