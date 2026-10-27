// TM1: template selection is per mode, deterministic, and falls back safely.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";

const base = {
  printMode: "regular",
  categoryTemplates: {} as Record<string, string | null>,
  selectedTemplate: null as string | null,
  modeTemplates: {} as Record<string, string | null>,
  invoiceTemplate: "classic",
  designerSettings: null as Record<string, unknown> | null,
  thermalReceiptWidth: "80mm",
  thermalFontSize: "normal",
};
let current: Record<string, unknown> = base;
const use = (over: Record<string, unknown>) => {
  current = new Proxy({ ...base, ...over }, { get: (t, k: string) => (k in t ? (t as Record<string, unknown>)[k] : true) });
};
vi.mock("../../../context/PrintSettingsContext", () => ({ usePrintSettings: () => ({ settings: current, saveStatus: "idle" }) }));
vi.mock("../../../services/printSettingsService", () => ({
  getPrintTemplates: vi.fn(),
  getPrintTemplate: vi.fn(),
}));

import { getPrintTemplate, getPrintTemplates } from "../../../services/printSettingsService";
import PrintRenderer from "./PrintRenderer";

const mGet = getPrintTemplate as unknown as ReturnType<typeof vi.fn>;
const mList = getPrintTemplates as unknown as ReturnType<typeof vi.fn>;

const record = (over: Record<string, unknown>) => ({
  id: 1, admin_id: 1, template_name: "T", print_type: "sales_invoice", print_mode: "dot_matrix",
  selected_template: null, settings: {}, is_default: false, is_active: true, ...over,
});

const doc = {
  documentTitle: "Tax Invoice", invoiceNo: "INV-0001", invoiceDate: "2026-10-02",
  customerName: "Ameen", customerPhone: "1", customerAddress: "", paymentMode: "CASH", salesman: "", dueDate: "2026-10-02",
  items: [{ name: "Item A", description: "", qty: 1, price: 100, tax: 18, total: 100 }],
  subtotal: 100, taxAmount: 18, discount: 0, total: 118, amountInWords: "", terms: "", companyName: "Acme", currencySymbol: "AED",
};

beforeEach(() => {
  mGet.mockReset();
  mList.mockReset();
  mList.mockResolvedValue({ data: { data: [] } });
});
afterEach(cleanup);

const dm = { ...doc, _printMode: "dot_matrix" };
const th = { ...doc, _printMode: "thermal" };

describe("independent per-mode selections", () => {
  it("dot-matrix prints with its own pick, not the thermal or A4 pick", async () => {
    use({
      categoryTemplates: { Invoice: "custom:7" },
      modeTemplates: { thermal: "custom:thermal:3", dot_matrix: "custom:dot_matrix:5" },
      selectedTemplate: "custom:7",
    });
    mGet.mockResolvedValue({ data: { data: record({ id: 5, print_mode: "dot_matrix", settings: { pageSettings: { paperWidth: 100, paperHeight: 60 } } }) } });
    const onPage = vi.fn();
    render(<PrintRenderer printType="invoice" printData={dm} onDotMatrixPage={onPage} />);
    await waitFor(() => expect(onPage).toHaveBeenCalledWith({ paperWidth: 100, paperHeight: 60 }));
    expect(mGet).toHaveBeenCalledTimes(1);
    expect(mGet).toHaveBeenCalledWith(5);
  });

  it("thermal prints with its own pick even when the shared column holds a dot-matrix key", async () => {
    use({ modeTemplates: { thermal: "custom:thermal:3" }, selectedTemplate: "custom:dot_matrix:5" });
    mGet.mockResolvedValue({ data: { data: record({ id: 3, print_mode: "thermal", print_type: "receipt" }) } });
    render(<PrintRenderer printType="invoice" printData={th} />);
    await waitFor(() => expect(mGet).toHaveBeenCalledWith(3));
    expect(mGet).toHaveBeenCalledTimes(1);
  });

  it("A4 still resolves from the category pick when other modes hold their own", async () => {
    use({ categoryTemplates: { Invoice: "custom:7" }, modeTemplates: { thermal: "custom:thermal:3", dot_matrix: "custom:dot_matrix:5" } });
    mGet.mockResolvedValue({ data: { data: record({ id: 7, print_mode: "regular", settings: { documentTitle: "X" } }) } });
    render(<PrintRenderer printType="invoice" printData={doc} />);
    await waitFor(() => expect(mGet).toHaveBeenCalledWith(7));
    expect(mGet).toHaveBeenCalledTimes(1);
  });

  it("interprets a legacy shared-column dot-matrix pick", async () => {
    use({ selectedTemplate: "custom:dot_matrix:9", modeTemplates: {} });
    mGet.mockResolvedValue({ data: { data: record({ id: 9, print_mode: "dot_matrix" }) } });
    render(<PrintRenderer printType="invoice" printData={dm} />);
    await waitFor(() => expect(mGet).toHaveBeenCalledWith(9));
  });
});

