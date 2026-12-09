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
import {
  changeSuperAdminPassword,
  createSuperAdmin,
  getAllSuperAdmins,
  updateSuperAdmin,
} from "../../services/superAdminService";

const getList = vi.mocked(getAllSuperAdmins);
const update = vi.mocked(updateSuperAdmin);
const create = vi.mocked(createSuperAdmin);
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

it("shows a field-level 422 from saving under that field instead of crashing", async () => {
  getList.mockResolvedValue({ data: [ROW] } as never);
  update.mockRejectedValue(httpError(422, [{ loc: ["body", "email"], msg: "value is not a valid email address" }]));
  renderPage();
  fireEvent.click((await screen.findAllByLabelText("Edit"))[0]);
  fireEvent.click(await screen.findByRole("button", { name: "UPDATE" }));

  expect(await screen.findByText("value is not a valid email address")).toBeTruthy();
  expect(screen.getByPlaceholderText("Email").getAttribute("aria-invalid")).toBe("true");
});

it("shows a 422 without a field as text in the error popup", async () => {
  getList.mockResolvedValue({ data: [ROW] } as never);
  update.mockRejectedValue(httpError(422, [{ loc: ["query", "page"], msg: "Input should be a valid integer" }]));
  renderPage();
  fireEvent.click((await screen.findAllByLabelText("Edit"))[0]);
  fireEvent.click(await screen.findByRole("button", { name: "UPDATE" }));

  expect(await screen.findByText("query.page: Input should be a valid integer")).toBeTruthy();
});

const type = (placeholder: string, value: string) =>
  fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });

it("blocks an edit with a malformed email or phone and names the field", async () => {
  getList.mockResolvedValue({ data: [ROW] } as never);
  renderPage();
  fireEvent.click((await screen.findAllByLabelText("Edit"))[0]);
  await screen.findByRole("button", { name: "Suspend" });
  type("Email", "not-an-email");
  type("Phone", "abc-phone");
  fireEvent.click(screen.getByRole("button", { name: "UPDATE" }));

  expect(await screen.findByText("Enter a valid email address, e.g. name@company.com")).toBeTruthy();
  expect(screen.getByText("Enter a valid phone number with country code, e.g. +91 98765 43210")).toBeTruthy();
  expect(update).not.toHaveBeenCalled();

  // Fixing the email clears its message; the phone message stays.
  type("Email", "fixed@example.com");
  expect(screen.queryByText("Enter a valid email address, e.g. name@company.com")).toBeNull();
  expect(screen.getByText("Enter a valid phone number with country code, e.g. +91 98765 43210")).toBeTruthy();
});

it("blocks a blank email on edit", async () => {
  getList.mockResolvedValue({ data: [ROW] } as never);
  renderPage();
  fireEvent.click((await screen.findAllByLabelText("Edit"))[0]);
  await screen.findByRole("button", { name: "Suspend" });
  type("Email", "   ");
  fireEvent.click(screen.getByRole("button", { name: "UPDATE" }));

  expect(await screen.findByText("Email is required")).toBeTruthy();
  expect(update).not.toHaveBeenCalled();
});

it("still saves an existing account whose stored phone predates the phone rule", async () => {
  // ROW.phone is "1": unchanged values are left to the server.
  getList.mockResolvedValue({ data: [ROW] } as never);
  update.mockResolvedValue({ data: {} } as never);
  renderPage();
  fireEvent.click((await screen.findAllByLabelText("Edit"))[0]);
  await screen.findByRole("button", { name: "Suspend" });
  type("Full Name", "Seller One Renamed");
  fireEvent.click(screen.getByRole("button", { name: "UPDATE" }));

  await waitFor(() => expect(update).toHaveBeenCalled());
  expect(update.mock.calls[0][1]).toMatchObject({ full_name: "Seller One Renamed", phone: "1" });
});

it("shows a duplicate email from the server under the email field", async () => {
  getList.mockResolvedValue({ data: [ROW] } as never);
  update.mockRejectedValue(
    httpError(409, [{ loc: ["body", "email"], msg: "This email is already used by another Super Admin.", type: "duplicate" }]),
  );
  renderPage();
  fireEvent.click((await screen.findAllByLabelText("Edit"))[0]);
  await screen.findByRole("button", { name: "Suspend" });
  type("Email", "taken@example.com");
  fireEvent.click(screen.getByRole("button", { name: "UPDATE" }));

  expect(await screen.findByText("This email is already used by another Super Admin.")).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "Error" })).toBeNull();
});

it("shows the client email message when leaving the field on create", async () => {
  getList.mockResolvedValue({ data: [] } as never);
  renderPage();
  await screen.findAllByText("No Super Admins yet.");
  fireEvent.click(screen.getByRole("button", { name: /Create/ }));
  type("Email", "name@");
  expect(screen.queryByText("Enter a valid email address, e.g. name@company.com")).toBeNull();
  fireEvent.blur(screen.getByPlaceholderText("Email"));

  expect(await screen.findByText("Enter a valid email address, e.g. name@company.com")).toBeTruthy();
  expect(create).not.toHaveBeenCalled();
});

it("has no Timezone field, which Super Admins cannot store", async () => {
  getList.mockResolvedValue({ data: [ROW] } as never);
  renderPage();
  fireEvent.click((await screen.findAllByLabelText("Edit"))[0]);
  await screen.findByRole("button", { name: "Suspend" });
  expect(screen.queryByText("Timezone")).toBeNull();
  expect(screen.queryByPlaceholderText("Search timezone...")).toBeNull();
});

