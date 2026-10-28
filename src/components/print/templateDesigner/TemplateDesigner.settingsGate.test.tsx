// TM2: Template Designer's Save PUTs the full global_settings blob directly
// (outside PrintSettingsProvider's save path). It must never send that blob
// before the tenant's settings have loaded, after a failed load, or after
// the tenant changed while the template request was in flight.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useEffect } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../services/printSettingsService", () => ({
  getPrintSettings: vi.fn(),
  savePrintSettings: vi.fn(() => Promise.resolve({ data: {} })),
  createPrintTemplate: vi.fn(),
  updatePrintTemplate: vi.fn(),
  getPrintTemplate: vi.fn(),
  getPrintTemplates: vi.fn(() => Promise.resolve({ data: { data: [] } })),
}));
vi.mock("../../../utils/printCompanyProfile", () => ({
  fetchCompanyProfile: vi.fn(() => Promise.resolve({ currencySymbol: "INR" })),
}));
vi.mock("react-hot-toast", () => {
  const toast = Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() });
  return { default: toast };
});

import hotToast from "react-hot-toast";
import {
  createPrintTemplate,
  getPrintSettings,
  savePrintSettings,
} from "../../../services/printSettingsService";
import { PrintSettingsProvider, usePrintSettings } from "../../../context/PrintSettingsContext";
import { defaultDesignerSettings } from "./templateDesignerConfig";
import { useAuthStore } from "../../../store/authStore";
import { printSettingsCacheKey } from "../../../utils/printSettingsCache";
import TemplateDesigner from "./TemplateDesigner";

const mGet = getPrintSettings as unknown as ReturnType<typeof vi.fn>;
const mSave = savePrintSettings as unknown as ReturnType<typeof vi.fn>;
const mCreate = createPrintTemplate as unknown as ReturnType<typeof vi.fn>;
const mToastError = hotToast.error as unknown as ReturnType<typeof vi.fn>;

const flush = async (ms = 50) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); };
const loginAs = (tenantId: number) => {
  localStorage.setItem("user", JSON.stringify({ id: tenantId }));
  act(() => { useAuthStore.getState().login(`admin-${tenantId}`, "admin", [], tenantId); });
};
const logout = () => act(() => { useAuthStore.getState().logout(); });
const mount = () =>
  render(
    <MemoryRouter initialEntries={["/settings/print/designer?category=Invoice"]}>
      <PrintSettingsProvider>
        <TemplateDesigner />
      </PrintSettingsProvider>
    </MemoryRouter>,
  );
const clickSave = () => act(() => { fireEvent.click(screen.getByRole("button", { name: "Save" })); });