describe("backend is_default for thermal / dot-matrix", () => {
  it("dot-matrix with no pick uses the default for THIS document type", async () => {
    use({});
    mList.mockResolvedValue({ data: { data: [record({ id: 11, print_type: "purchase_invoice", is_default: true, settings: { pageSettings: { paperWidth: 90, paperHeight: 40 } } })] } });
    const onPage = vi.fn();
    render(<PrintRenderer printType="purchase" printData={dm} onDotMatrixPage={onPage} />);
    await waitFor(() => expect(onPage).toHaveBeenCalledWith({ paperWidth: 90, paperHeight: 40 }));
    expect(mList).toHaveBeenCalledWith({ print_type: "purchase_invoice", print_mode: "dot_matrix" });
    expect(mList).not.toHaveBeenCalledWith({ print_type: "sales_invoice", print_mode: "dot_matrix" });
  });

  it("no default for the document type means the built-in template (no other family reused)", async () => {
    use({});
    const onPage = vi.fn();
    render(<PrintRenderer printType="purchase" printData={dm} onDotMatrixPage={onPage} />);
    await waitFor(() => expect(onPage).toHaveBeenCalledWith(null));
    expect(mList).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("template-fallback-notice")).toBeNull();
  });

  it("an explicit built-in pick is not overridden by a backend default", async () => {
    use({ modeTemplates: { dot_matrix: "dot_matrix_2" } });
    mList.mockResolvedValue({ data: { data: [record({ id: 11, is_default: true })] } });
    const onPage = vi.fn();
    render(<PrintRenderer printType="invoice" printData={dm} onDotMatrixPage={onPage} />);
    await waitFor(() => expect(onPage).toHaveBeenCalledWith(null));
    expect(mList).not.toHaveBeenCalled();
    expect(mGet).not.toHaveBeenCalled();
  });

  it("thermal uses a document default, then the thermal receipt default", async () => {
    use({});
    mList.mockImplementation(({ print_type }: { print_type: string }) =>
      Promise.resolve({ data: { data: print_type === "receipt" ? [record({ id: 21, print_type: "receipt", print_mode: "thermal", is_default: true })] : [] } }),
    );
    render(<PrintRenderer printType="invoice" printData={th} />);
    await waitFor(() => expect(mList).toHaveBeenCalledWith({ print_type: "receipt", print_mode: "thermal" }));
    expect(mList.mock.calls[0][0]).toEqual({ print_type: "sales_invoice", print_mode: "thermal" });
  });
});

