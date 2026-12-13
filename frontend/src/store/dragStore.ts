import { create } from "zustand";

/** True while a data field is being dragged, so drop targets can light up. */
export const useDragStore = create<{ dragging: boolean; setDragging: (dragging: boolean) => void }>()((set) => ({
  dragging: false,
  setDragging: (dragging) => set({ dragging }),
}));
