import React, { useState, useMemo } from 'react';
import { ALL_SECTIONS } from '@/data/steelSections';
import type { SteelSection } from '@/data/steelSections';
import { Search, ChevronDown, Box, Info } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SectionSelectorProps {
  selectedSection: SteelSection;
  onSelect: (section: SteelSection) => void;
  className?: string;
}

export default function SectionSelector({ selectedSection, onSelect, className }: SectionSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');

  const filteredSections = useMemo(() => {
    return ALL_SECTIONS.filter(s =>
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.type.toLowerCase().includes(search.toLowerCase())
    );
  }, [search]);

  const sectionsByFamily = useMemo(() => {
    const families: Record<string, SteelSection[]> = {};
    filteredSections.forEach(s => {
      if (!families[s.type]) families[s.type] = [];
      families[s.type].push(s);
    });
    return families;
  }, [filteredSections]);

  const renderThumbnail = (type: string) => {
    switch(type) {
      case 'UB':
      case 'UC':
        return (
          <div className="w-8 h-8 flex items-center justify-center border border-border rounded bg-surface">
            <div className="w-6 h-6 border-2 border-accent border-l-4 border-r-4"></div>
          </div>
        );
      case 'RHS':
      case 'SHS':
        return (
          <div className="w-8 h-8 flex items-center justify-center border border-border rounded bg-surface">
            <div className="w-5 h-5 border-2 border-accent"></div>
          </div>
        );
      case 'CHS':
        return (
          <div className="w-8 h-8 flex items-center justify-center border border-border rounded bg-surface">
            <div className="w-5 h-5 border-2 border-accent rounded-full"></div>
          </div>
        );
      case 'L':
        return (
          <div className="w-8 h-8 flex items-center justify-center border border-border rounded bg-surface">
            <div className="w-5 h-5 border-b-2 border-l-2 border-accent"></div>
          </div>
        );
      default:
        return <Box size={16} className="text-muted" />;
    }
  };

  return (
    <div className={cn("relative", className)}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full h-12 bg-surface2 border border-border rounded-lg px-4 flex items-center justify-between hover:border-accent transition-all shadow-sm group"
      >
        <div className="flex items-center gap-3">
          {renderThumbnail(selectedSection.type)}
          <div className="text-left">
            <div className="text-xs font-black text-accent uppercase tracking-tighter leading-none">{selectedSection.name}</div>
            <div className="text-[9px] text-muted font-bold uppercase mt-1">
              A: {selectedSection.A} | Wpl,y: {selectedSection.Wpl_y} | Iz: {selectedSection.Iz}
            </div>
          </div>
        </div>
        <ChevronDown size={16} className={cn("text-muted transition-transform", isOpen && "rotate-180")} />
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-surface2 border border-border rounded-xl shadow-2xl z-[100] max-h-[400px] flex flex-col overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="p-3 border-b border-border sticky top-0 bg-surface2 z-10">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={14} />
              <input
                autoFocus
                className="w-full h-9 pl-9 pr-4 bg-surface border border-border rounded-md text-xs font-medium text-text focus:outline-none focus:ring-2 focus:ring-accent/20"
                placeholder="Search by size or type (e.g. 457, UB)..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2">
            {Object.entries(sectionsByFamily).map(([family, members]) => (
              <div key={family} className="mb-4 last:mb-0">
                <div className="px-2 py-1 text-[10px] font-black text-muted uppercase tracking-widest mb-1">{family} Sections</div>
                <div className="space-y-1">
                  {members.map(s => (
                    <button
                      key={s.id}
                      onClick={() => {
                        onSelect(s);
                        setIsOpen(false);
                      }}
                      className={cn(
                        "w-full p-2 rounded-lg flex items-center justify-between hover:bg-surface transition-colors group",
                        selectedSection.id === s.id && "bg-accent/10 border-accent/20 border"
                      )}
                    >
                      <div className="flex items-center gap-3">
                        {renderThumbnail(s.type)}
                        <div className="text-left">
                          <div className="text-xs font-bold text-text">{s.name}</div>
                          <div className="text-[9px] text-muted">Iy: {s.Iy} | Iz: {s.Iz}</div>
                        </div>
                      </div>
                      <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                        <Info size={14} className="text-accent" />
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
