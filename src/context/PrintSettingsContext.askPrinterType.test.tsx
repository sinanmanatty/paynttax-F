// Task 1/2 persistence: askPrinterType + print mode + category templates
// round-trip through the existing print-settings save/load path.
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/printSettingsService", () => ({
  getPrintSettings: vi.fn(),
  savePrintSettings: vi.fn(() => Promise.resolve({ data: {} })),
}));
vi.mock("../utils/printCompanyProfile", () => ({
  fetchCompanyProfile: vi.fn(() => Promise.resolve({ currencySymbol: "INR" })),
}));

import { getPrintSettings, savePrintSettings } from "../services/printSettingsService";
import { PrintSettingsProvider, usePrintSettings } from "./PrintSettingsContext";
import { useAuthStore } from "../store/authStore";

let ctx: ReturnType<typeof usePrintSettings>;
function Probe() {
  ctx = usePrintSettings();
  return null;
}
const mount = () =>
  render(
    <PrintSettingsProvider>
      <Probe />
    </PrintSettingsProvider>,
  );

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  // TM2: print settings load and save only for an authenticated tenant.
  localStorage.setItem("user", JSON.stringify({ id: 10 }));
  useAuthStore.setState({ role: "admin", userId: 10, user: "admin@a" });
  (savePrintSettings as ReturnType<typeof vi.fn>).mockClear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("askPrinterType persistence", () => {
  it("defaults to asking (existing behaviour preserved)", async () => {
    (getPrintSettings as ReturnType<typeof vi.fn>).mockResolvedValue({ data: { data: null } });
    mount();
    await act(async () => { await vi.advanceTimersByTimeAsync(100); });
    expect(ctx.settings.askPrinterType).toBe(true);
  });

  it("hydrates a saved false and the canonical print_mode from the backend", async () => {
    (getPrintSettings as ReturnType<typeof vi.fn>).mockResolvedValue({
      data: {
        data: {
          print_mode: "thermal",
          regular_settings: { global_settings: { askPrinterType: false } },
        },
      },
    });
    mount();
    await act(async () => { await vi.advanceTimersByTimeAsync(100); });
    expect(ctx.settings.askPrinterType).toBe(false);
    expect(ctx.settings.printMode).toBe("thermal");
  });

  it("saves the toggle into global_settings and print_mode at top level", async () => {
    (getPrintSettings as ReturnType<typeof vi.fn>).mockResolvedValue({ data: { data: null } });
    mount();
    await act(async () => { await vi.advanceTimersByTimeAsync(100); });
    act(() => { ctx.updateSetting("askPrinterType", false); });
    act(() => { ctx.updateSetting("printMode", "dot_matrix"); });
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    const payload = (savePrintSettings as ReturnType<typeof vi.fn>).mock.calls.at(-1)![0];
    expect(payload.print_mode).toBe("dot_matrix");
    expect(payload.regular_settings.global_settings.askPrinterType).toBe(false);
    expect(payload.regular_settings.global_settings.printMode).toBeUndefined();
  });

  it("persists category template picks (including per-category independence)", async () => {
    (getPrintSettings as ReturnType<typeof vi.fn>).mockResolvedValue({ data: { data: null } });
    mount();
    await act(async () => { await vi.advanceTimersByTimeAsync(100); });
    act(() => { ctx.updateSetting("categoryTemplates", { Invoice: "compact", Purchase: "modern" }); });
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    const payload = (savePrintSettings as ReturnType<typeof vi.fn>).mock.calls.at(-1)![0];
    expect(payload.regular_settings.global_settings.categoryTemplates).toEqual({
      Invoice: "compact",
      Purchase: "modern",
    });
  });
});
