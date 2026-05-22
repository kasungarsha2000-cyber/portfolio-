import React, { useState, useMemo } from 'react';
import { InlineMath, BlockMath } from '@/components/ui/Math';
import { useSteelStore } from '@/store/steelStore';
import { ALL_SECTIONS, SECTIONS_BY_TYPE, SECTION_TYPE_LABELS, type SectionType } from '@/data/steelSections';
import { calculateTensionResistance } from '@/utils/tensionEngine';
import type { TensionDesignInputs } from '@/utils/tensionEngine';
import { useResultsStore } from '@/store/resultsStore';
import ValidatedInput from '@/components/ui/ValidatedInput';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { ShieldCheck, CheckCircle2, AlertTriangle, Save, FileText, ChevronDown, ChevronRight, Calculator, RefreshCw } from 'lucide-react';
import MemberVisualizer from '@/components/diagrams/MemberVisualizer';
import ReportButton from '@/components/ui/ReportButton';
import { printTensionReport } from '@/utils/reportPrinter';

// ─── Re-usable calculation row ────────────────────────────────────────────────
interface CalcRowProps {
  symbol: string;
  formula?: string;
  substitution?: string;
  result: string;
  unit?: string;
  clause?: string;
  isResult?: boolean;
}
function CalcRow({ symbol, formula, substitution, result, unit, clause, isResult }: CalcRowProps) {
  const { setActiveClause } = useSteelStore();
  return (
    <div className={cn("py-3 border-b border-border last:border-0", isResult && "bg-accent/10 -mx-4 px-4 rounded")}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          {formula && (
            <div className="text-center mb-1">
              <BlockMath math={formula} />
            </div>
          )}
          {substitution && (
            <div className="text-center opacity-60 scale-90 origin-center">
              <BlockMath math={`= ${substitution}`} />
            </div>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0 mt-1">
          {clause && (
            <span 
              onClick={(e) => {
                e.stopPropagation();
                setActiveClause(clause);
              }}
              className="text-[9px] font-bold text-muted hover:text-white bg-surface hover:bg-surface4 px-1.5 py-0.5 rounded border border-border cursor-pointer transition-all duration-200"
              title="Click to view Eurocode reference detail"
            >
              {clause}
            </span>
          )}
          <div className={cn("font-mono font-black text-sm px-3 py-1.5 rounded border", isResult ? "bg-accent/20 text-accent border-accent/40 text-base" : "bg-surface text-text border-border")}>
            {result}{unit && <span className="text-xs font-normal ml-1 opacity-70">{unit}</span>}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Collapsible step ────────────────────────────────────────────────────────
interface StepProps {
  num: number;
  title: string;
  clause: string;
  status?: 'pass' | 'fail' | 'info';
  children: React.ReactNode;
  defaultOpen?: boolean;
}
function Step({ num, title, clause, status, children, defaultOpen = true }: StepProps) {
  const [open, setOpen] = useState(defaultOpen);
  const { setActiveClause } = useSteelStore();
  return (
    <div className={cn("rounded-lg border overflow-hidden", status === 'fail' ? "border-red-700/50" : status === 'pass' ? "border-green-700/50" : "border-border")}>
      <button
        onClick={() => setOpen(!open)}
        className={cn("w-full flex items-center gap-3 px-4 py-3 text-left transition-colors",
          status === 'fail' ? "bg-red-900/20 hover:bg-red-900/30" : status === 'pass' ? "bg-green-900/20 hover:bg-green-900/30" : "bg-surface hover:bg-surface/80")}
      >
        <span className="w-6 h-6 rounded bg-surface text-text text-[10px] font-black flex items-center justify-center shrink-0 border border-border">{num}</span>
        <span className="font-bold text-sm text-text flex-1">{title}</span>
        <span 
          onClick={(e) => {
            e.stopPropagation();
            setActiveClause(clause);
          }}
          className="text-[9px] font-bold text-muted hover:text-white bg-surface/60 hover:bg-surface4 px-2 py-0.5 rounded border border-border cursor-pointer transition-all duration-200"
          title="Click to view Eurocode reference detail"
        >
          {clause}
        </span>
        {status === 'pass' && <CheckCircle2 size={16} className="text-success shrink-0" />}
        {status === 'fail' && <AlertTriangle size={16} className="text-danger shrink-0" />}
        {open ? <ChevronDown size={14} className="text-muted shrink-0" /> : <ChevronRight size={14} className="text-muted shrink-0" />}
      </button>
      {open && <div className="px-4 py-4 bg-surface2">{children}</div>}
    </div>
  );
}

// ─── Main Component ──────────────────────────────────────────────────────────
export default function TensionDesign() {
  const { steelGrade, gammaM0, gammaM2 } = useSteelStore();
  const addMemberResult = useResultsStore(s => s.addMemberResult);

  const [inputs, setInputs] = useState<TensionDesignInputs>({
    gk: 200,
    qk: 153.33,
    section: ALL_SECTIONS[0],
    grade: steelGrade,
    connectionType: 'bolted',
    sectionConfig: 'bolted-connection',
    numBoltRows: 2,
    boltDiameter: 20,
    numBoltsPerRow: 2,
    p1: 60,
    p2: 60,
    e1: 40,
    e2: 40,
    legConnected: 'longer',
    isEccentric: false,
  });

  useMemo(() => { setInputs(p => ({ ...p, grade: steelGrade })); }, [steelGrade]);

  // ── Section family filter & member geometry ──
  const [sectionType, setSectionType] = useState<SectionType>('UB');
  const [length, setLength] = useState<number>(3000);
  const [leftSupport, setLeftSupport] = useState<'fixed' | 'pinned' | 'roller'>('pinned');
  const [rightSupport, setRightSupport] = useState<'fixed' | 'pinned' | 'roller'>('pinned');

  // Section list filtered by selected family
  const sectionList = useMemo(() => {
    const list = SECTIONS_BY_TYPE[sectionType];
    return list && list.length > 0 ? list : ALL_SECTIONS;
  }, [sectionType]);

  // When the section family changes, default to its first section
  useMemo(() => {
    const list = SECTIONS_BY_TYPE[sectionType];
    if (list && list.length > 0 && !list.find(s => s.id === inputs.section.id)) {
      setInputs(p => ({ ...p, section: list[0] }));
    }
  }, [sectionType, inputs.section.id]);

  const R = useMemo(() => calculateTensionResistance(inputs, gammaM0, gammaM2), [inputs, gammaM0, gammaM2]);

  const pct = (R.utilization * 100).toFixed(1);
  const statusPass = R.isPass;

  // Whether to show the calculation sheet. Hidden until user clicks "Generate".
  const [showCalc, setShowCalc] = useState(false);

  const handleGenerate = () => {
    setShowCalc(true);
    // Scroll the sheet into view a tick later (after render)
    requestAnimationFrame(() => {
      const el = document.getElementById('calc-sheet-anchor');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const handleSave = () => {
    addMemberResult({
      id: `tension-${Date.now()}`,
      title: `Tension: ${inputs.section.name}`,
      type: 'tension',
      steps: [],
      timestamp: Date.now(),
    });
    toast.success('Tension design saved to Results.');
  };

  const handleReport = () => {
    printTensionReport(inputs, R, gammaM0, gammaM2, length, leftSupport, rightSupport);
  };

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start gap-4 border-b border-border pb-6">
        <div>
          <h1 className="text-2xl font-bold text-text flex items-center gap-3">
            <div className="w-10 h-10 bg-accent/10 rounded-lg flex items-center justify-center text-accent"><ShieldCheck size={22} /></div>
            Tension Member Design
          </h1>
          <p className="text-muted text-sm mt-1">Verification to EN 1993-1-1:2005 Cl 6.2.3 &amp; Cl 6.2.4</p>
        </div>
        <div className="flex gap-2">
          <button onClick={handleSave} className="bg-accent hover:bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 transition-colors">
            <Save size={15} /> Save Design
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* ── Inputs ── */}
        <div className="xl:col-span-4 space-y-4">
          <div className="bg-surface2 rounded-xl border border-border shadow-sm overflow-hidden">
            <div className="p-3 border-b border-border bg-surface text-[10px] font-black uppercase tracking-widest text-muted">Parameters</div>
            <div className="p-4 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <ValidatedInput label="Dead Load $G_k$" unit="kN" value={inputs.gk}
                  onChange={v => setInputs({ ...inputs, gk: v })} min={0} />
                <ValidatedInput label="Live Load $Q_k$" unit="kN" value={inputs.qk}
                  onChange={v => setInputs({ ...inputs, qk: v })} min={0} />
              </div>
              <div className="bg-surface p-2.5 rounded text-[10px] font-bold text-text border border-border flex justify-between items-center">
                <span>DESIGN AXIAL FORCE (<InlineMath math="N_{Ed}"/>)</span>
                <span className="text-sm">{R.nEd.toFixed(1)} kN</span>
              </div>

              {/* Section family filter */}
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-muted uppercase tracking-wide">Section Type</label>
                <div className="grid grid-cols-3 gap-1 p-1 bg-surface border border-border rounded-lg">
                  {(['UB','UC','SHS','RHS','CHS','L','C','T'] as SectionType[]).map(t => {
                    const list = SECTIONS_BY_TYPE[t];
                    const disabled = !list || list.length === 0;
                    return (
                      <button key={t}
                        disabled={disabled}
                        onClick={() => setSectionType(t)}
                        title={SECTION_TYPE_LABELS[t]}
                        className={cn(
                          "py-1.5 text-[10px] font-black rounded-md transition-all",
                          sectionType === t
                            ? "bg-accent text-white shadow-sm"
                            : disabled ? "text-muted/40 cursor-not-allowed" : "text-muted hover:bg-surface2"
                        )}>
                        {t}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[9px] mt-1" style={{ color: 'var(--color-text-muted)' }}>
                  {SECTION_TYPE_LABELS[sectionType]}
                </p>
              </div>

              {/* Section size */}
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-muted uppercase tracking-wide">Section Size</label>
                <select className="w-full px-3 py-2 border border-border rounded-lg text-sm font-bold text-text bg-surface2"
                  value={inputs.section.id}
                  onChange={e => { const s = sectionList.find(x => x.id === e.target.value); if (s) setInputs({ ...inputs, section: s }); }}>
                  {sectionList.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                <p className="text-[9px]" style={{ color: 'var(--color-text-muted)' }}>
                  {sectionList.length} size{sectionList.length === 1 ? '' : 's'} available
                </p>
              </div>

              {/* Member length & supports */}
              <div className="grid grid-cols-2 gap-3 pt-2 border-t" style={{ borderColor: 'var(--color-border-sub)' }}>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-muted uppercase tracking-wide">Length L</label>
                  <div className="relative">
                    <input type="number" min={100} step={100}
                      className="w-full px-2 py-1.5 pr-8 border border-border rounded text-xs font-bold bg-surface2 text-text"
                      value={length} onChange={e => setLength(+e.target.value)}/>
                    <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[9px] font-bold text-muted">mm</span>
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-muted uppercase tracking-wide">Support</label>
                  <div className="grid grid-cols-2 gap-1">
                    <select className="px-1.5 py-1.5 border border-border rounded text-[10px] font-bold bg-surface2 text-text"
                      value={leftSupport} onChange={e => setLeftSupport(e.target.value as any)}>
                      <option value="pinned">L: Pin</option>
                      <option value="fixed">L: Fix</option>
                      <option value="roller">L: Rol</option>
                    </select>
                    <select className="px-1.5 py-1.5 border border-border rounded text-[10px] font-bold bg-surface2 text-text"
                      value={rightSupport} onChange={e => setRightSupport(e.target.value as any)}>
                      <option value="pinned">R: Pin</option>
                      <option value="fixed">R: Fix</option>
                      <option value="roller">R: Rol</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-muted uppercase tracking-wide">Connection Type</label>
                <div className="grid grid-cols-2 gap-2 p-1 bg-surface border border-border rounded-lg">
                  {(['welded', 'bolted'] as const).map(t => (
                    <button key={t} onClick={() => setInputs({ ...inputs, connectionType: t, sectionConfig: t === 'welded' ? 'full' : 'bolted-connection' })}
                      className={cn("py-1.5 text-[10px] font-bold rounded-md capitalize transition-all",
                        inputs.connectionType === t ? "bg-surface2 text-accent shadow-sm" : "text-muted")}>
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {inputs.connectionType === 'bolted' && (
                <div className="space-y-4 pt-3 border-t border-border">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-muted uppercase tracking-wide">Bolt Size</label>
                      <select className="w-full px-2 py-1.5 border border-border rounded text-xs font-bold bg-surface2 text-text"
                        value={inputs.boltDiameter} onChange={e => setInputs({ ...inputs, boltDiameter: +e.target.value })}>
                        {[16, 20, 22, 24, 27, 30].map(d => <option key={d} value={d}>M{d}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-muted uppercase tracking-wide">Bolts per row</label>
                      <input type="number" min={1} max={4} className="w-full px-2 py-1.5 border border-border rounded text-xs font-bold bg-surface2 text-text"
                        value={inputs.numBoltsPerRow} onChange={e => setInputs({ ...inputs, numBoltsPerRow: +e.target.value })} />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-muted uppercase tracking-wide">Number of Bolt Rows</label>
                    <select className="w-full px-2 py-1.5 border border-border rounded text-xs font-bold bg-surface2 text-text"
                      value={inputs.numBoltRows} onChange={e => setInputs({ ...inputs, numBoltRows: +e.target.value })}>
                      <option value={1}>1 Row</option>
                      <option value={2}>2 Rows</option>
                      <option value={3}>3+ Rows</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <ValidatedInput label="End Dist. $e_1$" unit="mm" value={inputs.e1} onChange={v => setInputs({ ...inputs, e1: v })} min={20} />
                    <ValidatedInput label="Edge Dist. $e_2$" unit="mm" value={inputs.e2} onChange={v => setInputs({ ...inputs, e2: v })} min={20} />
                  </div>
                  <ValidatedInput label="Bolt pitch $p_1$" unit="mm" value={inputs.p1}
                    onChange={v => setInputs({ ...inputs, p1: v })} min={30} />
                </div>
              )}
            </div>
          </div>

          {/* Result card */}
          <div className={cn("p-5 rounded-2xl text-white shadow-lg", statusPass ? "bg-green-900" : "bg-red-900")}>
            <div className="flex justify-between items-start mb-3">
              <span className="text-[10px] font-black uppercase tracking-widest opacity-70">Utilization Ratio</span>
              <span className={cn("flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black border",
                statusPass ? "bg-green-400/20 border-green-300/40" : "bg-red-400/20 border-red-300/40")}>
                {statusPass ? <CheckCircle2 size={11} /> : <AlertTriangle size={11} />}
                {statusPass ? 'PASS' : 'FAIL'}
              </span>
            </div>
            <div className="text-5xl font-black italic mb-3">{pct}<span className="text-lg font-normal ml-1 opacity-50">%</span></div>
            <div className="w-full bg-white/10 rounded-full h-1.5 mb-3">
              <div className="h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.min(R.utilization * 100, 100)}%`, background: R.isPass ? '#4ade80' : '#f87171' }} />
            </div>
            <div className="grid grid-cols-2 gap-1 text-[9px] font-bold opacity-60 uppercase">
              <div><InlineMath math="N_{Ed}" /> = {R.nEd.toFixed(1)} kN</div>
              <div><InlineMath math="N_{t,Rd}" /> = {R.ntRd.toFixed(1)} kN</div>
              <div><InlineMath math="N_{pl,Rd}" /> = {R.nPlRd.toFixed(1)} kN</div>
              <div><InlineMath math="N_{u,Rd}" /> = {R.nURd.toFixed(1)} kN</div>
            </div>
          </div>
        </div>

        {/* ── Visualizer column ── */}
        <div className="xl:col-span-8 space-y-4">
          <MemberVisualizer
            section={inputs.section}
            connectionType={inputs.connectionType}
            boltDiameter={inputs.boltDiameter}
            numBoltRows={inputs.numBoltRows}
            numBoltsPerRow={inputs.numBoltsPerRow}
            e1={inputs.e1}
            e2={inputs.e2}
            p1={inputs.p1}
            designForce={R.nEd}
            length={length}
            leftSupport={leftSupport}
            rightSupport={rightSupport}
            loadKind="tension"
            orientation="horizontal"
          />

          {/* Generate Calculation Button */}
          <button
            onClick={handleGenerate}
            className="w-full flex items-center justify-center gap-3 py-4 rounded-xl font-bold text-white shadow-md transition-all hover:shadow-lg hover:scale-[1.01]"
            style={{
              backgroundColor: 'var(--color-accent)',
              fontFamily: 'Inter, sans-serif',
              letterSpacing: '0.02em',
            }}
          >
            {showCalc ? <RefreshCw size={18} /> : <Calculator size={18} />}
            <span className="text-sm uppercase tracking-widest">
              {showCalc ? 'Regenerate Calculation' : 'Generate Calculation'}
            </span>
          </button>

          {!showCalc && (
            <div
              className="px-4 py-3 rounded-lg text-[11px] text-center"
              style={{
                backgroundColor: 'var(--color-surface)',
                border: '1px dashed var(--color-border)',
                color: 'var(--color-text-muted)',
              }}
            >
              Configure parameters then click <b style={{ color: 'var(--color-text)' }}>Generate Calculation</b> to produce the verification sheet.
            </div>
          )}
        </div>
      </div>

      {/* ── Calculation Sheet (full width, after Generate) ── */}
      {showCalc && (
        <div id="calc-sheet-anchor" className="animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="bg-surface2 rounded-xl border border-border shadow-sm overflow-hidden">
            <div className="border-t-[6px] border-accent px-6 py-4 border-b border-border bg-surface">
              <div className="flex justify-between items-start">
                <div>
                  <h2 className="text-lg font-black uppercase tracking-tight text-text">Structural Design Verification</h2>
                  <div className="flex gap-4 mt-0.5 text-[10px] font-bold text-muted uppercase tracking-widest">
                    <span>Eurocode 3 — Tension</span>
                    <span>EN 1993-1-1:2005</span>
                  </div>
                </div>
                <span className="text-2xl font-black italic select-none" style={{ color: 'rgba(139,148,158,0.2)' }}>SteelEC3</span>
              </div>
              <div className="grid grid-cols-4 gap-4 mt-4 pt-3 border-t border-border">
                {[
                  ['Member', `${inputs.section.name}`],
                  ['Ref', `EC3-TEN-${inputs.section.name}`],
                  ['Date', new Date().toLocaleDateString()],
                  ['Sheet', '1 of 1'],
                ].map(([k, v]) => (
                  <div key={k}>
                    <p className="text-[8px] font-black text-muted uppercase">{k}</p>
                    <p className="text-[11px] font-bold text-text truncate">{v}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-6 space-y-4">
              {/* Step 1 */}
              <Step num={1} title="Design Data" clause="Cl 3.2">
                <div className="grid grid-cols-2 gap-x-8 gap-y-1 text-sm">
                  <div className="flex justify-between py-1 border-b border-border">
                    <span className="text-muted font-medium">Grade</span>
                    <span className="font-bold">{inputs.grade}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-border">
                    <span className="text-muted font-medium">Section</span>
                    <span className="font-bold">{inputs.section.name}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-border">
                    <span className="text-muted font-medium"><InlineMath math="f_y" /></span>
                    <span className="font-bold">{R.fy} N/mm²</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-border">
                    <span className="text-muted font-medium"><InlineMath math="f_u" /></span>
                    <span className="font-bold">{R.fu} N/mm²</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-border">
                    <span className="text-muted font-medium"><InlineMath math="\\gamma_{M0}" /></span>
                    <span className="font-bold">{gammaM0}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-border">
                    <span className="text-muted font-medium"><InlineMath math="\\gamma_{M2}" /></span>
                    <span className="font-bold">{gammaM2}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-border">
                    <span className="text-muted font-medium"><InlineMath math="A_g" /></span>
                    <span className="font-bold">{R.ag} mm²</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-border">
                    <span className="text-muted font-medium">Connection</span>
                    <span className="font-bold capitalize">{inputs.connectionType}</span>
                  </div>
                </div>
              </Step>

              {/* Step 2 – Net Area */}
              {inputs.connectionType === 'bolted' && (
                <Step num={2} title="Net Area Calculation" clause="Cl 6.2.2.2">
                  <CalcRow
                    symbol="d0"
                    formula={`d_0 = d + ${inputs.boltDiameter <= 24 ? '2' : '3'}\\,\\mathrm{mm}`}
                    substitution={`${inputs.boltDiameter} + ${inputs.boltDiameter <= 24 ? '2' : '3'}`}
                    result={`${R.d0}`} unit="mm" clause="EC3-1-8 T3.1"
                  />
                  <CalcRow
                    symbol="Anet"
                    formula={`A_{net} = A_g - n \\cdot d_0 \\cdot t_f`}
                    substitution={`${R.ag} - ${inputs.numBoltsPerRow} \\times ${R.d0} \\times ${R.t_used}`}
                    result={`${R.anet.toFixed(0)}`} unit="mm²"
                  />
                </Step>
              )}

              {/* Step 3 – Plastic Resistance */}
              <Step num={inputs.connectionType === 'bolted' ? 3 : 2} title="Design Plastic Resistance" clause="Cl 6.2.3 Eq.(6.6)">
                <CalcRow
                  symbol="NplRd"
                  formula={`N_{pl,Rd} = \\frac{A_g \\cdot f_y}{\\gamma_{M0}}`}
                  substitution={`\\frac{${R.ag} \\times ${R.fy}}{${gammaM0} \\times 10^3}`}
                  result={`${R.nPlRd.toFixed(1)}`} unit="kN"
                />
              </Step>

              {/* Step 4 – Ultimate Resistance */}
              <Step num={inputs.connectionType === 'bolted' ? 4 : 3} title="Design Ultimate Resistance" clause="Cl 6.2.3 Eq.(6.7)">
                {inputs.sectionConfig === 'angle-one-leg' ? (
                  <>
                    <div className="mb-3 p-3 bg-amber-900/20 rounded border border-amber-700/30 text-xs text-amber-300">
                      Angle connected by one leg → β factor applies (EC3-1-8 Table 3.8)
                    </div>
                    <CalcRow symbol="beta" formula={`\\beta = ${R.beta}`} substitution={`${inputs.numBoltRows} \\text{ bolt rows}`} result={`${R.beta}`} />
                    <CalcRow
                      symbol="NuRd"
                      formula={`N_{u,Rd} = \\frac{\\beta \\cdot A_{net} \\cdot f_u}{\\gamma_{M2}}`}
                      substitution={`\\frac{${R.beta} \\times ${R.anet.toFixed(0)} \\times ${R.fu}}{${gammaM2} \\times 10^3}`}
                      result={`${R.nURd.toFixed(1)}`} unit="kN"
                    />
                  </>
                ) : (
                  <CalcRow
                    symbol="NuRd"
                    formula={`N_{u,Rd} = \\frac{0.9 \\cdot A_{net} \\cdot f_u}{\\gamma_{M2}}`}
                    substitution={`\\frac{0.9 \\times ${R.anet.toFixed(0)} \\times ${R.fu}}{${gammaM2} \\times 10^3}`}
                    result={`${R.nURd.toFixed(1)}`} unit="kN"
                  />
                )}
              </Step>

              {/* Step 5 – Governing */}
              <Step num={inputs.connectionType === 'bolted' ? 5 : 4}
                title="Governing Tension Resistance"
                clause="Cl 6.2.3"
                status={statusPass ? 'pass' : 'fail'}>
                <CalcRow
                  symbol="NtRd"
                  formula={`N_{t,Rd} = \\min\\left(N_{pl,Rd},\\; N_{u,Rd}\\right)`}
                  substitution={`\\min(${R.nPlRd.toFixed(1)},\\; ${R.nURd.toFixed(1)})`}
                  result={`${R.ntRd.toFixed(1)}`} unit="kN" isResult
                />
                <div className={cn("mt-3 p-3 rounded-lg text-sm font-bold flex items-center justify-between",
                  statusPass ? "bg-green-900/30 text-success" : "bg-red-900/30 text-danger")}>
                  <span>
                    <InlineMath math={`\\frac{N_{Ed}}{N_{t,Rd}} = \\frac{${R.nEd.toFixed(1)}}{${R.ntRd.toFixed(1)}} = ${R.utilization.toFixed(3)}`} />
                  </span>
                  <span className="flex items-center gap-1">
                    {statusPass ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
                    {statusPass ? '≤ 1.0  ✓ PASS' : '> 1.0  ✗ FAIL'}
                  </span>
                </div>
              </Step>
            </div>

            {/* Report button */}
            <div className="px-6 pb-6 pt-2">
              <ReportButton onClick={handleReport} label="Generate PDF Report — Tension Design" />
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
