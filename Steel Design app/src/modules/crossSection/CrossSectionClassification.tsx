import React, { useState, useMemo } from 'react';
import { useSteelStore } from '@/store/steelStore';
import { ALL_SECTIONS } from '@/data/steelSections';
import { getMaterialProperties } from '@/utils/materialUtils';
import { ClassificationEngine } from '@/utils/classificationEngine';
import type { SectionClass } from '@/utils/classificationEngine';
import { Equation, CalculationStep } from '@/components/calculator/CalculationComponents';
import { cn } from '@/lib/utils';
import { Check, Settings, Layout, Layers, Ruler, Info } from 'lucide-react';
import { InlineMath } from '@/components/ui/Math';

export default function CrossSectionClassification() {
  const { steelGrade } = useSteelStore();
  const [selectedSectionId, setSelectedSectionId] = useState(ALL_SECTIONS[0].id);
  const [loadingMode, setLoadingMode] = useState<'bending' | 'compression'>('bending');

  const selectedSection = useMemo(() => 
    ALL_SECTIONS.find(s => s.id === selectedSectionId) || ALL_SECTIONS[0],
    [selectedSectionId]
  );

  const material = useMemo(() => 
    getMaterialProperties(steelGrade, Math.max(selectedSection.tf, selectedSection.tw)),
    [steelGrade, selectedSection]
  );

  const result = useMemo(() => 
    ClassificationEngine.classify(selectedSection, material.fy, loadingMode),
    [selectedSection, material, loadingMode]
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-20">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-border pb-6">
        <div>
          <h1 className="text-2xl font-bold text-text flex items-center gap-3">
            <div className="w-10 h-10 bg-accent/10 rounded-lg flex items-center justify-center text-accent">
              <Layout size={24} />
            </div>
            Cross-Section Classification
          </h1>
          <p className="text-muted mt-1 text-sm">Member classification according to EN 1993-1-1 Cl 5.5</p>
        </div>
        <div className={cn(
          "px-4 py-2 rounded-full text-xs font-black border uppercase tracking-widest shadow-sm",
          result.overallClass === 1 ? "bg-success/10 text-success border-success/20" :
          result.overallClass === 2 ? "bg-accent/10 text-accent border-accent/20" :
          result.overallClass === 3 ? "bg-warning/10 text-warning border-warning/20" :
          "bg-danger/10 text-danger border-danger/20"
        )}>
          Class {result.overallClass}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Selection Sidebar */}
        <div className="lg:col-span-4 space-y-6 sticky top-20 no-print">
          <div className="bg-surface2 rounded-xl border border-border shadow-sm overflow-hidden">
            <div className="p-4 border-b border-border bg-surface flex items-center gap-2">
              <Settings size={16} className="text-accent" />
              <h3 className="text-[10px] font-black uppercase tracking-widest text-text">Parameters</h3>
            </div>
            
            <div className="p-6 space-y-6">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-muted uppercase tracking-wide">Select Section</label>
                <select 
                  value={selectedSectionId}
                  onChange={(e) => setSelectedSectionId(e.target.value)}
                  className="w-full px-3 py-2 border border-border rounded-lg text-sm font-bold text-text bg-surface2"
                >
                  {ALL_SECTIONS.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-muted uppercase tracking-wide">Loading Condition</label>
                <div className="grid grid-cols-2 gap-2 p-1 bg-surface rounded-lg border border-border">
                  <button 
                    onClick={() => setLoadingMode('bending')}
                    className={cn(
                      "py-2 text-[10px] font-black rounded-md transition-all uppercase tracking-tight",
                      loadingMode === 'bending' ? "bg-surface2 text-accent shadow-sm" : "text-muted hover:text-text"
                    )}
                  >
                    Bending
                  </button>
                  <button 
                    onClick={() => setLoadingMode('compression')}
                    className={cn(
                      "py-2 text-[10px] font-black rounded-md transition-all uppercase tracking-tight",
                      loadingMode === 'compression' ? "bg-surface2 text-accent shadow-sm" : "text-muted hover:text-text"
                    )}
                  >
                    Compression
                  </button>
                </div>
              </div>

              <div className="pt-4 border-t border-border space-y-3">
                <div className="flex justify-between text-xs font-bold text-muted uppercase tracking-tight">
                  <span>Yield, <InlineMath math="f_y" /></span>
                  <span className="text-text">{material.fy} MPa</span>
                </div>
                <div className="flex justify-between text-xs font-bold text-muted uppercase tracking-tight">
                  <span>Factor <InlineMath math="\\varepsilon" /></span>
                  <span className="text-text">{result.epsilon.toFixed(3)}</span>
                </div>
              </div>
            </div>
          </div>
          
          <div className="bg-surface2 rounded-xl border border-border shadow-sm overflow-hidden">
            <div className="p-4 border-b border-border bg-surface flex items-center gap-2">
              <Ruler size={16} className="text-accent" />
              <h3 className="text-[10px] font-black uppercase tracking-widest text-text">Geometry</h3>
            </div>
            <div className="p-6 grid grid-cols-2 gap-y-4 gap-x-6">
              {[
                { label: 'Depth, h', val: selectedSection.h },
                { label: 'Width, b', val: selectedSection.b },
                { label: 'Web, tw', val: selectedSection.tw },
                { label: 'Flange, tf', val: selectedSection.tf },
              ].map(item => (
                <div key={item.label}>
                  <p className="text-[10px] font-bold text-muted uppercase tracking-tight">{item.label}</p>
                  <p className="text-sm font-black text-text">{item.val} mm</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Calculation Details */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-surface2 rounded-xl border border-border shadow-sm overflow-hidden">
            <div className="p-6 space-y-8">
              <CalculationStep 
                step={1} 
                title="Flange Outstand Classification"
                clause="Table 5.2 (Sheet 2)"
              >
                <div className="mb-4">
                  <Equation formula={`c/t = \\frac{(b - t_w - 2r)/2}{t_f} = ${result.flange.ratio.toFixed(2)}`} block />
                </div>
                <div className="grid grid-cols-3 gap-4">
                  {result.flange.limits.map((limit, i) => (
                    <div key={i} className={cn(
                      "p-3 rounded-lg border text-center transition-all",
                      result.flangeClass === (i + 1) ? "bg-accent/5 border-accent shadow-sm" : "bg-surface border-border/50 opacity-60"
                    )}>
                      <p className="text-[10px] font-black text-muted uppercase mb-1">Class {i+1} Limit</p>
                      <p className="text-xs font-black text-text">{limit.toFixed(2)}</p>
                    </div>
                  ))}
                </div>
              </CalculationStep>

              <CalculationStep 
                step={2} 
                title={`Web Classification (${loadingMode})`}
                clause="Table 5.2 (Sheet 1)"
              >
                <div className="mb-4">
                  <Equation formula={`c/t = \\frac{h - 2t_f - 2r}{t_w} = ${result.web.ratio.toFixed(2)}`} block />
                </div>
                <div className="grid grid-cols-3 gap-4">
                  {result.web.limits.map((limit, i) => (
                    <div key={i} className={cn(
                      "p-3 rounded-lg border text-center transition-all",
                      result.webClass === (i + 1) ? "bg-accent/5 border-accent shadow-sm" : "bg-surface border-border/50 opacity-60"
                    )}>
                      <p className="text-[10px] font-black text-muted uppercase mb-1">Class {i+1} Limit</p>
                      <p className="text-xs font-black text-text">{limit.toFixed(2)}</p>
                    </div>
                  ))}
                </div>
              </CalculationStep>

              <div className="bg-surface2 border border-border p-8 rounded-2xl text-white shadow-xl relative overflow-hidden">
                <div className="absolute top-0 right-0 p-8 opacity-10">
                  <Check size={80} />
                </div>
                <h3 className="font-black text-xl uppercase tracking-tighter mb-6 flex items-center gap-3 relative z-10">
                  <div className="w-2 h-8 bg-accent rounded-full"></div>
                  Classification Results
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 relative z-10">
                   <div className="space-y-4">
                      <div className="flex justify-between items-center text-sm border-b border-white/20 pb-2">
                        <span className="font-bold text-muted uppercase tracking-tight">Flange Class</span>
                        <span className="font-black text-lg text-white">Class {result.flangeClass}</span>
                      </div>
                      <div className="flex justify-between items-center text-sm border-b border-white/20 pb-2">
                        <span className="font-bold text-muted uppercase tracking-tight">Web Class</span>
                        <span className="font-black text-lg text-white">Class {result.webClass}</span>
                      </div>
                      <div className="flex justify-between items-center pt-2">
                        <span className="font-bold text-accent uppercase tracking-tight">Overall Section</span>
                        <span className="font-black text-2xl text-white italic">Class {result.overallClass}</span>
                      </div>
                   </div>
                   <div className="bg-surface/30 p-4 rounded-xl border border-border flex gap-3">
                      <Info className="text-accent shrink-0" size={18} />
                      <p className="text-xs text-muted leading-relaxed font-medium">
                        {result.overallClass <= 2 
                          ? "Capable of developing full plastic moment capacity. Suitable for plastic analysis."
                          : result.overallClass === 3
                          ? "Capable of reaching elastic yield strength. Local buckling prevents plastic capacity."
                          : "Effective properties must be used due to early local buckling."
                        }
                      </p>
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
