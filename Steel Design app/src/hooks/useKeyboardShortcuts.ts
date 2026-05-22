import { useEffect } from 'react';

interface Shortcuts {
  [key: string]: () => void;
}

export function useKeyboardShortcuts(shortcuts: Shortcuts) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const { key, ctrlKey, metaKey } = event;
      const isCmd = ctrlKey || metaKey;

      if (!isCmd) return;

      const keyString = key.toLowerCase();
      if (shortcuts[keyString]) {
        event.preventDefault();
        shortcuts[keyString]();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [shortcuts]);
}
