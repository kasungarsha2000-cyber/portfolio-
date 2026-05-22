import { create } from 'zustand';
import type { CalcStepData } from '@/components/calculator/CalculationSheet';

interface DesignedMember {
  id: string;
  title: string;
  type: 'tension' | 'compression' | 'flexural' | 'combined';
  steps: CalcStepData[];
  timestamp: number;
}

interface ResultsState {
  designedMembers: DesignedMember[];
  addMemberResult: (member: DesignedMember) => void;
  clearResults: () => void;
}

export const useResultsStore = create<ResultsState>((set) => ({
  designedMembers: [],
  addMemberResult: (member) => set((state) => ({
    designedMembers: [
      ...state.designedMembers.filter(m => m.id !== member.id),
      member
    ]
  })),
  clearResults: () => set({ designedMembers: [] }),
}));
