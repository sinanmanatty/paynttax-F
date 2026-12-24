import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import WaiterTableGrid from "./WaiterTableGrid";
import * as kotService from "../../services/creations/kotMasterService";

vi.mock("../../services/creations/kotMasterService", () => ({ getTables: vi.fn(), getKots: vi.fn() }));
vi.mock("../../services/creations/posSettingsService", () => ({
  getPosSettings: vi.fn(async () => ({ data: { data: { kitchen_mode: "screen" } } })),
}));
vi.mock("../../hooks/useUiClickSound", () => ({ useUiClickSound: () => ({ playClick: vi.fn(), playNewOrder: vi.fn() }) }));

const service = kotService as unknown as Record<string, ReturnType<typeof vi.fn>>;
const table = (id: number, name: string, floor_name: string) => ({ id, name, floor_name, section_name: "Hall", number_of_chairs: 4 });
const kot = (id: number, table_id: number) => ({
  id, kot_no: `KOT-${id}`, table_id, is_cancelled: false, merged_into_kot_id: null, billing_state: "not_billed", grand_total: 100,
  items: [{ line_status: "pending", qty: 1, kitchen_id: 1 }],
});

describe("waiter tables", () => {
  beforeEach(() => {
    service.getTables.mockResolvedValue({ data: { data: [table(1, "A1", "Ground"), table(2, "A2", "Ground"), table(3, "R1", "Roof")] } });
    service.getKots.mockResolvedValue({ data: { data: [kot(9, 1)] } });
  });
  afterEach(cleanup);

  it("filters by status and floor, with the numbers of the floor on screen", async () => {
    render(<WaiterTableGrid />, { wrapper: MemoryRouter });
    fireEvent.click(await screen.findByRole("button", { name: "Available (2)" }));
    expect(screen.queryByText("A1")).toBeNull();
    expect(screen.getByText("A2")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Roof" }));
    expect(screen.getByRole("button", { name: "All (1)" })).toBeTruthy();
    expect(screen.getByText("R1")).toBeTruthy();
    expect(screen.queryByText("A2")).toBeNull();
  });

  it("does not say that no tables exist when only the filter is empty", async () => {
    render(<WaiterTableGrid />, { wrapper: MemoryRouter });
    fireEvent.click(await screen.findByRole("button", { name: "Roof" }));
    fireEvent.click(screen.getByRole("button", { name: "Occupied (0)" }));
    expect(screen.getByText("No occupied tables here.")).toBeTruthy();
  });

  it("still says so when there are none", async () => {
    service.getTables.mockResolvedValue({ data: { data: [] } });
    render(<WaiterTableGrid />, { wrapper: MemoryRouter });
    expect(await screen.findByText("No tables configured yet.")).toBeTruthy();
  });
});
