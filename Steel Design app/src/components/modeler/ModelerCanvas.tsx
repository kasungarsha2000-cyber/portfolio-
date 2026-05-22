import React, { useRef, useState, useEffect } from 'react';
import { useModelerStore } from '@/store/modelerStore';

interface ModelerCanvasProps {
  zoom: number;
  offset: { x: number; y: number };
  setOffset: React.Dispatch<React.SetStateAction<{ x: number; y: number }>>;
}

export default function ModelerCanvas({ zoom, offset, setOffset }: ModelerCanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const { 
    nodes, members, pointLoads, udlLoads,
    selectedTool, selectedId,
    addNode, deleteNode, addMember, select 
  } = useModelerStore();

  const [mousePos, setMousePos] = useState({ x: 0, z: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const [memberStartNode, setMemberStartNode] = useState<string | null>(null);

  const GRID_SIZE = 0.5; // meters
  const PIXELS_PER_METER = 50;

  // Convert client SVG coordinates to model coordinates (m)
  const toModelCoords = (clientX: number, clientY: number) => {
    if (!svgRef.current) return { x: 0, z: 0 };
    const rect = svgRef.current.getBoundingClientRect();
    const x_local = clientX - rect.left;
    const y_local = clientY - rect.top;
    const x_svg = (x_local - offset.x) / (PIXELS_PER_METER * zoom);
    const z_svg = (offset.y - y_local) / (PIXELS_PER_METER * zoom);
    return { x: x_svg, z: z_svg };
  };

  // Convert model coordinates (m) to SVG coordinates (px)
  const toSvgCoords = (x: number, z: number) => {
    const x_svg = x * PIXELS_PER_METER * zoom + offset.x;
    const y_svg = -z * PIXELS_PER_METER * zoom + offset.y; // Simplified, relative to origin
    return { x: x_svg, y: y_svg };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    const { x, z } = toModelCoords(e.clientX, e.clientY);
    const snappedX = Math.round(x / GRID_SIZE) * GRID_SIZE;
    const snappedZ = Math.round(z / GRID_SIZE) * GRID_SIZE;
    setMousePos({ x: snappedX, z: snappedZ });

    if (isPanning) {
      setOffset({
        x: e.clientX - panStart.x,
        y: e.clientY - panStart.y
      });
    }
  };

  const handleClick = (e: React.MouseEvent) => {
    if (e.button !== 0) return; // Only left click

    if (selectedTool === 'node') {
      addNode(mousePos.x, mousePos.z);
    } else if (selectedTool === 'delete') {
      // Deletion is handled by individual elements
    }
  };

  const handleNodeClick = (nodeId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (selectedTool === 'select') {
      select(nodeId, 'node');
    } else if (selectedTool === 'member') {
      if (!memberStartNode) {
        setMemberStartNode(nodeId);
      } else {
        if (memberStartNode !== nodeId) {
          addMember(memberStartNode, nodeId);
        }
        setMemberStartNode(null);
      }
    } else if (selectedTool === 'delete') {
      deleteNode(nodeId);
    }
  };

  // Grid Generation
  const renderGrid = () => {
    const gridLines = [];
    const width = 2000; // Large enough area
    const height = 2000;
    const step = GRID_SIZE * PIXELS_PER_METER * zoom;

    // Vertical lines
    for (let x = -width; x <= width; x += step) {
      gridLines.push(
        <line 
          key={`v-${x}`} 
          x1={x + offset.x} y1={-height} x2={x + offset.x} y2={height} 
          stroke="#E2E8F0" strokeWidth={x === 0 ? 2 : 1} 
        />
      );
    }
    // Horizontal lines
    for (let y = -height; y <= height; y += step) {
      gridLines.push(
        <line 
          key={`h-${y}`} 
          x1={-width} y1={y + offset.y} x2={width} y2={y + offset.y} 
          stroke="#E2E8F0" strokeWidth={y === 0 ? 2 : 1} 
        />
      );
    }
    return gridLines;
  };

  return (
    <svg 
      ref={svgRef}
      className="w-full h-full select-none"
      onMouseMove={handleMouseMove}
      onMouseDown={(e) => {
        if (e.button === 1 || (e.button === 0 && e.altKey)) {
          setIsPanning(true);
          setPanStart({ x: e.clientX - offset.x, y: e.clientY - offset.y });
        }
      }}
      onMouseUp={() => setIsPanning(false)}
      onClick={handleClick}
    >
      <defs>
        {/* Support Symbols */}
        <g id="pin-support">
          <path d="M -8 10 L 8 10 L 0 0 Z" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <line x1="-10" y1="10" x2="10" y2="10" stroke="currentColor" strokeWidth="1.5" />
          <line x1="-8" y1="13" x2="-5" y2="10" stroke="currentColor" strokeWidth="1" />
          <line x1="-3" y1="13" x2="0" y2="10" stroke="currentColor" strokeWidth="1" />
          <line x1="2" y1="13" x2="5" y2="10" stroke="currentColor" strokeWidth="1" />
        </g>
      </defs>

      {/* Grid */}
      {renderGrid()}

      {/* Origin */}
      <circle cx={offset.x} cy={offset.y} r="3" fill="#94A3B8" />

      {/* UDL Loads */}
      {udlLoads.map(load => {
        const member = members.find(m => m.id === load.memberId);
        if (!member) return null;
        const start = nodes.find(n => n.id === member.startNode);
        const end = nodes.find(n => n.id === member.endNode);
        if (!start || !end) return null;
        const s = toSvgCoords(start.x, start.z);
        const e = toSvgCoords(end.x, end.z);
        return (
          <g key={load.id} stroke="#EF4444" opacity="0.7">
            <line x1={s.x} y1={s.y - 15} x2={e.x} y2={e.y - 15} strokeWidth="2" />
            <line x1={s.x} y1={s.y - 2} x2={s.x} y2={s.y - 15} strokeWidth="1" />
            <line x1={e.x} y1={e.y - 2} x2={e.x} y2={e.y - 15} strokeWidth="1" />
            <line x1={(s.x+e.x)/2} y1={(s.y+e.y)/2 - 2} x2={(s.x+e.x)/2} y2={(s.y+e.y)/2 - 15} strokeWidth="1" />
          </g>
        );
      })}

      {/* Members */}
      {members.map(member => {
        const start = nodes.find(n => n.id === member.startNode);
        const end = nodes.find(n => n.id === member.endNode);
        if (!start || !end) return null;

        const s = toSvgCoords(start.x, start.z);
        const e = toSvgCoords(end.x, end.z);

        return (
          <line
            key={member.id}
            x1={s.x} y1={s.y} x2={e.x} y2={e.y}
            stroke={selectedId === member.id ? "#2A6496" : "#475569"}
            strokeWidth={selectedId === member.id ? 4 : 3}
            className="cursor-pointer hover:stroke-blue-400 transition-colors"
            onClick={(ev) => {
              ev.stopPropagation();
              if (selectedTool === 'select') select(member.id, 'member');
              else if (selectedTool === 'delete') useModelerStore.getState().deleteMember(member.id);
            }}
          />
        );
      })}

      {/* Nodes */}
      {nodes.map(node => {
        const { x, y } = toSvgCoords(node.x, node.z);
        return (
          <g key={node.id} transform={`translate(${x}, ${y})`} className="cursor-pointer">
            {/* Support symbol */}
            {node.support === 'pin' && (
              <g className="text-slate-500">
                <path d="M -8 10 L 8 10 L 0 0 Z" fill="none" stroke="currentColor" strokeWidth="1.5" />
                <line x1="-10" y1="10" x2="10" y2="10" stroke="currentColor" strokeWidth="1.5" />
              </g>
            )}
            {node.support === 'fixed' && (
               <g className="text-slate-500">
                <rect x="-8" y="0" width="16" height="6" fill="none" stroke="currentColor" strokeWidth="1.5" />
                <line x1="-10" y1="6" x2="10" y2="6" stroke="currentColor" strokeWidth="1.5" />
              </g>
            )}

            <circle 
              r={selectedId === node.id ? 6 : 4} 
              fill={selectedId === node.id ? "#2A6496" : (memberStartNode === node.id ? "#F97316" : "white")}
              stroke={selectedId === node.id ? "white" : "#475569"}
              strokeWidth="2"
              onClick={(ev) => handleNodeClick(node.id, ev)}
              className="hover:scale-125 transition-transform"
            />
          </g>
        );
      })}

      {/* Point Loads */}
      {pointLoads.map(load => {
        let x = 0, y = 0;
        
        if (load.nodeId) {
          const node = nodes.find(n => n.id === load.nodeId);
          if (!node) return null;
          const coords = toSvgCoords(node.x, node.z);
          x = coords.x; y = coords.y;
        } else if (load.memberId) {
          const member = members.find(m => m.id === load.memberId);
          if (!member) return null;
          const start = nodes.find(n => n.id === member.startNode);
          const end = nodes.find(n => n.id === member.endNode);
          if (!start || !end) return null;
          
          const dx = end.x - start.x;
          const dz = end.z - start.z;
          const length = Math.sqrt(dx*dx + dz*dz);
          const pos = Math.max(0, Math.min(load.position || 0, length));
          const ratio = length > 0 ? pos / length : 0;
          const px = start.x + dx * ratio;
          const pz = start.z + dz * ratio;
          const coords = toSvgCoords(px, pz);
          x = coords.x; y = coords.y;
        } else {
          return null;
        }

        return (
          <g key={load.id} transform={`translate(${x}, ${y})`}>
            {load.fz !== 0 && (
              <g stroke="#EF4444" strokeWidth="2" transform={load.fz > 0 ? "scale(1, -1)" : ""}>
                <line x1="0" y1="-30" x2="0" y2="-8" />
                <polygon points="-4,-12 4,-12 0,-4" fill="#EF4444" stroke="none" />
              </g>
            )}
            {load.fx !== 0 && (
              <g stroke="#EF4444" strokeWidth="2" transform={load.fx < 0 ? "scale(-1, 1)" : ""}>
                <line x1="-30" y1="0" x2="-8" y2="0" />
                <polygon points="-12,-4 -12,4 -4,0" fill="#EF4444" stroke="none" />
              </g>
            )}
          </g>
        );
      })}

      {/* Preview Line for Member Tool */}
      {memberStartNode && (
        <line
          x1={toSvgCoords(nodes.find(n => n.id === memberStartNode)!.x, nodes.find(n => n.id === memberStartNode)!.z).x}
          y1={toSvgCoords(nodes.find(n => n.id === memberStartNode)!.x, nodes.find(n => n.id === memberStartNode)!.z).y}
          x2={toSvgCoords(mousePos.x, mousePos.z).x}
          y2={toSvgCoords(mousePos.x, mousePos.z).y}
          stroke="#F97316"
          strokeWidth="2"
          strokeDasharray="4"
        />
      )}

      {/* Mouse Crosshair Preview */}
      {selectedTool === 'node' && (
        <circle 
          cx={toSvgCoords(mousePos.x, mousePos.z).x} 
          cy={toSvgCoords(mousePos.x, mousePos.z).y} 
          r="4" 
          fill="none" 
          stroke="#2A6496" 
          strokeDasharray="2" 
        />
      )}
    </svg>
  );
}
