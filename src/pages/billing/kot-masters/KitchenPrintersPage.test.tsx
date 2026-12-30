import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import toast from "react-hot-toast";
import { MemoryRouter } from "react-router-dom";
import type { KitchenPrinting } from "../../../services/creations/kitchenPrinterService";

const api = vi.hoisted(() => ({
  getKitchenPrinting: vi.fn(), savePrinter: vi.fn(), deletePrinter: vi.fn(), testPrinter: vi.fn(), saveStationPrinter: vi.fn(),
  savePrintOutlet: vi.fn(), newPairingCode: vi.fn(), removePrintPc: vi.fn(),
}));
const auth = vi.hoisted(() => ({ role: "admin", permissions: ["ALL"], businessCategory: "RESTAURANT" }));
vi.mock("../../../services/creations/kitchenPrinterService", () => api);
vi.mock("../../../services/creations/branchService", () => ({
  getAllBranches: vi.fn(async () => ({ data: [{ id: 1, name: "Kochi" }, { id: 2, name: "Calicut" }] })),
}));
vi.mock("../../../components/layout/Layout", () => ({ default: ({ children }: { children: React.ReactNode }) => <main>{children}</main> }));
vi.mock("../../../store/authStore", () => ({ useAuthStore: (pick: (s: object) => unknown) => pick(auth) }));
vi.mock("react-hot-toast", () => ({ default: { success: vi.fn(), error: vi.fn() } }));

import KitchenPrintersPage from "./KitchenPrintersPage";

const outlet = { live: false, stale_minutes: 30, paired: true, online: true, device_name: "Counter PC", paired_at: "2026-12-28T08:00:00Z", last_seen_at: "2026-12-28T08:01:00Z" };
const printing = (over: Partial<KitchenPrinting> = {}): KitchenPrinting => ({
  branch_id: 1, kitchen_mode: "printer", outlet, blockers: [],
  printers: [{ id: 5, name: "Grill printer", connection: "lan", address: "192.168.1.50", port: 9100, paper_mm: 80, backup_printer_id: null, last_test: null }],
  stations: [{ kitchen_id: 7, kitchen_name: "Grill", printer_id: 5, copies: 1, print_with_kds: false }],
  ...over,
});
const open = async (data = printing()) => {
  api.getKitchenPrinting.mockResolvedValue(data);
  render(<MemoryRouter initialEntries={["/kot-masters/printers"]}><KitchenPrintersPage /></MemoryRouter>);
  await screen.findByRole("switch", { name: "Direct printing" });
};
/** The page asks the server again every 4 seconds. */
const nextLook = () => act(async () => void (await vi.advanceTimersByTimeAsync(4000)));
const theSwitch = () => screen.getByRole("switch", { name: "Direct printing" }) as HTMLButtonElement;

