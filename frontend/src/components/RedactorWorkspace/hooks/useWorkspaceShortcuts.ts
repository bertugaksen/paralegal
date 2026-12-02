import { useEffect } from 'react';

/**
 * RedactorWorkspace için Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z geri alma ve ileri alma kısayolları.
 * Metin alanlarında (input, textarea, select, contentEditable) yazarken devre dışı kalır.
 */
export function useWorkspaceUndoRedoShortcuts(undo: () => void, redo: () => void): void {
  useEffect(() => {
    const handleUndoRedoKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const activeEl = document.activeElement as HTMLElement | null;
      const isInputActive = Boolean(
        (target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable)) ||
          (activeEl &&
            (activeEl.tagName === 'INPUT' ||
              activeEl.tagName === 'TEXTAREA' ||
              activeEl.tagName === 'SELECT' ||
              activeEl.isContentEditable))
      );

      if (isInputActive) {
        return;
      }

      if (!(e.ctrlKey || e.metaKey)) return;

      const key = e.key.toLowerCase();
      if (key === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
      } else if (key === 'y') {
        e.preventDefault();
        redo();
      }
    };

    window.addEventListener('keydown', handleUndoRedoKeyDown);
    return () => window.removeEventListener('keydown', handleUndoRedoKeyDown);
  }, [undo, redo]);
}
