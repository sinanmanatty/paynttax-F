import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const services = vi.hoisted(() => ({
  createBranch: vi.fn(),
  updateBranch: vi.fn(),
  getAllBranches: vi.fn(),
  getWarehouses: vi.fn(),
  createWarehouse: vi.fn(),
  updateWarehouse: vi.fn(),
  setTenantDefaultWarehouse: vi.fn(),
  setWarehouseStatus: vi.fn(),
  getBranchWarehouseAssignments: vi.fn(),
  saveBranchWarehouseAssignments: vi.fn(),
}));
const locations = vi.hoisted(() => ({ getStockLocations: vi.fn() }));

vi.mock("../../services/creations/branchService", () => services);
vi.mock("../../services/creations/stockLocationService", () => locations);
vi.mock("../../store/authStore", () => ({ useAuthStore: (selector: (state: { role: string }) => unknown) => selector({ role: "admin" }) }));
vi.mock("../../components/creation/CreationListPage", () => ({
  default: ({ config }: { config: { sectionTabs: React.ReactNode } }) => config.sectionTabs,
}));
vi.mock("../../components/layout/Layout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

import BranchPage from "./BranchPage";
// @ts-ignore The dedicated page is JavaScript by design.
import WarehousePage from "./WarehousePage.jsx";

const renderPage = () => render(<MemoryRouter><BranchPage /></MemoryRouter>);

beforeEach(() => {
  vi.clearAllMocks();
  services.getAllBranches.mockResolvedValue({ data: [{ id: 1, name: "Main", status: "Active" }] });
  services.getWarehouses.mockResolvedValue({ data: [
    { id: 10, name: "Central", code: "C", status: "Active" },
    { id: 11, name: "Closed", code: "X", status: "Inactive" },
  ] });
  locations.getStockLocations.mockResolvedValue({ data: { data: [] } });
  services.getBranchWarehouseAssignments.mockResolvedValue({ data: {
    warehouse_ids: [], default_warehouse_id: null,
  } });
  services.saveBranchWarehouseAssignments.mockResolvedValue({ data: { success: true } });
  services.createWarehouse.mockResolvedValue({ data: { id: 13 } });
});
afterEach(cleanup);

describe("branch warehouse configuration", () => {
  it("renders the dedicated warehouse page and stock-location navigation", async () => {
    render(<MemoryRouter><WarehousePage /></MemoryRouter>);
    expect(screen.getByRole("heading", { name: "Warehouse Management" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Stock locations" })).toHaveProperty("pathname", "/creation/stock-location");
    expect(await screen.findByText("Tenant warehouses")).toBeTruthy();
  });

  it("loads saved assignments and sends only an explicitly selected active warehouse and default", async () => {
    renderPage();
    fireEvent.change(await screen.findByLabelText("Branch"), { target: { value: "1" } });
    expect(await screen.findByRole("checkbox", { name: "Central (C)" })).toBeTruthy();
    expect(screen.queryByRole("checkbox", { name: "Closed (X)" })).toBeNull();
    expect(services.saveBranchWarehouseAssignments).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("checkbox", { name: "Central (C)" }));
    fireEvent.change(screen.getByLabelText("Default warehouse"), { target: { value: "10" } });
    fireEvent.click(screen.getByRole("button", { name: "Save warehouse access" }));
    await waitFor(() => expect(services.saveBranchWarehouseAssignments).toHaveBeenCalledWith(1, [10], 10));
    expect(await screen.findByText("Warehouse assignments saved.")).toBeTruthy();
    expect(screen.getByText("Branches: Main")).toBeTruthy();
  });

  it("shows the migration error without offering an assignment", async () => {
    services.getWarehouses.mockRejectedValue({ response: { status: 503 } });
    renderPage();
    expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Warehouse configuration requires the approved database migration.");
    expect(services.saveBranchWarehouseAssignments).not.toHaveBeenCalled();
  });

  it("creates a warehouse without assigning it to any branch", async () => {
    renderPage();
    fireEvent.change(await screen.findByLabelText("Warehouse name"), { target: { value: "New store" } });
    fireEvent.change(screen.getByLabelText("Warehouse code"), { target: { value: "NEW" } });
    fireEvent.click(screen.getByRole("button", { name: "Create warehouse" }));
    await waitFor(() => expect(services.createWarehouse).toHaveBeenCalledWith({ name: "New store", code: "NEW" }));
    expect(services.saveBranchWarehouseAssignments).not.toHaveBeenCalled();
  });

  it("clears a revoked default before saving the remaining assignment", async () => {
    services.getWarehouses.mockResolvedValue({ data: [
      { id: 10, name: "Central", code: "C", status: "Active" },
      { id: 12, name: "Overflow", code: "O", status: "Active" },
    ] });
    services.getBranchWarehouseAssignments.mockResolvedValue({ data: {
      warehouse_ids: [10, 12], default_warehouse_id: 10,
    } });
    renderPage();
    fireEvent.change(await screen.findByLabelText("Branch"), { target: { value: "1" } });
    const central = await screen.findByRole("checkbox", { name: "Central (C)" });
    await waitFor(() => expect(central).toHaveProperty("checked", true));
    fireEvent.click(central);
    expect(screen.getByLabelText("Default warehouse")).toHaveProperty("value", "");
    fireEvent.click(screen.getByRole("button", { name: "Save warehouse access" }));
    await waitFor(() => expect(services.saveBranchWarehouseAssignments).toHaveBeenCalledWith(1, [12], null));
  });
});
