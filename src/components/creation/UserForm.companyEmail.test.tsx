import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const mocks = vi.hoisted(() => ({
  getMyProfile: vi.fn(), getAllowedRoles: vi.fn(), getAllBranches: vi.fn(), getKitchens: vi.fn(), getEmployees: vi.fn(),
}));
vi.mock("../../services/profileService", () => ({ getMyProfile: mocks.getMyProfile }));
vi.mock("../../services/creations/userService", () => ({ getAllowedRoles: mocks.getAllowedRoles }));
vi.mock("../../services/creations/branchService", () => ({ getAllBranches: mocks.getAllBranches }));
vi.mock("../../services/creations/kotMasterService", () => ({ getKitchens: mocks.getKitchens }));
vi.mock("../../services/creations/employeeService", () => ({ getEmployees: mocks.getEmployees }));
vi.mock("../../store/authStore", () => ({ useAuthStore: (selector: (state: { businessCategory: null }) => unknown) => selector({ businessCategory: null }) }));

import UserForm from "./UserForm";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getMyProfile.mockResolvedValue({ data: { role: "admin", email: "company@example.com" } });
  mocks.getAllowedRoles.mockResolvedValue({ data: { user: { permissions: [] } } });
  mocks.getAllBranches.mockResolvedValue({ data: [] });
  mocks.getEmployees.mockResolvedValue({ data: { data: [
    { id: 3, name: "Asha", status: "Active" },
    { id: 4, name: "Ravi", status: "Active" },
    { id: 5, name: "Retired", status: "Inactive" },
  ] } });
});

describe("User employee assignment", () => {
  it("shows loading state and closes with Escape", async () => {
    let finishLoading!: (value: unknown) => void;
    mocks.getEmployees.mockReturnValue(new Promise((resolve) => { finishLoading = resolve; }));
    render(<UserForm mode="create" />);
    const picker = screen.getByRole("button", { name: /Employee Name/ });
    fireEvent.click(picker);
    expect(screen.getByRole("status").textContent).toContain("Loading employees");
    fireEvent.keyDown(screen.getByRole("searchbox", { name: "Search employees" }), { key: "Escape" });
    expect(picker.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("searchbox", { name: "Search employees" })).toBeNull();
    finishLoading({ data: { data: [] } });
  });

  it("opens, lists ten employees, searches, selects, reopens, and removes selections", async () => {
    mocks.getEmployees.mockResolvedValue({ data: { data: [
      { id: 3, name: "Asha", status: "Active" },
      { id: 4, name: "Ravi", status: "Active" },
      ...Array.from({ length: 8 }, (_, index) => ({ id: index + 10, name: `Employee ${index + 1}`, status: "Active" })),
      { id: 30, name: "Retired", status: "Inactive" },
    ] } });
    const setFormData = vi.fn();
    render(<UserForm mode="create" setFormData={setFormData} />);
    const picker = screen.getByRole("button", { name: /Employee Name/ });
    fireEvent.click(picker);
    expect(await screen.findAllByRole("checkbox")).toHaveLength(10);
    expect(screen.queryByLabelText("Retired")).toBeNull();
    fireEvent.change(screen.getByRole("searchbox", { name: "Search employees" }), { target: { value: "asha" } });
    expect(screen.getAllByRole("checkbox")).toHaveLength(1);
    fireEvent.click(screen.getByLabelText("Asha"));
    expect(picker.textContent).toContain("1 selected");
    fireEvent.change(screen.getByRole("searchbox", { name: "Search employees" }), { target: { value: "missing" } });
    expect(screen.getByText("No employees match your search.")).toBeTruthy();
    fireEvent.click(picker);
    fireEvent.click(picker);
    expect(screen.getByLabelText("Asha")).toHaveProperty("checked", true);
    fireEvent.click(screen.getByLabelText("Ravi"));
    expect(picker.textContent).toContain("2 selected");
    await waitFor(() => expect(setFormData).toHaveBeenCalledWith(
      expect.objectContaining({ employee_ids: [3, 4], fullName: "Asha, Ravi" }),
    ));
    fireEvent.click(screen.getByLabelText("Asha"));
    await waitFor(() => expect(setFormData).toHaveBeenCalledWith(expect.objectContaining({ employee_ids: [4] })));
  });

  it("loads existing assignments and supports removing one", async () => {
    const setFormData = vi.fn();
    render(<UserForm mode="edit" initialData={{ id: 7, employee_ids: [3, 4] }} setFormData={setFormData} />);
    fireEvent.click(screen.getByRole("button", { name: /Employee Name/ }));
    await waitFor(() => expect(screen.getByLabelText("Asha")).toHaveProperty("checked", true));
    fireEvent.click(screen.getByLabelText("Asha"));
    await waitFor(() => expect(setFormData).toHaveBeenCalledWith(
      expect.objectContaining({ employee_ids: [4] }),
    ));
  });
});
afterEach(cleanup);

describe("Company Email in User form", () => {
  it("loads authenticated Admin email for creation and keeps field read-only", async () => {
    const setFormData = vi.fn();
    render(<UserForm mode="create" setFormData={setFormData} />);
    const email = await screen.findByLabelText(/Company Email/);
    await waitFor(() => expect(email).toHaveProperty("value", "company@example.com"));
    expect(email).toHaveProperty("readOnly", true);
    fireEvent.change(email, { target: { value: "forged@example.com" } });
    expect(email).toHaveProperty("value", "company@example.com");
    expect(setFormData).toHaveBeenCalledWith(expect.objectContaining({ email: "company@example.com" }));
  });

  it("uses current Admin email on edit, even if saved user email differs", async () => {
    render(<UserForm mode="edit" initialData={{ id: 3, username: "user03", email: "old@example.com" }} />);
    const email = await screen.findByLabelText(/Company Email/);
    await waitFor(() => expect(email).toHaveProperty("value", "company@example.com"));
    expect(email).toHaveProperty("readOnly", true);
  });

  it("shows an error when authenticated Admin email cannot load", async () => {
    mocks.getMyProfile.mockRejectedValue(new Error("network"));
    render(<UserForm mode="create" />);
    expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Unable to load Company Email. Refresh and try again.");
    expect(screen.getByLabelText(/Company Email/)).toHaveProperty("value", "");
  });
});
