import React, { useState } from 'react';
import { 
  MousePointer2, 
  Circle, 
  Minus, 
  Trash2, 
  ZoomIn, 
  ZoomOut, 
  Move,
  ArrowDownCircle,
  Hash,
  Info
} from 'lucide-react';
import { useModelerStore } from '@/store/modelerStore';
import type { ToolType } from '@/store/modelerStore';
import ModelerCanvas from './ModelerCanvas';
import PropertiesPanel from './PropertiesPanel';
import { cn } from '@/lib/utils';

export default function StructureModeler() {
  const { selectedTool, setTool, clearModel } = useModelerStore();
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 100, y: 500 });

  const tools: { id: ToolType; icon: any; label: string }[] = [
    { id: 'select', icon: MousePointer2, label: 'Select' },
    { id: 'node', icon: Circle, label: 'Add Node' },
    { id: 'member', icon: Minus, label: 'Add Member' },
    { id: 'delete', icon: Trash2, label: 'Delete' },
  ];

  return (
    <div className="flex flex-col h-[calc(100vh-160px)] bg-surface2 rounded-2xl border border-border shadow-xl overflow-hidden animate-in fade-in duration-500">
      {/* Modeler Header */}
      <div className="h-14 bg-surface border-b border-border flex items-center justify-between px-6">
        <div className="flex items-center gap-6">
          <h3 className="font-bold text-text flex items-center gap-2 text-sm">
            <div className="w-8 h-8 bg-accent/10 rounded-lg flex items-center justify-center text-accent">
              <Move size={16} />
            </div>
            Structure Modeler
          </h3>
          <div className="h-6 w-px bg-border"></div>
          <div className="flex items-center gap-2 bg-surface border border-border rounded-lg p-1">
            <button 
              onClick={() => setZoom(prev => Math.min(prev * 1.2, 5))}
              className="p-1.5 hover:bg-surface rounded-md text-muted transition-colors"
            >
              <ZoomIn size={16} />
            </button>
            <div className="h-4 w-px bg-border"></div>
            <span className="text-[10px] font-black text-text w-12 text-center">
              {Math.round(zoom * 100)}%
            </span>
            <div className="h-4 w-px bg-border"></div>
            <button 
              onClick={() => setZoom(prev => Math.max(prev / 1.2, 0.2))}
              className="p-1.5 hover:bg-surface rounded-md text-muted transition-colors"
            >
              <ZoomOut size={16} />
            </button>
          </div>
          <div className="flex items-center gap-2 text-[10px] text-muted font-black uppercase tracking-widest">
            <Hash size={12} className="text-accent" />
            1 Grid = 0.5m
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button 
            onClick={clearModel}
            className="text-[10px] font-black text-danger uppercase tracking-widest hover:bg-danger/5 px-3 py-2 rounded-lg transition-colors border border-transparent hover:border-danger/20"
          >
            Clear Model
          </button>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* Left Toolbar */}
        <div className="w-20 bg-surface border-r border-border flex flex-col items-center py-6 gap-4">
          {tools.map((tool) => (
            <button
              key={tool.id}
              onClick={() => setTool(tool.id)}
              className={cn(
                "w-12 h-12 rounded-xl transition-all group relative flex items-center justify-center shadow-sm border",
                selectedTool === tool.id 
                  ? "bg-accent text-white border-accent scale-110 shadow-lg" 
                  : "bg-surface text-muted border-border hover:border-accent/50 hover:text-accent"
              )}
            >
              <tool.icon size={20} />
              <div className="absolute left-full ml-4 px-2 py-1 bg-primary text-white text-[10px] rounded opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50 whitespace-nowrap font-black uppercase tracking-widest shadow-xl">
                {tool.label}
              </div>
            </button>
          ))}
          
          <div className="mt-auto pb-4">
             <button className="w-10 h-10 rounded-lg text-muted/30 hover:text-muted transition-colors flex items-center justify-center">
              <Info size={20} />
            </button>
          </div>
        </div>

        {/* Canvas Area */}
        <div className="flex-1 relative bg-surface cursor-crosshair overflow-hidden">
          <ModelerCanvas zoom={zoom} offset={offset} setOffset={setOffset} />
        </div>

        {/* Right Properties Panel */}
        <div className="w-80 border-l border-border bg-surface2 overflow-y-auto">
          <PropertiesPanel />
        </div>
      </div>

      {/* Model Status Bar */}
      <div className="h-8 bg-surface border-t border-border text-[10px] text-muted/60 flex items-center px-6 justify-between uppercase tracking-widest font-black">
        <div className="flex gap-6">
          <span className="flex items-center gap-1"><div className="w-1.5 h-1.5 rounded-full bg-accent"></div> Coordinates: 0.00, 0.00</span>
          <span>Units: Metric (m, kN)</span>
        </div>
        <div className="flex gap-4 items-center">
          <span className="text-success flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full bg-success animate-pulse"></div>
            Engine Active
          </span>
        </div>
      </div>
    </div>
  );
}
