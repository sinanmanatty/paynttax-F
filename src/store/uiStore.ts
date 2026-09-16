import { create } from "zustand";
import { persist } from "zustand/middleware";

interface UIState {
  collapsed: boolean;
  toggleSidebar: () => void;
  // Mobile off-canvas drawer. Deliberately NOT persisted (see partialize
  // below) -- a drawer that reopens itself on reload because it was left
  // open on a phone last session is a bug, not a feature. Lives in the
  // store rather than local Sidebar/Layout state because neither has a
  // persistent instance across navigation: every page wraps itself in
  // <Layout>, so Sidebar/Layout fully remount on every route change (see
  // project_header_profile_flicker_2026_09_09.md for the same root cause
  // hitting Header). Local useState here would reset -- and worse, a
  // Link click inside the drawer navigates AND unmounts Sidebar in the
  // same tick, so there'd be no component left to call setOpen(false) on
  // anyway. Global store sidesteps both problems.
  isMobileDrawerOpen: boolean;
  toggleMobileDrawer: () => void;
  closeMobileDrawer: () => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      collapsed: true,
      toggleSidebar: () =>
        set((state) => ({
          collapsed: !state.collapsed,
        })),

      isMobileDrawerOpen: false,
      toggleMobileDrawer: () =>
        set((state) => ({ isMobileDrawerOpen: !state.isMobileDrawerOpen })),
      closeMobileDrawer: () => set({ isMobileDrawerOpen: false }),
    }),
    {
      name: "paynttax-ui",
      // Only `collapsed` (desktop collapse preference) is worth
      // remembering across sessions -- isMobileDrawerOpen must always
      // start closed.
      partialize: (state) => ({ collapsed: state.collapsed }),
    },
  ),
);
