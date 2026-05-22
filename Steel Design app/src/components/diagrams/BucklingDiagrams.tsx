import React from 'react';
import { 
  Line, XAxis, YAxis, CartesianGrid, Tooltip, 
  ResponsiveContainer, Scatter, ScatterChart, ZAxis 
} from 'recharts';
import type { BucklingCurve } from '@/utils/bucklingUtils';

interface BucklingPlotProps {
  lambdaBar: number;
  chi: number;
  activeCurve: BucklingCurve;
  title: string;
}

const curves: BucklingCurve[] = ['a0', 'a', 'b', 'c', 'd'];
const alphas: Record<BucklingCurve, number> = {
  'a0': 0.13, 'a': 0.21, 'b': 0.34, 'c': 0.49, 'd': 0.76
};

export const BucklingPlot: React.FC<BucklingPlotProps> = ({ lambdaBar, chi, activeCurve, title }) => {
  const generateCurveData = () => {
    const data: any[] = [];
    for (let lb = 0; lb <= 3.0; lb += 0.05) {
      const entry: any = { lb };
      curves.forEach(c => {
        const alpha = alphas[c];
        const phi = 0.5 * (1 + alpha * (lb - 0.2) + Math.pow(lb, 2));
        const val = 1 / (phi + Math.sqrt(Math.pow(phi, 2) - Math.pow(lb, 2)));
        entry[c] = Math.min(1.0, val);
      });
      data.push(entry);
    }
    return data;
  };

  const curveData = generateCurveData();
  const scatterData = [{ lb: lambdaBar, chi }];

  const colors = {
    a0: '#94A3B8', a: '#64748B', b: '#475569', c: '#334155', d: '#1E293B'
  };

  return (
    <div className="bg-surface2 p-4 rounded-xl border border-border shadow-sm h-full flex flex-col">
      <h3 className="text-xs font-bold uppercase tracking-widest text-muted mb-4">{title}</h3>
      <div className="flex-1 relative">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 20, right: 30, bottom: 20, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis 
              type="number" 
              dataKey="lb" 
              name="Slenderness" 
              domain={[0, 3]} 
              label={{ value: 'λ̄', position: 'insideBottomRight', offset: -5 }} 
              tick={{ fontSize: 10 }}
            />
            <YAxis 
              type="number" 
              dataKey="chi" 
              name="Reduction" 
              domain={[0, 1.1]} 
              label={{ value: 'χ', angle: -90, position: 'insideLeft' }}
              tick={{ fontSize: 10 }}
            />
            <ZAxis type="number" range={[100, 100]} />
            <Tooltip cursor={{ strokeDasharray: '3 3' }} />
            
            {curves.map(c => (
              <Line 
                key={c} 
                data={curveData} 
                type="monotone" 
                dataKey={c} 
                stroke={c === activeCurve ? '#2A6496' : colors[c]} 
                strokeWidth={c === activeCurve ? 3 : 1} 
                strokeOpacity={c === activeCurve ? 1 : 0.3}
                dot={false}
                isAnimationActive={false}
              />
            ))}
            
            <Scatter name="Current Member" data={scatterData} fill="#EF4444" shape="cross" />
          </ScatterChart>
        </ResponsiveContainer>
        
        {/* Legend */}
        <div className="absolute top-0 right-0 flex flex-col gap-1">
          {curves.map(c => (
            <div key={c} className="flex items-center gap-2">
              <div className="w-2 h-0.5" style={{ backgroundColor: c === activeCurve ? '#2A6496' : colors[c] }}></div>
              <span className={`text-[8px] uppercase font-bold ${c === activeCurve ? 'text-accent' : 'text-muted'}`}>
                Curve {c.toUpperCase()}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