describe("safe fallback", () => {
  it("missing / deleted / other-tenant template (404): built-in + notice, no shared-default substitute", async () => {
    use({ modeTemplates: { thermal: "custom:thermal:3" } });
    mGet.mockRejectedValue({ response: { status: 404 } });
    // Only a SHARED (receipt) default exists; it must not replace the failed pick.
    mList.mockImplementation(({ print_type }: { print_type: string }) =>
      Promise.resolve({ data: { data: print_type === "receipt" ? [record({ id: 99, print_type: "receipt", print_mode: "thermal", is_default: true })] : [] } }),
    );
    render(<PrintRenderer printType="invoice" printData={th} />);
    expect(await screen.findByTestId("template-fallback-notice")).toBeTruthy();
    expect(mList).not.toHaveBeenCalledWith({ print_type: "receipt", print_mode: "thermal" });
    expect(document.body.textContent).toContain("INV-0001");
    expect(document.body.textContent).toContain("118");
  });

  it("template of another mode is rejected", async () => {
    use({ modeTemplates: { dot_matrix: "custom:dot_matrix:5" } });
    mGet.mockResolvedValue({ data: { data: record({ id: 5, print_mode: "thermal" }) } });
    const onPage = vi.fn();
    render(<PrintRenderer printType="invoice" printData={dm} onDotMatrixPage={onPage} />);
    expect(await screen.findByTestId("template-fallback-notice")).toBeTruthy();
    await waitFor(() => expect(onPage).toHaveBeenLastCalledWith(null));
  });

  it("inactive template is rejected", async () => {
    use({ modeTemplates: { thermal: "custom:thermal:3" } });
    mGet.mockResolvedValue({ data: { data: record({ id: 3, print_mode: "thermal", is_active: false }) } });
    render(<PrintRenderer printType="invoice" printData={th} />);
    expect(await screen.findByTestId("template-fallback-notice")).toBeTruthy();
  });

  it("a slot holding another mode's key is invalid: notice, nothing fetched", async () => {
    use({ modeTemplates: { thermal: "custom:dot_matrix:5" } });
    render(<PrintRenderer printType="invoice" printData={th} />);
    expect(await screen.findByTestId("template-fallback-notice")).toBeTruthy();
    expect(mGet).not.toHaveBeenCalled();
  });

  it("A4 custom pick that fails to load prints the built-in template, never the global designerSettings", async () => {
    use({
      categoryTemplates: { Invoice: "custom:7" },
      designerSettings: { titleText: "ZZ_STALE_DESIGNER", documentTitle: "ZZ_STALE_DESIGNER" },
    });
    mGet.mockRejectedValue(new Error("network"));
    render(<PrintRenderer printType="invoice" printData={doc} />);
    expect(await screen.findByTestId("template-fallback-notice")).toBeTruthy();
    expect(document.body.textContent).toContain("INV-0001");
    expect(document.body.textContent).not.toContain("ZZ_STALE_DESIGNER");
  });

  it("a successful load shows no notice and prints unchanged amounts", async () => {
    use({ categoryTemplates: { Invoice: "classic" } });
    render(<PrintRenderer printType="invoice" printData={doc} />);
    await waitFor(() => expect(document.body.textContent).toContain("INV-0001"));
    expect(screen.queryByTestId("template-fallback-notice")).toBeNull();
    expect(document.body.textContent).toContain("118");
  });

  it("the notice is screen-only", async () => {
    use({ modeTemplates: { thermal: "custom:thermal:3" } });
    mGet.mockRejectedValue(new Error("x"));
    render(<PrintRenderer printType="invoice" printData={th} />);
    expect((await screen.findByTestId("template-fallback-notice")).className).toContain("print:hidden");
  });
});

describe("regular default", () => {
  it("A4 with no pick still uses the backend default for the document type", async () => {
    use({});
    mList.mockResolvedValue({ data: { data: [record({ id: 31, print_mode: "regular", print_type: "quotation", is_default: true, settings: { documentTitle: "Q" } })] } });
    render(<PrintRenderer printType="quotation" printData={doc} />);
    await waitFor(() => expect(mList).toHaveBeenCalledWith({ print_type: "quotation", print_mode: "regular" }));
  });
});

