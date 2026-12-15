// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";

const printKotTicket = vi.fn();
const getKitchens = vi.fn();
let settings: Record<string, unknown> = {};

vi.mock("../utils/kotPrint", () => ({ printKotTicket: (...a: unknown[]) => printKotTicket(...a) }));
vi.mock("../services/creations/kotMasterService", () => ({ getKitchens: () => getKitchens() }));
vi.mock("../context/PrintSettingsContext", () => ({ usePrintSettings: () => ({ settings }) }));

import { stationNames, useKotPrint } from "./useKotPrint";

beforeEach(() => {
  settings = {};
  getKitchens.mockResolvedValue({ data: { data: [{ id: 1, name: "Grill" }, { id: 2, name: " Bar " }] } });
});
afterEach(() => vi.clearAllMocks());

describe("stationNames", () => {
  it("maps kitchen ids to trimmed names and ignores bad rows", () => {
    expect(stationNames([{ id: 1, name: "Grill" }, { id: 2, name: " " }, { id: "x", name: "Bad" }, null, { id: 3, name: " Bar " }]))
      .toEqual({ 1: "Grill", 3: "Bar" });
    expect(stationNames(undefined)).toEqual({});
  });
});

describe("useKotPrint", () => {
  it("prints with the saved kitchen-ticket settings and the loaded station names", async () => {
    settings = { kotCopies: "2", kotFontSize: "large", thermalHeaderText: "Spice Hub" };
    const { result } = renderHook(() => useKotPrint());
    await waitFor(() => {
      // printKot is rebuilt once the kitchens arrive, so print again until the names are in
      result.current.printKot({ kot_no: "K1" });
      const [kot, cfg, names] = printKotTicket.mock.calls.at(-1)!;
      expect(kot).toEqual({ kot_no: "K1" });
      expect(cfg).toMatchObject({ copies: 2, font_size: "large", company_name: "Spice Hub" });
      expect(names).toEqual({ 1: "Grill", 2: "Bar" });
    });
  });

  it("uses the stations the screen already has and does not fetch the kitchens again", () => {
    const { result } = renderHook(() => useKotPrint({ 5: "Tandoor" }));
    result.current.printKot({ kot_no: "K2" });
    expect(getKitchens).not.toHaveBeenCalled();
    expect(printKotTicket.mock.calls.at(-1)![2]).toEqual({ 5: "Tandoor" });
  });

  it("still prints, with the default station labels, when the kitchens cannot be loaded", async () => {
    getKitchens.mockRejectedValue(new Error("offline"));
    const { result } = renderHook(() => useKotPrint());
    await waitFor(() => expect(getKitchens).toHaveBeenCalled());
    result.current.printKot({ kot_no: "K3" });
    expect(printKotTicket.mock.calls.at(-1)![2]).toEqual({});
  });
});
