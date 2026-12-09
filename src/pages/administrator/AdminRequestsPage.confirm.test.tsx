// Company status actions (CO-05/07): Accept and Unsuspend, like Suspend and
// Reject, change the status only after the confirmation popup's "Yes".
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../components/layout/Layout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("../../components/common/Breadcrumb", () => ({ default: () => null }));
vi.mock("../../context/PrintModalContext", () => ({ usePrintModal: () => ({ openPrintForm: vi.fn() }) }));
vi.mock("../../components/subscription/CompanySubscriptionPanel", () => ({ default: () => null }));
vi.mock("react-hot-toast", () => ({ default: { success: vi.fn(), error: vi.fn() } }));
vi.mock("../../services/adminService", () => ({ getAllAdmins: vi.fn(), updateAdmin: vi.fn() }));
vi.mock("../../services/superAdminService", () => ({ getAllSuperAdmins: vi.fn() }));

import AdminRequestsPage from "./AdminRequestsPage";
import { getAllAdmins, updateAdmin } from "../../services/adminService";
import { getAllSuperAdmins } from "../../services/superAdminService";

const admins = vi.mocked(getAllAdmins);
const superAdmins = vi.mocked(getAllSuperAdmins);
const update = vi.mocked(updateAdmin);

const company = (status: string) => ({
  id: 3,
  company_name: "AUDIT Company Disposable",
  admin_name: "Owner",
  username: "audit_company",
  email: "owner@example.com",
  country: "India",
  status,
  super_admin_id: 1,
  signup_source: "seller",
});

const renderWith = async (status: string) => {
  admins.mockResolvedValue({ data: [company(status)] } as never);
  render(<MemoryRouter><AdminRequestsPage /></MemoryRouter>);
  await screen.findAllByText("AUDIT Company Disposable");
};

// Opens the row's action menu and clicks the item with this label.
const chooseAction = async (label: string) => {
  fireEvent.click(screen.getAllByTitle("Actions")[0]);
  fireEvent.click(await screen.findByRole("menuitem", { name: label }));
};

beforeEach(() => {
  vi.clearAllMocks();
  superAdmins.mockResolvedValue({ data: [{ id: 1, full_name: "QA Seller" }] } as never);
  update.mockResolvedValue({ success: true } as never);
});
afterEach(cleanup);

describe("company status actions are confirmed first", () => {
  it.each([
    ["Requested", "Accept", "Accept Admin", "Accept AUDIT Company Disposable?", "Active"],
    ["Suspended", "Unsuspend", "Unsuspend Admin", "Reactivate AUDIT Company Disposable?", "Active"],
    ["Requested", "Reject", "Reject Admin", "reject the request from AUDIT Company Disposable?", "Rejected"],
    ["Active", "Suspend", "Suspend Admin", "suspend AUDIT Company Disposable?", "Suspended"],
    // P4-F03: a rejected company is no longer a dead end.
    ["Rejected", "Accept", "Accept Admin", "Accept AUDIT Company Disposable?", "Active"],
    ["Rejected", "Reopen", "Reopen Request", "Move AUDIT Company Disposable back to the request queue?", "Requested"],
  ])("%s company: %s asks, then Yes sends the change", async (status, label, title, question, target) => {
    await renderWith(status);
    await chooseAction(label);

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(title)).toBeTruthy();
    expect(dialog.textContent).toContain(question);
    expect(update).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole("button", { name: "Yes" }));
    await waitFor(() => expect(update).toHaveBeenCalledTimes(1));
    expect(update).toHaveBeenCalledWith(3, { status: target });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it.each([
    ["Requested", "Accept"],
    ["Suspended", "Unsuspend"],
  ])("%s company: Cancel on %s changes nothing", async (status, label) => {
    await renderWith(status);
    await chooseAction(label);

    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(update).not.toHaveBeenCalled();
  });

  it("a double click on Yes sends one request", async () => {
    let finish: (value: unknown) => void = () => {};
    update.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }) as never);
    await renderWith("Requested");
    await chooseAction("Accept");

    const dialog = await screen.findByRole("dialog");
    const yes = within(dialog).getByRole("button", { name: "Yes" });
    fireEvent.click(yes);
    fireEvent.click(yes);
    expect(update).toHaveBeenCalledTimes(1);

    finish({ success: true });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(update).toHaveBeenCalledTimes(1);
  });
});