describe("document-specific defaults within the same mode", () => {
  const page = (w: number) => ({ pageSettings: { paperWidth: w, paperHeight: 50 } });
  const byType = (map: Record<string, unknown[]>) =>
    ({ print_type }: { print_type: string }) => Promise.resolve({ data: { data: map[print_type] ?? [] } });

  it("purchase and quotation defaults coexist with a shared dot-matrix pick used by sales", async () => {
    use({ modeTemplates: { dot_matrix: "custom:dot_matrix:5" } });
    mGet.mockResolvedValue({ data: { data: record({ id: 5, print_mode: "dot_matrix", settings: page(80) }) } });
    mList.mockImplementation(byType({
      purchase_invoice: [record({ id: 41, print_type: "purchase_invoice", is_default: true, settings: page(91) })],
      quotation: [record({ id: 42, print_type: "quotation", is_default: true, settings: page(92) })],
    }));

    const p = vi.fn();
    const { unmount: u1 } = render(<PrintRenderer printType="purchase" printData={dm} onDotMatrixPage={p} />);
    await waitFor(() => expect(p).toHaveBeenCalledWith({ paperWidth: 91, paperHeight: 50 }));
    u1();

    const q = vi.fn();
    const { unmount: u2 } = render(<PrintRenderer printType="quotation" printData={dm} onDotMatrixPage={q} />);
    await waitFor(() => expect(q).toHaveBeenCalledWith({ paperWidth: 92, paperHeight: 50 }));
    u2();

    const s = vi.fn();
    render(<PrintRenderer printType="invoice" printData={dm} onDotMatrixPage={s} />);
    await waitFor(() => expect(s).toHaveBeenCalledWith({ paperWidth: 80, paperHeight: 50 }));
    // sales_invoice is the shared dot-matrix type: no document lookup for it.
    expect(mList).not.toHaveBeenCalledWith({ print_type: "sales_invoice", print_mode: "dot_matrix" });
    expect(mGet).toHaveBeenCalledTimes(1);
  });

  it("a document without its own default keeps the shared pick (intentional reuse)", async () => {
    use({ modeTemplates: { dot_matrix: "custom:dot_matrix:5" } });
    mGet.mockResolvedValue({ data: { data: record({ id: 5, print_mode: "dot_matrix", settings: page(80) }) } });
    const p = vi.fn();
    render(<PrintRenderer printType="purchase_order" printData={dm} onDotMatrixPage={p} />);
    await waitFor(() => expect(p).toHaveBeenCalledWith({ paperWidth: 80, paperHeight: 50 }));
    expect(mList).toHaveBeenCalledWith({ print_type: "purchase_order", print_mode: "dot_matrix" });
  });

  it("never borrows another document's default", async () => {
    use({ modeTemplates: { dot_matrix: "custom:dot_matrix:5" } });
    mGet.mockResolvedValue({ data: { data: record({ id: 5, print_mode: "dot_matrix", settings: page(80) }) } });
    // Defensive: a list that (wrongly) contains a quotation default.
    mList.mockResolvedValue({ data: { data: [record({ id: 42, print_type: "quotation", is_default: true, settings: page(92) })] } });
    const p = vi.fn();
    render(<PrintRenderer printType="purchase" printData={dm} onDotMatrixPage={p} />);
    await waitFor(() => expect(p).toHaveBeenCalledWith({ paperWidth: 80, paperHeight: 50 }));
    expect(p).not.toHaveBeenCalledWith({ paperWidth: 92, paperHeight: 50 });
  });

  it("document default also beats a shared built-in pick", async () => {
    use({ modeTemplates: { dot_matrix: "dot_matrix_2" } });
    mList.mockImplementation(byType({
      purchase_invoice: [record({ id: 41, print_type: "purchase_invoice", is_default: true, settings: page(91) })],
    }));
    const p = vi.fn();
    render(<PrintRenderer printType="purchase" printData={dm} onDotMatrixPage={p} />);
    await waitFor(() => expect(p).toHaveBeenCalledWith({ paperWidth: 91, paperHeight: 50 }));
  });

  it("thermal: purchase default wins over the shared receipt pick; sales uses the shared pick", async () => {
    use({ modeTemplates: { thermal: "custom:thermal:3" } });
    mGet.mockResolvedValue({ data: { data: record({ id: 3, print_type: "receipt", print_mode: "thermal" }) } });
    mList.mockImplementation(byType({
      purchase_invoice: [record({ id: 51, print_type: "purchase_invoice", print_mode: "thermal", is_default: true })],
    }));
    const { unmount } = render(<PrintRenderer printType="purchase" printData={th} />);
    await waitFor(() => expect(mList).toHaveBeenCalledWith({ print_type: "purchase_invoice", print_mode: "thermal" }));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(mGet).not.toHaveBeenCalled();
    unmount();

    render(<PrintRenderer printType="invoice" printData={th} />);
    await waitFor(() => expect(mGet).toHaveBeenCalledWith(3));
  });

  it("failed document-default lookup (e.g. 403) falls back to the shared pick without a notice", async () => {
    use({ modeTemplates: { dot_matrix: "custom:dot_matrix:5" } });
    mList.mockRejectedValue({ response: { status: 403 } });
    mGet.mockResolvedValue({ data: { data: record({ id: 5, print_mode: "dot_matrix", settings: page(80) }) } });
    const p = vi.fn();
    render(<PrintRenderer printType="purchase" printData={dm} onDotMatrixPage={p} />);
    await waitFor(() => expect(p).toHaveBeenCalledWith({ paperWidth: 80, paperHeight: 50 }));
    expect(screen.queryByTestId("template-fallback-notice")).toBeNull();
  });

  it("inactive or other-mode document default is ignored", async () => {
    use({ modeTemplates: { dot_matrix: "custom:dot_matrix:5" } });
    mGet.mockResolvedValue({ data: { data: record({ id: 5, print_mode: "dot_matrix", settings: page(80) }) } });
    mList.mockResolvedValue({ data: { data: [
      record({ id: 61, print_type: "purchase_invoice", is_default: true, is_active: false, settings: page(91) }),
      record({ id: 62, print_type: "purchase_invoice", print_mode: "thermal", is_default: true, settings: page(93) }),
    ] } });
    const p = vi.fn();
    render(<PrintRenderer printType="purchase" printData={dm} onDotMatrixPage={p} />);
    await waitFor(() => expect(p).toHaveBeenCalledWith({ paperWidth: 80, paperHeight: 50 }));
  });
});

