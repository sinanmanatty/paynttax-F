import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { usePosHolds } from "./usePosHolds";
import { POS_HOLDS_STORAGE_KEY } from "./posHelpers";

const hold = (id: string) => ({ id, invoiceNo: 1, customerName: "Cash Sale", description: id, heldAt: "x", total: 10, cart: [] }) as any;

beforeEach(() => window.localStorage.clear());

describe("usePosHolds", () => {
  it("starts empty when nothing is stored", () => {
    const { result } = renderHook(() => usePosHolds());
    expect(result.current.heldInvoices).toEqual([]);
  });

  it("loads stored holds", () => {
    window.localStorage.setItem(POS_HOLDS_STORAGE_KEY, JSON.stringify([hold("a")]));
    const { result } = renderHook(() => usePosHolds());
    expect(result.current.heldInvoices.map((h) => h.id)).toEqual(["a"]);
  });

  it("starts empty when the stored value is broken", () => {
    window.localStorage.setItem(POS_HOLDS_STORAGE_KEY, "{not json");
    const { result } = renderHook(() => usePosHolds());
    expect(result.current.heldInvoices).toEqual([]);
  });

  it("adds a hold at the front and saves it", () => {
    window.localStorage.setItem(POS_HOLDS_STORAGE_KEY, JSON.stringify([hold("a")]));
    const { result } = renderHook(() => usePosHolds());
    let ok = false;
    act(() => { ok = result.current.addHold(hold("b")); });
    expect(ok).toBe(true);
    expect(result.current.heldInvoices.map((h) => h.id)).toEqual(["b", "a"]);
    expect(JSON.parse(window.localStorage.getItem(POS_HOLDS_STORAGE_KEY)!).map((h: any) => h.id)).toEqual(["b", "a"]);
  });

  it("replaces the hold with the same id instead of adding it twice", () => {
    window.localStorage.setItem(POS_HOLDS_STORAGE_KEY, JSON.stringify([hold("a"), hold("b")]));
    const { result } = renderHook(() => usePosHolds());
    act(() => { result.current.addHold({ ...hold("b"), total: 20 }); });
    expect(result.current.heldInvoices.map((h) => [h.id, h.total])).toEqual([["a", 10], ["b", 20]]);
  });

  it("removes a hold by id and saves", () => {
    window.localStorage.setItem(POS_HOLDS_STORAGE_KEY, JSON.stringify([hold("a"), hold("b")]));
    const { result } = renderHook(() => usePosHolds());
    act(() => { result.current.removeHold("a"); });
    expect(result.current.heldInvoices.map((h) => h.id)).toEqual(["b"]);
    expect(JSON.parse(window.localStorage.getItem(POS_HOLDS_STORAGE_KEY)!).map((h: any) => h.id)).toEqual(["b"]);
  });

  it("reports failure and keeps state when storage throws", () => {
    const { result } = renderHook(() => usePosHolds());
    const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("full"); });
    let ok = true;
    act(() => { ok = result.current.addHold(hold("a")); });
    spy.mockRestore();
    expect(ok).toBe(false);
    expect(result.current.heldInvoices).toEqual([]);
  });
});
