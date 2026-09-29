// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("react-hot-toast", () => ({ default: { error: vi.fn() } }));
const { impl } = vi.hoisted(() => ({ impl: { fn: (() => Promise.resolve({})) as () => Promise<unknown> } }));
vi.mock("../../services/billing/proformaInvoiceService", () => ({
  getAllProformas: vi.fn(() => impl.fn()),
}));

import ProformaHistoryModal from "./ProformaHistoryModal";
import { getAllProformas } from "../../services/billing/proformaInvoiceService";

const mocked = vi.mocked(getAllProformas);

beforeEach(() => {
  mocked.mockClear();
  impl.fn = () => Promise.resolve({ data: { data: [] } });
});
afterEach(cleanup);

describe("ProformaHistoryModal", () => {
  it("does not fetch or render while closed", () => {
    render(<ProformaHistoryModal open={false} onClose={() => {}} />);
    expect(mocked).not.toHaveBeenCalled();
    expect(screen.queryByText("Previous Proforma Invoices")).toBeNull();
  });

  it("fetches on open and lists returned proformas", async () => {
    impl.fn = () => Promise.resolve({
      data: { data: [{ id: 4, proforma_no: "PRO-0004", proforma_date: "2026-09-29", customer_name: "sajjad", status: "draft", grand_total: 100 }] },
    });
    render(<ProformaHistoryModal open onClose={() => {}} />);
    expect(await screen.findByText("PRO-0004")).toBeTruthy();
    expect(mocked).toHaveBeenCalledTimes(1);
    expect(screen.getByText("sajjad")).toBeTruthy();
    expect(screen.getByText("100.00")).toBeTruthy();
  });

  it("renders empty state safely", async () => {
    impl.fn = () => Promise.resolve({ data: { data: [] } });
    render(<ProformaHistoryModal open onClose={() => {}} />);
    expect(await screen.findByText("No proforma invoices yet")).toBeTruthy();
  });

  it("renders error state without crashing", async () => {
    impl.fn = () => Promise.reject(new Error("boom"));
    render(<ProformaHistoryModal open onClose={() => {}} />);
    await waitFor(() => expect(screen.getByText("Could not load proforma invoices.")).toBeTruthy());
  });

  it("close button calls onClose", async () => {
    impl.fn = () => Promise.resolve({ data: { data: [] } });
    const onClose = vi.fn();
    render(<ProformaHistoryModal open onClose={onClose} />);
    await screen.findByText("No proforma invoices yet");
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalled();
  });
});
