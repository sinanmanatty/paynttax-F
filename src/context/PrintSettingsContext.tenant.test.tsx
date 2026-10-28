// TM2: print settings follow the authenticated tenant. Nothing from tenant A
// may seed tenant B, logout clears memory and cache, and loading never PUTs.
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
import { printSettingsCacheKey } from "../utils/printSettingsCache";
import { normalizeBarcodeSettings } from "../components/print/settings/barcode/barcodeDesignerTypes";

const mGet = getPrintSettings as unknown as ReturnType<typeof vi.fn>;
const mSave = savePrintSettings as unknown as ReturnType<typeof vi.fn>;

let ctx: ReturnType<typeof usePrintSettings>;
function Probe() {
  ctx = usePrintSettings();
  return null;
}
const mount = () => render(<PrintSettingsProvider><Probe /></PrintSettingsProvider>);
const flush = async (ms = 1000) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); };

const loginAs = (role: "admin" | "user", tenantId: number, userId = tenantId) => {
  localStorage.setItem("user", JSON.stringify(role === "admin" ? { id: tenantId } : { id: userId, admin_id: tenantId }));
  act(() => { useAuthStore.getState().login(`${role}-${userId}`, role, [], userId); });
};
const logout = () => act(() => { useAuthStore.getState().logout(); });

