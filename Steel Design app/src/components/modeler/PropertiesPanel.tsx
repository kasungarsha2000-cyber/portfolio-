import React from 'react';
import { useModelerStore } from '@/store/modelerStore';
import type { SupportType } from '@/store/modelerStore';
import { ALL_SECTIONS } from '@/data/steelSections';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { Settings2, Anchor, Box, Zap, Ruler } from 'lucide-react';

export default function PropertiesPanel() {
  const { 
    selectedId, selectedType, nodes, members, pointLoads, udlLoads,
    updateNode, updateMember,
    addPointLoad, addMemberPointLoad, updatePointLoad, deletePointLoad,
    addUDLLoad, updateUDLLoad, deleteUDLLoad
  } = useModelerStore();

  if (!selectedId || !selectedType) {
    return (
      <div className="w-72 bg-surface border-l flex flex-col items-center justify-center p-6 text-center">
        <Settings2 size={48} className="text-muted/40 mb-4" />
        <p className="text-sm font-medium text-muted">
          Select a node or member to edit properties
        </p>
      </div>
    );
  }

  const node = selectedType === 'node' ? nodes.find(n => n.id === selectedId) : null;
  const member = selectedType === 'member' ? members.find(m => m.id === selectedId) : null;

  return (
    <div className="w-72 bg-surface2 border-l flex flex-col overflow-y-auto">
      <div className="p-4 border-b border-border bg-surface flex items-center gap-2">
        <Settings2 size={16} className="text-accent" />
        <h3 className="font-bold text-sm uppercase tracking-wider text-accent">Properties</h3>
      </div>

      <div className="p-4 space-y-6">
        {/* Node Properties */}
        {node && (
          <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-300">
            <div className="flex items-center gap-2 text-muted font-bold text-xs uppercase">
              <Anchor size={14} /> Node: {node.id.split('-')[1]}
            </div>
            
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-[10px]">X Coord (m)</Label>
                <Input 
                  type="number" 
                  value={node.x} 
                  onChange={(e) => updateNode(node.id, { x: Number(e.target.value) })}
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px]">Z Coord (m)</Label>
                <Input 
                  type="number" 
                  value={node.z} 
                  onChange={(e) => updateNode(node.id, { z: Number(e.target.value) })}
                  className="h-8 text-xs"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-[10px]">Support Condition</Label>
              <div className="grid grid-cols-2 gap-2">
                {(['none', 'pin', 'roller', 'fixed'] as SupportType[]).map((type) => (
                  <button
                    key={type}
                    onClick={() => updateNode(node.id, { support: type })}
                    className={cn(
                      "px-2 py-1.5 text-[10px] font-bold rounded border uppercase transition-all",
                      node.support === type ? "bg-accent text-white" : "bg-surface text-muted hover:bg-border"
                    )}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t">
              <div className="flex justify-between items-center">
                <Label className="text-[10px] uppercase font-bold text-muted">Point Loads</Label>
                <button onClick={() => addPointLoad(node.id)} className="text-[10px] bg-accent text-white px-2 py-1 rounded">Add Load</button>
              </div>
              {pointLoads.filter(l => l.nodeId === node.id).map(load => (
                <div key={load.id} className="p-2 border border-border rounded-lg bg-surface text-xs space-y-2 relative group">
                  <button onClick={() => deletePointLoad(load.id)} className="absolute top-1 right-1 text-red-500 opacity-0 group-hover:opacity-100 p-1">✕</button>
                  <div className="grid grid-cols-2 gap-2 pr-4">
                    <div>
                      <span className="text-[9px] font-bold">Fx (kN)</span>
                      <Input type="number" value={load.fx} onChange={e => updatePointLoad(load.id, { fx: Number(e.target.value) })} className="h-6 text-xs px-1" />
                    </div>
                    <div>
                      <span className="text-[9px] font-bold">Fz (kN)</span>
                      <Input type="number" value={load.fz} onChange={e => updatePointLoad(load.id, { fz: Number(e.target.value) })} className="h-6 text-xs px-1" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Member Properties */}
        {member && (
          <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-300">
            <div className="flex items-center gap-2 text-muted font-bold text-xs uppercase">
              <Box size={14} /> Member: {member.id.split('-')[1]}
            </div>

            <div className="space-y-1">
              <Label className="text-[10px]">Section Profile</Label>
              <select 
                value={member.sectionId}
                onChange={(e) => updateMember(member.id, { sectionId: e.target.value })}
                className="w-full h-8 text-xs border border-border rounded-md px-2 bg-surface text-text"
              >
                {ALL_SECTIONS.map(s => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <Label className="text-[10px]">Member Type</Label>
              <select 
                value={member.type}
                onChange={(e) => updateMember(member.id, { type: e.target.value as any })}
                className="w-full h-8 text-xs border border-border rounded-md px-2 bg-surface text-text"
              >
                <option value="beam">Beam</option>
                <option value="column">Column</option>
                <option value="brace">Brace</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-[10px] flex items-center gap-1">
                  <Zap size={10} /> $K_y$ Factor
                </Label>
                <Input 
                  type="number" 
                  value={member.ky} 
                  onChange={(e) => updateMember(member.id, { ky: Number(e.target.value) })}
                  className="h-8 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] flex items-center gap-1">
                  <Zap size={10} /> $K_z$ Factor
                </Label>
                <Input 
                  type="number" 
                  value={member.kz} 
                  onChange={(e) => updateMember(member.id, { kz: Number(e.target.value) })}
                  className="h-8 text-xs"
                />
              </div>
            </div>

            <div className="flex items-center justify-between p-3 bg-surface rounded-lg border border-border">
              <div className="flex items-center gap-2 text-xs font-bold text-muted">
                <Ruler size={14} /> Length
              </div>
              <span className="text-xs font-black text-accent">
                {/* Length calculation logic would go here */}
                4.50 m
              </span>
            </div>

            <div className="space-y-2 pt-2">
              <Label className="text-[10px]">Lateral Restraint</Label>
              <button
                onClick={() => updateMember(member.id, { isRestrained: !member.isRestrained })}
                className={cn(
                  "w-full px-3 py-2 text-xs font-bold rounded-md border transition-all",
                  member.isRestrained ? "bg-success/20 text-success border-success/40" : "bg-surface text-muted border-border"
                )}
              >
                {member.isRestrained ? "FULLY RESTRAINED" : "UNRESTRAINED"}
              </button>
            </div>

            <div className="space-y-3 pt-4 border-t">
              <div className="flex justify-between items-center">
                <Label className="text-[10px] uppercase font-bold text-muted">Point Loads</Label>
                <button onClick={() => addMemberPointLoad(member.id)} className="text-[10px] bg-accent text-white px-2 py-1 rounded">Add Load</button>
              </div>
              {pointLoads.filter(l => l.memberId === member.id).map(load => (
                <div key={load.id} className="p-2 border border-border rounded-lg bg-surface text-xs space-y-2 relative group">
                  <button onClick={() => deletePointLoad(load.id)} className="absolute top-1 right-1 text-red-500 opacity-0 group-hover:opacity-100 p-1">✕</button>
                  <div className="grid grid-cols-3 gap-2 pr-4">
                    <div>
                      <span className="text-[9px] font-bold">Pos(m)</span>
                      <Input type="number" value={load.position} onChange={e => updatePointLoad(load.id, { position: Number(e.target.value) })} className="h-6 text-xs px-1" />
                    </div>
                    <div>
                      <span className="text-[9px] font-bold">Fx(kN)</span>
                      <Input type="number" value={load.fx} onChange={e => updatePointLoad(load.id, { fx: Number(e.target.value) })} className="h-6 text-xs px-1" />
                    </div>
                    <div>
                      <span className="text-[9px] font-bold">Fz(kN)</span>
                      <Input type="number" value={load.fz} onChange={e => updatePointLoad(load.id, { fz: Number(e.target.value) })} className="h-6 text-xs px-1" />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-3 pt-4 border-t">
              <div className="flex justify-between items-center">
                <Label className="text-[10px] uppercase font-bold text-muted">UDL Loads</Label>
                <button onClick={() => addUDLLoad(member.id)} className="text-[10px] bg-accent text-white px-2 py-1 rounded">Add Load</button>
              </div>
              {udlLoads.filter(l => l.memberId === member.id).map(load => (
                <div key={load.id} className="p-2 border border-border rounded-lg bg-surface text-xs space-y-2 relative group">
                  <button onClick={() => deleteUDLLoad(load.id)} className="absolute top-1 right-1 text-red-500 opacity-0 group-hover:opacity-100 p-1">✕</button>
                  <div className="grid grid-cols-2 gap-2 pr-4">
                    <div>
                      <span className="text-[9px] font-bold">wx (kN/m)</span>
                      <Input type="number" value={load.wx} onChange={e => updateUDLLoad(load.id, { wx: Number(e.target.value) })} className="h-6 text-xs px-1" />
                    </div>
                    <div>
                      <span className="text-[9px] font-bold">wz (kN/m)</span>
                      <Input type="number" value={load.wz} onChange={e => updateUDLLoad(load.id, { wz: Number(e.target.value) })} className="h-6 text-xs px-1" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
