import React from 'react';
import { cn } from '@/lib/utils';

interface UtilizationCheck {
  label: string;
  value: number; // 0 to 1.5+
}

interface UtilizationBarProps {
  checks: UtilizationCheck[];
}

export const UtilizationBar: React.FC<UtilizationBarProps> = ({ checks }) => {
  const getBarColor = (val: number) => {
    if (val < 0.7) return "bg-green-500";
    if (val <= 1.0) return "bg-amber-500";
    return "bg-red-500";
  };

  return (
    <div className="bg-surface2 p-6 rounded-xl border border-border shadow-sm space-y-6">
      <h3 className="text-xs font-bold uppercase tracking-widest text-muted mb-2">Efficiency & Utilization</h3>
      <div className="space-y-4">
        {checks.map((check) => (
          <div key={check.label} className="space-y-1.5">
            <div className="flex justify-between items-end text-[10px] font-bold uppercase tracking-tight">
              <span className="text-muted">{check.label}</span>
              <span className={check.value > 1.0 ? "text-danger" : "text-text"}>
                {(check.value * 100).toFixed(1)}%
              </span>
            </div>
            <div className="h-2.5 w-full bg-surface rounded-full overflow-hidden relative border border-border">
              {/* 1.0 Limit Marker */}
              <div className="absolute left-[100%] top-0 bottom-0 w-px bg-red-600 z-10 opacity-30"></div>
              
              <div 
                className={cn("h-full transition-all duration-1000 ease-out", getBarColor(check.value))}
                style={{ width: `${Math.min(check.value * 100, 100)}%` }}
              ></div>
              
              {/* Over-capacity portion */}
              {check.value > 1.0 && (
                <div 
                  className="h-full bg-red-900/20 absolute left-0"
                  style={{ width: `${Math.min((check.value - 1) * 100, 100)}%`, left: '100%' }}
                ></div>
              )}
            </div>
          </div>
        ))}
      </div>
      
      <div className="pt-4 flex items-center justify-between text-[8px] font-black uppercase text-muted">
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 bg-green-500 rounded-full"></div> Optimal
        </div>
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 bg-amber-500 rounded-full"></div> Warning
        </div>
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 bg-red-500 rounded-full"></div> Failure
        </div>
      </div>
    </div>
  );
};
