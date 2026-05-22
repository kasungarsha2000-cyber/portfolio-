import { create } from 'zustand';
import type { SteelSection } from '@/data/steelSections';
import type { SteelGrade } from './steelStore';

export type SupportType = 'none' | 'pin' | 'roller' | 'fixed';
export type ToolType = 'select' | 'node' | 'member' | 'delete';
export type LoadCategory = 'permanent' | 'variable' | 'wind';
export type DiagramType = 'bmd' | 'sfd' | 'axial' | 'deflection' | null;

export interface Node {
  id: string;
  x: number; // m
  z: number; // m (upwards positive)
  support: SupportType;
  label?: string;
}

export interface Member {
  id: string;
  startNode: string;
  endNode: string;
  sectionId: string;
  steelGrade: SteelGrade;
  type: 'beam' | 'column' | 'brace';
  ky: number;
  kz: number;
  isRestrained: boolean;
  // End releases: true = moment released (pin), false = moment fixed (rigid)
  releaseStart: boolean;
  releaseEnd: boolean;
  label?: string;
}

export interface PointLoad {
  id: string;
  nodeId?: string;
  memberId?: string;
  position?: number; // metres from start node (for member loads)
  fx: number; // kN  (+ve = right)
  fz: number; // kN  (+ve = up)
  my: number; // kNm (+ve = CCW)
  category: LoadCategory;
  label?: string;
}

export interface UDLLoad {
  id: string;
  memberId: string;
  wx: number;    // kN/m local x
  wz: number;    // kN/m local z (perpendicular to member, +ve = upward on member)
  startPos: number; // m from start node (0 = start)
  endPos: number;   // m from start node (-1 = full length)
  category: LoadCategory;
  label?: string;
}

export interface MomentLoad {
  id: string;
  nodeId?: string;
  memberId?: string;
  position?: number; // m from start node
  my: number;       // kNm (+ve = CCW)
  category: LoadCategory;
  label?: string;
}

// ── Analysis Results ─────────────────────────────────────────────────────────

export interface MemberDiagramPoint {
  x: number;  // m from start
  M: number;  // kNm bending moment
  V: number;  // kN shear
  N: number;  // kN axial (tension +ve)
  delta: number; // mm deflection (transverse)
}

export interface MemberAnalysisResult {
  memberId: string;
  length: number;        // m
  points: MemberDiagramPoint[];
  maxM: number; maxV: number; maxN: number; maxDelta: number;
  // EC3 checks
  MEd: number; VEd: number; NEd: number;
  MbRd: number; VplRd: number; NbRd: number; NtRd: number; McRd: number;
  utilMoment: number; utilShear: number; utilAxial: number; utilBuckling: number;
  utilOverall: number; isPass: boolean;
  sectionClass: number;
}

export interface NodeReaction {
  nodeId: string;
  rx: number; rz: number; ry: number; // kN, kN, kNm
}

export interface AnalysisResults {
  memberResults: MemberAnalysisResult[];
  nodeReactions: NodeReaction[];
  maxDisplacement: number; // mm
  solved: boolean;
  error?: string;
}

// ── Store ────────────────────────────────────────────────────────────────────

interface ModelerState {
  nodes: Node[];
  members: Member[];
  pointLoads: PointLoad[];
  udlLoads: UDLLoad[];
  momentLoads: MomentLoad[];

  selectedTool: ToolType;
  selectedId: string | null;
  selectedType: 'node' | 'member' | 'load' | null;

  showDiagram: DiagramType;
  analysisResults: AnalysisResults | null;
  isAnalysing: boolean;

  // Actions
  setTool: (tool: ToolType) => void;
  select: (id: string | null, type: 'node' | 'member' | 'load' | null) => void;
  setShowDiagram: (d: DiagramType) => void;
  setAnalysisResults: (r: AnalysisResults | null) => void;
  setIsAnalysing: (v: boolean) => void;

  addNode: (x: number, z: number) => string;
  updateNode: (id: string, updates: Partial<Node>) => void;
  deleteNode: (id: string) => void;

  addMember: (startNode: string, endNode: string) => void;
  updateMember: (id: string, updates: Partial<Member>) => void;
  deleteMember: (id: string) => void;

  addPointLoad: (nodeId: string) => void;
  addMemberPointLoad: (memberId: string, position?: number) => void;
  updatePointLoad: (id: string, updates: Partial<PointLoad>) => void;
  deletePointLoad: (id: string) => void;

  addUDLLoad: (memberId: string) => void;
  updateUDLLoad: (id: string, updates: Partial<UDLLoad>) => void;
  deleteUDLLoad: (id: string) => void;

  addMomentLoad: (target: { nodeId?: string; memberId?: string; position?: number }) => void;
  updateMomentLoad: (id: string, updates: Partial<MomentLoad>) => void;
  deleteMomentLoad: (id: string) => void;

  clearModel: () => void;
}

