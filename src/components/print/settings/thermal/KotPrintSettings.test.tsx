// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render as baseRender, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { ReactElement } from "react";

const render = (ui: ReactElement) => baseRender(<MemoryRouter>{ui}</MemoryRouter>);

const updateSetting = vi.fn();
const printKotTicket = vi.fn();
let settings: Record<string, unknown> = {};

vi.mock("../../../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({ settings, updateSetting, settingsReady: true }),
}));
vi.mock("../../../../utils/kotPrint", async (orig) => ({
  ...(await orig<typeof import("../../../../utils/kotPrint")>()),
  printKotTicket: (...a: unknown[]) => printKotTicket(...a),
}));

import KotPrintSettings from "./KotPrintSettings";

beforeEach(() => {
  settings = { kotPrinterModel: "same", kotPaperWidth: "80mm", kotPrintableWidthMm: null, kotCopies: "1", kotFontSize: "normal", kotFooterText: "" };
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("KotPrintSettings", () => {
  it("shows the saved printer settings", () => {
    settings = { ...settings, kotPrinterModel: "xp76c", kotPaperWidth: "76mm", kotCopies: "2", kotFontSize: "large", kotFooterText: "Thanks" };
    render(<KotPrintSettings />);
    expect((screen.getByLabelText("KOT printer model") as HTMLSelectElement).value).toBe("xp76c");
    expect((screen.getByLabelText("KOT paper size") as HTMLSelectElement).value).toBe("76mm");
    expect((screen.getByLabelText("KOT copies") as HTMLSelectElement).value).toBe("2");
    expect((screen.getByLabelText("KOT font size") as HTMLSelectElement).value).toBe("large");
    expect((screen.getByLabelText("KOT footer") as HTMLInputElement).value).toBe("Thanks");
  });

  it("switching to a printer that cannot take the paper picks a paper it can and resets the width", () => {
    render(<KotPrintSettings />);
    fireEvent.change(screen.getByLabelText("KOT printer model"), { target: { value: "xp76c" } });
    expect(updateSetting).toHaveBeenCalledWith("kotPrinterModel", "xp76c");
    expect(updateSetting).toHaveBeenCalledWith("kotPaperWidth", "76mm");
    expect(updateSetting).toHaveBeenCalledWith("kotPrintableWidthMm", null);
  });

  it("saves copies, font size and footer", () => {
    render(<KotPrintSettings />);
    fireEvent.change(screen.getByLabelText("KOT copies"), { target: { value: "3" } });
    fireEvent.change(screen.getByLabelText("KOT font size"), { target: { value: "small" } });
    fireEvent.change(screen.getByLabelText("KOT footer"), { target: { value: "Hot and fresh" } });
    expect(updateSetting).toHaveBeenCalledWith("kotCopies", "3");
    expect(updateSetting).toHaveBeenCalledWith("kotFontSize", "small");
    expect(updateSetting).toHaveBeenCalledWith("kotFooterText", "Hot and fresh");
  });

  it("previews one ticket per station of the sample order", () => {
    render(<KotPrintSettings />);
    const preview = screen.getByLabelText("Kitchen ticket preview");
    expect(preview.textContent).toContain("Station: Grill");
    expect(preview.textContent).toContain("Station: Bar");
  });

  it("test print sends the sample order with the settings in use", () => {
    settings = { ...settings, kotCopies: "2" };
    render(<KotPrintSettings />);
    fireEvent.click(screen.getByRole("button", { name: /test print kitchen ticket/i }));
    const [kot, cfg, stations] = printKotTicket.mock.calls[0];
    expect(kot.kot_no).toBe("KOT-0001");
    expect(cfg).toMatchObject({ copies: 2, printable_mm: 72 });
    expect(stations).toEqual({ 1: "Grill", 2: "Bar" });
  });

  it("hides itself when the settings search matches nothing here", () => {
    const { container } = render(<KotPrintSettings search="invoice terms" />);
    expect(container.firstChild).toBeNull();
    cleanup();
    render(<KotPrintSettings search="kitchen" />);
    expect(screen.getByLabelText("Kitchen ticket settings")).toBeDefined();
  });

  it("shows the content switches on by default and saves a switch turned off", () => {
    render(<KotPrintSettings />);
    const customer = screen.getByText("Customer name").closest("div")!.querySelector('[role="switch"]') as HTMLElement;
    expect(customer.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(customer);
    expect(updateSetting).toHaveBeenCalledWith("kotShowCustomer", false);
  });

  it("a saved off switch hides that line in the preview", () => {
    settings = { ...settings, kotShowWaiter: false };
    render(<KotPrintSettings />);
    const text = screen.getByLabelText("Kitchen ticket preview").textContent ?? "";
    expect(text).not.toContain("Waiter");
    expect(text).toContain("Customer");
  });

  it("saves the ticket title and previews it", () => {
    settings = { ...settings, kotTitle: "ORDER SLIP" };
    render(<KotPrintSettings />);
    expect(screen.getByLabelText("Kitchen ticket preview").textContent).toContain("ORDER SLIP");
    fireEvent.change(screen.getByLabelText("KOT title"), { target: { value: "KOT" } });
    expect(updateSetting).toHaveBeenCalledWith("kotTitle", "KOT");
  });
});

describe("KotPrintSettings ticket layout", () => {
  it("names the layout in use, with Select and Open Designer", () => {
    render(<KotPrintSettings />);
    expect(screen.getByText("Standard ticket")).toBeDefined();
    expect(screen.getByRole("button", { name: "Select" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Open Designer" })).toBeDefined();
  });
  it("shows a chosen preset's name", () => {
    settings = { ...settings, kotLayout: "large" };
    render(<KotPrintSettings />);
    expect(screen.getByText("Large print")).toBeDefined();
  });
});
