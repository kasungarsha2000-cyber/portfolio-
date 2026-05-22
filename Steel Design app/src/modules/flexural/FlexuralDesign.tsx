import React, { useState, useMemo } from 'react';
import { InlineMath, BlockMath } from '@/components/ui/Math';
import { useSteelStore } from '@/store/steelStore';
import { ALL_SECTIONS, SECTIONS_BY_TYPE, SECTION_TYPE_LABELS, type SectionType } from '@/data/steelSections';
import { calculateFlexuralResistance } from '@/utils/flexuralEngine';
import type { FlexuralDesignInputs } from '@/utils/flexuralEngine';
import { useResultsStore } from '@/store/resultsStore';
import ValidatedInput from '@/components/ui/ValidatedInput';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { Activity, CheckCircle2, AlertTriangle, Save, ChevronDown, ChevronRight, Calculator, RefreshCw } from 'lucide-react';
import MemberVisualizer from '@/components/diagrams/MemberVisualizer';
import ReportButton from '@/components/ui/ReportButton';
import { printFlexuralReport } from '@/utils/reportPrinter';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

// ─── Step wrapper ────────────────────────────────────────────────────────────
interface StepProps { num: number; title: string; clause: string; status?: 'pass'|'fail'|'warn'; children: React.ReactNode; defaultOpen?: boolean; }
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
interface RowProps { formula?: string; sub?: string; result: string; unit?: string; isKey?: boolean; check?: { val: number; limit: number; labelPass: string; labelFail: string }; }
function Row({ formula, sub, result, unit, isKey, check }: RowProps) {
  const pass = check ? check.val <= check.limit : true;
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
      {check && (
        <div className={cn("mt-2 px-3 py-1.5 rounded text-xs font-bold flex justify-between",
          pass ? "bg-green-900/30 text-success" : "bg-red-900/30 text-danger")}>
          <span>{check.val.toFixed(3)} {pass ? '≤' : '>'} {check.limit.toFixed(3)}</span>
          <span className="flex items-center gap-1">{pass ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />}{pass ? check.labelPass : check.labelFail}</span>
        </div>
      )}
    </div>
  );
}

