import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";

const services = vi.hoisted(() => ({
  getAllBranches: vi.fn(), getWarehouses: vi.fn(), createWarehouse: vi.fn(), updateWarehouse: vi.fn(),
  getBranchWarehouseAssignments: vi.fn(), saveBranchWarehouseAssignments: vi.fn(),
  setTenantDefaultWarehouse: vi.fn(), setWarehouseStatus: vi.fn(), createBranch: vi.fn(), updateBranch: vi.fn(),
}));
vi.mock("../../services/creations/branchService", () => services);
vi.mock("../../services/creations/stockLocationService", () => ({ getStockLocations: vi.fn().mockResolvedValue({ data: [] }) }));
vi.mock("../../components/layout/Layout", () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock("../../components/common/Breadcrumb", () => ({ default: () => null }));
vi.mock("../../components/common/ModuleTabs", () => ({ default: () => null }));
vi.mock("../../components/common/mineWhiteBody", () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock("../../components/Billing/BillingHeaderCard", () => ({ default: ({ onCreateClick }: { onCreateClick: () => void }) => <button onClick={onCreateClick}>Create</button> }));
vi.mock("../../components/Billing/SearchAndNavigateRow", () => ({ default: () => null }));
vi.mock("../../components/Billing/NormalTable", () => ({ default: ({ data, onActionClick }: any) => <div>{data.map((row: any) => <div key={row.id}>{row.name}<span>{row.assigned_branches}</span><button onClick={() => onActionClick("edit", row)}>Edit {row.name}</button></div>)}</div> }));
vi.mock("../../components/common/RightDrawer", () => ({ default: ({ open, children, onSubmit, onClose, title }: any) => open ? <div role="dialog"><h2>{title}</h2>{children}<button onClick={onSubmit}>Save</button><button onClick={onClose}>Cancel</button></div> : null }));
vi.mock("../../components/creation/CreationListPage", () => ({ default: ({ config }: any) => <div data-testid="branch-config">{config.sectionTabs}{config.entityLabel}<span>{config.validate({ name: "Main", code: "M", type: "Store", warehouse_id: null })}</span></div> }));

import BranchPage from "./BranchPage";
import WarehousePage from "./WarehousePage";
import BranchForm from "../../components/creation/BranchForm";

beforeEach(() => {
  vi.clearAllMocks();
  services.getAllBranches.mockResolvedValue({ data: { data: [{ id: 1, name: "Main", status: "Active" }] } });
  services.getWarehouses.mockResolvedValue({ data: [{ id: 10, name: "Central", code: "C", status: "Active", is_default: true },
    { id: 11, name: "Closed", code: "X", status: "Inactive", is_default: false }] });
  services.getBranchWarehouseAssignments.mockResolvedValue({ data: { warehouse_ids: [10], default_warehouse_id: 10 } });
  services.createWarehouse.mockResolvedValue({ data: { id: 12 } });
  services.updateWarehouse.mockResolvedValue({ data: { id: 10 } });
});
afterEach(cleanup);

describe("branch and warehouse pages", () => {
  it("keeps warehouse management off the Branch listing", () => {
    render(<BranchPage />);
    expect(screen.getByTestId("branch-config").textContent).toBe("BranchSelect an active warehouse.");
  });

  it("lists warehouses and creates one in a drawer", async () => {
    render(<WarehousePage />);
    expect(await screen.findByText("Central")).toBeTruthy();
    expect(screen.getByText("Main")).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Branch warehouse access" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    expect(screen.getByRole("heading", { name: "Create Warehouse" })).toBeTruthy();
    expect(screen.getByText("Branch Selection")).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Warehouse Name/), { target: { value: "Overflow" } });
    fireEvent.change(screen.getByLabelText(/Warehouse Code/), { target: { value: "O" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "Main" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(services.createWarehouse).toHaveBeenCalledWith(expect.objectContaining({ name: "Overflow", code: "O" })));
    await waitFor(() => expect(services.saveBranchWarehouseAssignments).toHaveBeenCalledWith(1, [10, 12], 10));
    expect(await screen.findByText("Warehouse created.")).toBeTruthy();
  });

  it("preselects the active tenant default and hides inactive warehouses in the Branch form", async () => {
    services.getAllBranches.mockResolvedValue({ data: { data: [] } });   // no other branch keeps its stock there
    const setFormData = vi.fn();
    render(<BranchForm setFormData={setFormData} />);
    const dropdown = await screen.findByLabelText(/Active Warehouse/);
    await waitFor(() => expect(dropdown).toHaveProperty("value", "10"));
    expect(screen.queryByRole("option", { name: "Closed (X)" })).toBeNull();
    expect(setFormData).toHaveBeenCalledWith(expect.objectContaining({ warehouse_id: 10 }));
  });

  it("does not hand a new branch another branch's warehouse and warns when one is picked", async () => {
    const setFormData = vi.fn();
    render(<BranchForm setFormData={setFormData} />);
    const dropdown = await screen.findByLabelText(/Active Warehouse/);
    await waitFor(() => expect(services.getBranchWarehouseAssignments).toHaveBeenCalledWith(1));
    await waitFor(() => expect(dropdown).toHaveProperty("value", ""));
    expect(screen.queryByText(/already holds the stock of/)).toBeNull();
    fireEvent.change(dropdown, { target: { value: "10" } });
    expect(screen.getByText(/already holds the stock of Main/)).toBeTruthy();
    await waitFor(() => expect(setFormData).toHaveBeenLastCalledWith(expect.objectContaining({ warehouse_id: 10 })));
  });

  it("preselects assigned branches and saves additions and removals", async () => {
    services.getAllBranches.mockResolvedValue({ data: { data: [
      { id: 1, name: "Main", status: "Active" }, { id: 2, name: "Outlet", status: "Active" },
    ] } });
    services.getWarehouses.mockResolvedValue({ data: [
      { id: 10, name: "Central", code: "C", status: "Active", is_default: true },
      { id: 12, name: "Overflow", code: "O", status: "Active", is_default: false },
    ] });
    services.getBranchWarehouseAssignments.mockImplementation(async (id: number) => ({ data: id === 1
      ? { warehouse_ids: [10, 12], default_warehouse_id: 10 }
      : { warehouse_ids: [12], default_warehouse_id: 12 } }));
    services.saveBranchWarehouseAssignments.mockResolvedValue({ data: { success: true } });
    render(<WarehousePage />);
    fireEvent.click(await screen.findByRole("button", { name: "Edit Central" }));
    expect(screen.getByRole("heading", { name: "Edit Warehouse" })).toBeTruthy();
    expect(screen.getByRole("checkbox", { name: "Main" })).toHaveProperty("checked", true);
    expect(screen.getByRole("checkbox", { name: "Outlet" })).toHaveProperty("checked", false);
    fireEvent.change(screen.getByLabelText(/Warehouse Name/), { target: { value: "Central Store" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "Main" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Outlet" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(services.updateWarehouse).toHaveBeenCalledWith(10, expect.objectContaining({ name: "Central Store" })));
    await waitFor(() => expect(services.saveBranchWarehouseAssignments).toHaveBeenCalledWith(1, [12], 12));
    expect(services.saveBranchWarehouseAssignments).toHaveBeenCalledWith(2, [12, 10], 12);
  });

  it("blocks removal of a branch's last warehouse", async () => {
    render(<WarehousePage />);
    fireEvent.click(await screen.findByRole("button", { name: "Edit Central" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Main" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Main needs at least one warehouse. Assign another warehouse before removing this one.");
    expect(services.updateWarehouse).not.toHaveBeenCalled();
    expect(services.saveBranchWarehouseAssignments).not.toHaveBeenCalled();
  });

  it("keeps drawer open after assignment failure and retries without duplicate creation", async () => {
    services.saveBranchWarehouseAssignments.mockRejectedValueOnce(new Error("Assignment failed"))
      .mockResolvedValue({ data: { success: true } });
    render(<WarehousePage />);
    fireEvent.click(await screen.findByRole("button", { name: "Create" }));
    fireEvent.change(screen.getByLabelText(/Warehouse Name/), { target: { value: "Overflow" } });
    fireEvent.change(screen.getByLabelText(/Warehouse Code/), { target: { value: "O" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "Main" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Assignment failed Review branch access and retry.");
    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(services.saveBranchWarehouseAssignments).toHaveBeenCalledTimes(2));
    expect(services.createWarehouse).toHaveBeenCalledTimes(1);
    expect(services.updateWarehouse).toHaveBeenCalledTimes(1);
  });
});