const deferred = (fn: ReturnType<typeof vi.fn>) => {
  let resolve: (v: unknown) => void = () => {};
  let reject: (e: unknown) => void = () => {};
  fn.mockImplementationOnce(() => new Promise((res, rej) => { resolve = res; reject = rej; }));
  return { resolve: (v: unknown) => resolve(v), reject: (e: unknown) => reject(e) };
};
const backendRow = (tenant: number) => ({
  data: {
    data: {
      print_mode: "thermal",
      selected_template: `custom:${tenant}1`,
      regular_settings: {
        global_settings: {
          paperSize: "A5",
          thermalHeaderText: `Shop ${tenant}`,
          categoryTemplates: { Quotation: `custom:${tenant}2` },
        },
      },
    },
  },
});
const created = (id: number) => ({ data: { data: { id, print_type: "sales" } } });

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  mGet.mockReset();
  mSave.mockClear();
  mCreate.mockReset();
  mToastError.mockClear();
  useAuthStore.setState({ role: null, userId: null, user: null, permissions: [] });
  // Stale tenant cache that must never reach the backend.
  localStorage.setItem(printSettingsCacheKey("10"), JSON.stringify({ paperSize: "Letter", thermalHeaderText: "CACHED" }));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("TemplateDesigner direct settings save", () => {
  it("refuses to save while the tenant's settings are still loading", async () => {
    deferred(mGet); // never answered
    loginAs(10);
    mount();
    await flush();
    clickSave();
    await flush(2000);
    expect(mCreate).not.toHaveBeenCalled();
    expect(mSave).not.toHaveBeenCalled();
    expect(mToastError).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Save failed")).toBeTruthy();
    expect(localStorage.getItem("regularTemplateDesigner")).not.toBeNull(); // design kept
  });

  it("after a failed load: refuses, retries the GET, then saves on top of the loaded settings", async () => {
    mGet.mockRejectedValueOnce({ response: { status: 500 } });
    loginAs(10);
    mount();
    await flush();
    const retry = deferred(mGet);
    clickSave();
    expect(mGet).toHaveBeenCalledTimes(2);
    await flush(2000);
    expect(mCreate).not.toHaveBeenCalled();
    expect(mSave).not.toHaveBeenCalled();
    expect(mToastError).toHaveBeenCalledTimes(1);

    retry.resolve(backendRow(1));
    await flush();
    mCreate.mockResolvedValueOnce(created(77));
    clickSave();
    await flush();
    expect(mSave).toHaveBeenCalledTimes(1);
    const payload = mSave.mock.calls[0][0];
    expect(payload.selected_template).toBe("custom:77");
    const g = payload.regular_settings.global_settings;
    expect(g.paperSize).toBe("A5");
    expect(g.thermalHeaderText).toBe("Shop 1");
    expect(g.categoryTemplates).toEqual({ Quotation: "custom:12", Invoice: "custom:77" });
    expect(JSON.stringify(payload)).not.toContain("CACHED");
  });

  it("loaded settings: saves the template selection with the backend's other settings intact", async () => {
    mGet.mockResolvedValueOnce(backendRow(1));
    loginAs(10);
    mount();
    await flush();
    mCreate.mockResolvedValueOnce(created(55));
    clickSave();
    await flush();
    expect(mCreate).toHaveBeenCalledTimes(1);
    const g = mSave.mock.calls[0][0].regular_settings.global_settings;
    expect(g.paperSize).toBe("A5");
    expect(g.categoryTemplates).toEqual({ Quotation: "custom:12", Invoice: "custom:55" });
    expect(mToastError).not.toHaveBeenCalled();
  });

  it("tenant switch while the template request is in flight: no settings PUT under the new tenant", async () => {
    mGet.mockResolvedValueOnce(backendRow(1));
    loginAs(10);
    mount();
    await flush();
    const create = deferred(mCreate);
    clickSave();
    await flush();

    logout();
    mGet.mockResolvedValueOnce(backendRow(2));
    loginAs(20);
    await flush(); // tenant B fully loaded and ready
    create.resolve(created(56));
    await flush(2000);
    expect(mSave).not.toHaveBeenCalled();
    expect(screen.getByText("Save failed")).toBeTruthy();
  });

  it("logout while the template request is in flight: no settings PUT", async () => {
    mGet.mockResolvedValueOnce(backendRow(1));
    loginAs(10);
    mount();
    await flush();
    const create = deferred(mCreate);
    clickSave();
    logout();
    await flush();
    create.resolve(created(57));
    await flush(2000);
    expect(mSave).not.toHaveBeenCalled();
  });
});