const rowFor = (tenant: number) => ({
  data: {
    data: {
      print_mode: "regular",
      selected_template: `custom:${tenant}1`,
      regular_settings: { global_settings: { categoryTemplates: { Invoice: `custom:${tenant}1` }, modeTemplates: { dot_matrix: `custom:dot_matrix:${tenant}4` } } },
    },
  },
});

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  mSave.mockClear();
  mGet.mockReset();
  useAuthStore.setState({ role: null, userId: null, user: null, permissions: [] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("tenant-scoped print settings", () => {
  it("unscoped legacy cache is discarded, never used to seed a tenant", async () => {
    localStorage.setItem("printSettings", JSON.stringify({ selectedTemplate: "custom:999", modeTemplates: { thermal: "custom:thermal:999" } }));
    localStorage.setItem("user", JSON.stringify({ id: 20 }));
    useAuthStore.setState({ role: "admin", userId: 20, user: "b" });
    mGet.mockReturnValue(new Promise(() => {}));
    mount();
    expect(ctx.settings.selectedTemplate).toBeNull();
    expect(ctx.settings.modeTemplates).toEqual({});
    expect(localStorage.getItem("printSettings")).toBeNull();
  });

  it("tenant A -> logout -> tenant B: B never starts from A's selections, nothing is PUT", async () => {
    mGet.mockImplementation(() => Promise.resolve(rowFor(useAuthStore.getState().userId === 10 ? 1 : 2)));
    loginAs("admin", 10);
    mount();
    await flush();
    expect(ctx.settings.selectedTemplate).toBe("custom:11");
    expect(localStorage.getItem(printSettingsCacheKey("10"))).not.toBeNull();

    logout();
    await flush(50);
    expect(ctx.settings.selectedTemplate).toBeNull();
    expect(ctx.settings.categoryTemplates).toEqual({});
    expect(ctx.settings.modeTemplates).toEqual({});
    expect(localStorage.getItem(printSettingsCacheKey("10"))).toBeNull();

    let seenDuringLoad: unknown = "unset";
    mGet.mockImplementation(() => {
      seenDuringLoad = ctx.settings.selectedTemplate; // state while B's fetch is in flight
      return Promise.resolve(rowFor(2));
    });
    loginAs("admin", 20);
    await flush();
    expect(seenDuringLoad).toBeNull();
    expect(ctx.settings.selectedTemplate).toBe("custom:21");
    expect(ctx.settings.modeTemplates).toEqual({ dot_matrix: "custom:dot_matrix:24" });
    expect(mSave).not.toHaveBeenCalled();
  });

  it("staff resolve to their admin's tenant", async () => {
    mGet.mockResolvedValue(rowFor(3));
    loginAs("user", 30, 501);
    mount();
    await flush();
    expect(localStorage.getItem(printSettingsCacheKey("30"))).not.toBeNull();
    expect(localStorage.getItem(printSettingsCacheKey("501"))).toBeNull();
  });

  it("refresh after login: own tenant cache only, then backend wins", async () => {
    localStorage.setItem(printSettingsCacheKey("10"), JSON.stringify({ selectedTemplate: "classic" }));
    localStorage.setItem(printSettingsCacheKey("20"), JSON.stringify({ selectedTemplate: "custom:777" }));
    localStorage.setItem("user", JSON.stringify({ id: 10 }));
    useAuthStore.setState({ role: "admin", userId: 10, user: "a" });
    mGet.mockResolvedValue(rowFor(1));
    mount();
    expect(ctx.settings.selectedTemplate).toBe("classic");
    await flush();
    expect(ctx.settings.selectedTemplate).toBe("custom:11");
    expect(mSave).not.toHaveBeenCalled();
  });

  it("missing backend settings: defaults, no PUT", async () => {
    mGet.mockResolvedValue({ data: { data: null } });
    loginAs("admin", 10);
    mount();
    await flush();
    expect(ctx.settings.selectedTemplate).toBeNull();
    expect(ctx.saveStatus).toBe("idle");
    expect(mSave).not.toHaveBeenCalled();
  });

  it("expired session / request failure keeps safe defaults and does not PUT", async () => {
    mGet.mockRejectedValue({ response: { status: 401 } });
    loginAs("admin", 10);
    mount();
    await flush();
    expect(ctx.settings.selectedTemplate).toBeNull();
    expect(ctx.saveStatus).toBe("idle");
    expect(mSave).not.toHaveBeenCalled();
  });

  it("a pending edit is dropped on logout instead of saving into the next session", async () => {
    mGet.mockResolvedValue({ data: { data: null } });
    loginAs("admin", 10);
    mount();
    await flush(100);
    act(() => { ctx.updateSetting("paperSize", "A5"); });
    logout();
    await flush();
    expect(mSave).not.toHaveBeenCalled();
  });

  it("logged out: no fetch, edits are not saved", async () => {
    mount();
    await flush(100);
    expect(mGet).not.toHaveBeenCalled();
    act(() => { ctx.updateSetting("paperSize", "A5"); });
    await flush();
    expect(mSave).not.toHaveBeenCalled();
  });

  it("logout clears print-designer drafts that may hold template IDs", async () => {
    mGet.mockResolvedValue({ data: { data: null } });
    loginAs("admin", 10);
    mount();
    await flush(100);
    localStorage.setItem("dotMatrixTemplate", "custom:dot_matrix:14");
    localStorage.setItem("thermalLayoutDesigner", "{}");
    logout();
    await flush(50);
    expect(localStorage.getItem("dotMatrixTemplate")).toBeNull();
    expect(localStorage.getItem("thermalLayoutDesigner")).toBeNull();
  });

  it("real user edit still saves for the logged-in tenant, with modeTemplates", async () => {
    mGet.mockResolvedValue(rowFor(1));
    loginAs("admin", 10);
    mount();
    await flush();
    act(() => { ctx.updateSetting("modeTemplates", { ...ctx.settings.modeTemplates, thermal: "custom:thermal:13" }); });
    await flush();
    expect(mSave).toHaveBeenCalledTimes(1);
    expect(mSave.mock.calls[0][0].regular_settings.global_settings.modeTemplates).toEqual({
      dot_matrix: "custom:dot_matrix:14",
      thermal: "custom:thermal:13",
    });
  });

  it("tenant A's late GET (after logout + tenant B login) touches neither B's state, status nor cache", async () => {
    let resolveA: (v: unknown) => void = () => {};
    mGet.mockImplementationOnce(() => new Promise((res) => { resolveA = res; }));
    loginAs("admin", 10);
    mount();
    await flush(50);
    expect(ctx.saveStatus).toBe("loading");

    logout();
    let resolveB: (v: unknown) => void = () => {};
    mGet.mockImplementationOnce(() => new Promise((res) => { resolveB = res; }));
    loginAs("admin", 20);
    await flush(50);

    resolveA(rowFor(1)); // A answers while B is authenticated and loading
    await flush(50);
    expect(ctx.settings.selectedTemplate).toBeNull();
    expect(ctx.settings.modeTemplates).toEqual({});
    expect(ctx.saveStatus).toBe("loading"); // still waiting for B
    expect(localStorage.getItem(printSettingsCacheKey("10"))).toBeNull();
    expect(localStorage.getItem(printSettingsCacheKey("20")) ?? "").not.toContain("custom:11");

    resolveB(rowFor(2));
    await flush();
    expect(ctx.settings.selectedTemplate).toBe("custom:21");
    expect(ctx.saveStatus).toBe("idle");
    act(() => { ctx.updateSetting("paperSize", "A5"); });
    await flush();
    expect(mSave).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(printSettingsCacheKey("20"))).toContain("A5");
  });

  it("an in-flight PUT finishing after a tenant switch does not change the new tenant's status", async () => {
    mGet.mockResolvedValue({ data: { data: null } });
    loginAs("admin", 10);
    mount();
    await flush(100);
    let finishPut: (v: unknown) => void = () => {};
    mSave.mockImplementationOnce(() => new Promise((res) => { finishPut = res; }));
    act(() => { ctx.updateSetting("paperSize", "A5"); });
    await flush(700); // debounce fired: PUT sent under tenant A
    expect(mSave).toHaveBeenCalledTimes(1);

    logout();
    mGet.mockImplementationOnce(() => new Promise(() => {})); // B still loading
    loginAs("admin", 20);
    await flush(50);
    finishPut({ data: {} });
    await flush(50);
    expect(ctx.saveStatus).toBe("loading");
    expect(ctx.settings.paperSize).not.toBe("A5");
  });
});

describe("edits made while the tenant's initial GET is in flight", () => {
  const deferredGet = () => {
    let resolve: (v: unknown) => void = () => {};
    let reject: (e: unknown) => void = () => {};
    mGet.mockImplementationOnce(() => new Promise((res, rej) => { resolve = res; reject = rej; }));
    return { resolve: (v: unknown) => resolve(v), reject: (e: unknown) => reject(e) };
  };

  it("never PUTs cache/default settings before the GET resolves", async () => {
    deferredGet(); // never answered
    loginAs("admin", 10);
    mount();
    await flush(50);
    act(() => { ctx.updateSetting("paperSize", "A5"); });
    await flush(5000);
    expect(mSave).not.toHaveBeenCalled();
    expect(ctx.saveStatus).toBe("loading");
    expect(ctx.settings.paperSize).toBe("A5"); // still visible locally
  });

  it("the GET does not overwrite the edit; the edit is saved once, on top of the loaded settings", async () => {
    const get = deferredGet();
    loginAs("admin", 10);
    mount();
    await flush(50);
    act(() => { ctx.updateSetting("paperSize", "A5"); });
    await flush(700);
    expect(mSave).not.toHaveBeenCalled();

    get.resolve(rowFor(1));
    await flush(50);
    expect(ctx.settings.paperSize).toBe("A5");
    expect(ctx.settings.selectedTemplate).toBe("custom:11"); // backend value, not the default
    expect(ctx.saveStatus).toBe("saving");
    await flush(700);
    expect(mSave).toHaveBeenCalledTimes(1);
    const payload = mSave.mock.calls[0][0];
    expect(payload.selected_template).toBe("custom:11");
    expect(payload.regular_settings.global_settings.paperSize).toBe("A5");
    expect(payload.regular_settings.global_settings.categoryTemplates).toEqual({ Invoice: "custom:11" });
    expect(payload.regular_settings.global_settings.modeTemplates).toEqual({ dot_matrix: "custom:dot_matrix:14" });
    expect(ctx.saveStatus).toBe("saved");
    await flush(2500);
    expect(ctx.saveStatus).toBe("idle");
  });

  it("an object setting edited from pre-load state merges per key with the loaded value", async () => {
    const get = deferredGet();
    loginAs("admin", 10);
    mount();
    await flush(50);
    // Built from the pre-load (empty) map, as chooseTemplatePage does.
    act(() => { ctx.updateSetting("categoryTemplates", { ...ctx.settings.categoryTemplates, Quotation: "modern" }); });
    act(() => { ctx.updateSetting("modeTemplates", { ...ctx.settings.modeTemplates, thermal: "custom:thermal:13" }); });
    get.resolve(rowFor(1));
    await flush(50); // replay commits at act end
    await flush(); // debounce
    expect(ctx.settings.categoryTemplates).toEqual({ Invoice: "custom:11", Quotation: "modern" });
    expect(ctx.settings.modeTemplates).toEqual({ dot_matrix: "custom:dot_matrix:14", thermal: "custom:thermal:13" });
    expect(mSave).toHaveBeenCalledTimes(1);
    const g = mSave.mock.calls[0][0].regular_settings.global_settings;
    expect(g.categoryTemplates).toEqual({ Invoice: "custom:11", Quotation: "modern" });
    expect(g.modeTemplates).toEqual({ dot_matrix: "custom:dot_matrix:14", thermal: "custom:thermal:13" });
  });

  it("a null tombstone set during load is kept, and later edits to the same key win", async () => {
    const get = deferredGet();
    loginAs("admin", 10);
    mount();
    await flush(50);
    act(() => { ctx.updateSetting("categoryTemplates", { Invoice: null }); });
    act(() => { ctx.updateSetting("paperSize", "A5"); });
    act(() => { ctx.updateSetting("paperSize", "Letter"); });
    get.resolve(rowFor(1));
    await flush(50); // replay commits at act end
    await flush(); // debounce
    expect(ctx.settings.categoryTemplates).toEqual({ Invoice: null });
    expect(ctx.settings.paperSize).toBe("Letter");
    expect(mSave).toHaveBeenCalledTimes(1);
    expect(mSave.mock.calls[0][0].regular_settings.global_settings.categoryTemplates).toEqual({ Invoice: null });
  });

  it("no backend row yet: the held edit is saved over defaults", async () => {
    const get = deferredGet();
    loginAs("admin", 10);
    mount();
    await flush(50);
    act(() => { ctx.updateSetting("paperSize", "A5"); });
    get.resolve({ data: { data: null } });
    await flush(50); // replay commits at act end
    await flush(); // debounce
    expect(mSave).toHaveBeenCalledTimes(1);
    expect(mSave.mock.calls[0][0].regular_settings.global_settings.paperSize).toBe("A5");
  });

  it("GET failure: the held edit is not auto-saved over the unknown backend row", async () => {
    const get = deferredGet();
    loginAs("admin", 10);
    mount();
    await flush(50);
    act(() => { ctx.updateSetting("paperSize", "A5"); });
    get.reject({ response: { status: 500 } });
    await flush(3000);
    expect(mSave).not.toHaveBeenCalled();
    expect(ctx.saveStatus).toBe("error"); // unsaved edit is surfaced
    expect(ctx.settings.paperSize).toBe("A5");
  });

  it("an edit held during tenant A's load is never saved or shown for tenant B, even if A answers late", async () => {
    const getA = deferredGet();
    loginAs("admin", 10);
    mount();
    await flush(50);
    act(() => { ctx.updateSetting("paperSize", "A5"); });
    act(() => { ctx.updateSetting("categoryTemplates", { Quotation: "custom:19" }); });

    logout();
    const getB = deferredGet();
    loginAs("admin", 20);
    await flush(50);
    getA.resolve(rowFor(1)); // superseded
    await flush(50);
    expect(ctx.saveStatus).toBe("loading");
    expect(ctx.settings.paperSize).not.toBe("A5");

    getB.resolve(rowFor(2));
    await flush(3000);
    expect(mSave).not.toHaveBeenCalled();
    expect(ctx.settings.paperSize).toBe("A4");
    expect(ctx.settings.categoryTemplates).toEqual({ Invoice: "custom:21" });
    expect(localStorage.getItem(printSettingsCacheKey("20")) ?? "").not.toContain("custom:19");
    expect(ctx.saveStatus).toBe("idle");
  });

  it("an edit held during B's load saves under B only, after A's late GET is ignored", async () => {
    const getA = deferredGet();
    loginAs("admin", 10);
    mount();
    await flush(50);
    logout();
    const getB = deferredGet();
    loginAs("admin", 20);
    await flush(50);
    act(() => { ctx.updateSetting("paperSize", "A5"); });
    getA.resolve(rowFor(1));
    await flush(1000);
    expect(mSave).not.toHaveBeenCalled();
    getB.resolve(rowFor(2));
    await flush(50); // replay commits at act end
    await flush(); // debounce
    expect(mSave).toHaveBeenCalledTimes(1);
    const payload = mSave.mock.calls[0][0];
    expect(payload.selected_template).toBe("custom:21");
    expect(payload.regular_settings.global_settings.paperSize).toBe("A5");
    expect(JSON.stringify(payload)).not.toContain("custom:11");
  });
});

describe("failed initial GET: saving stays blocked until a retry loads the tenant's settings", () => {
  const deferredGet = () => {
    let resolve: (v: unknown) => void = () => {};
    let reject: (e: unknown) => void = () => {};
    mGet.mockImplementationOnce(() => new Promise((res, rej) => { resolve = res; reject = rej; }));
    return { resolve: (v: unknown) => resolve(v), reject: (e: unknown) => reject(e) };
  };
  const settle = async () => { await flush(50); await flush(); }; // replay commit, then debounce

  it("an edit after a failed GET does not PUT cache/defaults; it retries the GET and saves on top of the result", async () => {
    localStorage.setItem(printSettingsCacheKey("10"), JSON.stringify({ selectedTemplate: "classic", paperSize: "Letter" }));
    const first = deferredGet();
    loginAs("admin", 10);
    mount();
    await flush(50);
    first.reject({ response: { status: 503 } });
    await flush(50);
    expect(ctx.saveStatus).toBe("idle");

    const retry = deferredGet();
    act(() => { ctx.updateSetting("paperSize", "A5"); });
    expect(mGet).toHaveBeenCalledTimes(2); // retried before any save
    expect(ctx.saveStatus).toBe("loading");
    await flush(3000);
    expect(mSave).not.toHaveBeenCalled();

    retry.resolve(rowFor(1));
    await settle();
    expect(mSave).toHaveBeenCalledTimes(1);
    const payload = mSave.mock.calls[0][0];
    expect(payload.selected_template).toBe("custom:11"); // backend, not cached "classic"
    expect(payload.regular_settings.global_settings.paperSize).toBe("A5");
    expect(payload.regular_settings.global_settings.categoryTemplates).toEqual({ Invoice: "custom:11" });
    expect(ctx.saveStatus).toBe("saved");
  });

  it("edits held across a failed initial GET are all merged onto the successful retry", async () => {
    const first = deferredGet();
    loginAs("admin", 10);
    mount();
    await flush(50);
    act(() => { ctx.updateSetting("categoryTemplates", { ...ctx.settings.categoryTemplates, Quotation: "modern" }); });
    first.reject(new Error("network"));
    await flush(50);
    expect(ctx.saveStatus).toBe("error");

    const retry = deferredGet();
    act(() => { ctx.updateSetting("paperSize", "A5"); });
    retry.resolve(rowFor(1));
    await settle();
    expect(mSave).toHaveBeenCalledTimes(1);
    const g = mSave.mock.calls[0][0].regular_settings.global_settings;
    expect(g.paperSize).toBe("A5");
    expect(g.categoryTemplates).toEqual({ Invoice: "custom:11", Quotation: "modern" });
    expect(ctx.settings.categoryTemplates).toEqual({ Invoice: "custom:11", Quotation: "modern" });
  });

  it("repeated failures never PUT, keep edits, and run only one GET at a time", async () => {
    mGet.mockRejectedValue({ response: { status: 500 } });
    loginAs("admin", 10);
    mount();
    await flush(50);
    expect(mGet).toHaveBeenCalledTimes(1);

    const retry = deferredGet();
    act(() => { ctx.updateSetting("paperSize", "A5"); }); // retry #1 in flight
    act(() => { ctx.updateSetting("thermalHeaderText", "Shop"); });
    act(() => { ctx.updateSetting("thermalFooterText", "Bye"); });
    expect(mGet).toHaveBeenCalledTimes(2);
    retry.reject({ response: { status: 500 } });
    await flush(50);
    expect(ctx.saveStatus).toBe("error");

    act(() => { ctx.updateSetting("paperSize", "Letter"); }); // retry #2, fails (default mock)
    await flush(3000);
    expect(mGet).toHaveBeenCalledTimes(3);
    expect(mSave).not.toHaveBeenCalled();
    expect(ctx.saveStatus).toBe("error");
    expect(ctx.settings.paperSize).toBe("Letter");
    expect(ctx.settings.thermalHeaderText).toBe("Shop");

    mGet.mockReset();
    mGet.mockResolvedValue({ data: { data: null } }); // backend back, tenant has no row
    act(() => { ctx.updateSetting("thermalFooterText", "Bye!"); });
    await settle();
    expect(mSave).toHaveBeenCalledTimes(1);
    const g = mSave.mock.calls[0][0].regular_settings.global_settings;
    expect(g).toMatchObject({ paperSize: "Letter", thermalHeaderText: "Shop", thermalFooterText: "Bye!" });
  });

  it("tenant A's failed-load edits and in-flight retry never reach tenant B", async () => {
    mGet.mockRejectedValueOnce({ response: { status: 500 } });
    loginAs("admin", 10);
    mount();
    await flush(50);
    const retryA = deferredGet();
    act(() => { ctx.updateSetting("categoryTemplates", { Quotation: "custom:19" }); }); // starts A's retry

    logout();
    const getB = deferredGet();
    loginAs("admin", 20);
    await flush(50);
    retryA.resolve(rowFor(1)); // superseded
    await flush(50);
    expect(ctx.saveStatus).toBe("loading");
    expect(ctx.settings.categoryTemplates).toEqual({});

    getB.resolve(rowFor(2));
    await settle();
    expect(mSave).not.toHaveBeenCalled();
    expect(ctx.settings.categoryTemplates).toEqual({ Invoice: "custom:21" });
    expect(localStorage.getItem(printSettingsCacheKey("20")) ?? "").not.toContain("custom:19");
    expect(ctx.saveStatus).toBe("idle");
  });
});

describe("nested object settings edited before the settings load", () => {
  const deferredGet = () => {
    let resolve: (v: unknown) => void = () => {};
    mGet.mockImplementationOnce(() => new Promise((res) => { resolve = res; }));
    return (v: unknown) => resolve(v);
  };
  const settle = async () => { await flush(50); await flush(); };
  const loadedBarcode = {
    ...normalizeBarcodeSettings(null),
    barHeight: 55,
    margins: { top: 2, bottom: 9, left: 7, right: 6 },
    fields: {
      ...normalizeBarcodeSettings(null).fields,
      price: { ...normalizeBarcodeSettings(null).fields.price, visible: false, fontSize: 19 },
      expiry: { ...normalizeBarcodeSettings(null).fields.expiry, visible: true },
    },
  };
  const rowWithBarcode = { data: { data: { ...rowFor(1).data.data, barcode_settings: { barcode_panel: loadedBarcode } } } };

  it("barcode margin / field edits (built like the barcode panel) keep the loaded sibling values", async () => {
    const resolve = deferredGet();
    loginAs("admin", 10);
    mount();
    await flush(50);
    // Same shape as BarcodePrintSettings.patch / patchField: re-normalized
    // `designer` spread with one nested value changed.
    act(() => {
      const designer = normalizeBarcodeSettings(ctx.settings.barcodeSettings);
      ctx.updateSetting("barcodeSettings", { ...designer, margins: { ...designer.margins, top: 5 } });
    });
    act(() => {
      const designer = normalizeBarcodeSettings(ctx.settings.barcodeSettings);
      ctx.updateSetting("barcodeSettings", {
        ...designer,
        fields: { ...designer.fields, name: { ...designer.fields.name, fontSize: 14 } },
      });
    });
    resolve(rowWithBarcode);
    await settle();

    const b = ctx.settings.barcodeSettings;
    expect(b.margins).toEqual({ top: 5, bottom: 9, left: 7, right: 6 });
    expect(b.barHeight).toBe(55);
    expect(b.fields.name.fontSize).toBe(14);
    expect(b.fields.price).toMatchObject({ visible: false, fontSize: 19 });
    expect(b.fields.expiry.visible).toBe(true);
    expect(mSave).toHaveBeenCalledTimes(1);
    expect(mSave.mock.calls[0][0].barcode_settings.barcode_panel).toEqual(b);
  });

  it("designerSettings is replaced as a whole template, not merged with the loaded one", async () => {
    const resolve = deferredGet();
    loginAs("admin", 10);
    mount();
    await flush(50);
    act(() => { ctx.updateSetting("designerSettings", { pageSize: "A5" } as never); });
    resolve({ data: { data: { ...rowFor(1).data.data, designer_settings: { pageSize: "A4", showLogo: false } } } });
    await settle();
    expect(ctx.settings.designerSettings).toEqual({ pageSize: "A5" });
    expect(mSave.mock.calls[0][0].designer_settings).toEqual({ pageSize: "A5" });
  });
});
