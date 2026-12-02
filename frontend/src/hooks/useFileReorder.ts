import { useState, useCallback } from 'react';

/**
 * Liste öğelerini yukarı/aşağı ve sürükle-bırak ile yeniden sıralamak için ortak hook.
 */
export function useListReorder<T>(setItems: React.Dispatch<React.SetStateAction<T[]>>) {
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const moveUp = useCallback((idx: number) => {
    if (idx <= 0) return;
    setItems((prev) => {
      const next = [...prev];
      const temp = next[idx - 1];
      next[idx - 1] = next[idx];
      next[idx] = temp;
      return next;
    });
  }, [setItems]);

  const moveDown = useCallback((idx: number) => {
    setItems((prev) => {
      if (idx >= prev.length - 1) return prev;
      const next = [...prev];
      const temp = next[idx + 1];
      next[idx + 1] = next[idx];
      next[idx] = temp;
      return next;
    });
  }, [setItems]);

  const reorder = useCallback((fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx) return;
    setItems((prev) => {
      if (fromIdx < 0 || fromIdx >= prev.length || toIdx < 0 || toIdx >= prev.length) {
        return prev;
      }
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  }, [setItems]);

  return {
    draggedIndex,
    setDraggedIndex,
    dragOverIndex,
    setDragOverIndex,
    moveUp,
    moveDown,
    reorder,
  };
}
