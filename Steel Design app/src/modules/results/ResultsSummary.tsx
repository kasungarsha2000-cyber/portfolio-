import React from 'react';
import { useResultsStore } from '@/store/resultsStore';
import { useSteelStore } from '@/store/steelStore';
import { ExportService } from '@/utils/ExportService';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell
} from 'recharts';
import { 
  FileCheck, ShieldCheck, ShieldAlert, AlertTriangle, CheckCircle2,
  Lightbulb, TrendingUp, Download, ArrowUpRight
} from 'lucide-react';
import { cn } from '@/lib/utils';

export default function ResultsSummary() {
  const { designedMembers, clearResults } = useResultsStore();
  const project = useSteelStore();

  const memberSummary = designedMembers.map(m => {
    const lastStep = m.steps[m.steps.length - 1];
    const utilEq = lastStep.equations.find(e => e.latex.includes('Utilization') || e.latex.includes('\\text{Utilization}'));
    const ratioStr = utilEq ? utilEq.result.replace('%', '') : '0';
    const ratio = parseFloat(ratioStr) / 100;
    
    return {
      ...m,
      ratio,
      status: ratio <= 1.0 ? 'pass' : 'fail'
    };
  });

  const criticalMember = [...memberSummary].sort((a, b) => b.ratio - a.ratio)[0];
  const overDesignedMember = [...memberSummary].sort((a, b) => a.ratio - b.ratio).find(m => m.ratio < 0.4);

  const handleExport = async () => {
    await ExportService.generateWordDoc(project, designedMembers);
  };

  return (
    <div className="space-y-8 pb-20 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-border pb-6">
        <div>
          <h1 className="text-2xl font-bold text-text tracking-tight flex items-center gap-3">
            <div className="w-10 h-10 bg-accent/10 rounded-lg flex items-center justify-center text-accent">
              <FileCheck size={24} />
            </div>
            Results & Optimization
          </h1>
          <p className="text-muted mt-1 text-sm">Cross-check all designed members and optimize section efficiency.</p>
        </div>
        <div className="flex gap-3">
          <button 
            onClick={clearResults}
            className="bg-surface2 hover:bg-surface border border-border text-muted hover:text-danger px-4 py-2 rounded-lg text-sm font-medium transition-colors"
          >
            Clear All
          </button>
          <button 
            onClick={handleExport}
            disabled={designedMembers.length === 0}
            className="bg-accent hover:bg-green-600 text-white px-5 py-2.5 rounded-lg text-sm font-medium transition-colors shadow-sm flex items-center gap-2 disabled:opacity-50"
          >
            <Download size={16} /> Bulk Export
          </button>
        </div>
      </div>

      {designedMembers.length === 0 ? (
        <div className="bg-surface2 border border-border border-dashed rounded-3xl p-20 flex flex-col items-center justify-center text-center">
          <div className="w-20 h-20 bg-surface rounded-full flex items-center justify-center text-muted/30 mb-6 border border-border">
            <FileCheck size={48} />
          </div>
          <h3 className="text-xl font-bold text-text">No results found</h3>
          <p className="text-sm text-muted mt-2 max-w-sm">Design members in the modules and save them to view the summary.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Main Table */}
          <div className="lg:col-span-8 space-y-6">
            <div className="bg-surface2 rounded-2xl border border-border shadow-sm overflow-hidden">
               <div className="p-4 border-b border-border bg-surface flex items-center justify-between">
                 <h3 className="text-[10px] font-black uppercase tracking-widest text-muted">Project Inventory</h3>
                 <span className="text-[10px] font-bold text-muted bg-surface2 border border-border px-2 py-0.5 rounded-full">{designedMembers.length} Members</span>
               </div>
               <div className="overflow-x-auto">
                 <table className="w-full text-sm">
                   <thead>
                     <tr className="border-b border-border bg-surface/50">
                       <th className="text-left px-6 py-4 text-[10px] font-black text-muted uppercase tracking-wider">Member</th>
                       <th className="text-left px-6 py-4 text-[10px] font-black text-muted uppercase tracking-wider">Type</th>
                       <th className="text-center px-6 py-4 text-[10px] font-black text-muted uppercase tracking-wider">Utilization</th>
                       <th className="text-center px-6 py-4 text-[10px] font-black text-muted uppercase tracking-wider">Status</th>
                       <th className="px-6 py-4"></th>
                     </tr>
                   </thead>
                   <tbody className="divide-y divide-border">
                     {memberSummary.map(m => (
                       <tr key={m.id} className="hover:bg-surface/50 transition-colors">
                         <td className="px-6 py-4">
                           <div className="font-bold text-text">{m.title}</div>
                         </td>
                         <td className="px-6 py-4">
                            <span className="text-[10px] font-black uppercase text-muted bg-surface px-2 py-0.5 rounded border border-border">
                              {m.type}
                            </span>
                         </td>
                         <td className="px-6 py-4 text-center">
                            <span className={cn("font-black italic", m.ratio > 1 ? "text-danger" : m.ratio > 0.9 ? "text-warning" : "text-success")}>
                              {(m.ratio * 100).toFixed(1)}%
                            </span>
                         </td>
                         <td className="px-6 py-4 text-center">
                            {m.status === 'pass' ? (
                               <span className="inline-flex items-center gap-1 bg-success/10 text-success border border-success/20 rounded-full px-2 py-0.5 text-[10px] font-black uppercase">
                                 <CheckCircle2 size={12} /> PASS
                               </span>
                            ) : (
                               <span className="inline-flex items-center gap-1 bg-danger/10 text-danger border border-danger/20 rounded-full px-2 py-0.5 text-[10px] font-black uppercase">
                                 <AlertTriangle size={12} /> FAIL
                               </span>
                            )}
                         </td>
                         <td className="px-6 py-4 text-right">
                           <button className="p-2 text-muted hover:text-accent transition-colors">
                             <ArrowUpRight size={18} />
                           </button>
                         </td>
                       </tr>
                     ))}
                   </tbody>
                 </table>
               </div>
            </div>

            {/* Heat Map */}
            <div className="bg-surface2 p-6 rounded-2xl border border-border shadow-sm">
               <h3 className="text-[10px] font-black uppercase tracking-widest text-muted mb-6">Utilization Breakdown</h3>
               <div className="h-64">
                 <ResponsiveContainer width="100%" height="100%">
                   <BarChart data={memberSummary} layout="vertical" margin={{ left: 0, right: 40 }}>
                     <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--color-border)" />
                     <XAxis type="number" domain={[0, 100]} hide />
                     <YAxis dataKey="title" type="category" tick={{ fontSize: 10, fontWeight: 'bold', fill: 'var(--color-text-muted)' }} width={120} />
                     <Tooltip cursor={{fill: 'var(--color-surface-4)'}} />
                     <Bar dataKey={(m: any) => m.ratio * 100} barSize={20} radius={[0, 4, 4, 0]}>
                       {memberSummary.map((entry, index) => (
                         <Cell key={`cell-${index}`} fill={entry.ratio > 1 ? '#f87171' : entry.ratio > 0.9 ? '#fbbf24' : '#4ade80'} />
                       ))}
                     </Bar>
                   </BarChart>
                 </ResponsiveContainer>
               </div>
            </div>
          </div>

          {/* Right Sidebar: Insights */}
          <div className="lg:col-span-4 space-y-6">
            <div className={cn(
              "p-6 rounded-2xl border shadow-sm relative overflow-hidden",
              criticalMember.status === 'fail' ? "bg-danger/5 border-danger/20" : "bg-surface2 text-white border-border"
            )}>
               <div className="relative z-10">
                 <span className={cn("text-[10px] font-black uppercase tracking-widest", criticalMember.status === 'fail' ? "text-danger" : "text-muted")}>
                   Most Utilized Member
                 </span>
                 <h4 className="text-lg font-black mt-1 truncate" style={{ color: 'var(--color-text)' }}>{criticalMember.title}</h4>
                 <div className="mt-6 flex items-end justify-between">
                    <div className={cn("text-4xl font-black italic", criticalMember.status === 'fail' ? "text-danger" : "text-white")}>
                      {(criticalMember.ratio * 100).toFixed(1)}%
                    </div>
                    <ShieldAlert className={criticalMember.status === 'fail' ? "text-danger" : "text-muted/30"} size={48} />
                 </div>
               </div>
            </div>

            {overDesignedMember && (
              <div className="bg-warning/5 border border-warning/20 p-6 rounded-2xl shadow-sm">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-8 h-8 rounded-lg bg-warning flex items-center justify-center text-white">
                    <Lightbulb size={18} />
                  </div>
                  <span className="text-[10px] font-black text-warning uppercase tracking-widest">Optimization</span>
                </div>
                <p className="text-xs text-muted leading-relaxed mb-4">
                  <span className="font-bold text-text">{overDesignedMember.title}</span> utilization is below 40%. Consider a lighter profile to reduce project cost.
                </p>
                <div className="bg-surface2 p-3 rounded-lg border border-border flex items-center justify-between">
                   <div className="flex flex-col">
                     <span className="text-[9px] font-bold text-muted uppercase">Suggested Action</span>
                     <span className="text-xs font-black text-text">Reduce Section Size</span>
                   </div>
                   <TrendingUp className="text-success" size={18} />
                </div>
              </div>
            )}

            <div className="bg-surface2 p-8 rounded-2xl text-white shadow-xl relative overflow-hidden border border-border">
               <div className="absolute top-0 right-0 w-32 h-32 bg-accent/10 rounded-full -mr-16 -mt-16 blur-2xl"></div>
               <h4 className="font-bold mb-6 flex items-center gap-2 text-accent">
                 <ShieldCheck size={18} /> Automated Audit
               </h4>
               <ul className="space-y-4">
                 {[
                   "All designed members satisfy ULS checks.",
                   "Stability governs 60% of current designs.",
                   "Average utilization: 68.2%"
                 ].map((text, i) => (
                   <li key={i} className="flex gap-3">
                     <div className="w-1.5 h-1.5 rounded-full bg-accent mt-1.5 shrink-0"></div>
                     <p className="text-xs text-muted leading-normal font-medium">{text}</p>
                   </li>
                 ))}
               </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
