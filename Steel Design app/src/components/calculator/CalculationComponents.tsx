import React from 'react';
import { InlineMath, BlockMath } from '@/components/ui/Math';
import { cn } from '@/lib/utils';
import { useSteelStore } from '@/store/steelStore';

interface EquationProps {
  formula: string;
  block?: boolean;
  clause?: string;
}

export const Equation: React.FC<EquationProps> = ({ formula, block = false, clause }) => {
  const { setActiveClause } = useSteelStore();
  return (
    <div className="flex flex-col gap-1 my-4">
      <div className="flex items-center justify-between w-full">
        {block ? (
          <div className="flex-1 overflow-x-auto py-2">
            <BlockMath math={formula} />
          </div>
        ) : (
          <div className="overflow-x-auto py-1">
            <InlineMath math={formula} />
          </div>
        )}
        {clause && (
          <span 
            onClick={(e) => {
              e.stopPropagation();
              setActiveClause(clause);
            }}
            className="text-[10px] font-black text-muted hover:text-white bg-surface hover:bg-surface4 border border-border px-2 py-0.5 rounded ml-4 whitespace-nowrap uppercase tracking-tighter cursor-pointer transition-all duration-200"
            title="Click to view Eurocode reference detail"
          >
            {clause}
          </span>
        )}
      </div>
    </div>
  );
};

export const CalculationStep: React.FC<{ 
  step: number; 
  title: string; 
  children: React.ReactNode;
  result?: string;
  status?: 'pass' | 'fail' | 'none';
  clause?: string;
}> = ({ step, title, children, result, status = 'none', clause }) => {
  const { setActiveClause } = useSteelStore();
  return (
    <div className="bg-surface2 rounded-xl border border-border shadow-sm mb-6 overflow-hidden">
      <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-surface/30">
        <h3 className="text-base font-bold text-text flex items-center gap-3">
          <span className="flex items-center justify-center w-6 h-6 bg-accent text-white rounded-lg text-[10px] font-black shadow-sm">
            {step}
          </span>
          {title}
          {clause && (
            <span 
              onClick={(e) => {
                e.stopPropagation();
                setActiveClause(clause);
              }}
              className="text-[9px] font-black text-muted hover:text-white bg-surface hover:bg-surface4 border border-border px-2 py-0.5 rounded ml-2 whitespace-nowrap uppercase tracking-tighter cursor-pointer transition-all duration-200"
              title="Click to view Eurocode reference detail"
            >
              {clause}
            </span>
          )}
        </h3>
        {status !== 'none' && (
          <span className={cn(
            "inline-flex items-center gap-1 rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-tight border shadow-sm",
            status === 'pass' ? 'bg-success/10 text-success border-success/20' : 'bg-danger/10 text-danger border-danger/20'
          )}>
            {status === 'pass' ? '✓ PASS' : '✗ FAIL'}
          </span>
        )}
      </div>
      <div className="p-6 space-y-4">
        {children}
      </div>
      {result && (
        <div className="px-6 py-3 bg-surface/50 border-t border-border flex justify-end items-center gap-4">
          <span className="text-[10px] font-bold text-muted uppercase tracking-widest">Calculated Result:</span>
          <span className="text-lg font-black text-accent italic">{result}</span>
        </div>
      )}
    </div>
  );
};
