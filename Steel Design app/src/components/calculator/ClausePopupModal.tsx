import React, { useEffect } from 'react';
import { X, BookOpen, FileText } from 'lucide-react';
import { BlockMath } from '@/components/ui/Math';
import { useSteelStore } from '@/store/steelStore';
import { getClauseDetail } from '@/data/clauseRegistry';

export default function ClausePopupModal() {
  const { activeClause, setActiveClause } = useSteelStore();
  
  // Close on Escape key press
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveClause(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [setActiveClause]);

  if (!activeClause) return null;

  const detail = getClauseDetail(activeClause);
  if (!detail) return null;

  return (
    <div 
      className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[99999] flex items-center justify-center p-4 animate-in fade-in duration-200"
      onClick={() => setActiveClause(null)}
    >
      <div 
        className="bg-surface2 border border-border rounded-2xl shadow-2xl w-full max-w-2xl max-h-[85vh] overflow-y-auto p-6 relative flex flex-col gap-4 animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex justify-between items-start pr-8">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-accent">
              <BookOpen size={16} />
              <span className="text-[10px] font-black uppercase tracking-widest">Eurocode 3 Standard Clause Reference</span>
            </div>
            <h2 className="text-lg font-black text-text leading-tight">{detail.title}</h2>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-accent bg-accent/15 border border-accent/20 px-2.5 py-0.5 rounded-full select-none">
              <FileText size={12} />
              {detail.reference}
            </div>
          </div>
          <button 
            onClick={() => setActiveClause(null)}
            className="absolute top-4 right-4 text-muted hover:text-text hover:bg-surface3 p-1.5 rounded-lg transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        {/* Description */}
        <div className="text-sm text-text leading-relaxed border-t border-border/30 pt-4 mt-2">
          {detail.description}
        </div>

        {/* Formulas Section */}
        {detail.formulas && detail.formulas.length > 0 && (
          <div className="space-y-3 mt-2">
            <h4 className="text-[10px] font-black text-muted uppercase tracking-wider">Governing Equations & Formulas</h4>
            <div className="space-y-2">
              {detail.formulas.map((formula, idx) => (
                <div 
                  key={idx} 
                  className="py-3 px-4 bg-surface3/40 rounded-xl border border-border/50 overflow-x-auto custom-scrollbar flex items-center justify-center"
                >
                  <BlockMath math={formula} />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Limits/Lookup Table Section */}
        {detail.table && (
          <div className="space-y-3 mt-2">
            <h4 className="text-[10px] font-black text-muted uppercase tracking-wider">Standard Design Limits & Nominal Values</h4>
            <div className="overflow-x-auto border border-border/50 rounded-xl custom-scrollbar">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-surface3 border-b border-border/50">
                    {detail.table.headers.map((header, i) => (
                      <th key={i} className="p-3 font-black text-text uppercase tracking-tight border-r border-border/50 last:border-r-0">
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {detail.table.rows.map((row, rIdx) => (
                    <tr 
                      key={rIdx} 
                      className="border-b border-border/30 last:border-0 hover:bg-surface3/30 transition-colors"
                    >
                      {row.map((cell, cIdx) => (
                        <td 
                          key={cIdx} 
                          className="p-3 font-medium text-text border-r border-border/30 last:border-r-0"
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
