import { create } from 'zustand';

export const STEEL_GRADES = ['S235', 'S275', 'S355', 'S420', 'S460'] as const;
export type SteelGrade = (typeof STEEL_GRADES)[number];

interface SteelProperties {
  fy: number;
  fu: number;
}

const steelData: Record<SteelGrade, SteelProperties> = {
  'S235': { fy: 235, fu: 360 },
  'S275': { fy: 275, fu: 430 },
  'S355': { fy: 355, fu: 490 },
  'S420': { fy: 420, fu: 520 },
  'S460': { fy: 460, fu: 540 },
};

export interface ProjectState {
  id: string;
  name: string;
  lastModified: Date;
}

export interface SteelState {
  // Project State
  activeProject: ProjectState;
  setActiveProject: (project: ProjectState) => void;
  createNewProject: () => void;
  updateProjectName: (name: string) => void;

  // Material Properties
  steelGrade: SteelGrade;
  fy: number;
  fu: number;
  setSteelGrade: (grade: SteelGrade) => void;

  // Partial Safety Factors
  gammaM0: number;
  gammaM1: number;
  gammaM2: number;
  setGamma: (key: 'gammaM0' | 'gammaM1' | 'gammaM2', value: number) => void;

  // Navigation / UI State
  activeModule: string;
  setActiveModule: (module: string) => void;
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  activeClause: string | null;
  setActiveClause: (clause: string | null) => void;

  // Theme
  theme: 'dark' | 'light';
  toggleTheme: () => void;
}

// ─── theme bootstrap ──────────────────────────────────────────────────────────
const getInitialTheme = (): 'dark' | 'light' => {
  try {
    return (localStorage.getItem('sd-theme') as 'dark' | 'light') || 'dark';
  } catch {
    return 'dark';
  }
};

const initialTheme = getInitialTheme();
document.documentElement.setAttribute('data-theme', initialTheme);
// ──────────────────────────────────────────────────────────────────────────────

export const useSteelStore = create<SteelState>((set) => ({
  activeProject: {
    id: '1',
    name: 'Untitled Project',
    lastModified: new Date(),
  },
  setActiveProject: (project) => set({ activeProject: project }),
  createNewProject: () => set({
    activeProject: {
      id: Math.random().toString(36).substr(2, 9),
      name: 'New Project',
      lastModified: new Date(),
    }
  }),
  updateProjectName: (name) => set((state) => ({
    activeProject: { ...state.activeProject, name, lastModified: new Date() }
  })),

  steelGrade: 'S275',
  fy: 275,
  fu: 430,
  setSteelGrade: (grade) => set({
    steelGrade: grade,
    fy: steelData[grade].fy,
    fu: steelData[grade].fu,
  }),

  gammaM0: 1.0,
  gammaM1: 1.0,
  gammaM2: 1.25,
  setGamma: (key, value) => set((state) => ({ ...state, [key]: value })),

  activeModule: 'Dashboard',
  setActiveModule: (module) => set({ activeModule: module }),
  sidebarCollapsed: false,
  toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  activeClause: null,
  setActiveClause: (clause) => set({ activeClause: clause }),

  // Theme
  theme: initialTheme,
  toggleTheme: () =>
    set((state) => {
      const next = state.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem('sd-theme', next); } catch { /* noop */ }
      return { theme: next };
    }),
}));
