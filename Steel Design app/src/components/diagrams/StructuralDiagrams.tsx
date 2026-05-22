import React from 'react';

interface DiagramProps {
  length: number; // m
  data: { x: number; value: number }[];
  type: 'BMD' | 'SFD' | 'Deflection';
  maxValue: number;
  unit: string;
}

export const StructuralDiagram: React.FC<DiagramProps> = ({ length, data, type, maxValue, unit }) => {
  const width = 600;
  const height = 200;
  const padding = 40;
  
  const innerWidth = width - padding * 2;
  const innerHeight = height - padding * 2;
  const originY = type === 'SFD' ? height / 2 : padding;
  
  const scaleX = innerWidth / length;
  const scaleY = (type === 'SFD' ? innerHeight / 2 : innerHeight) / (Math.abs(maxValue) || 1);

  // Path generation
  let pathD = `M ${padding} ${originY}`;
  data.forEach((p) => {
    const px = padding + p.x * scaleX;
    const py = type === 'BMD' 
      ? originY + p.value * scaleY // BMD positive is down in most conventions
      : type === 'SFD'
      ? originY - p.value * scaleY
      : originY + p.value * scaleY;
    pathD += ` L ${px} ${py}`;
  });
  
  // Close path for fill
  const fillPath = pathD + ` L ${padding + length * scaleX} ${originY} Z`;

  const colors = {
    BMD: { stroke: '#2A6496', fill: 'rgba(42, 100, 150, 0.1)' },
    SFD: { stroke: '#059669', fill: 'rgba(5, 150, 105, 0.1)' },
    Deflection: { stroke: '#F59E0B', fill: 'transparent' },
  };

  return (
    <div className="bg-surface2 rounded-xl border border-border shadow-sm p-4 h-full flex flex-col">
      <h3 className="text-[10px] font-black uppercase tracking-widest text-muted mb-4">
        {type === 'BMD' ? 'Bending Moment' : type === 'SFD' ? 'Shear Force' : 'Deflected Shape'} ({unit})
      </h3>
      <div className="flex-1">
        <svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} className="overflow-visible">
          {/* Fill */}
          <path d={fillPath} fill={colors[type].fill} />
          
          {/* Axis */}
          <line x1={padding} y1={originY} x2={width - padding} y2={originY} stroke="#94A3B8" strokeWidth="2" />
          
          {/* Plot */}
          <path d={pathD} fill="none" stroke={colors[type].stroke} strokeWidth="2" strokeLinejoin="round" />
          
          {/* Max Label */}
          {data.length > 0 && (
            <g transform={`translate(${width / 2}, ${type === 'BMD' ? height - 10 : padding - 10})`}>
              <text textAnchor="middle" className="text-[12px] font-black fill-slate-700">
                MAX: {maxValue.toFixed(1)} {unit}
              </text>
            </g>
          )}

          {/* Support Symbols */}
          <circle cx={padding} cy={originY} r="4" fill="white" stroke="#475569" strokeWidth="2" />
          <circle cx={width - padding} cy={originY} r="4" fill="white" stroke="#475569" strokeWidth="2" />
        </svg>
      </div>
    </div>
  );
};
