// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import GeneralSettingsPage from "./GeneralSettingsPage";
import { sidebarConfig } from "../../config/sidebar";
import { useAuthStore } from "../../store/authStore";
import { getPosSettings, updatePosSettings } from "../../services/creations/posSettingsService";
import { getExpirySalePolicy, saveExpirySalePolicy } from "../../services/inventory/expirySalePolicyService";

vi.mock("../../components/layout/Layout", () => ({ default: ({ children }: any) => <div>{children}</div> }));
vi.mock("../../components/common/Breadcrumb", () => ({ default: () => null }));
vi.mock("../../services/creations/posSettingsService", () => ({
  getPosSettings: vi.fn(),
  updatePosSettings: vi.fn(),
}));

vi.mock("../../services/creations/taxSettingsService", () => ({
  getTaxSettings: vi.fn().mockResolvedValue({ data: { data: { tax_locked_until: null } } }),
  saveTaxSettings: vi.fn(),
}));

vi.mock("../../services/inventory/expirySalePolicyService", async (orig) => ({
  ...(await orig<typeof import("../../services/inventory/expirySalePolicyService")>()),
  getExpirySalePolicy: vi.fn(),
  saveExpirySalePolicy: vi.fn(),
}));

const mockedGetExpiry = vi.mocked(getExpirySalePolicy);
const mockedSaveExpiry = vi.mocked(saveExpirySalePolicy);
const mockedGet = vi.mocked(getPosSettings);
const mockedUpdate = vi.mocked(updatePosSettings);

function setAuth(over: Record<string, unknown> = {}) {
  useAuthStore.setState({ role: "admin", permissions: ["ALL"], businessCategory: "RESTAURANT", ...over } as any);
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/settings/general"]}>
      <GeneralSettingsPage />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  mockedGet.mockResolvedValue({ data: { data: { allow_negative_stock: true } } } as any);
  mockedUpdate.mockResolvedValue({} as any);
  mockedGetExpiry.mockResolvedValue({ data: { data: { expiry_sale_policy: "warn" } } } as any);
  mockedSaveExpiry.mockImplementation((v) => Promise.resolve({ data: { data: { expiry_sale_policy: v } } } as any));
  setAuth();
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const openInventory = () => fireEvent.click(screen.getByRole("button", { name: /^Inventory/ }));
const negSwitch = () => screen.getByRole("switch", { name: /allow negative stock/i });

describe("General Settings navigation", () => {
  it("sidebar lists General Settings and no longer lists the four dead links", () => {
    for (const role of ["admin", "user"] as const) {
      const settings = (sidebarConfig as any)[role].find((i: any) => i.name === "Settings");
      const names = settings.children.map((c: any) => c.name);
      expect(names).toContain("General Settings");
      expect(settings.children.find((c: any) => c.name === "General Settings")).toMatchObject({
        path: "/settings/general",
        permission: "SETTINGS",
      });
      for (const gone of ["Company Settings", "Tax Settings", "Backup", "Security"]) expect(names).not.toContain(gone);
      expect(names).toEqual(expect.arrayContaining(["Dashboard Shortcuts", "Print", "Barcode Designer"]));
    }
  });

  it("shows only categories with real entries, with a link per existing page", () => {
    renderPage();
    const nav = screen.getByRole("navigation", { name: /settings categories/i });
    for (const label of ["General", "Inventory", "Accounting", "POS", "Dashboard"]) expect(nav.textContent).toContain(label);
    for (const empty of ["Sales", "Purchase", "Reports"]) expect(nav.textContent).not.toContain(empty);
    expect(screen.getAllByRole("link", { name: /Open/ })[0].getAttribute("href")).toBe("/settings/print");
    fireEvent.click(screen.getByRole("button", { name: /^Accounting/ }));
    expect(screen.getByRole("link", { name: /Manage/ }).getAttribute("href")).toBe("/creation/tax-tax-models");
    expect(screen.getByText("Manage Tax Masters")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: /^POS/ }));
    expect(screen.getByRole("link", { name: /Configure/ }).getAttribute("href")).toBe("/kot-masters/menu");
    expect(screen.getByRole("link", { name: /Open KDS/ }).getAttribute("href")).toBe("/kds");
    fireEvent.click(screen.getByRole("button", { name: /^Dashboard/ }));
    expect(screen.getByRole("link", { name: /Manage/ }).getAttribute("href")).toBe("/settings/dashboard-shortcuts");
  });

  it("hides restaurant-only POS links for other business categories and ungranted permissions", () => {
    setAuth({ businessCategory: "GROCERY" });
    renderPage();
    expect(screen.queryByRole("button", { name: /^POS/ })).toBeNull();
    cleanup();
    setAuth({ permissions: ["SETTINGS"] });
    renderPage();
    expect(screen.queryByRole("button", { name: /^Accounting/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Dashboard/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /^POS/ })).toBeNull();
  });
});