// ─── Main component ──────────────────────────────────────────────────────────
export default function FlexuralDesign() {
  const { steelGrade, gammaM0, gammaM1 } = useSteelStore();
  const addMemberResult = useResultsStore(s => s.addMemberResult);

  const [inputs, setInputs] = useState<FlexuralDesignInputs>({
    span: 6.0, loadingType: 'udl', gk: 10, qk: 15,
    isFullyRestrained: false, lc: 3.0,
    section: ALL_SECTIONS.find(s => s.id === 'ub-457-191-82') || ALL_SECTIONS[0],
    grade: steelGrade,
  });
  useMemo(() => setInputs(p => ({ ...p, grade: steelGrade })), [steelGrade]);

  // Section type filter
  const [sectionType, setSectionType] = useState<SectionType>('UB');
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

  const R = useMemo(() => calculateFlexuralResistance(inputs, gammaM0, gammaM1), [inputs, gammaM0, gammaM1]);

  // BMD data
  const bmdData = useMemo(() => Array.from({ length: 21 }, (_, i) => {
    const x = (i / 20) * inputs.span;
    const m = inputs.loadingType === 'udl'
      ? (R.wEd * x * (inputs.span - x)) / 2
      : x <= inputs.span / 2 ? (R.wEd * x) / 2 : (R.wEd * (inputs.span - x)) / 2;
    return { x: +x.toFixed(2), M: +m.toFixed(1) };
  }), [inputs, R]);

  const [showCalc, setShowCalc] = useState(false);

  const handleGenerate = () => {
    setShowCalc(true);
    requestAnimationFrame(() => {
      document.getElementById('flex-calc-anchor')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const handleSave = () => {
    addMemberResult({ id: `flex-${Date.now()}`, title: `Beam: ${inputs.section.name}`, type: 'flexural', steps: [], timestamp: Date.now() });
    toast.success('Beam design saved.');
  };

  const handleReport = () => { printFlexuralReport(inputs, R, gammaM0, gammaM1); };

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-500">

      {/* ── Page header ── */}
      <div className="flex flex-col md:flex-row justify-between items-start gap-4 border-b border-border pb-6">
        <div>
          <h1 className="text-2xl font-bold text-text flex items-center gap-3">
            <div className="w-10 h-10 bg-accent/10 rounded-lg flex items-center justify-center text-accent"><Activity size={22} /></div>
            Flexural Design (Beams)
          </h1>
          <p className="text-muted text-sm mt-1">Verification to EN 1993-1-1:2005 Cl 6.2.5, 6.2.6 &amp; 6.3.2</p>
        </div>
        <button onClick={handleSave} className="bg-accent hover:bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 transition-colors">
          <Save size={15} /> Save Design
        </button>
      </div>

      {/* ── Inputs | Visualizer grid ── */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">

        {/* ── LEFT: inputs + result + BMD ── */}
        <div className="xl:col-span-4 space-y-4">

          {/* Beam parameters */}
          <div className="bg-surface2 rounded-xl border border-border shadow-sm overflow-hidden">
            <div className="p-3 border-b border-border bg-surface text-[10px] font-black uppercase tracking-widest text-muted">Beam Parameters</div>
            <div className="p-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <ValidatedInput label="Span $L$" unit="m" value={inputs.span} onChange={v => setInputs({ ...inputs, span: v })} min={0.5} />
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-muted uppercase tracking-wide">Loading</label>
                  <select className="w-full px-2 py-2 border border-border rounded-lg text-xs font-bold bg-surface2 text-text"
                    value={inputs.loadingType} onChange={e => setInputs({ ...inputs, loadingType: e.target.value as any })}>
                    <option value="udl">UDL (kN/m)</option>
                    <option value="point-mid">Point @ Mid (kN)</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <ValidatedInput label={inputs.loadingType === 'udl' ? "Dead $g_k$" : "Dead $G_k$"} unit={inputs.loadingType === 'udl' ? "kN/m" : "kN"} value={inputs.gk} onChange={v => setInputs({ ...inputs, gk: v })} min={0} />
                <ValidatedInput label={inputs.loadingType === 'udl' ? "Live $q_k$" : "Live $Q_k$"} unit={inputs.loadingType === 'udl' ? "kN/m" : "kN"} value={inputs.qk} onChange={v => setInputs({ ...inputs, qk: v })} min={0} />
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

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-muted uppercase tracking-wide">LTB Restraint</label>
                <div className="grid grid-cols-2 gap-2 p-1 bg-surface border border-border rounded-lg">
                  {[['Restrained', true], ['Unrestrained', false]].map(([label, val]: any) => (
                    <button key={String(val)} onClick={() => setInputs({ ...inputs, isFullyRestrained: val })}
                      className={cn("py-1.5 text-[10px] font-bold rounded-md transition-all",
                        inputs.isFullyRestrained === val ? "bg-surface2 text-accent shadow-sm" : "text-muted")}>
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              {!inputs.isFullyRestrained && (
                <ValidatedInput label="LTB Length $L_c$" unit="m" value={inputs.lc} onChange={v => setInputs({ ...inputs, lc: v })} min={0.1} />
              )}
            </div>
          </div>

          {/* Utilization card */}
          <div className={cn("p-5 rounded-2xl text-white shadow-lg", R.isPass ? "bg-green-900" : "bg-red-900")}>
            <div className="flex justify-between items-start mb-2">
              <span className="text-[10px] font-black uppercase tracking-widest opacity-70">Max Utilization</span>
              <span className={cn("flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black border",
                R.isPass ? "bg-green-400/20 border-green-300/40" : "bg-red-400/20 border-red-300/40")}>
                {R.isPass ? <CheckCircle2 size={11} /> : <AlertTriangle size={11} />} {R.isPass ? 'PASS' : 'FAIL'}
              </span>
            </div>
            <div className="text-5xl font-black italic mb-3">{(R.utilization.overall * 100).toFixed(1)}<span className="text-lg font-normal ml-1 opacity-50">%</span></div>
            <div className="w-full bg-white/10 rounded-full h-1.5 mb-3">
              <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(R.utilization.overall * 100, 100)}%`, background: R.isPass ? '#4ade80' : '#f87171' }} />
            </div>
            <div className="grid grid-cols-2 gap-1 text-[9px] font-bold opacity-60 uppercase">
              {[
                ['Moment', (R.utilization.moment * 100).toFixed(0) + '%'],
                ['Shear', (R.utilization.shear * 100).toFixed(0) + '%'],
                ...(!inputs.isFullyRestrained ? [['LTB', (R.utilization.buckling * 100).toFixed(0) + '%']] : []),
                ['Deflection', (R.utilization.deflection * 100).toFixed(0) + '%'],
              ].map(([k, v]) => <div key={k}>{k}: {v}</div>)}
            </div>
          </div>

          {/* Design summary */}
          <div className="bg-surface2 rounded-xl border border-border p-4 space-y-2">
            <p className="text-[10px] font-black uppercase tracking-widest text-muted mb-1">Design Summary</p>
            {[
              [<InlineMath math="M_{Ed}" />, `${R.mEd.toFixed(1)} kNm`],
              [<InlineMath math="V_{Ed}" />, `${R.vEd.toFixed(1)} kN`],
              [<InlineMath math={inputs.isFullyRestrained ? 'M_{c,Rd}' : 'M_{b,Rd}'} />, `${(inputs.isFullyRestrained ? R.mcRd : R.mbRd).toFixed(1)} kNm`],
              [<InlineMath math="V_{pl,Rd}" />, `${R.vPlRd.toFixed(1)} kN`],
              ['δ max', `${R.deltaMax.toFixed(1)} mm`],
              ['δ limit (L/360)', `${R.deltaLimit.toFixed(1)} mm`],
            ].map(([k, v], i) => (
              <div key={i} className="flex justify-between text-xs py-1 border-b border-border last:border-0">
                <span className="text-muted">{k}</span>
                <span className="font-bold">{v}</span>
              </div>
            ))}
          </div>

          {/* BMD */}
          <div className="bg-surface2 p-4 rounded-xl border border-border shadow-sm">
            <h3 className="text-[10px] font-black uppercase tracking-widest text-muted mb-3">Bending Moment Diagram</h3>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={bmdData} margin={{ top: 5, right: 5, bottom: 5, left: -15 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis dataKey="x" tick={{ fontSize: 9 }} label={{ value: 'x (m)', position: 'insideBottomRight', fontSize: 9 }} />
                  <YAxis tick={{ fontSize: 9 }} />
                  <Tooltip formatter={(v: any) => `${v} kNm`} />
                  <Area type="monotone" dataKey="M" stroke="#22c55e" fill="#22c55e33" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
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
            designForce={inputs.loadingType === 'udl' ? undefined : R.mEd}
            udl={inputs.loadingType === 'udl' ? R.wEd : undefined}
            length={inputs.span * 1000}
            orientation="horizontal"
            leftSupport="pinned"
            rightSupport="pinned"
            loadKind="flexural"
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
        <div id="flex-calc-anchor" className="animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="bg-surface2 rounded-xl border border-border shadow-sm overflow-hidden">

            {/* Sheet header */}
            <div className="border-t-[6px] border-accent px-6 py-4 border-b border-border bg-surface">
              <div className="flex justify-between items-start">
                <div>
                  <h2 className="text-lg font-black uppercase tracking-tight text-text">Structural Design Verification</h2>
                  <div className="flex gap-4 mt-0.5 text-[10px] font-bold text-muted uppercase tracking-widest">
                    <span>Eurocode 3 — Beam Design</span>
                    <span>EN 1993-1-1:2005</span>
                  </div>
                </div>
                <span className="text-2xl font-black italic select-none" style={{ color: 'rgba(139,148,158,0.2)' }}>SteelEC3</span>
              </div>
              <div className="grid grid-cols-4 gap-4 mt-4 pt-3 border-t border-border">
                {[['Member', inputs.section.name], ['Ref', `EC3-BEAM-${inputs.section.name}`], ['Date', new Date().toLocaleDateString()], ['Sheet', '1 of 1']].map(([k, v]) => (
                  <div key={k}>
                    <p className="text-[8px] font-black text-muted uppercase">{k}</p>
                    <p className="text-[11px] font-bold text-text truncate">{v}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-6 space-y-4">

              {/* Step 1 – Design load */}
              <Step num={1} title="ULS Design Load" clause="EN 1990 Eq.(6.10)">
                <Row formula={`w_{Ed} = 1.35\\,G_k + 1.50\\,Q_k`}
                  sub={`1.35 \\times ${inputs.gk} + 1.50 \\times ${inputs.qk}`}
                  result={`${R.wEd.toFixed(2)}`} unit={inputs.loadingType === 'udl' ? 'kN/m' : 'kN'} />
              </Step>

              {/* Step 2 – MEd & VEd */}
              <Step num={2} title="Bending Moment & Shear Force" clause="Static Analysis">
                {inputs.loadingType === 'udl' ? (
                  <>
                    <Row formula={`M_{Ed} = \\frac{w_{Ed} L^2}{8}`}
                      sub={`\\frac{${R.wEd.toFixed(2)} \\times {${inputs.span}}^{2}}{8}`}
                      result={`${R.mEd.toFixed(1)}`} unit="kNm" isKey />
                    <Row formula={`V_{Ed} = \\frac{w_{Ed} L}{2}`}
                      sub={`\\frac{${R.wEd.toFixed(2)} \\times ${inputs.span}}{2}`}
                      result={`${R.vEd.toFixed(1)}`} unit="kN" />
                  </>
                ) : (
                  <>
                    <Row formula={`M_{Ed} = \\frac{P_{Ed} L}{4}`}
                      sub={`\\frac{${R.wEd.toFixed(2)} \\times ${inputs.span}}{4}`}
                      result={`${R.mEd.toFixed(1)}`} unit="kNm" isKey />
                    <Row formula={`V_{Ed} = \\frac{P_{Ed}}{2}`}
                      sub={`\\frac{${R.wEd.toFixed(2)}}{2}`}
                      result={`${R.vEd.toFixed(1)}`} unit="kN" />
                  </>
                )}
              </Step>

              {/* Step 3 – Classification */}
              <Step num={3} title="Cross-Section Classification" clause="Cl 5.5 Table 5.2">
                <div className="grid grid-cols-3 gap-3 text-xs">
                  {([
                    [<InlineMath math="f_y" />, `${R.fy} N/mm²`],
                    [<InlineMath math="\varepsilon = \sqrt{235/f_y}" />, (Math.sqrt(235 / R.fy)).toFixed(3)],
                    ['Section Class', `Class ${R.sectionClass}`],
                    [<InlineMath math={R.sectionClass <= 2 ? 'W_y = W_{pl,y}' : 'W_y = W_{el,y}'} />,
                      R.sectionClass <= 2 ? `${(inputs.section.Wpl_y / 1000).toFixed(0)} cm³` : `${(inputs.section.Wel_y / 1000).toFixed(0)} cm³`],
                    [<InlineMath math="A_v" />, `${R.Av.toFixed(0)} mm²`],
                    ['Moment capacity', R.sectionClass <= 2 ? 'Plastic' : 'Elastic'],
                  ] as [React.ReactNode, React.ReactNode][]).map(([k, v], i) => (
                    <div key={i} className="flex flex-col py-1.5 border-b border-border">
                      <span className="text-muted">{k}</span>
                      <span className="font-bold">{v}</span>
                    </div>
                  ))}
                </div>
              </Step>

              {/* Step 4 – Shear */}
              <Step num={4} title="Shear Resistance" clause="Cl 6.2.6" status={R.utilization.shear <= 1 ? 'pass' : 'fail'}>
                <Row formula={`A_v = A - 2bt_f + (t_w+2r)t_f`}
                  sub={`${inputs.section.A} - 2(${inputs.section.b})(${inputs.section.tf}) + (${inputs.section.tw}+2\\times${inputs.section.r})(${inputs.section.tf})`}
                  result={`${R.Av.toFixed(0)}`} unit="mm²" />
                <Row formula={`V_{pl,Rd} = \\frac{A_v (f_y/\\sqrt{3})}{\\gamma_{M0}}`}
                  sub={`\\frac{${R.Av.toFixed(0)} \\times (${R.fy}/\\sqrt{3})}{${gammaM0} \\times 10^3}`}
                  result={`${R.vPlRd.toFixed(1)}`} unit="kN"
                  check={{ val: R.vEd, limit: R.vPlRd, labelPass: 'VEd ≤ Vpl,Rd ✓', labelFail: 'VEd > Vpl,Rd ✗' }} isKey />
              </Step>

              {/* Step 5 – Moment / LTB */}
              <Step num={5}
                title={inputs.isFullyRestrained ? "Cross-Section Moment Resistance" : "Lateral-Torsional Buckling Check"}
                clause={inputs.isFullyRestrained ? "Cl 6.2.5" : "Cl 6.3.2"}
                status={R.utilization.moment <= 1 ? 'pass' : 'fail'}>
                {inputs.isFullyRestrained ? (
                  <Row formula={`M_{c,Rd} = \\frac{W_{pl,y} f_y}{\\gamma_{M0}}`}
                    sub={`\\frac{${inputs.section.Wpl_y} \\times ${R.fy}}{${gammaM0} \\times 10^6}`}
                    result={`${R.mcRd.toFixed(1)}`} unit="kNm"
                    check={{ val: R.mEd, limit: R.mcRd, labelPass: 'MEd ≤ Mc,Rd ✓', labelFail: 'MEd > Mc,Rd ✗' }} isKey />
                ) : (
                  <>
                    <Row formula={`M_{cr} = C_1 \\frac{\\pi^2 EI_z}{L_c^2}\\sqrt{\\frac{I_w}{I_z} + \\frac{L_c^2 G I_t}{\\pi^2 E I_z}}`}
                      sub={`C_1=1.0, \\; L_c=${inputs.lc}\\,\\mathrm{m}`}
                      result={`${R.mcr.toFixed(1)}`} unit="kNm" />
                    <Row formula={`\\bar{\\lambda}_{LT} = \\sqrt{\\frac{W_y f_y}{M_{cr}}}`}
                      sub={`\\sqrt{\\frac{${R.Wy} \\times ${R.fy}}{${R.mcr.toFixed(1)} \\times 10^6}}`}
                      result={R.lambdaBarLT.toFixed(3)} />
                    {R.lambdaBarLT > 0.2 && (
                      <>
                        <Row formula={`\\Phi_{LT} = 0.5\\left[1 + \\alpha_{LT}(\\bar{\\lambda}_{LT}-0.2) + \\bar{\\lambda}_{LT}^2\\right]`}
                          sub={`0.5\\left[1 + 0.34\\left(${R.lambdaBarLT.toFixed(3)}-0.2\\right) + {${R.lambdaBarLT.toFixed(3)}}^{2}\\right]`}
                          result={R.phiLT.toFixed(3)} />
                        <Row formula={`\\chi_{LT} = \\frac{1}{\\Phi_{LT}+\\sqrt{\\Phi_{LT}^2-\\bar{\\lambda}_{LT}^2}} \\leq 1.0`}
                          sub={`\\frac{1}{{${R.phiLT.toFixed(3)}}+\\sqrt{{${R.phiLT.toFixed(3)}}^{2}-{${R.lambdaBarLT.toFixed(3)}}^{2}}}`}
                          result={R.chiLT.toFixed(3)} />
                      </>
                    )}
                    <Row formula={`M_{b,Rd} = \\frac{\\chi_{LT} W_y f_y}{\\gamma_{M1}}`}
                      sub={`\\frac{${R.chiLT.toFixed(3)} \\times ${R.Wy} \\times ${R.fy}}{${gammaM1} \\times 10^6}`}
                      result={`${R.mbRd.toFixed(1)}`} unit="kNm"
                      check={{ val: R.mEd, limit: R.mbRd, labelPass: 'MEd ≤ Mb,Rd ✓', labelFail: 'MEd > Mb,Rd ✗' }} isKey />
                  </>
                )}
              </Step>

              {/* Step 6 – Deflection */}
              <Step num={6} title="Serviceability Deflection Check (SLS)" clause="Cl 7.2" status={R.utilization.deflection <= 1 ? 'pass' : 'fail'}>
                {inputs.loadingType === 'udl' ? (
                  <Row formula={`\\delta_{max} = \\frac{5\\,w_{SLS}\\,L^4}{384\\,E\\,I_y}`}
                    sub={`\\frac{5 \\times ${(R.wSLS / 1000).toFixed(4)} \\times {${(inputs.span * 1000).toFixed(0)}}^{4}}{384 \\times 210000 \\times ${inputs.section.Iy}}`}
                    result={`${R.deltaMax.toFixed(1)}`} unit="mm" />
                ) : (
                  <Row formula={`\\delta_{max} = \\frac{P_{SLS}\\,L^3}{48\\,E\\,I_y}`}
                    sub={`\\frac{${(R.wSLS * 1000).toFixed(0)} \\times {${(inputs.span * 1000).toFixed(0)}}^{3}}{48 \\times 210000 \\times ${inputs.section.Iy}}`}
                    result={`${R.deltaMax.toFixed(1)}`} unit="mm" />
                )}
                <Row formula={`\\delta_{limit} = \\frac{L}{360}`}
                  sub={`\\frac{${(inputs.span * 1000).toFixed(0)}}{360}`}
                  result={`${R.deltaLimit.toFixed(1)}`} unit="mm"
                  check={{ val: R.deltaMax, limit: R.deltaLimit, labelPass: 'δmax ≤ L/360 ✓', labelFail: 'δmax > L/360 ✗' }} isKey />
              </Step>
            </div>

            {/* Report button */}
            <div className="px-6 pb-6 pt-2">
              <ReportButton onClick={handleReport} label="Generate PDF Report — Flexural Design" />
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
