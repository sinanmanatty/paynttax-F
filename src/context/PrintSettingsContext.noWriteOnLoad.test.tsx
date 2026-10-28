import { StrictMode } from "react";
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

let update: ReturnType<typeof usePrintSettings>["updateSetting"];
function Probe() {
  update = usePrintSettings().updateSetting;
  return null;
}
const mount = () =>
  render(
    <StrictMode>
      <PrintSettingsProvider>
        <Probe />
      </PrintSettingsProvider>
    </StrictMode>,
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

describe("PrintSettingsProvider load behaviour", () => {
  it("does not PUT print-settings on mount, even under StrictMode and a slow GET", async () => {
    (getPrintSettings as ReturnType<typeof vi.fn>).mockReturnValue(new Promise(() => {})); // never resolves
    mount();
    await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
    expect(savePrintSettings).not.toHaveBeenCalled();
  });

  it("does not echo hydrated backend data back to the server", async () => {
    (getPrintSettings as ReturnType<typeof vi.fn>).mockResolvedValue({
      data: { data: { print_mode: "thermal", regular_settings: { global_settings: { paperSize: "A5" } } } },
    });
    mount();
    await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
    expect(savePrintSettings).not.toHaveBeenCalled();
  });

  it("still saves a real user edit (debounced)", async () => {
    (getPrintSettings as ReturnType<typeof vi.fn>).mockResolvedValue({ data: { data: null } });
    mount();
    await act(async () => { await vi.advanceTimersByTimeAsync(100); });
    act(() => { update("paperSize", "A5"); });
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    expect(savePrintSettings).toHaveBeenCalledTimes(1);
  });
});
