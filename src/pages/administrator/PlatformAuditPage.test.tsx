// Status changes are audited as their own actions (company_suspend,
// seller_suspend, company_rerequest, ...) with the status before and after;
// the action filter offers them and the detail shows the change (CO-10 / AUD-05).
// Failed and blocked platform sign-ins and own password changes are audited
// too (AUTH-18 / AUD-07): the filter offers them and a sign-in by an unknown
// actor shows as such. Sign-out (AUTH-09) is audited as logout.
// The trail can be narrowed by a date range and a text search, and is read a
// page at a time with "x–y of N" (AUD-06).
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("../../components/layout/Layout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("../../components/common/Breadcrumb", () => ({ default: () => null }));
vi.mock("../../services/adminService", () => ({ searchPlatformAudit: vi.fn() }));

import { AUDIT_PAGE_SIZE, PlatformAuditPanel } from "./PlatformAuditPage";
import { searchPlatformAudit } from "../../services/adminService";

const audit = vi.mocked(searchPlatformAudit);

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

function page(items: unknown[], total = items.length, offset = 0) {
  return { items, total, limit: AUDIT_PAGE_SIZE, offset } as Awaited<ReturnType<typeof searchPlatformAudit>>;
}

/** count rows, ids counting down from the newest. */
function rows(first: number, count: number) {
  return Array.from({ length: count }, (_, i) => ({
    ...suspendEvent,
    id: first - i,
    description: `Event ${first - i}`,
  }));
}

const firstQuery = { action: undefined, dateFrom: undefined, dateTo: undefined, q: undefined, limit: AUDIT_PAGE_SIZE, offset: 0 };

beforeEach(() => {
  vi.clearAllMocks();
  audit.mockResolvedValue(page([]));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

async function renderPanel() {
  render(<PlatformAuditPanel />);
  await waitFor(() => expect(audit).toHaveBeenCalledTimes(1));
  expect(audit).toHaveBeenLastCalledWith(firstQuery);
}

it("offers the status, sign-in, password, offer and reminder actions in the action filter", async () => {
  await renderPanel();
  const filter = screen.getByLabelText("Filter by action") as HTMLSelectElement;
  const options = Array.from(filter.options).map((option) => option.value);
  for (const action of [
    "company_approve", "company_reject", "company_suspend", "company_activate", "company_rerequest",
    "seller_suspend", "seller_activate",
    "login_failed", "login_blocked", "logout", "password_change", "password_change_failed",
    "plan_offer_create", "plan_offer_update", "plan_offer_remove",
    "subscription_trial_extend", "subscription_reminder_send", "subscription_reminders_run",
  ]) {
    expect(options).toContain(action);
  }
});

it("filters by company suspend and shows the status before and after", async () => {
  await renderPanel();

  audit.mockResolvedValueOnce(page([suspendEvent]));
  fireEvent.change(screen.getByLabelText("Filter by action"), { target: { value: "company_suspend" } });

  await waitFor(() => expect(audit).toHaveBeenLastCalledWith({ ...firstQuery, action: "company_suspend" }));
  expect(await screen.findByText("Company suspend (Company 3): Active -> Suspended")).toBeTruthy();
  expect(screen.getAllByText("company suspend").length).toBeGreaterThan(0);
  expect(screen.getByText("1–1 of 1")).toBeTruthy();
});

it("shows a failed platform sign-in with an unknown actor", async () => {
  await renderPanel();

  audit.mockResolvedValueOnce(page([failedSignIn]));
  fireEvent.change(screen.getByLabelText("Filter by action"), { target: { value: "login_failed" } });

  await waitFor(() => expect(audit).toHaveBeenLastCalledWith({ ...firstQuery, action: "login_failed" }));
  expect(await screen.findByText("Failed sign-in for audit_administrator: wrong password")).toBeTruthy();
  expect(screen.getByText("(unknown)")).toBeTruthy();
});

it("asks for a date range", async () => {
  await renderPanel();

  fireEvent.change(screen.getByLabelText("From date"), { target: { value: "2026-12-01" } });
  await waitFor(() => expect(audit).toHaveBeenLastCalledWith({ ...firstQuery, dateFrom: "2026-12-01" }));
  fireEvent.change(screen.getByLabelText("To date"), { target: { value: "2026-12-04" } });
  await waitFor(() =>
    expect(audit).toHaveBeenLastCalledWith({ ...firstQuery, dateFrom: "2026-12-01", dateTo: "2026-12-04" }),
  );
});

it("explains an inverted date range instead of saying there are no events", async () => {
  await renderPanel();
  fireEvent.change(screen.getByLabelText("To date"), { target: { value: "2026-12-01" } });
  await waitFor(() => expect(audit).toHaveBeenCalledTimes(2));

  fireEvent.change(screen.getByLabelText("From date"), { target: { value: "2026-12-05" } });

  expect((await screen.findByRole("alert")).textContent).toContain("The From date is after the To date");
  expect(screen.queryByText("No events.")).toBeNull();
  expect(screen.queryByRole("table")).toBeNull();
  expect(audit).toHaveBeenCalledTimes(2);

  // Fixing the range searches again.
  fireEvent.change(screen.getByLabelText("From date"), { target: { value: "2026-11-28" } });
  await waitFor(() =>
    expect(audit).toHaveBeenLastCalledWith({ ...firstQuery, dateFrom: "2026-11-28", dateTo: "2026-12-01" }),
  );
  expect(screen.queryByRole("alert")).toBeNull();
});

it("searches once typing pauses, trimmed", async () => {
  await renderPanel();
  vi.useFakeTimers();

  fireEvent.change(screen.getByLabelText("Search the audit"), { target: { value: "sel" } });
  fireEvent.change(screen.getByLabelText("Search the audit"), { target: { value: " seller " } });
  await act(async () => {
    vi.advanceTimersByTime(299);
  });
  expect(audit).toHaveBeenCalledTimes(1);
  await act(async () => {
    vi.advanceTimersByTime(1);
  });

  expect(audit).toHaveBeenCalledTimes(2);
  expect(audit).toHaveBeenLastCalledWith({ ...firstQuery, q: "seller" });
});

it("pages through the results with x–y of N", async () => {
  audit.mockResolvedValueOnce(page(rows(120, AUDIT_PAGE_SIZE), 120, 0));
  render(<PlatformAuditPanel />);

  expect(await screen.findByText(`1–${AUDIT_PAGE_SIZE} of 120`)).toBeTruthy();
  expect(screen.getByText("Event 120")).toBeTruthy();
  expect((screen.getByRole("button", { name: "Previous" }) as HTMLButtonElement).disabled).toBe(true);

  audit.mockResolvedValueOnce(page(rows(70, AUDIT_PAGE_SIZE), 120, AUDIT_PAGE_SIZE));
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await waitFor(() => expect(audit).toHaveBeenLastCalledWith({ ...firstQuery, offset: AUDIT_PAGE_SIZE }));
  expect(await screen.findByText(`${AUDIT_PAGE_SIZE + 1}–${2 * AUDIT_PAGE_SIZE} of 120`)).toBeTruthy();
  expect(screen.getByText("Event 70")).toBeTruthy();

  audit.mockResolvedValueOnce(page(rows(20, 20), 120, 2 * AUDIT_PAGE_SIZE));
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(await screen.findByText(`${2 * AUDIT_PAGE_SIZE + 1}–120 of 120`)).toBeTruthy();
  expect((screen.getByRole("button", { name: "Next" }) as HTMLButtonElement).disabled).toBe(true);

  audit.mockResolvedValueOnce(page(rows(70, AUDIT_PAGE_SIZE), 120, AUDIT_PAGE_SIZE));
  fireEvent.click(screen.getByRole("button", { name: "Previous" }));
  await waitFor(() => expect(audit).toHaveBeenLastCalledWith({ ...firstQuery, offset: AUDIT_PAGE_SIZE }));
});

it("goes back to the first page when a filter changes, and Clear filters resets everything", async () => {
  audit.mockResolvedValue(page(rows(120, AUDIT_PAGE_SIZE), 120, 0));
  render(<PlatformAuditPanel />);
  await screen.findByText(`1–${AUDIT_PAGE_SIZE} of 120`);
  expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await waitFor(() => expect(audit).toHaveBeenLastCalledWith({ ...firstQuery, offset: AUDIT_PAGE_SIZE }));

  fireEvent.change(screen.getByLabelText("Filter by action"), { target: { value: "login" } });
  await waitFor(() => expect(audit).toHaveBeenLastCalledWith({ ...firstQuery, action: "login" }));

  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  await waitFor(() => expect(audit).toHaveBeenLastCalledWith(firstQuery));
  expect((screen.getByLabelText("Filter by action") as HTMLSelectElement).value).toBe("");
  expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull();
});

it("shows no pager and says so when nothing matches", async () => {
  await renderPanel();
  expect(await screen.findByText("No events.")).toBeTruthy();
  expect(screen.queryByRole("navigation", { name: "Audit pages" })).toBeNull();
});
