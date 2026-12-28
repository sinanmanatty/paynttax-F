import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import toast from "react-hot-toast";
import * as kotService from "../../../services/creations/kotMasterService";
import * as posSettings from "../../../services/creations/posSettingsService";

const prints = vi.hoisted(() => ({ printKot: vi.fn(), printCancellation: vi.fn(), printRefire: vi.fn() }));
vi.mock("../../../hooks/useKotPrint", () => ({ useKotPrint: () => prints }));
vi.mock("../../../services/creations/kotMasterService", () => ({
  getKotById: vi.fn(), cancelKot: vi.fn(), updateKotItemStatus: vi.fn(), getKotAuditLog: vi.fn(async () => ({ data: { data: [] } })), reprintKot: vi.fn(),
}));
vi.mock("../../../services/creations/posSettingsService", () => ({ getPosSettings: vi.fn() }));
vi.mock("../../../components/layout/Layout", () => ({ default: ({ children }: { children: React.ReactNode }) => <main>{children}</main> }));
vi.mock("../../../store/authStore", () => ({
  useAuthStore: (pick: (s: object) => unknown) => pick({ role: "admin", staffRole: null, permissions: ["KOT", "KOT_MASTERS"] }),
}));
vi.mock("react-hot-toast", () => ({ default: { success: vi.fn(), error: vi.fn() } }));

import KotDetailPage from "./KotDetailPage";

const service = kotService as unknown as Record<string, ReturnType<typeof vi.fn>>;
const line = (id: number, product_name: string, kitchen_id: number) => ({ id, product_name, qty: 1, kitchen_id, requires_kitchen: true, line_status: "pending" });
const kot = { id: 9, kot_no: "KOT-9", billing_state: "not_billed", is_cancelled: false, items: [line(1, "Tikka", 1), line(2, "Soda", 2)] };
const show = async () => {
  render(<MemoryRouter initialEntries={["/kot/9"]}><Routes><Route path="/kot/:kotId" element={<KotDetailPage />} /></Routes></MemoryRouter>);
  await screen.findByRole("button", { name: "Print KOT" });
};
const cancelAll = async (direct: number[]) => {
  service.cancelKot.mockResolvedValue({ data: { data: { ...kot, is_cancelled: true, direct_print_kitchen_ids: direct } } });
  await show();
  fireEvent.click(screen.getByRole("button", { name: "Cancel KOT" }));
  fireEvent.click(screen.getByRole("button", { name: "Table Left" }));
  fireEvent.click(screen.getByRole("button", { name: /confirm/i }));
  await waitFor(() => expect(service.cancelKot).toHaveBeenCalledExactlyOnceWith(9, { reason: "Table Left" }, true));
  await act(async () => {});
};

describe("KOT details: paper for the kitchen", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    service.getKotById.mockResolvedValue({ data: { data: kot } });
    (posSettings.getPosSettings as ReturnType<typeof vi.fn>).mockResolvedValue({ data: { data: { kitchen_mode: "printer" } } });
  });
  afterEach(cleanup);

  it("prints a cancellation here only for the stations the print PC leaves out", async () => {
    await cancelAll([1]);
    await waitFor(() => expect(prints.printCancellation).toHaveBeenCalledTimes(1));
    expect(prints.printCancellation.mock.calls[0][0][0].items.map((i: { product_name: string }) => i.product_name)).toEqual(["Soda"]);
  });

  it("does not warn about a slip that the print PC prints, even when the settings cannot be read", async () => {
    (posSettings.getPosSettings as ReturnType<typeof vi.fn>).mockRejectedValue(new Error("offline"));
    await cancelAll([1, 2]);
    expect(prints.printCancellation).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("prints the KOT again on the kitchen printers, and here what they leave out", async () => {
    service.reprintKot.mockResolvedValue({ data: { data: { direct_print_kitchen_ids: [2] } } });
    await show();
    fireEvent.click(screen.getByRole("button", { name: "Print KOT" }));
    await waitFor(() => expect(prints.printKot).toHaveBeenCalledTimes(1));
    expect(prints.printKot.mock.calls[0][0].items.map((i: { product_name: string }) => i.product_name)).toEqual(["Tikka"]);
  });
});
