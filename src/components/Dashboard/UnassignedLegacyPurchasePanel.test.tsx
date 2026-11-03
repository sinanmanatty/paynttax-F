import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { useAuthStore } from "../../store/authStore";
import UnassignedLegacyPurchasePanel from "./UnassignedLegacyPurchasePanel";

const report = vi.hoisted(() => ({ getUnassignedLegacyPurchaseSummary: vi.fn() }));
vi.mock("../../services/dashboardService", () => report);

beforeEach(() => {
  report.getUnassignedLegacyPurchaseSummary.mockReset();
  useAuthStore.setState({ role: "admin", userId: 10 });
});
afterEach(cleanup);

const summary = {
  label: "Unassigned Legacy", branchId: null,
  purchaseCount: 14, postedPurchaseCount: 13, postedPurchaseTotal: 127.45,
};

it("fetches and labels separate totals only in all-branches admin scope", async () => {
  report.getUnassignedLegacyPurchaseSummary.mockResolvedValue({ data: { success: true, data: summary } });
  const view = render(<UnassignedLegacyPurchasePanel scope={7} />);
  expect(report.getUnassignedLegacyPurchaseSummary).not.toHaveBeenCalled();
  view.rerender(<UnassignedLegacyPurchasePanel scope="all" />);
  expect(await screen.findByText("All unassigned purchases")).toBeTruthy();
  expect(screen.getByText("Posted unassigned purchases")).toBeTruthy();
  expect(screen.getByText("Posted purchase grand total")).toBeTruthy();
  expect(screen.getByText("14")).toBeTruthy();
  expect(screen.getByText("13")).toBeTruthy();
  expect(report.getUnassignedLegacyPurchaseSummary).toHaveBeenCalledTimes(1);
  view.rerender(<UnassignedLegacyPurchasePanel scope={7} />);
  expect(screen.queryByLabelText("Unassigned Legacy purchases")).toBeNull();
});

it("does not fetch tenant-wide data for staff", () => {
  useAuthStore.setState({ role: "user" });
  render(<UnassignedLegacyPurchasePanel scope="all" />);
  expect(report.getUnassignedLegacyPurchaseSummary).not.toHaveBeenCalled();
  expect(screen.queryByLabelText("Unassigned Legacy purchases")).toBeNull();
});

it("shows loading, empty, and retryable error without turning failure into zero", async () => {
  report.getUnassignedLegacyPurchaseSummary
    .mockRejectedValueOnce(new Error("network failure"))
    .mockResolvedValueOnce({ data: { success: true, data: { ...summary, purchaseCount: 0, postedPurchaseCount: 0, postedPurchaseTotal: 0 } } });
  render(<UnassignedLegacyPurchasePanel scope="all" />);
  expect(screen.getByText("Loading unassigned purchases…")).toBeTruthy();
  expect(await screen.findByText("Could not load unassigned purchases.")).toBeTruthy();
  expect(screen.queryByText("No unassigned purchases.")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(await screen.findByText("No unassigned purchases.")).toBeTruthy();
  expect(report.getUnassignedLegacyPurchaseSummary).toHaveBeenCalledTimes(2);
});

it.each([
  [403, "Admin access required for this report."],
  [503, "Purchase branch migration is required before this report is available."],
])("shows HTTP %s state without totals", async (status, message) => {
  report.getUnassignedLegacyPurchaseSummary.mockRejectedValue({ isAxiosError: true, response: { status } });
  render(<UnassignedLegacyPurchasePanel scope="all" />);
  expect(await screen.findByText(message)).toBeTruthy();
  expect(screen.queryByText("Posted purchase grand total")).toBeNull();
});

it("treats an invalid successful response as an error", async () => {
  report.getUnassignedLegacyPurchaseSummary.mockResolvedValue({ data: { success: true, data: { ...summary, postedPurchaseTotal: null } } });
  render(<UnassignedLegacyPurchasePanel scope="all" />);
  expect(await screen.findByText("Could not load unassigned purchases.")).toBeTruthy();
  expect(screen.queryByText("Posted purchase grand total")).toBeNull();
});
