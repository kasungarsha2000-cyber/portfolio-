import React, { useState } from 'react';
import { InlineMath, BlockMath } from '@/components/ui/Math';
import { useSteelStore } from '@/store/steelStore';
import {
  ChevronDown, ChevronRight, Info, CheckCircle2, AlertTriangle,
  BookOpen, Printer, Share2, Eye, EyeOff
} from 'lucide-react';
import { cn } from '@/lib/utils';

export interface CalcEquation {
  latex: string;
  substituted: string;
  result: string;
  unit?: string;
}

export interface CalcStepData {
  stepNumber: number;
  title: string;
  clause: string;
  description?: string;
  equations: CalcEquation[];
  note?: string;
  isKeyResult?: boolean;
  status?: 'pass' | 'fail' | 'warning' | 'none';
}

interface CalculationSheetProps {
  steps: CalcStepData[];
  reference?: string;
  sheetNumber?: string;
}

export default function CalculationSheet({ steps, reference = "REF-001", sheetNumber = "1 of 1" }: CalculationSheetProps) {
  const { activeProject, setActiveClause } = useSteelStore();
  const [collapsedSteps, setCollapsedSteps] = useState<Record<number, boolean>>({});
  const [showWorking, setShowWorking] = useState(true);

  const toggleStep = (num: number) => {
    setCollapsedSteps(prev => ({ ...prev, [num]: !prev[num] }));
  };

  return (
    <div
      className="max-w-[210mm] mx-auto shadow-2xl min-h-[297mm] flex flex-col font-sans"
      style={{
        backgroundColor: 'var(--color-surface-2)',
        border: '1px solid var(--color-border)',
        color: 'var(--color-text)',
      }}
    >
      {/* A4 Header Section */}
      <div
        className="p-6 md:p-8"
        style={{
          borderTop: '6px solid var(--color-accent)',
          borderBottom: '1px solid var(--color-border)',
          backgroundColor: 'var(--color-surface-3)',
        }}
      >
        <div className="flex justify-between items-start mb-6">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tighter" style={{ color: 'var(--color-text)' }}>
              Structural Design Verification
            </h1>
            <div className="flex gap-4 mt-1">
              <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: 'var(--color-text-muted)' }}>
                Eurocode 3 Implementation
              </span>
              <div className="flex items-center gap-1 text-[10px] font-black uppercase" style={{ color: 'var(--color-accent)' }}>
                <BookOpen size={10} /> EN 1993-1-1:2005
              </div>
            </div>
          </div>
          <div className="flex flex-col items-end">
            <span className="text-3xl font-black italic select-none" style={{ color: 'var(--color-accent)', opacity: 0.25 }}>SteelEC3</span>
            <span className="text-[9px] font-bold" style={{ color: 'var(--color-text-muted)' }}>Professional Engineering Tool</span>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4" style={{ borderTop: '1px solid var(--color-border)' }}>
          {[
            { label: 'Project Name', value: activeProject.name },
            { label: 'Calculation Ref', value: reference },
            { label: 'Date', value: new Date().toLocaleDateString() },
            { label: 'Sheet No.', value: sheetNumber },
          ].map(({ label, value }) => (
            <div key={label} className="flex flex-col">
              <span className="text-[8px] font-black uppercase" style={{ color: 'var(--color-text-muted)' }}>{label}</span>
              <span className="text-[11px] font-bold truncate" style={{ color: 'var(--color-text)' }}>{value}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Toolbar */}
      <div
        className="h-10 flex items-center px-6 justify-between sticky top-0 z-50"
        style={{
          backgroundColor: 'var(--color-surface-4)',
          borderBottom: '1px solid var(--color-border)',
          color: 'var(--color-text-muted)',
        }}
      >
        <div className="flex items-center gap-4">
          <button
            onClick={() => setShowWorking(!showWorking)}
            className="flex items-center gap-2 text-[10px] font-bold transition-colors"
            style={{ color: 'var(--color-text-muted)' }}
            onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--color-accent)')}
            onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--color-text-muted)')}
          >
            {showWorking ? <EyeOff size={14} /> : <Eye size={14} />}
            {showWorking ? "HIDE WORKING" : "SHOW WORKING"}
          </button>
        </div>
        <div className="flex items-center gap-4">
           <button
             className="p-1 transition-colors"
             style={{ color: 'var(--color-text-muted)' }}
             onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--color-accent)')}
             onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--color-text-muted)')}
           >
             <Printer size={14} />
           </button>
           <button
             className="p-1 transition-colors"
             style={{ color: 'var(--color-text-muted)' }}
             onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--color-accent)')}
             onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--color-text-muted)')}
           >
             <Share2 size={14} />
           </button>
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 p-8 md:p-12 space-y-10 relative">
        {steps.map((step) => {
          const isCollapsed = collapsedSteps[step.stepNumber];

          return (
            <div
              key={step.stepNumber}
              className={cn("group transition-all duration-300 rounded-xl")}
              style={step.isKeyResult ? {
                backgroundColor: 'var(--color-surface-3)',
                border: '2px solid var(--color-accent)',
                padding: '1.5rem',
                boxShadow: 'var(--shadow-sm)',
              } : undefined}
            >
              <div
                className="flex justify-between items-center cursor-pointer pb-2 mb-4 transition-colors"
                style={{ borderBottom: '1px solid var(--color-border)' }}
                onClick={() => toggleStep(step.stepNumber)}
                role="button"
                aria-expanded={!isCollapsed}
                aria-controls={`step-content-${step.stepNumber}`}
              >
                <div className="flex items-center gap-3">
                   <div
                     className="w-6 h-6 rounded flex items-center justify-center text-[10px] font-black text-white"
                     style={{ backgroundColor: 'var(--color-accent)' }}
                   >
                     {step.stepNumber}
                   </div>
                   <h3 className="font-black text-sm uppercase tracking-tight" style={{ color: 'var(--color-text)' }}>
                     {step.title}
                   </h3>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveClause(step.clause);
                    }}
                    className="text-[9px] font-black uppercase tracking-widest cursor-pointer transition-all duration-200 px-2 py-0.5 rounded-full"
                    style={{
                      color: 'var(--color-text-muted)',
                      backgroundColor: 'var(--color-surface-4)',
                      border: '1px solid var(--color-border)',
                    }}
                    title={`Click to view Eurocode reference detail`}
                  >
                    {step.clause}
                  </span>
                  <span style={{ color: 'var(--color-text-muted)' }}>
                    {isCollapsed ? <ChevronRight size={16} /> : <ChevronDown size={16} />}
                  </span>
                </div>
              </div>

              {!isCollapsed && (
                <div
                  id={`step-content-${step.stepNumber}`}
                  className="animate-in fade-in slide-in-from-top-2 duration-300 space-y-4"
                >
                  {step.description && (
                    <p className="text-xs leading-relaxed italic" style={{ color: 'var(--color-text-muted)' }}>
                      {step.description}
                    </p>
                  )}

                  <div className="space-y-6">
                    {step.equations.map((eq, i) => (
                      <div key={i} className="flex flex-col items-center">
                        <div className="w-full equation-container">
                          <BlockMath math={eq.latex} />
                        </div>
                        {showWorking && (
                          <div className="w-full opacity-60 scale-90 -mt-2 equation-container">
                            <BlockMath math={`= ${eq.substituted}`} />
                          </div>
                        )}
                        <div className="w-full flex justify-end mt-2">
                          <div
                            className="px-4 py-1.5 rounded font-mono text-sm font-black"
                            style={{
                              backgroundColor: 'var(--color-surface-4)',
                              border: '1px solid var(--color-border)',
                              color: 'var(--color-accent)',
                            }}
                          >
                            {eq.result} {eq.unit}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {step.note && (
                    <div
                      className="flex gap-3 p-3 rounded"
                      style={{
                        backgroundColor: 'rgba(251,191,36,0.08)',
                        border: '1px solid rgba(251,191,36,0.2)',
                      }}
                    >
                      <Info size={16} className="text-warning shrink-0" />
                      <p className="text-[10px] leading-tight" style={{ color: 'var(--color-text-muted)' }}>{step.note}</p>
                    </div>
                  )}

                  {step.status && step.status !== 'none' && (
                    <div className={cn(
                      "flex items-center justify-center gap-2 py-2 rounded-lg font-black text-xs uppercase tracking-widest mt-4",
                      step.status === 'pass'
                        ? "bg-success/10 text-success border border-success/20"
                        : "bg-danger/10 text-danger border border-danger/20"
                    )}>
                      {step.status === 'pass' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
                      {step.status === 'pass' ? "Verification Satisfied" : "Verification Failed"}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* A4 Footer Section */}
      <div
        className="p-8 text-[9px] font-bold flex justify-between items-center uppercase tracking-widest"
        style={{
          borderTop: '1px solid var(--color-border)',
          backgroundColor: 'var(--color-surface-3)',
          color: 'var(--color-text-muted)',
        }}
      >
        <div>Generated by SteelEC3 Core v1.0.4</div>
        <div className="flex gap-6">
          <span>EN 1993-1-1:2005+A1:2014</span>
          <span>© 2026 Structural Analytics Inc.</span>
        </div>
      </div>
    </div>
  );
}
