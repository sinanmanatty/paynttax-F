// Status changes are audited as their own actions (company_suspend,
// seller_suspend, company_rerequest, ...) with the status before and after;
// the action filter offers them and the detail shows the change (CO-10 / AUD-05).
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

beforeEach(() => {
  vi.clearAllMocks();
  audit.mockResolvedValue([]);
});
afterEach(cleanup);

it("offers the status actions in the action filter", async () => {
  render(<PlatformAuditPanel />);
  const filter = screen.getByLabelText("Filter by action") as HTMLSelectElement;
  const options = Array.from(filter.options).map((option) => option.value);
  for (const action of [
    "company_approve", "company_reject", "company_suspend", "company_activate", "company_rerequest",
    "seller_suspend", "seller_activate",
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
