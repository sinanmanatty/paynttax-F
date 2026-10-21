// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import TopNav from "./TopNav";

afterEach(cleanup);

const base = {
  search: "", onSearchChange: vi.fn(), onNewOrder: vi.fn(), onReprintKot: vi.fn(), onOpenItem: vi.fn(),
  showImages: true, onToggleShowImages: vi.fn(), activeOrders: [], onResumeOrder: vi.fn(),
  shiftStatus: "open" as const, onOpenShiftManager: vi.fn(),
};
const mount = (extra: Record<string, unknown>) =>
  render(<MemoryRouter><TopNav {...base} {...(extra as object)} /></MemoryRouter>);

describe("TopNav KOT search", () => {
  it("empty query shows no dropdown", () => {
    mount({ search: "", searchResults: [], onSelectSearchResult: vi.fn() });
    expect(screen.queryByTestId("kot-search-results")).toBeNull();
  });
  it("lists matches and opens the chosen KOT", () => {
    const pick = vi.fn();
    mount({ search: "k1", searchResults: [{ id: 7, kot_no: "KOT-17", detail: "T4 · Ravi" }], onSelectSearchResult: pick });
    fireEvent.click(screen.getByText("KOT-17"));
    expect(pick).toHaveBeenCalledWith(7);
  });
  it("says so when nothing matches", () => {
    mount({ search: "zzz", searchResults: [], onSelectSearchResult: vi.fn() });
    expect(screen.getByText("No matching open KOT today")).toBeTruthy();
  });
  it("placeholder no longer claims bill search", () => {
    mount({ search: "", searchResults: [], onSelectSearchResult: vi.fn() });
    expect(screen.queryByPlaceholderText("Search KOT / Bill")).toBeNull();
    expect(screen.getByPlaceholderText("Search open KOT (today)")).toBeTruthy();
  });
});