describe("TemplateDesigner Reset keeps backend and PrintSettingsProvider in step", () => {
  // Captured via an effect so the probe stays a pure component.
  let ctx: ReturnType<typeof usePrintSettings>;
  const capture = (value: ReturnType<typeof usePrintSettings>) => { ctx = value; };
  function Probe() {
    const value = usePrintSettings();
    useEffect(() => { capture(value); });
    return null;
  }
  const mountWithProbe = () =>
    render(
      <MemoryRouter initialEntries={["/settings/print/designer?category=Invoice"]}>
        <PrintSettingsProvider>
          <Probe />
          <TemplateDesigner />
        </PrintSettingsProvider>
      </MemoryRouter>,
    );
  const clickReset = () => act(() => { fireEvent.click(screen.getByRole("button", { name: "Reset" })); });
  const oldDesigner = { templateName: "Old layout", fontSize: 99 };
  const rowWithDesigner = () => {
    const row = backendRow(1);
    return { data: { data: { ...row.data.data, designer_settings: oldDesigner } } };
  };
  type SettingsPayload = {
    print_mode: unknown;
    designer_settings: unknown;
    regular_settings: { global_settings: Record<string, unknown> };
  };
  const expectResetPayload = (payload: SettingsPayload) => {
    expect(payload.print_mode).toBe("regular");
    expect(payload.designer_settings).toEqual(defaultDesignerSettings);
    expect(payload.regular_settings.global_settings.designerSettings).toEqual(defaultDesignerSettings);
    expect(JSON.stringify(payload)).not.toContain("Old layout");
  };

  it("successful reset: one PUT with the reset values, template selection and other settings unchanged", async () => {
    mGet.mockResolvedValueOnce(rowWithDesigner());
    loginAs(10);
    mountWithProbe();
    await flush();
    expect(ctx.settings.designerSettings).toEqual(oldDesigner);

    clickReset();
    expect(ctx.settings.designerSettings).toEqual(defaultDesignerSettings);
    expect(ctx.settings.printMode).toBe("regular");
    await flush(700);
    expect(mSave).toHaveBeenCalledTimes(1);
    const payload = mSave.mock.calls[0][0];
    expectResetPayload(payload);
    expect(payload.selected_template).toBe("custom:11");
    expect(payload.regular_settings.global_settings.categoryTemplates).toEqual({ Quotation: "custom:12" });
    expect(payload.regular_settings.global_settings.paperSize).toBe("A5");
    expect(screen.getByText("Saved")).toBeTruthy();
  });

  it("a settings edit after reset saves the reset designer settings, not the old ones", async () => {
    mGet.mockResolvedValueOnce(rowWithDesigner());
    loginAs(10);
    mountWithProbe();
    await flush();
    clickReset();
    await flush(700);
    act(() => { ctx.updateSetting("paperSize", "Letter"); });
    await flush(700);
    expect(mSave).toHaveBeenCalledTimes(2);
    const payload = mSave.mock.calls[1][0];
    expectResetPayload(payload);
    expect(payload.regular_settings.global_settings.paperSize).toBe("Letter");
  });

  it("an autosave pending at reset time is folded into one PUT carrying the reset values", async () => {
    mGet.mockResolvedValueOnce(rowWithDesigner());
    loginAs(10);
    mountWithProbe();
    await flush();
    act(() => { ctx.updateSetting("paperSize", "Letter"); });
    await flush(100); // autosave debounce still pending
    expect(mSave).not.toHaveBeenCalled();
    clickReset();
    await flush(2000);
    expect(mSave).toHaveBeenCalledTimes(1);
    const payload = mSave.mock.calls[0][0];
    expectResetPayload(payload);
    expect(payload.regular_settings.global_settings.paperSize).toBe("Letter");
  });

  it("reset PUT failure: shows Save failed, keeps the reset, and the next save retries it", async () => {
    mGet.mockResolvedValueOnce(rowWithDesigner());
    loginAs(10);
    mountWithProbe();
    await flush();
    mSave.mockRejectedValueOnce({ response: { status: 500 } });
    clickReset();
    await flush(700);
    expect(mSave).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Save failed")).toBeTruthy();
    expect(ctx.saveStatus).toBe("error");
    expect(ctx.settings.designerSettings).toEqual(defaultDesignerSettings); // not reverted

    act(() => { ctx.updateSetting("paperSize", "Letter"); });
    await flush(700);
    expect(mSave).toHaveBeenCalledTimes(2);
    expectResetPayload(mSave.mock.calls[1][0]);
    expect(screen.getByText("Saved")).toBeTruthy();
  });

  it("reset before the tenant's settings load: no PUT until loaded, then applied on top of them", async () => {
    const get = deferred(mGet);
    loginAs(10);
    mountWithProbe();
    await flush();
    clickReset();
    await flush(2000);
    expect(mSave).not.toHaveBeenCalled();
    get.resolve(rowWithDesigner());
    await flush(50);
    await flush(700);
    expect(mSave).toHaveBeenCalledTimes(1);
    const payload = mSave.mock.calls[0][0];
    expectResetPayload(payload);
    expect(payload.regular_settings.global_settings.paperSize).toBe("A5");
    expect(JSON.stringify(payload)).not.toContain("CACHED");
  });
});
