import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import * as kotService from "../../../services/creations/kotMasterService";

vi.mock("../../../services/creations/kotMasterService", () => ({ getKotById: vi.fn(), getKotAuditLog: vi.fn(), cancelKot: vi.fn(), updateKotItemStatus: vi.fn() }));
vi.mock("../../../services/creations/posSettingsService", () => ({ getPosSettings: vi.fn(async () => ({ data: { data: {} } })) }));
vi.mock("../../../hooks/useKotPrint", () => ({ useKotPrint: () => ({ printKot: vi.fn(), printCancellation: vi.fn(), printRefire: vi.fn() }) }));
vi.mock("../../../components/layout/Layout", () => ({ default: ({ children }: { children: React.ReactNode }) => <main>{children}</main> }));

import KotDetailPage from "./KotDetailPage";

const service = kotService as unknown as Record<string, ReturnType<typeof vi.fn>>;
const row = (id: number, action: string, more: object) => ({ id, action, from_status: null, to_status: null, created_at: "2026-12-28T09:00:00Z", ...more });

describe("KOT details: who did what", () => {
  afterEach(cleanup);

  it("names who moved or joined the table, and keeps the number where no name is known", async () => {
    const tables = { from_table_name: "T4", to_table_name: "T7" };
    service.getKotById.mockResolvedValue({ data: { data: { id: 9, kot_no: "KOT-9", billing_state: "not_billed", is_cancelled: false, items: [] } } });
    service.getKotAuditLog.mockResolvedValue({ data: { data: [
      row(1, "table_transfer", { actor_id: 2, actor_name: "Asha Nair", meta: tables }),
      row(2, "table_merge", { actor_id: 1, actor_name: "Mr Owner", meta: { from_table_name: "T7", to_table_name: "T8" } }),
      row(3, "table_transfer", { actor_id: 5, actor_name: null, meta: tables }),
      row(4, "status_change", { actor_id: null, actor_name: null, meta: null }),
    ] } });
    render(<MemoryRouter initialEntries={["/kot/9"]}><Routes><Route path="/kot/:kotId" element={<KotDetailPage />} /></Routes></MemoryRouter>);
    await screen.findByText("Asha Nair");
    const line = (text: string) => screen.getAllByText(text).map((cell) => cell.closest("tr")!.textContent);
    expect(line("Asha Nair")[0]).toContain("Table: T4 → T7");
    expect(line("Mr Owner")[0]).toContain("Table: T7 → T8");
    expect(screen.getByText("User #5")).toBeTruthy();
    expect(screen.getByText("System")).toBeTruthy();
  });
});
