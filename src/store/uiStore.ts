import { create } from "zustand";
import { persist } from "zustand/middleware";

interface UIState {
  collapsed: boolean;
  toggleSidebar: () => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      collapsed: true,
      toggleSidebar: () =>
        set((state) => ({
          collapsed: !state.collapsed,
        })),
    }),
    {
      name: "paynttax-ui",
    },
  ),
);
