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
const mount = () => render(<PrintSettingsProvider><Probe /></PrintSettingsProvider>);
const mGet = getPrintSettings as unknown as ReturnType<typeof vi.fn>;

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

describe("modeTemplates hydration", () => {
  it("mirrors a legacy shared-column thermal pick into its own slot without writing it back", async () => {
    mGet.mockResolvedValue({ data: { data: { selected_template: "custom:thermal:4", regular_settings: { global_settings: {} } } } });
    mount();
    await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
    expect(ctx.settings.modeTemplates).toEqual({ thermal: "custom:thermal:4" });
    expect(savePrintSettings).not.toHaveBeenCalled();
  });

  it("saved modeTemplates are kept; a regular selected_template adds nothing", async () => {
    mGet.mockResolvedValue({
      data: { data: { selected_template: "custom:7", regular_settings: { global_settings: { modeTemplates: { dot_matrix: "custom:dot_matrix:2" } } } } },
    });
    mount();
    await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
    expect(ctx.settings.modeTemplates).toEqual({ dot_matrix: "custom:dot_matrix:2" });
    expect(ctx.settings.selectedTemplate).toBe("custom:7");
  });

  it("picking a regular template afterwards cannot erase the mirrored mode pick", async () => {
    mGet.mockResolvedValue({ data: { data: { selected_template: "custom:thermal:4", regular_settings: { global_settings: {} } } } });
    mount();
    await act(async () => { await vi.advanceTimersByTimeAsync(100); });
    act(() => { ctx.updateSetting("selectedTemplate", "custom:7"); });
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    const payload = (savePrintSettings as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(payload.selected_template).toBe("custom:7");
    expect(payload.regular_settings.global_settings.modeTemplates).toEqual({ thermal: "custom:thermal:4" });
  });

  it("updating one mode leaves the others and the regular pick untouched", async () => {
    mGet.mockResolvedValue({ data: { data: null } });
    mount();
    await act(async () => { await vi.advanceTimersByTimeAsync(100); });
    act(() => { ctx.updateSetting("selectedTemplate", "custom:7"); });
    act(() => { ctx.updateSetting("modeTemplates", { dot_matrix: "custom:dot_matrix:5" }); });
    act(() => { ctx.updateSetting("modeTemplates", { ...ctx.settings.modeTemplates, thermal: "custom:thermal:3" }); });
    expect(ctx.settings.selectedTemplate).toBe("custom:7");
    expect(ctx.settings.modeTemplates).toEqual({ dot_matrix: "custom:dot_matrix:5", thermal: "custom:thermal:3" });
  });
});
