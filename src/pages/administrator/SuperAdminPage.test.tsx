import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("../../components/layout/Layout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("../../components/common/Breadcrumb", () => ({ default: () => null }));
vi.mock("react-hot-toast", () => ({ default: { success: vi.fn(), error: vi.fn() } }));
vi.mock("../../services/adminService", () => ({ getPlatformOperators: vi.fn() }));
vi.mock("../../services/subscriptionService", () => ({ setCountryOwner: vi.fn() }));
vi.mock("../../services/superAdminService", () => ({
  getAllSuperAdmins: vi.fn(),
  createSuperAdmin: vi.fn(),
  updateSuperAdmin: vi.fn(),
  deleteSuperAdmin: vi.fn(),
  changeSuperAdminPassword: vi.fn(),
}));

import hotToast from "react-hot-toast";
import SuperAdminPage from "./SuperAdminPage";
import { getPlatformOperators } from "../../services/adminService";
import { getAllSuperAdmins, updateSuperAdmin } from "../../services/superAdminService";

const getList = vi.mocked(getAllSuperAdmins);
const update = vi.mocked(updateSuperAdmin);
const ROW = {
  id: 3, full_name: "Seller One", username: "seller", email: "seller@example.com",
  phone: "1", country: "India", state: "", district: "", status: "Active",
};
const httpError = (status: number, detail: unknown) => ({ response: { status, data: { detail } } });

const renderPage = () => render(<MemoryRouter><SuperAdminPage /></MemoryRouter>);

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getPlatformOperators).mockResolvedValue([]);
});
afterEach(cleanup);

it("shows Loading while the list is fetched, then the rows", async () => {
  let resolve: (value: unknown) => void = () => {};
  getList.mockReturnValue(new Promise((r) => { resolve = r; }) as never);
  renderPage();

  expect(screen.getAllByText("Loading…").length).toBeGreaterThan(0);
  resolve({ data: [ROW] });
  expect((await screen.findAllByText("Seller One")).length).toBeGreaterThan(0);
  expect(screen.queryByText("Loading…")).toBeNull();
});

it("says there are no Super Admins when the list is empty", async () => {
  getList.mockResolvedValue({ data: [] } as never);
  renderPage();

  expect((await screen.findAllByText("No Super Admins yet.")).length).toBeGreaterThan(0);
  expect(screen.queryByRole("alert")).toBeNull();
});

it("shows a readable error and no table when loading fails, and Retry loads again", async () => {
  getList.mockRejectedValueOnce(httpError(422, [{ loc: ["query", "page"], msg: "Input should be a valid integer" }]));
  getList.mockResolvedValueOnce({ data: [ROW] } as never);
  renderPage();

  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toContain("query.page: Input should be a valid integer");
  expect(screen.queryByText("No Super Admins yet.")).toBeNull();
  expect(screen.queryByRole("table")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect((await screen.findAllByText("Seller One")).length).toBeGreaterThan(0);
  expect(screen.queryByRole("alert")).toBeNull();
  expect(getList).toHaveBeenCalledTimes(2);
});

async function confirmSuspend() {
  renderPage();
  fireEvent.click((await screen.findAllByLabelText("Edit"))[0]);
  fireEvent.click(await screen.findByRole("button", { name: "Suspend" }));
  fireEvent.click(await screen.findByRole("button", { name: "Yes" }));
}

it("confirms a successful suspend", async () => {
  getList.mockResolvedValue({ data: [ROW] } as never);
  update.mockResolvedValue({ data: {} } as never);
  await confirmSuspend();

  await waitFor(() => expect(hotToast.success).toHaveBeenCalledWith("Super Admin suspended"));
  expect(update).toHaveBeenCalledWith(3, { status: "Suspended" });
  expect(hotToast.error).not.toHaveBeenCalled();
});

it("shows why a suspend failed, also for an object detail", async () => {
  getList.mockResolvedValue({ data: [ROW] } as never);
  update.mockRejectedValue(httpError(409, { message: "This Super Admin still owns active companies" }));
  await confirmSuspend();

  await waitFor(() =>
    expect(hotToast.error).toHaveBeenCalledWith("This Super Admin still owns active companies"),
  );
  expect(hotToast.success).not.toHaveBeenCalled();
});

it("confirms activating a suspended Super Admin", async () => {
  getList.mockResolvedValue({ data: [{ ...ROW, status: "Suspended" }] } as never);
  update.mockResolvedValue({ data: {} } as never);
  renderPage();
  fireEvent.click((await screen.findAllByLabelText("Edit"))[0]);
  fireEvent.click(await screen.findByRole("button", { name: "Unsuspend" }));
  fireEvent.click(await screen.findByRole("button", { name: "Yes" }));

  await waitFor(() => expect(hotToast.success).toHaveBeenCalledWith("Super Admin activated"));
  expect(update).toHaveBeenCalledWith(3, { status: "Active" });
});

it("shows a 422 list from saving as text instead of crashing", async () => {
  getList.mockResolvedValue({ data: [ROW] } as never);
  update.mockRejectedValue(httpError(422, [{ loc: ["body", "email"], msg: "value is not a valid email address" }]));
  renderPage();
  fireEvent.click((await screen.findAllByLabelText("Edit"))[0]);
  fireEvent.click(await screen.findByRole("button", { name: "UPDATE" }));

  expect(await screen.findByText("email: value is not a valid email address")).toBeTruthy();
});

it("has no Timezone field, which Super Admins cannot store", async () => {
  getList.mockResolvedValue({ data: [ROW] } as never);
  renderPage();
  fireEvent.click((await screen.findAllByLabelText("Edit"))[0]);
  await screen.findByRole("button", { name: "Suspend" });
  expect(screen.queryByText("Timezone")).toBeNull();
  expect(screen.queryByPlaceholderText("Search timezone...")).toBeNull();
});
