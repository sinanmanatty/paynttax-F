import { beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";

const mocks = vi.hoisted(() => ({
  config: null as any,
  createUser: vi.fn(),
  updateUser: vi.fn(),
}));

vi.mock("../../components/creation/CreationListPage", () => ({
  default: ({ config }: { config: any }) => { mocks.config = config; return null; },
}));
vi.mock("../../services/creations/userService", () => ({
  getAllUsers: vi.fn(), createUser: mocks.createUser, updateUser: mocks.updateUser,
}));

import UserPage from "./UserPage";

beforeEach(() => {
  vi.clearAllMocks();
  render(<UserPage />);
});

describe("User assignment submit", () => {
  const formData = {
    username: "user01", fullName: "Asha, Ravi", password: "secret-99", confirmPassword: "secret-99",
    email: "company@example.com", branch_id: "2", roles: ["SALES"],
    employee_ids: [3, 4],
  };

  it("requires an employee before calling the API", async () => {
    const setError = vi.fn();
    await mocks.config.customSubmit({ mode: "create", formData: { ...formData, employee_ids: [] },
      selectedRow: null, reload: vi.fn(), setError, closeDrawer: vi.fn() });
    expect(setError).toHaveBeenCalledWith("Select at least one employee.");
    expect(mocks.createUser).not.toHaveBeenCalled();
  });

  it("creates with multiple employee IDs", async () => {
    await mocks.config.customSubmit({ mode: "create", formData, selectedRow: null,
      reload: vi.fn(), setError: vi.fn(), closeDrawer: vi.fn() });
    expect(mocks.createUser).toHaveBeenCalledWith(expect.objectContaining({
      full_name: "Asha, Ravi", employee_ids: [3, 4],
    }));
  });

  it("creates with one employee ID", async () => {
    await mocks.config.customSubmit({ mode: "create", formData: { ...formData, employee_ids: [3], fullName: "Asha" },
      selectedRow: null, reload: vi.fn(), setError: vi.fn(), closeDrawer: vi.fn() });
    expect(mocks.createUser).toHaveBeenCalledWith(expect.objectContaining({ employee_ids: [3] }));
  });

  it("refuses a create when the two passwords differ", async () => {
    const setError = vi.fn();
    await mocks.config.customSubmit({ mode: "create", formData: { ...formData, confirmPassword: "other-999" },
      selectedRow: null, reload: vi.fn(), setError, closeDrawer: vi.fn() });
    expect(setError).toHaveBeenCalledWith("Passwords do not match.");
    expect(mocks.createUser).not.toHaveBeenCalled();
  });

  it("edit never sends a password (reset is a separate action)", async () => {
    await mocks.config.customSubmit({ mode: "edit", formData, selectedRow: { id: 17 },
      reload: vi.fn(), setError: vi.fn(), closeDrawer: vi.fn() });
    expect(mocks.updateUser.mock.calls[0][1]).not.toHaveProperty("password");
  });

  it("updates employee assignments through existing user API", async () => {
    await mocks.config.customSubmit({ mode: "edit", formData: { ...formData, employee_ids: [4], fullName: "Ravi" },
      selectedRow: { id: 17 }, reload: vi.fn(), setError: vi.fn(), closeDrawer: vi.fn() });
    expect(mocks.updateUser).toHaveBeenCalledWith(17, expect.objectContaining({
      full_name: "Ravi", employee_ids: [4],
    }));
  });
});