// ── SA-08: the platform password rule when the Administrator sets a Super Admin's password ──

const changePassword = vi.mocked(changeSuperAdminPassword);

async function openPasswordReset() {
  getList.mockResolvedValue({ data: [ROW] } as never);
  update.mockResolvedValue({ data: {} } as never);
  renderPage();
  fireEvent.click((await screen.findAllByLabelText("Edit"))[0]);
  await screen.findByRole("button", { name: "Suspend" });
  fireEvent.click(screen.getByRole("button", { name: "Change Password" }));
}

it.each([
  ["Password@123", "Password is too common; choose a less predictable one"],
  ["zebra-lamp-42", "Password must include an uppercase letter"],
  ["aaaaaaaaaaaa", "Password cannot be one character repeated"],
  ["Zebra-Lamp-42 ", "Password cannot start or end with a space"],
])("refuses a weak reset password before any request (%s)", async (password, message) => {
  await openPasswordReset();
  type("New Password", password);
  type("Confirm Password", password);
  expect(screen.getByText(message)).toBeTruthy(); // under the field while typing
  fireEvent.click(screen.getByRole("button", { name: "UPDATE" }));

  expect(await screen.findAllByText(message)).toHaveLength(2); // and in the error popup
  expect(update).not.toHaveBeenCalled();
  expect(changePassword).not.toHaveBeenCalled();
});

it("saves the details, then resets the password, when the password meets the rule", async () => {
  changePassword.mockResolvedValue({ success: true } as never);
  await openPasswordReset();
  expect(screen.getByRole("list", { name: "Password requirements" }).querySelectorAll("li")).toHaveLength(7);
  type("New Password", "Zebra-Lamp-4");
  type("Confirm Password", "Zebra-Lamp-4");
  fireEvent.click(screen.getByRole("button", { name: "UPDATE" }));

  await waitFor(() => expect(changePassword).toHaveBeenCalledWith(3, "Zebra-Lamp-4"));
  expect(update).toHaveBeenCalled();
});

it("shows a reset password the server refuses under the password field", async () => {
  const message = "Password is too common; choose a less predictable one";
  changePassword.mockRejectedValue(
    httpError(422, [{ loc: ["body", "new_password"], msg: message, type: "password_policy" }]),
  );
  await openPasswordReset();
  type("New Password", "Zebra-Lamp-4");
  type("Confirm Password", "Zebra-Lamp-4");
  fireEvent.click(screen.getByRole("button", { name: "UPDATE" }));

  expect(await screen.findByText(message)).toBeTruthy();
  expect(screen.queryByText(`new_password: ${message}`)).toBeNull();
  expect(screen.getByPlaceholderText("New Password").getAttribute("aria-invalid")).toBe("true");
});

it("drops the server's message from under the field once the reset password is edited", async () => {
  const message = "Password is too common; choose a less predictable one";
  changePassword.mockRejectedValue(
    httpError(422, [{ loc: ["body", "new_password"], msg: message, type: "password_policy" }]),
  );
  await openPasswordReset();
  type("New Password", "Zebra-Lamp-4");
  type("Confirm Password", "Zebra-Lamp-4");
  fireEvent.click(screen.getByRole("button", { name: "UPDATE" }));
  expect(await screen.findByText(message)).toBeTruthy();

  type("New Password", "Zebra-Lamp-42");
  expect(screen.queryByText(message)).toBeNull();
  expect(screen.getByPlaceholderText("New Password").getAttribute("aria-invalid")).toBeNull();
});

it("lists the password requirements on the create form", async () => {
  getList.mockResolvedValue({ data: [] } as never);
  renderPage();
  await screen.findAllByText("No Super Admins yet.");
  fireEvent.click(screen.getByRole("button", { name: /Create/ }));
  const list = await screen.findByRole("list", { name: "Password requirements" });
  expect(list.textContent).toContain("12 to 128 characters");
  type("Password", "Password@123");
  expect(screen.getByText("Password is too common; choose a less predictable one")).toBeTruthy();
  expect(create).not.toHaveBeenCalled();
});

// ── SA-03: a Super Admin needs a full name ──

it("asks for the full name on create and never sends a blank one", async () => {
  getList.mockResolvedValue({ data: [] } as never);
  renderPage();
  await screen.findAllByText("No Super Admins yet.");
  fireEvent.click(screen.getByRole("button", { name: /Create/ }));
  type("Username", "seller_two");
  type("Email", "seller.two@example.com");
  type("Password", "Zebra-Lamp-42");
  type("Confirm Password", "Zebra-Lamp-42");
  const createButton = screen.getByRole("button", { name: "CREATE" }) as HTMLButtonElement;
  fireEvent.blur(screen.getByLabelText(/Full Name/));
  expect(await screen.findByText("Full name is required")).toBeTruthy();
  expect(createButton.disabled).toBe(true);

  type("Full Name", "   ");
  expect(createButton.disabled).toBe(true);
  expect(create).not.toHaveBeenCalled();
});

it("shows a blank full name refused by the server under the field", async () => {
  getList.mockResolvedValue({ data: [ROW] } as never);
  update.mockRejectedValue(httpError(422, [{ loc: ["body", "full_name"], msg: "Full name is required", type: "value_error" }]));
  renderPage();
  fireEvent.click((await screen.findAllByLabelText("Edit"))[0]);
  await screen.findByRole("button", { name: "Suspend" });
  type("Full Name", "Seller One Again");
  fireEvent.click(screen.getByRole("button", { name: "UPDATE" }));

  expect(await screen.findByText("Full name is required")).toBeTruthy();
});