export const useModelerStore = create<ModelerState>((set) => ({
  nodes: [],
  members: [],
  pointLoads: [],
  udlLoads: [],
  momentLoads: [],

  selectedTool: 'select',
  selectedId: null,
  selectedType: null,

  showDiagram: null,
  analysisResults: null,
  isAnalysing: false,

  setTool: (tool) => set({ selectedTool: tool, selectedId: null, selectedType: null }),
  select: (id, type) => set({ selectedId: id, selectedType: type }),
  setShowDiagram: (d) => set({ showDiagram: d }),
  setAnalysisResults: (r) => set({ analysisResults: r }),
  setIsAnalysing: (v) => set({ isAnalysing: v }),

  addNode: (x, z) => {
    const id = `node-${Math.random().toString(36).substr(2, 9)}`;
    set((state) => ({ nodes: [...state.nodes, { id, x, z, support: 'none' }] }));
    return id;
  },

  updateNode: (id, updates) => set((state) => ({
    nodes: state.nodes.map(n => n.id === id ? { ...n, ...updates } : n)
  })),

  deleteNode: (id) => set((state) => ({
    nodes: state.nodes.filter(n => n.id !== id),
    members: state.members.filter(m => m.startNode !== id && m.endNode !== id),
    pointLoads: state.pointLoads.filter(l => l.nodeId !== id),
    momentLoads: state.momentLoads.filter(l => l.nodeId !== id),
    selectedId: state.selectedId === id ? null : state.selectedId,
  })),

  addMember: (startNode, endNode) => {
    if (startNode === endNode) return;
    const id = `member-${Math.random().toString(36).substr(2, 9)}`;
    set((state) => ({
      members: [...state.members, {
        id, startNode, endNode,
        sectionId: 'ub-203-102-23',
        steelGrade: 'S275',
        type: 'beam',
        ky: 1.0, kz: 1.0,
        isRestrained: false,
        releaseStart: false,
        releaseEnd: false,
      }]
    }));
  },

  updateMember: (id, updates) => set((state) => ({
    members: state.members.map(m => m.id === id ? { ...m, ...updates } : m)
  })),

  deleteMember: (id) => set((state) => ({
    members: state.members.filter(m => m.id !== id),
    udlLoads: state.udlLoads.filter(l => l.memberId !== id),
    pointLoads: state.pointLoads.filter(l => l.memberId !== id),
    momentLoads: state.momentLoads.filter(l => l.memberId !== id),
    selectedId: state.selectedId === id ? null : state.selectedId,
  })),

  addPointLoad: (nodeId) => {
    const id = `load-${Math.random().toString(36).substr(2, 9)}`;
    set((state) => ({
      pointLoads: [...state.pointLoads, { id, nodeId, fx: 0, fz: -10, my: 0, category: 'permanent' }]
    }));
  },

  addMemberPointLoad: (memberId, position = 0) => {
    const id = `load-${Math.random().toString(36).substr(2, 9)}`;
    set((state) => ({
      pointLoads: [...state.pointLoads, { id, memberId, position, fx: 0, fz: -10, my: 0, category: 'permanent' }]
    }));
  },

  updatePointLoad: (id, updates) => set((state) => ({
    pointLoads: state.pointLoads.map(l => l.id === id ? { ...l, ...updates } : l)
  })),

  deletePointLoad: (id) => set((state) => ({
    pointLoads: state.pointLoads.filter(l => l.id !== id),
    selectedId: state.selectedId === id ? null : state.selectedId,
  })),

  addUDLLoad: (memberId) => {
    const id = `udl-${Math.random().toString(36).substr(2, 9)}`;
    set((state) => ({
      udlLoads: [...state.udlLoads, { id, memberId, wx: 0, wz: -5, startPos: 0, endPos: -1, category: 'permanent' }]
    }));
  },

  updateUDLLoad: (id, updates) => set((state) => ({
    udlLoads: state.udlLoads.map(l => l.id === id ? { ...l, ...updates } : l)
  })),

  deleteUDLLoad: (id) => set((state) => ({
    udlLoads: state.udlLoads.filter(l => l.id !== id),
    selectedId: state.selectedId === id ? null : state.selectedId,
  })),

  addMomentLoad: ({ nodeId, memberId, position = 0 }) => {
    const id = `moment-${Math.random().toString(36).substr(2, 9)}`;
    set((state) => ({
      momentLoads: [...state.momentLoads, { id, nodeId, memberId, position, my: 10, category: 'permanent' }]
    }));
  },

  updateMomentLoad: (id, updates) => set((state) => ({
    momentLoads: state.momentLoads.map(l => l.id === id ? { ...l, ...updates } : l)
  })),

  deleteMomentLoad: (id) => set((state) => ({
    momentLoads: state.momentLoads.filter(l => l.id !== id),
    selectedId: state.selectedId === id ? null : state.selectedId,
  })),

  clearModel: () => set({
    nodes: [], members: [], pointLoads: [], udlLoads: [], momentLoads: [],
    selectedId: null, analysisResults: null, showDiagram: null
  }),
}));
