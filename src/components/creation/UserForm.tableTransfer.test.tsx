import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

const live = ["KOT", "KOT_MASTERS", "POS", "WAITER_SCREEN", "KOT_TABLE_TRANSFER"];
const allowed = vi.hoisted(() => vi.fn());
vi.mock("../../services/profileService", () => ({ getMyProfile: vi.fn(async () => ({ data: { role: "admin", email: "company@example.com" } })) }));
vi.mock("../../services/creations/userService", () => ({ getAllowedRoles: allowed, resetUserPassword: vi.fn() }));
vi.mock("../../services/creations/branchService", () => ({ getAllBranches: vi.fn(async () => ({ data: [] })) }));
vi.mock("../../services/creations/kotMasterService", () => ({ getKitchens: vi.fn(async () => ({ data: { data: [] } })) }));
vi.mock("../../services/creations/employeeService", () => ({ getEmployees: vi.fn(async () => ({ data: { data: [] } })) }));
vi.mock("../../store/authStore", () => ({
  useAuthStore: (pick: (state: { businessCategory: string }) => unknown) => pick({ businessCategory: "RESTAURANT" }),
}));

import UserForm from "./UserForm";
import { CATEGORY_PERMISSIONS } from "../auth/roleGroups";
import { buildDrawerGroups } from "../auth/permissionCatalog";

const roles = vi.fn();
const openRoles = async (staffRole: string) => {
  render(<UserForm mode="create" setFormData={(form) => roles(form.roles)} />);
  await screen.findByDisplayValue("company@example.com");       // seeded: the company's permissions are in
  fireEvent.click(screen.getByRole("button", { name: "Admin (unrestricted)" }));
  fireEvent.mouseDown(await screen.findByRole("option", { name: staffRole }));
  fireEvent.click(screen.getByRole("button", { name: /Manage/ }));
  return (await screen.findByLabelText("Transfer tables")) as HTMLInputElement;
};

describe("Transfer tables in a person's permissions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    allowed.mockResolvedValue({ data: { user: { permissions: live } } });
  });
  afterEach(cleanup);

  it("is off for a new waiter and can be given to one", async () => {
    const box = await openRoles("Waiter");
    await waitFor(() => expect((screen.getByLabelText("Waiter screen") as HTMLInputElement).checked).toBe(true));
    expect(box.checked).toBe(false);
    // It stands with the other KOT permissions, not in a group of its own.
    const group = box.closest("div.border") as HTMLElement;
    expect(within(group).getAllByRole("checkbox").map((b) => b.closest("label")!.textContent)).toEqual(
      ["KOT", "KOT", "KOT Masters", "Waiter screen", "Transfer tables"]);
    fireEvent.click(box);
    fireEvent.click(screen.getByRole("button", { name: "Save Roles" }));
    await waitFor(() => expect(roles).toHaveBeenLastCalledWith(["KOT", "WAITER_SCREEN", "KOT_TABLE_TRANSFER"]));
  });

  it("comes with the Cashier preset", async () => {
    const box = await openRoles("Cashier (unrestricted)");
    fireEvent.click(screen.getByRole("button", { name: "Cashier" }));
    expect(box.checked).toBe(true);
  });

  it("stands with KOT in the company's own drawer too, for restaurants and cafes", () => {
    const kotGroup = (category: "RESTAURANT" | "CAFE" | "GROCERY") =>
      buildDrawerGroups(CATEGORY_PERMISSIONS[category], { includeCatalog: true }).find((g) => g.permissions.includes("KOT_TABLE_TRANSFER"))?.label;
    expect([kotGroup("RESTAURANT"), kotGroup("CAFE"), kotGroup("GROCERY")]).toEqual(["KOT", "KOT", undefined]);
  });
});
