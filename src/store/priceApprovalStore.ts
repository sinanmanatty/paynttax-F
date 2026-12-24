import { create } from "zustand";
import { getPriceApprovals } from "../services/inventory/uomV3Service";

type PriceApprovalStore = { pending: number; refresh: () => Promise<void>; clear: () => void };

/** How many below-minimum price requests wait for a decision (the red badges). Sidebar keeps it fresh. */
export const usePriceApprovalStore = create<PriceApprovalStore>((set) => ({
  pending: 0,
  refresh: async () => {
    try {
      const res = await getPriceApprovals("PENDING");
      set({ pending: res?.data?.data?.length ?? 0 });
    } catch {
      // Only a badge: keep the last number.
    }
  },
  clear: () => set({ pending: 0 }),
}));
