import React, { useState, useEffect } from 'react';
import { InlineMath } from '@/components/ui/Math';
import { Input } from './input';
import { Label } from './label';
import { cn } from '@/lib/utils';
import { AlertCircle } from 'lucide-react';

interface ValidatedInputProps {
  label: string;
  value: number;
  onChange: (val: number) => void;
  min?: number;
  max?: number;
  unit?: string;
  className?: string;
}

export default function ValidatedInput({ label, value, onChange, min, max, unit, className }: ValidatedInputProps) {
  const [internalValue, setInternalValue] = useState(value.toString());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setInternalValue(value.toString());
  }, [value]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setInternalValue(raw);

    // Auto-parse: remove units like "kN", "kN/m", "m"
    const parsed = parseFloat(raw.replace(/[^\d.-]/g, ''));

    if (isNaN(parsed)) {
      setError("Must be a number");
      return;
    }

    if (min !== undefined && parsed < min) {
      setError(`Min: ${min}`);
    } else if (max !== undefined && parsed > max) {
      setError(`Max: ${max}`);
    } else {
      setError(null);
      onChange(parsed);
    }
  };

  // Render label: split on $...$ delimiters to render inline KaTeX math
  const renderLabel = (text: string) => {
    const parts = text.split(/(\$[^$]+\$)/g);
    return parts.map((part, i) => {
      if (part.startsWith('$') && part.endsWith('$')) {
        return <InlineMath key={i} math={part.slice(1, -1)} />;
      }
      return <span key={i}>{part}</span>;
    });
  };

  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex justify-between items-end px-0.5">
        <Label className="text-[10px] font-black uppercase tracking-widest text-muted flex items-center gap-1 flex-wrap">
          {renderLabel(label)}{unit && <span className="text-muted/60 ml-1">({unit})</span>}
        </Label>
        {error && (
          <span className="text-[9px] font-bold text-red-500 flex items-center gap-1 animate-in fade-in slide-in-from-right-1">
            <AlertCircle size={10} /> {error}
          </span>
        )}
      </div>
      <div className="relative group">
        <Input
          value={internalValue}
          onChange={handleInputChange}
          className={cn(
            "h-10 transition-all font-bold",
            error ? "border-red-500 focus-visible:ring-red-500" : "group-hover:border-secondary focus-visible:ring-secondary"
          )}
        />
        {unit && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-black text-muted/50 pointer-events-none group-focus-within:text-accent transition-colors">
            {unit}
          </div>
        )}
      </div>
    </div>
  );
}
