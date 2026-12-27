// Billing counters on the POS (2026-12-25): a company without counters sees no change; with counters the cashier
// opens one with the drawer cash, bills carry the shift, and closing records the cash count.
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";

const api = {
  getTillCounters: vi.fn(),
  getTillCurrent: vi.fn(),
  openTill: vi.fn(),
  addTillCash: vi.fn(),
  closeTill: vi.fn(),
  getTillShift: vi.fn(),
};
vi.mock("../../../services/billing/tillService", async (importOriginal) => {
  const real = await importOriginal<typeof import("../../../services/billing/tillService")>();
  return {
    ...real,
    getTillCounters: () => api.getTillCounters(),
    getTillCurrent: () => api.getTillCurrent(),
    openTill: (body: unknown) => api.openTill(body),
    addTillCash: (id: number, body: unknown) => api.addTillCash(id, body),
    closeTill: (id: number, body: unknown) => api.closeTill(id, body),
    getTillShift: (id: number) => api.getTillShift(id),
  };
});
vi.mock("react-hot-toast", () => {
  const toast = Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() });
  return { default: toast };
});

import toast from "react-hot-toast";
import { useAuthStore } from "../../../store/authStore";
import { getTerminalId } from "../../../offline/offlineBilling";
import { useTill } from "./useTill";
import { OpenCounterModal, TillPanel } from "./TillModals";
import { zReportLines } from "./ZReport";

const counter = (id: number, code: string | null, extra: Record<string, unknown> = {}) => ({
  id, name: `Counter ${id}`, code, branch_id: 1, branch_name: "Main", is_active: true, open_shift: null, ...extra,
});

const shift = (extra: Record<string, unknown> = {}) => ({
  id: 41, counter_id: 1, counter_name: "Counter 1", counter_code: "C1", branch_id: 1, opened_by: 7,
  opened_by_role: "user", opened_by_name: "cashier1", opening_float: 500, opened_at: "2026-12-26T03:30:00",
  closed_by: null, closed_by_name: null, closing_counted: null, expected_cash: null, running_expected_cash: 655,
  variance: null, closed_at: null, status: "open", notes: null, bills: 3, sales_total: 420, cancelled_bills: 0,
  tenders: { CASH: 220, UPI: 200 }, cash_sales: 220, credit_sales: 0, refund_count: 1, refund_total: 15,
  cash_refunds: 15, cash_in: 100, cash_out: 150, payouts: 0, cash_movements: [], ...extra,
});

afterEach(cleanup);

beforeEach(() => {
  Object.values(api).forEach((fn) => fn.mockReset());
  vi.mocked(toast.error).mockReset();
  localStorage.clear();
  localStorage.setItem("user", JSON.stringify({ id: 7, admin_id: 2 }));
  useAuthStore.setState({ role: "user", userId: 7, permissions: ["POS"] });
});

const hook = (options: { online?: boolean; pending?: number } = {}) =>
  renderHook((props: { online: boolean; pending: number }) =>
    useTill({ online: props.online, pendingOffline: props.pending }), {
    initialProps: { online: options.online ?? true, pending: options.pending ?? 0 },
  });

describe("useTill", () => {
  it("stays off for a company without counters, so the POS works as before", async () => {
    api.getTillCounters.mockResolvedValue([]);
    api.getTillCurrent.mockResolvedValue(null);
    const { result } = hook();
    await waitFor(() => expect(result.current.loaded).toBe(true));
    expect(result.current.enabled).toBe(false);
    expect(result.current.needsOpen).toBe(false);
  });

  it("ignores old counters without a code", async () => {
    api.getTillCounters.mockResolvedValue([counter(5, null)]);
    api.getTillCurrent.mockResolvedValue(null);
    const { result } = hook();
    await waitFor(() => expect(result.current.loaded).toBe(true));
    expect(result.current.enabled).toBe(false);
  });

  it("asks to open a counter, then bills on it with the counter code as the terminal id", async () => {
    api.getTillCounters.mockResolvedValue([counter(1, "C1"), counter(2, "C2")]);
    api.getTillCurrent.mockResolvedValue(null);
    const { result } = hook();
    await waitFor(() => expect(result.current.needsOpen).toBe(true));
    api.openTill.mockResolvedValue(shift());
    api.getTillCurrent.mockResolvedValue(shift());   // the server now has the shift open
    await act(async () => { await result.current.open(1, 500); });
    expect(api.openTill).toHaveBeenCalledWith({ counter_id: 1, opening_float: 500, notes: undefined });
    expect(result.current.shift?.id).toBe(41);
    expect(result.current.needsOpen).toBe(false);
    expect(getTerminalId()).toBe("C1");
  });

  it("keeps the open counter without internet and never blocks a sale offline", async () => {
    api.getTillCounters.mockResolvedValue([counter(1, "C1")]);
    api.getTillCurrent.mockResolvedValue(shift());
    const first = hook();
    await waitFor(() => expect(first.result.current.shift?.id).toBe(41));
    first.unmount();
    api.getTillCounters.mockReset();
    const offline = hook({ online: false });
    expect(offline.result.current.shift?.id).toBe(41);
    expect(offline.result.current.needsOpen).toBe(false);
    expect(offline.result.current.closeBlockedReason).toMatch(/offline/i);
    expect(api.getTillCounters).not.toHaveBeenCalled();
  });

  it("does not close while offline bills are still syncing", async () => {
    api.getTillCounters.mockResolvedValue([counter(1, "C1")]);
    api.getTillCurrent.mockResolvedValue(shift());
    const { result } = hook({ pending: 2 });
    await waitFor(() => expect(result.current.shift?.id).toBe(41));
    expect(result.current.closeBlockedReason).toMatch(/2 offline bill/);
  });
});