describe("browser finding: sales-invoice default only, no shared pick", () => {
  const page = (w: number) => ({ pageSettings: { paperWidth: w, paperHeight: 280 } });
  const salesDefault = record({ id: 14, print_type: "sales_invoice", is_default: true, settings: page(242) });
  const byType = ({ print_type }: { print_type: string }) =>
    Promise.resolve({ data: { data: print_type === "sales_invoice" ? [salesDefault] : [] } });

  it("Sales Invoice uses its default #14", async () => {
    use({ selectedTemplate: "custom:7", modeTemplates: {} });
    mList.mockImplementation(byType);
    const p = vi.fn();
    render(<PrintRenderer printType="invoice" printData={dm} onDotMatrixPage={p} />);
    await waitFor(() => expect(p).toHaveBeenCalledWith({ paperWidth: 242, paperHeight: 280 }));
  });

  it("Purchase Invoice does not borrow it: built-in, no notice, only its own type looked up", async () => {
    use({ selectedTemplate: "custom:7", modeTemplates: {} });
    mList.mockImplementation(byType);
    const p = vi.fn();
    render(<PrintRenderer printType="purchase" printData={dm} onDotMatrixPage={p} />);
    await waitFor(() => expect(p).toHaveBeenCalledWith(null));
    expect(mList).toHaveBeenCalledTimes(1);
    expect(mList).toHaveBeenCalledWith({ print_type: "purchase_invoice", print_mode: "dot_matrix" });
    expect(mGet).not.toHaveBeenCalled();
    expect(screen.queryByTestId("template-fallback-notice")).toBeNull();
  });

  it("once #14 is explicitly shared, Purchase Invoice reuses it", async () => {
    use({ modeTemplates: { dot_matrix: "custom:dot_matrix:14" } });
    mList.mockImplementation(byType);
    mGet.mockResolvedValue({ data: { data: salesDefault } });
    const p = vi.fn();
    render(<PrintRenderer printType="purchase" printData={dm} onDotMatrixPage={p} />);
    await waitFor(() => expect(p).toHaveBeenCalledWith({ paperWidth: 242, paperHeight: 280 }));
  });
});
