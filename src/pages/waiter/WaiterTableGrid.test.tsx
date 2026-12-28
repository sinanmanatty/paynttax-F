import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import WaiterTableGrid from "./WaiterTableGrid";
import * as kotService from "../../services/creations/kotMasterService";

vi.mock("../../services/creations/kotMasterService", () => ({ getTables: vi.fn(), getFloorState: vi.fn() }));
const capability = vi.fn(async () => ({ enabled: false, can_transfer: false, branch_id: null as number | null }));
vi.mock("../../services/billing/tableTransferService", async (original) => ({
  ...(await original<object>()), getTableTransferCapability: () => capability(),
}));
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

const floor = (data: object[]) => ({ data: { version: String(Math.random()), data, sold_out: [] } });
const ago = (minutes: number) => new Date(Date.now() - minutes * 60000).toISOString();

describe("waiter tables", () => {
  beforeEach(() => {
    service.getTables.mockResolvedValue({ data: { data: [table(1, "A1", "Ground"), table(2, "A2", "Ground"), table(3, "R1", "Roof")] } });
    service.getFloorState.mockResolvedValue(floor([kot(9, 1)]));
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

  it("shows guests, occupied time and a bill request that a later round takes away", async () => {
    const first = { ...kot(9, 1), kot_date: ago(80), bill_requested_at: ago(5), order_meta_json: { cover_count: 4 } };
    service.getFloorState.mockResolvedValue(floor([first]));
    render(<WaiterTableGrid />, { wrapper: MemoryRouter });
    expect(await screen.findByText("4 guests · 1h 20m")).toBeTruthy();
    expect(screen.getByText("Bill requested")).toBeTruthy();
    cleanup();
    service.getFloorState.mockResolvedValue(floor([first, { ...kot(10, 1), kot_date: ago(1), bill_requested_at: null }]));
    render(<WaiterTableGrid />, { wrapper: MemoryRouter });
    await screen.findByText("4 guests · 1h 20m");
    expect(screen.queryByText("Bill requested")).toBeNull();
  });

  it("lists running takeaway orders with their token and progress", async () => {
    const line = (line_status: string) => ({ line_status, qty: 1, kitchen_id: 1 });
    service.getFloorState.mockResolvedValue(floor([{
      ...kot(11, 0), table_id: null, order_mode: "Takeaway", order_meta_json: { token_number: "TA-1" }, items: [line("completed"), line("pending")],
    }]));
    render(<WaiterTableGrid />, { wrapper: MemoryRouter });
    expect(await screen.findByRole("button", { name: /TA-1\s*1\/2/ })).toBeTruthy();
  });

  it("shouts when the print agent is offline or a slip is not on paper, and offers no printing on the phone", async () => {
    const slip = { id: 3, kot_id: 9, kot_no: "KOT-9", event_type: "new", kitchen_name: "Grill", table_name: "A1", token: null, copy_no: 1, total_copies: 1,
      status: "failed", error: "The printer was removed", created_at: ago(1) };
    service.getFloorState.mockResolvedValue({ data: { ...floor([kot(9, 1)]).data, print: { live: true, online: false, problems: [slip] } } });
    render(<WaiterTableGrid />, { wrapper: MemoryRouter });
    expect((await screen.findByRole("alert")).textContent).toMatch(/Print agent offline.*1 kitchen slip not printed/);
    fireEvent.click(screen.getByRole("button", { name: "1 kitchen slip not printed" }));
    expect(screen.getByRole("button", { name: "Print again" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Print here" })).toBeNull();
  });

  it("offers Transfer only when the server allows it", async () => {
    render(<WaiterTableGrid />, { wrapper: MemoryRouter });
    await screen.findByText("A1");
    expect(screen.queryByRole("button", { name: "Transfer" })).toBeNull();
    cleanup();
    capability.mockResolvedValueOnce({ enabled: true, can_transfer: true, branch_id: 1 });
    render(<WaiterTableGrid />, { wrapper: MemoryRouter });
    fireEvent.click(await screen.findByRole("button", { name: "Transfer" }));
    expect(screen.getByRole("dialog", { name: "Transfer Table" })).toBeTruthy();
  });

  it("shows and hides Transfer when the company gives or takes the permission during the shift", async () => {
    render(<WaiterTableGrid />, { wrapper: MemoryRouter });
    const refresh = await screen.findByRole("button", { name: "Refresh" });
    expect(screen.queryByRole("button", { name: "Transfer" })).toBeNull();
    capability.mockResolvedValueOnce({ enabled: true, can_transfer: true, branch_id: 1 });
    fireEvent.click(refresh);
    await screen.findByRole("button", { name: "Transfer" });
    fireEvent.click(refresh);
    await waitFor(() => expect(screen.queryByRole("button", { name: "Transfer" })).toBeNull());
  });

  it("does not close the dialog under the waiter's finger when the permission goes; the server refuses", async () => {
    capability.mockResolvedValueOnce({ enabled: true, can_transfer: true, branch_id: 1 });
    render(<WaiterTableGrid />, { wrapper: MemoryRouter });
    fireEvent.click(await screen.findByRole("button", { name: "Transfer" }));
    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Transfer" })).toBeNull());
    expect(screen.getByRole("dialog", { name: "Transfer Table" })).toBeTruthy();
  });
});
