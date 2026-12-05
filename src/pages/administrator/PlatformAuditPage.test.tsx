// Status changes are audited as their own actions (company_suspend,
// seller_suspend, company_rerequest, ...) with the status before and after;
// the action filter offers them and the detail shows the change (CO-10 / AUD-05).
// Failed and blocked platform sign-ins and own password changes are audited
// too (AUTH-18 / AUD-07): the filter offers them and a sign-in by an unknown
// actor shows as such.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("../../components/layout/Layout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("../../components/common/Breadcrumb", () => ({ default: () => null }));
vi.mock("../../services/adminService", () => ({ getPlatformAudit: vi.fn() }));

import { PlatformAuditPanel } from "./PlatformAuditPage";
import { getPlatformAudit } from "../../services/adminService";

const audit = vi.mocked(getPlatformAudit);

const suspendEvent = {
  id: 67,
  createdAt: "2026-12-04T10:00:00+00:00",
  actorRole: "administrator",
  actorId: 2,
  actorName: "audit_administrator",
  adminId: 3,
  action: "company_suspend",
  targetType: "Company",
  targetId: 3,
  description: "Company suspend (Company 3): Active -> Suspended",
  details: { from: "Active", to: "Suspended" },
  ipAddress: "127.0.0.1",
};

const failedSignIn = {
  ...suspendEvent,
  id: 80,
  actorRole: "unknown",
  actorId: null,
  actorName: null,
  adminId: null,
  action: "login_failed",
  targetType: "Administrator",
  targetId: 2,
  description: "Failed sign-in for audit_administrator: wrong password",
  details: { route: "/auth/platform-login", reason: "wrong_password" },
};

beforeEach(() => {
  vi.clearAllMocks();
  audit.mockResolvedValue([]);
});
afterEach(cleanup);

it("offers the status, sign-in and password actions in the action filter", async () => {
  render(<PlatformAuditPanel />);
  const filter = screen.getByLabelText("Filter by action") as HTMLSelectElement;
  const options = Array.from(filter.options).map((option) => option.value);
  for (const action of [
    "company_approve", "company_reject", "company_suspend", "company_activate", "company_rerequest",
    "seller_suspend", "seller_activate",
    "login_failed", "login_blocked", "password_change", "password_change_failed",
  ]) {
    expect(options).toContain(action);
  }
  await waitFor(() => expect(audit).toHaveBeenCalledWith(undefined, undefined));
});

it("filters by company suspend and shows the status before and after", async () => {
  render(<PlatformAuditPanel />);
  await waitFor(() => expect(audit).toHaveBeenCalledTimes(1));

  audit.mockResolvedValueOnce([suspendEvent]);
  fireEvent.change(screen.getByLabelText("Filter by action"), { target: { value: "company_suspend" } });

  await waitFor(() => expect(audit).toHaveBeenLastCalledWith(undefined, "company_suspend"));
  expect(await screen.findByText("Company suspend (Company 3): Active -> Suspended")).toBeTruthy();
  expect(screen.getAllByText("company suspend").length).toBeGreaterThan(0);
});

it("shows a failed platform sign-in with an unknown actor", async () => {
  render(<PlatformAuditPanel />);
  await waitFor(() => expect(audit).toHaveBeenCalledTimes(1));

  audit.mockResolvedValueOnce([failedSignIn]);
  fireEvent.change(screen.getByLabelText("Filter by action"), { target: { value: "login_failed" } });

  await waitFor(() => expect(audit).toHaveBeenLastCalledWith(undefined, "login_failed"));
  expect(await screen.findByText("Failed sign-in for audit_administrator: wrong password")).toBeTruthy();
  expect(screen.getByText("(unknown)")).toBeTruthy();
});
