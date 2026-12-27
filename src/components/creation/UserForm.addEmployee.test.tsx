import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

// 2026-12-26: a user needs an employee record; it can be made from the user form instead of Employees first.
const mocks = vi.hoisted(() => ({
  getMyProfile: vi.fn(), getAllowedRoles: vi.fn(), getAllBranches: vi.fn(), getKitchens: vi.fn(), getEmployees: vi.fn(),
  createEmployee: vi.fn(),
}));
vi.mock("../../services/profileService", () => ({ getMyProfile: mocks.getMyProfile }));
vi.mock("../../services/creations/userService", () => ({ getAllowedRoles: mocks.getAllowedRoles }));
vi.mock("../../services/creations/branchService", () => ({ getAllBranches: mocks.getAllBranches }));
vi.mock("../../services/creations/kotMasterService", () => ({ getKitchens: mocks.getKitchens }));
vi.mock("../../services/creations/employeeService", () => ({
  getEmployees: mocks.getEmployees, createEmployee: mocks.createEmployee,
}));
vi.mock("../../store/authStore", () => ({ useAuthStore: (selector: (state: { businessCategory: null }) => unknown) => selector({ businessCategory: null }) }));

import UserForm from "./UserForm";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getMyProfile.mockResolvedValue({ data: { role: "admin", email: "company@example.com" } });
  mocks.getAllowedRoles.mockResolvedValue({ data: { user: { permissions: [] } } });
  mocks.getAllBranches.mockResolvedValue({ data: [] });
  mocks.getEmployees.mockResolvedValue({ data: { data: [{ id: 3, name: "Asha", status: "Active" }] } });
});
afterEach(cleanup);

describe("Add an employee from the user form", () => {
  it("adds the typed name as a new employee and selects it", async () => {
    mocks.createEmployee.mockResolvedValue({ data: { success: true, data: { id: 41, name: "Staff Cashier4" } } });
    const setFormData = vi.fn();
    render(<UserForm mode="create" setFormData={setFormData} />);
    fireEvent.click(screen.getByRole("button", { name: /Employee Name/ }));
    await screen.findByLabelText("Asha");
    fireEvent.change(screen.getByRole("searchbox", { name: "Search employees" }), { target: { value: "Staff Cashier4" } });
    fireEvent.click(screen.getByRole("button", { name: '+ Add "Staff Cashier4" as a new employee' }));
    await waitFor(() => expect(mocks.createEmployee).toHaveBeenCalledWith({ name: "Staff Cashier4", status: "Active" }));
    await waitFor(() => expect(setFormData).toHaveBeenCalledWith(
      expect.objectContaining({ employee_ids: [41], fullName: "Staff Cashier4" })));
  });

  it("offers no add button for a name that already exists, and shows a refusal", async () => {
    mocks.createEmployee.mockRejectedValue({ response: { data: { detail: "Employee code already exists" } } });
    render(<UserForm mode="create" />);
    fireEvent.click(screen.getByRole("button", { name: /Employee Name/ }));
    await screen.findByLabelText("Asha");
    const search = screen.getByRole("searchbox", { name: "Search employees" });
    fireEvent.change(search, { target: { value: "asha" } });
    expect(screen.queryByRole("button", { name: /as a new employee/ })).toBeNull();
    fireEvent.change(search, { target: { value: "Ravi" } });
    fireEvent.click(screen.getByRole("button", { name: '+ Add "Ravi" as a new employee' }));
    expect((await screen.findByRole("alert")).textContent).toBe("Employee code already exists");
  });
});