describe("search and category filtering", () => {
  it("searches across categories and reports no match", () => {
    renderPage();
    const box = screen.getByRole("searchbox", { name: /search settings/i });
    fireEvent.change(box, { target: { value: "kitchen" } });
    expect(screen.getByText(/Kitchen display \(KDS\) settings/)).toBeDefined();
    expect(screen.queryByText(/Print settings/)).toBeNull();
    fireEvent.change(box, { target: { value: "zzzz" } });
    expect(screen.getByText(/No settings match your search/)).toBeDefined();
  });

  it("filters by category", () => {
    renderPage();
    openInventory();
    expect(screen.getByText(/Allow negative stock \(KOT and stock adjustments\)/)).toBeDefined();
    expect(screen.queryByText(/Print settings/)).toBeNull();
  });
});

describe("negative stock setting", () => {
  it("loads the saved value (default on and saved off)", async () => {
    renderPage();
    openInventory();
    await waitFor(() => expect(negSwitch().getAttribute("aria-checked")).toBe("true"));
    cleanup();
    mockedGet.mockResolvedValue({ data: { data: { allow_negative_stock: false } } } as any);
    renderPage();
    openInventory();
    await waitFor(() => expect(negSwitch().getAttribute("aria-checked")).toBe("false"));
    expect(screen.getByText(/Sales, POS invoicing and other stock-out documents are not controlled by this setting/i)).toBeDefined();
  });

  it("administrator saves through the existing /pos-settings update", async () => {
    renderPage();
    openInventory();
    await waitFor(() => expect(negSwitch().getAttribute("aria-checked")).toBe("true"));
    fireEvent.click(negSwitch());
    await waitFor(() => expect(mockedUpdate).toHaveBeenCalledWith({ allow_negative_stock: false }));
    await waitFor(() => expect(negSwitch().getAttribute("aria-checked")).toBe("false"));
  });

  it("non-admin sees it read-only and cannot save", async () => {
    setAuth({ role: "user" });
    renderPage();
    openInventory();
    await waitFor(() => expect((negSwitch() as HTMLButtonElement).disabled).toBe(true));
    expect(screen.getAllByText(/Only the administrator can change this setting/).length).toBeGreaterThan(0);
    fireEvent.click(negSwitch());
    expect(mockedUpdate).not.toHaveBeenCalled();
  });

  it("failed save shows the error and restores the saved value", async () => {
    mockedUpdate.mockRejectedValue({ response: { data: { detail: "Only the administrator can change allow_negative_stock" } } });
    renderPage();
    openInventory();
    await waitFor(() => expect(negSwitch().getAttribute("aria-checked")).toBe("true"));
    fireEvent.click(negSwitch());
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Only the administrator"));
    expect(negSwitch().getAttribute("aria-checked")).toBe("true");
  });

  it("load failure disables the switch and shows an error", async () => {
    mockedGet.mockRejectedValue(new Error("network"));
    renderPage();
    openInventory();
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Could not load"));
    expect((negSwitch() as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("expiry sale policy", () => {
  const sel = () => screen.getByRole("combobox", { name: /expiry sale policy/i }) as HTMLSelectElement;

  it("loads the saved policy and lists the supported values", async () => {
    mockedGetExpiry.mockResolvedValue({ data: { data: { expiry_sale_policy: "block" } } } as any);
    renderPage();
    openInventory();
    await waitFor(() => expect(sel().value).toBe("block"));
    expect(Array.from(sel().options).map((o) => o.value)).toEqual(["allow", "warn", "block"]);
  });

  it("administrator saves a new policy and sees the server value", async () => {
    renderPage();
    openInventory();
    await waitFor(() => expect(sel().value).toBe("warn"));
    fireEvent.change(sel(), { target: { value: "block" } });
    await waitFor(() => expect(mockedSaveExpiry).toHaveBeenCalledWith("block"));
    await waitFor(() => expect(sel().value).toBe("block"));
  });

  it("non-admin sees it read-only and cannot save", async () => {
    setAuth({ role: "user" });
    renderPage();
    openInventory();
    await waitFor(() => expect(sel().value).toBe("warn"));
    expect(sel().disabled).toBe(true);
    expect(screen.getAllByText(/Only the administrator can change this setting/).length).toBeGreaterThan(0);
    fireEvent.change(sel(), { target: { value: "allow" } });
    expect(mockedSaveExpiry).not.toHaveBeenCalled();
  });

  it("failed save shows the error and restores the saved policy", async () => {
    mockedSaveExpiry.mockRejectedValue({ response: { data: { detail: "Could not save expiry sale policy" } } });
    renderPage();
    openInventory();
    await waitFor(() => expect(sel().value).toBe("warn"));
    fireEvent.change(sel(), { target: { value: "block" } });
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Could not save expiry sale policy"));
    expect(sel().value).toBe("warn");
  });

  it("is found by search", () => {
    renderPage();
    fireEvent.change(screen.getByRole("searchbox", { name: /search settings/i }), { target: { value: "expired" } });
    expect(screen.getByText("Expiry sale policy")).toBeDefined();
  });
});

describe("tracking info and read-only accounting facts", () => {
  it("explains per-product tracking and links to Items, with no company-wide switch", () => {
    renderPage();
    openInventory();
    expect(screen.getByText("Batch tracking")).toBeDefined();
    expect(screen.getByText("Serial / IMEI tracking")).toBeDefined();
    const links = screen.getAllByRole("link", { name: /Open Items/ });
    expect(links).toHaveLength(2);
    links.forEach((l) => expect(l.getAttribute("href")).toBe("/inventory/add-product"));
    expect(screen.queryByRole("switch", { name: /batch|serial/i })).toBeNull();
  });

  it("shows costing and tax terminology as read-only facts and keeps Tax Masters", () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: /^Accounting/ }));
    expect(screen.getByText("Moving weighted average")).toBeDefined();
    expect(screen.getByText("Tax terminology")).toBeDefined();
    expect(screen.getByRole("link", { name: /Manage/ }).getAttribute("href")).toBe("/creation/tax-tax-models");
    expect(screen.queryByRole("switch")).toBeNull();
    // Only real settings are editable here (round off, lock date, cheque posting); costing and
    // terminology stay read-only facts.
    const combos = screen.queryAllByRole("combobox");
    expect(combos.map((c) => c.getAttribute("aria-label"))).toEqual(["Round off totals", "Round off direction (sales)", "Cheque / PDC posting"]);
    expect(screen.getByLabelText("Tax lock date")).toBeDefined();
  });

  it("states that negative stock does not cover every workflow", () => {
    renderPage();
    openInventory();
    expect(screen.getByText(/not to every workflow/)).toBeDefined();
  });
});

describe("AI Chatbot Assistant toggle in General Settings", () => {
  it("renders the chatbot assistant toggle and allows turning off and on", async () => {
    localStorage.removeItem("paynttax_assistant_enabled");
    renderPage();
    // In General category (default category)
    const toggle = screen.getByRole("switch", { name: /ai chatbot assistant/i });
    expect(toggle).toBeDefined();
    await waitFor(() => expect(toggle.getAttribute("aria-checked")).toBe("true"));

    // Click to turn OFF
    fireEvent.click(toggle);
    await waitFor(() => expect(toggle.getAttribute("aria-checked")).toBe("false"));
    expect(localStorage.getItem("paynttax_assistant_enabled")).toBe("false");

    // Click to turn ON
    fireEvent.click(toggle);
    await waitFor(() => expect(toggle.getAttribute("aria-checked")).toBe("true"));
    expect(localStorage.getItem("paynttax_assistant_enabled")).toBe("true");
  });
});


describe("Kitchen mode setting", () => {
  const openPos = () => fireEvent.click(screen.getByRole("button", { name: /^POS/ }));
  const select = () => screen.getByRole("combobox", { name: /kitchen mode/i }) as HTMLSelectElement;

  it("shows the stored mode and defaults to the kitchen screen when none is stored", async () => {
    mockedGet.mockResolvedValue({ data: { data: { kitchen_mode: "none" } } } as any);
    renderPage();
    openPos();
    await waitFor(() => expect(select().value).toBe("none"));
    cleanup();
    mockedGet.mockResolvedValue({ data: { data: {} } } as any);
    renderPage();
    openPos();
    await waitFor(() => expect(select().value).toBe("screen"));
  });

  it("saves the chosen mode through the POS settings endpoint", async () => {
    mockedUpdate.mockResolvedValue({ data: { data: { kitchen_mode: "printer" } } } as any);
    renderPage();
    openPos();
    await waitFor(() => expect(select().value).toBe("screen"));
    fireEvent.change(select(), { target: { value: "printer" } });
    await waitFor(() => expect(mockedUpdate).toHaveBeenCalledWith({ kitchen_mode: "printer" }));
  });

  it("is hidden for a business that is not a restaurant or cafe", async () => {
    setAuth({ businessCategory: "RETAIL" });
    renderPage();
    expect(screen.queryByRole("combobox", { name: /kitchen mode/i })).toBeNull();
  });

  it("without the kitchen display licence the kitchen screen mode is not offered and the stored one reads as printer", async () => {
    setAuth({ permissions: ["KOT_MASTERS", "KOT"] });
    mockedGet.mockResolvedValue({ data: { data: { kitchen_mode: "screen" } } } as any);
    renderPage();
    openPos();
    await waitFor(() => expect(select().value).toBe("printer"));
    expect(Array.from(select().options).map((o) => o.value)).toEqual(["printer", "none"]);
  });

  it("with the kitchen display licence all three modes are offered", async () => {
    setAuth({ permissions: ["KOT_MASTERS", "KOT", "KDS_SCREEN"] });
    mockedGet.mockResolvedValue({ data: { data: { kitchen_mode: "screen" } } } as any);
    renderPage();
    openPos();
    await waitFor(() => expect(select().value).toBe("screen"));
    expect(Array.from(select().options).map((o) => o.value)).toEqual(["screen", "printer", "none"]);
  });

  it("the Open KDS link needs the kitchen display licence", async () => {
    setAuth({ permissions: ["KOT_MASTERS", "KOT"] });
    renderPage();
    openPos();
    await waitFor(() => select());
    expect(screen.queryByText("Open KDS →")).toBeNull();
    expect(screen.queryByText(/Open KDS/)).toBeNull();
  });
});

describe("Default packaging and delivery fee settings", () => {
  const openPos = () => fireEvent.click(screen.getByRole("button", { name: /^POS/ }));
  const pkgInput = () => screen.getByRole("spinbutton", { name: /default packaging fee/i }) as HTMLInputElement;
  const delInput = () => screen.getByRole("spinbutton", { name: /default delivery fee/i }) as HTMLInputElement;
  const saveButtons = () => screen.getAllByRole("button", { name: /^Save$/ }) as HTMLButtonElement[];

  it("loads the stored fees and saves edits only when Save is clicked", async () => {
    mockedGet.mockResolvedValue({ data: { data: { packaging_fee: 10, delivery_fee: 30 } } } as any);
    mockedUpdate
      .mockResolvedValueOnce({ data: { data: { packaging_fee: 20 } } } as any)
      .mockResolvedValueOnce({ data: { data: { delivery_fee: 0 } } } as any);
    renderPage();
    openPos();
    await waitFor(() => expect(pkgInput().value).toBe("10"));
    expect(delInput().value).toBe("30");

    fireEvent.change(pkgInput(), { target: { value: "20" } });
    expect(mockedUpdate).not.toHaveBeenCalled();
    fireEvent.click(saveButtons()[0]);
    await waitFor(() => expect(mockedUpdate).toHaveBeenCalledWith({ packaging_fee: 20 }));
    await waitFor(() => expect(pkgInput().value).toBe("20"));

    fireEvent.change(delInput(), { target: { value: "0" } });
    fireEvent.click(saveButtons()[1]);
    await waitFor(() => expect(mockedUpdate).toHaveBeenCalledWith({ delivery_fee: 0 }));
    await waitFor(() => expect(delInput().value).toBe("0"));
  });

  it("rejects negative values without calling the API", async () => {
    mockedGet.mockResolvedValue({ data: { data: { packaging_fee: 15, delivery_fee: 40 } } } as any);
    renderPage();
    openPos();
    await waitFor(() => expect(pkgInput().value).toBe("15"));
    fireEvent.change(pkgInput(), { target: { value: "-5" } });
    expect(saveButtons()[0].disabled).toBe(true);
    expect(screen.getByText(/Enter 0 or a higher number/i)).toBeDefined();
    fireEvent.click(saveButtons()[0]);
    expect(mockedUpdate).not.toHaveBeenCalled();
  });

  it("is read-only for non-admin users", async () => {
    setAuth({ role: "user" });
    mockedGet.mockResolvedValue({ data: { data: { packaging_fee: 15, delivery_fee: 40 } } } as any);
    renderPage();
    openPos();
    await waitFor(() => expect(pkgInput().value).toBe("15"));
    expect(pkgInput().disabled).toBe(true);
    expect(delInput().disabled).toBe(true);
    expect(screen.queryByRole("button", { name: /^Save$/ })).toBeNull();
  });

  it("shows server error (e.g. charges V2 409) and restores the previous value", async () => {
    mockedGet.mockResolvedValue({ data: { data: { packaging_fee: 15, delivery_fee: 40 } } } as any);
    mockedUpdate.mockRejectedValue({
      response: { data: { detail: "Packaging/Delivery fees are managed under Additional Charges while charges V2 is enabled" } },
    });
    renderPage();
    openPos();
    await waitFor(() => expect(pkgInput().value).toBe("15"));
    fireEvent.change(pkgInput(), { target: { value: "25" } });
    fireEvent.click(saveButtons()[0]);
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Additional Charges"));
    await waitFor(() => expect(pkgInput().value).toBe("15"));
  });

  it("is hidden for non-restaurant companies", () => {
    setAuth({ businessCategory: "RETAIL" });
    renderPage();
    expect(screen.queryByRole("spinbutton", { name: /default packaging fee/i })).toBeNull();
    expect(screen.queryByRole("spinbutton", { name: /default delivery fee/i })).toBeNull();
  });
});
