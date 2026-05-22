import React, { useState, useMemo } from 'react';
import { InlineMath } from '@/components/ui/Math';
import { Equation, CalculationStep } from '@/components/calculator/CalculationComponents';
import { calculateCombinations } from '@/utils/loadEngine';
import type { Action } from '@/utils/loadEngine';
import { Plus, Trash2, Scale, Info, CheckCircle2, Cog, FileText } from 'lucide-react';
import { cn } from '@/lib/utils';

const DEFAULT_PSI = {
  imposed: { psi0: 0.7, psi1: 0.5, psi2: 0.3 },
  wind: { psi0: 0.6, psi1: 0.2, psi2: 0.0 },
  snow: { psi0: 0.5, psi1: 0.2, psi2: 0.0 },
  permanent: { psi0: 1.0, psi1: 1.0, psi2: 1.0 },
};

export default function LoadCombinations() {
  const [actions, setActions] = useState<Action[]>([
    { id: '1', name: 'Dead Load', type: 'permanent', value: 10, ...DEFAULT_PSI.permanent },
    { id: '2', name: 'Imposed Load', type: 'imposed', value: 5, ...DEFAULT_PSI.imposed },
    { id: '3', name: 'Wind Load', type: 'wind', value: 2, ...DEFAULT_PSI.wind },
  ]);
  const [rule, setRule] = useState<'6.10' | '6.10ab' | 'sls'>('6.10ab');

  const addAction = () => {
    const id = Math.random().toString(36).substr(2, 9);
    setActions([...actions, { id, name: 'New Action', type: 'imposed', value: 0, ...DEFAULT_PSI.imposed }]);
  };

  const removeAction = (id: string) => {
    setActions(actions.filter(a => a.id !== id));
  };

  const updateAction = (id: string, updates: Partial<Action>) => {
    setActions(actions.map(a => {
      if (a.id === id) {
        const newAction = { ...a, ...updates };
        if (updates.type) {
          return { ...newAction, ...DEFAULT_PSI[updates.type as keyof typeof DEFAULT_PSI] };
        }
        return newAction;
      }
      return a;
    }));
  };

  const result = useMemo(() => calculateCombinations(actions, rule), [actions, rule]);

  const Gk = actions.filter(a => a.type === 'permanent').reduce((sum, a) => sum + a.value, 0);
  const variableActions = actions.filter(a => a.type !== 'permanent').sort((a, b) => b.value - a.value);
  const Qk1 = variableActions[0] || { value: 0, psi0: 0, psi1: 0, psi2: 0, name: 'None' };
  const QkiSumPsi0 = variableActions.slice(1).reduce((sum, a) => sum + a.psi0 * a.value, 0);

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-20">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-border pb-6">
        <div>
          <h1 className="text-2xl font-bold text-text tracking-tight flex items-center gap-3">
            <div className="w-10 h-10 bg-accent/10 rounded-lg flex items-center justify-center text-accent">
              <Scale size={24} />
            </div>
            Load Combinations
          </h1>
          <p className="text-muted mt-1 text-sm">Basis of structural design according to EN 1990:2002</p>
        </div>
        <div className="flex bg-surface p-1 rounded-lg border border-border">
          {(['6.10', '6.10ab', 'sls'] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRule(r)}
              className={cn(
                "px-4 py-1.5 text-[10px] font-black rounded-md transition-all uppercase tracking-widest",
                rule === r ? "bg-surface2 text-accent shadow-sm" : "text-muted hover:text-text"
              )}
            >
              {r === '6.10ab' ? '6.10a/b' : r}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Inputs */}
        <div className="lg:col-span-5 space-y-6 sticky top-20 no-print">
          <div className="bg-surface2 rounded-xl border border-border shadow-sm overflow-hidden">
            <div className="p-4 border-b border-border bg-surface flex justify-between items-center">
              <h3 className="text-[10px] font-black uppercase tracking-widest text-text flex items-center gap-2">
                <Cog size={14} className="text-accent" /> Input Actions
              </h3>
              <button 
                onClick={addAction}
                className="p-1.5 bg-accent text-white rounded-md hover:bg-green-600 transition-colors shadow-sm"
              >
                <Plus size={14} />
              </button>
            </div>
            <div className="p-4 space-y-4">
              {actions.map((action) => (
                <div key={action.id} className="p-4 rounded-xl border border-border bg-surface/30 space-y-4 relative group">
                  <button 
                    onClick={() => removeAction(action.id)}
                    className="absolute top-2 right-2 p-1 text-muted/40 hover:text-danger transition-colors opacity-0 group-hover:opacity-100"
                  >
                    <Trash2 size={14} />
                  </button>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-muted uppercase tracking-tight">Name</label>
                      <input 
                        className="w-full px-2 py-1.5 border border-border rounded-md text-xs font-bold text-text bg-surface2"
                        value={action.name} 
                        onChange={(e) => updateAction(action.id, { name: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-muted uppercase tracking-tight">Type</label>
                      <select 
                        value={action.type}
                        onChange={(e) => updateAction(action.id, { type: e.target.value as any })}
                        className="w-full h-8 text-xs font-bold border border-border rounded-md px-2 bg-surface2 text-text"
                      >
                        <option value="permanent">Permanent ($G_k$)</option>
                        <option value="imposed">Imposed ($Q_k$)</option>
                        <option value="wind">Wind ($W_k$)</option>
                        <option value="snow">Snow ($S_k$)</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    <div className="space-y-1 col-span-1">
                      <label className="text-[10px] font-bold text-muted uppercase tracking-tight">Value</label>
                      <input 
                        type="number" 
                        className="w-full px-2 py-1 border border-border rounded-md text-xs font-black text-text bg-surface2"
                        value={action.value} 
                        onChange={(e) => updateAction(action.id, { value: Number(e.target.value) })}
                      />
                    </div>
                    {['psi0', 'psi1', 'psi2'].map(p => (
                      <div key={p} className="space-y-1">
                        <label className="text-[10px] font-bold text-muted uppercase tracking-tight flex items-center gap-1">
                          <InlineMath math={`\\psi_${p.slice(-1)}`} />
                        </label>
                        <input 
                          type="number" 
                          className="w-full px-2 py-1 border border-border rounded-md text-xs font-medium text-text bg-surface2"
                          value={action[p as keyof Action] as number} 
                          onChange={(e) => updateAction(action.id, { [p]: Number(e.target.value) })}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-accent/5 p-4 rounded-xl border border-accent/10 flex gap-3">
            <Info className="text-accent shrink-0" size={18} />
            <div className="text-[11px] text-accent font-medium leading-relaxed">
              Expression 6.10a/b is generally more economical for building structures where permanent loads are dominant.
            </div>
          </div>
        </div>

        {/* Right: Calculations */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-surface2 rounded-xl border border-border shadow-sm overflow-hidden">
            <div className="p-6 space-y-8">
              <CalculationStep step={1} title="Leading Action Identification">
                <div className="flex items-center gap-4 p-4 bg-accent/5 rounded-xl border border-accent/10">
                  <div className="w-12 h-12 rounded-xl bg-accent text-white flex items-center justify-center font-black text-xl shadow-lg">
                    {Qk1.type.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-black text-muted tracking-widest">Leading Action <InlineMath math="Q_{k,1}" /></span>
                    <h4 className="font-bold text-text">{Qk1.name}</h4>
                    <p className="text-xs font-bold text-accent">Value: {Qk1.value} kN/m</p>
                  </div>
                </div>
              </CalculationStep>

              <CalculationStep step={2} title="Combination Expressions">
                <div className="space-y-4">
                  {[
                    { label: 'Expression 6.10', val: result.eq610, eq: '1.35G_k + 1.5Q_{k,1} + 1.5\\sum\\psi_{0,i}Q_{k,i}' },
                    { label: 'Expression 6.10a', val: result.eq610a, eq: '1.35G_k + 1.5\\sum\\psi_{0,i}Q_{k,i}' },
                    { label: 'Expression 6.10b', val: result.eq610b, eq: '0.925 \\cdot 1.35G_k + 1.5Q_{k,1} + 1.5\\sum\\psi_{0,i}Q_{k,i}' }
                  ].map(item => (
                    <div key={item.label} className={cn(
                      "p-4 rounded-xl border transition-all",
                      (rule === '6.10' && item.label === 'Expression 6.10') || (rule === '6.10ab' && result.governingULSType.includes(item.label.slice(-3))) 
                        ? "bg-accent/5 border-accent shadow-sm" 
                        : "bg-surface border-border opacity-60"
                    )}>
                      <div className="flex justify-between items-center mb-3">
                        <span className="text-xs font-black uppercase tracking-tight text-text">{item.label}</span>
                        {((rule === '6.10' && item.label === 'Expression 6.10') || (rule === '6.10ab' && result.governingULSType.includes(item.label.slice(-3)))) && <CheckCircle2 className="text-accent" size={16} />}
                      </div>
                      <Equation formula={item.eq} block />
                      <div className="mt-3 text-[10px] font-black text-accent text-right italic">
                        Result: {item.val.toFixed(2)} kN/m
                      </div>
                    </div>
                  ))}
                </div>
              </CalculationStep>

              <div className="bg-surface2 border border-border p-8 rounded-2xl text-white shadow-xl relative overflow-hidden">
                <div className="absolute top-0 right-0 p-8 opacity-10">
                  <Scale size={80} />
                </div>
                <h3 className="font-black text-xl uppercase tracking-tighter mb-6 flex items-center gap-3">
                  <div className="w-2 h-8 bg-accent rounded-full"></div>
                  Governing Design Load
                </h3>
                <div className="flex items-end justify-between relative z-10">
                  <div>
                    <span className="text-[10px] font-black text-accent uppercase tracking-widest block mb-2">Governing ULS</span>
                    <span className="text-5xl font-black italic tracking-tighter">
                      {result.governingULS.toFixed(2)}
                      <span className="text-sm font-normal ml-2 opacity-50 not-italic">kN/m</span>
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="inline-flex items-center gap-1 bg-accent text-white px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-tight shadow-lg">
                      {result.governingULSType}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