describe("Kitchen Printers page", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.clearAllMocks();
    auth.role = "admin";
    for (const call of Object.values(api)) call.mockResolvedValue({});
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("has the tabs of the KOT pages, with itself marked", async () => {
    await open();
    const tabs = within(screen.getByRole("tablist")).getAllByRole("link");
    expect(tabs.map((t) => t.textContent)).toContain("Charge Types");
    expect(tabs.filter((t) => t.className.includes("border-[#0146AD]")).map((t) => t.textContent)).toEqual(["Kitchen Printers"]);
  });

  it("cannot be switched on while something is missing, and says what", async () => {
    await open(printing({ blockers: ["The print PC is offline. Start the print agent on it", "No printer for Bar"], outlet: { ...outlet, online: false } }));
    expect(theSwitch().disabled).toBe(true);
    expect(screen.getByText("Before you can switch it on")).toBeTruthy();
    expect(screen.getByText("No printer for Bar")).toBeTruthy();
    expect(screen.getByText(/Start the print agent on that PC/)).toBeTruthy();
  });

  it("asks before switching on, and shows the server's refusal", async () => {
    await open();
    fireEvent.click(theSwitch());
    expect(api.savePrintOutlet).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog", { name: "Switch on direct printing?" }).textContent).toMatch(/POS stops opening the print window/);
    api.savePrintOutlet.mockRejectedValue({ response: { data: { detail: "No printer for Bar" } } });
    fireEvent.click(screen.getByRole("button", { name: "Switch on" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("No printer for Bar", expect.anything()));
    expect(api.savePrintOutlet).toHaveBeenCalledExactlyOnceWith(null, { live: true });
    expect(theSwitch().getAttribute("aria-checked")).toBe("false");
  });

  it("can always be switched off, also when it needs attention", async () => {
    await open(printing({ outlet: { ...outlet, live: true, online: false }, blockers: ["The print PC is offline. Start the print agent on it"] }));
    expect(screen.getByText("Needs attention")).toBeTruthy();
    expect(screen.getByText(/Print agent offline/)).toBeTruthy();
    fireEvent.click(theSwitch());
    fireEvent.click(screen.getByRole("button", { name: "Switch off" }));
    await waitFor(() => expect(api.savePrintOutlet).toHaveBeenCalledExactlyOnceWith(null, { live: false }));
  });

  it("shows the pairing code until a PC has used it", async () => {
    await open(printing({ outlet: { ...outlet, paired: false, online: false, device_name: null, paired_at: null } }));
    api.newPairingCode.mockResolvedValue({ code: "ABCDE-FGHJK", minutes: 10 });
    fireEvent.click(screen.getByRole("button", { name: "Pair a PC" }));
    expect(await screen.findByText("ABCDE-FGHJK")).toBeTruthy();
    expect(screen.getByText(/pair --server .* --code ABCDE-FGHJK/)).toBeTruthy();
    api.getKitchenPrinting.mockResolvedValue(printing({ outlet: { ...outlet, online: false, last_seen_at: null } }));
    await nextLook();
    expect(screen.queryByText("ABCDE-FGHJK")).toBeNull();
    expect(screen.getByText("Counter PC")).toBeTruthy();
  });

  it("saves a printer, and keeps the form open with the reason when it is refused", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Add printer" }));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: " Bar printer " } });
    fireEvent.change(screen.getByLabelText("IP address"), { target: { value: "8.8.8.8" } });
    api.savePrinter.mockRejectedValueOnce({ response: { data: { detail: [{ msg: "Value error, The printer must be on the shop's own network" }] } } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect((await screen.findByRole("alert")).textContent).toBe("The printer must be on the shop's own network");
    fireEvent.change(screen.getByLabelText("IP address"), { target: { value: "192.168.1.51" } });
    fireEvent.click(screen.getByRole("radio", { name: "58 mm" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.queryByLabelText("IP address")).toBeNull());
    expect(api.savePrinter).toHaveBeenLastCalledWith(null, null, {
      name: "Bar printer", connection: "lan", address: "192.168.1.51", port: 9100, paper_mm: 58, backup_printer_id: null,
    });
  });

  it("tells what became of the last test slip", async () => {
    const [printer] = printing().printers;
    const test = { created_at: "2026-12-28T08:00:00Z", printed_at: null, error: null };
    await open(printing({ printers: [
      { ...printer, id: 1, name: "A", last_test: { ...test, status: "printed", printed_at: "2026-12-28T08:00:05Z" } },
      { ...printer, id: 2, name: "B", last_test: { ...test, status: "queued", error: "The printer is out of paper" } },
      { ...printer, id: 3, name: "C", last_test: { ...test, status: "failed", error: "The slip could not be drawn" } },
      { ...printer, id: 4, name: "D" },
    ], stations: [] }));
    for (const text of [/^Test printed, /, "Waiting. The printer is out of paper", "The slip could not be drawn", "Not tested today"]) expect(screen.getByText(text)).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Test print" })[0]);
    await waitFor(() => expect(api.testPrinter).toHaveBeenCalledExactlyOnceWith(null, 1));
  });

  it("offers printing next to the kitchen screen only to a company that has the screen", async () => {
    await open();
    expect(screen.queryByRole("switch", { name: "Print for Grill too" })).toBeNull();
    cleanup();
    await open(printing({ kitchen_mode: "screen" }));
    fireEvent.click(screen.getByRole("switch", { name: "Print for Grill too" }));
    await waitFor(() => expect(api.saveStationPrinter).toHaveBeenCalledExactlyOnceWith(null, 7, { printer_id: 5, copies: 1, print_with_kds: true }));
  });

  it("works on the outlet picked, and drops the answer for the one before", async () => {
    await open();
    let late: (v: KitchenPrinting) => void = () => {};
    api.getKitchenPrinting.mockImplementation((branch: number | null) => (branch === 2
      ? Promise.resolve(printing({ branch_id: 2, printers: [], stations: [] }))
      : new Promise((done) => (late = done))));
    await nextLook(); // about Kochi, and the answer takes its time
    fireEvent.click(await screen.findByLabelText("Outlet"));
    fireEvent.mouseDown(within(screen.getByRole("listbox")).getByRole("option", { name: "Calicut" }));
    expect(screen.queryByText("Grill printer")).toBeNull(); // not even until the first answer
    expect(await screen.findByText(/No printers yet/)).toBeTruthy();
    late(printing());
    await act(async () => {});
    expect(screen.queryByText("Grill printer")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Pair another PC" }));
    await waitFor(() => expect(api.newPairingCode).toHaveBeenCalledExactlyOnceWith(2));
  });

  it("gives staff no outlet to pick", async () => {
    auth.role = "user";
    await open();
    expect(screen.queryByLabelText("Outlet")).toBeNull();
  });
});