describe("Z report figures", () => {
  it("shows the drawer sum the cashier must hold and, once closed, the difference", () => {
    const open = zReportLines(shift() as never);
    expect(open.expected).toBe(655);
    const closed = zReportLines(shift({ status: "closed", expected_cash: 655, closing_counted: 650, variance: -5 }) as never);
    expect(closed.drawer.map((l) => l.label)).toEqual(expect.arrayContaining(["Cash expected", "Cash counted", "Difference"]));
  });
});

const tillState = (extra: Record<string, unknown> = {}) => ({
  enabled: true, loaded: true, counters: [], activeCounters: [], shift: null, needsOpen: true,
  closeBlockedReason: null, refresh: vi.fn(() => Promise.resolve()), reloadShift: vi.fn(() => Promise.resolve(null)),
  open: vi.fn(), moveCash: vi.fn(), close: vi.fn(), ...extra,
}) as never;

describe("Open your counter", () => {
  it("shows who is on a busy counter and opens the free one with the drawer cash", async () => {
    const open = vi.fn(() => Promise.resolve(shift()));
    const onClose = vi.fn();
    render(
      <OpenCounterModal
        open
        onClose={onClose}
        till={tillState({
          open,
          activeCounters: [
            counter(1, "C1"),
            counter(2, "C2", { open_shift: { shift_id: 9, opened_at: "2026-12-26T03:00:00", opened_by: "cashier2", opened_by_id: 8, opened_by_role: "user" } }),
          ],
        })}
      />,
    );
    expect(screen.getByText(/In use by cashier2/)).toBeTruthy();
    const radios = screen.getAllByRole("radio") as HTMLInputElement[];
    expect(radios[1].disabled).toBe(true);
    await waitFor(() => expect(radios[0].checked).toBe(true));
    fireEvent.change(screen.getByLabelText("Cash in the drawer now"), { target: { value: "500" } });
    fireEvent.click(screen.getByRole("button", { name: "Open counter" }));
    await waitFor(() => expect(open).toHaveBeenCalledWith(1, 500));
    expect(onClose).toHaveBeenCalled();
  });
});

describe("Counter panel", () => {
  it("closes with the counted cash and shows the Z report with the shortage", async () => {
    const closed = shift({ status: "closed", expected_cash: 655, closing_counted: 650, variance: -5, closed_at: "2026-12-26T12:00:00" });
    const close = vi.fn(() => Promise.resolve(closed));
    render(<TillPanel open onClose={vi.fn()} till={tillState({ shift: shift(), needsOpen: false, close })} />);
    fireEvent.click(screen.getByRole("button", { name: /Close counter/ }));
    fireEvent.change(screen.getByLabelText("Cash counted"), { target: { value: "650" } });
    expect(screen.getByText("Short")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: /Close counter/ }).pop()!);
    await waitFor(() => expect(close).toHaveBeenCalledWith(650, undefined));
    expect(await screen.findByText(/short by/)).toBeTruthy();
  });

  it("will not close while offline bills are syncing", () => {
    render(
      <TillPanel open onClose={vi.fn()} till={tillState({ shift: shift(), needsOpen: false, closeBlockedReason: "2 offline bill(s) are still syncing." })} />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Close counter/ }));
    expect(toast.error).toHaveBeenCalledWith("2 offline bill(s) are still syncing.");
    expect(screen.queryByLabelText("Cash counted")).toBeNull();
  });

  it("refuses to take more to the safe than the drawer holds", () => {
    const moveCash = vi.fn();
    render(<TillPanel open onClose={vi.fn()} till={tillState({ shift: shift(), needsOpen: false, moveCash })} />);
    fireEvent.click(screen.getByRole("button", { name: /Cash out to safe/ }));
    fireEvent.change(screen.getByLabelText("Amount"), { target: { value: "700" } });
    fireEvent.click(screen.getByRole("button", { name: "Record cash out" }));
    expect(moveCash).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/should hold only/));
  });
});
