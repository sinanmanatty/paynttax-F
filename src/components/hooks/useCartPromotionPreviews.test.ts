// @vitest-environment jsdom
// A combo ticked in the Offers menu for ordinary lines: the tick must not outlive the parts it needs.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { useState } from "react";

const mocks = vi.hoisted(() => ({ previewCartPromotions: vi.fn(), toast: vi.fn() }));
vi.mock("../../services/billing/offerResolutionService", () => ({ previewCartPromotions: mocks.previewCartPromotions }));
vi.mock("react-hot-toast", () => ({ default: mocks.toast }));
import { useCartPromotionPreviews } from "./useCartPromotionPreviews";

const A = { product_id: 38, qty: 1 }, SOAP = { product_id: 15, qty: 1 }, MILK = { product_id: 7, qty: 1 };
const COMBO = 5, WASH = 6;
type Line = typeof A;
const PARTS: Record<number, { name: string; parts: Line[] }> = {
  [COMBO]: { name: "Test Combo Min", parts: [A, SOAP] }, [WASH]: { name: "Wash Combo", parts: [SOAP, MILK] } };
/** The server (preview_cart_promotions): a combo is listed while one of its parts is in the cart and is eligible with
 *  all of them. When the ticked combos cannot all be filled at once, none of them is selected. */
const answer = (lines: Line[], selected: number[]) => {
  const left = Object.fromEntries(lines.map((line) => [line.product_id, line.qty]));
  const has = (part: Line) => lines.some((line) => line.product_id === part.product_id && line.qty >= part.qty);
  const filled = [...selected].sort().every((id) => PARTS[id].parts.every((part) => (left[part.product_id] = (left[part.product_id] || 0) - part.qty) >= 0));
  return { data: { data: Object.entries(PARTS).filter(([, combo]) => combo.parts.some(has)).map(([id, combo]) => ({
    campaign_id: -Number(id), campaign_name: combo.name, promotion_type: "COMBO",
    eligible: combo.parts.every(has), selected: filled && selected.includes(Number(id)) })) } };
};
const wait = () => act(async () => { await vi.advanceTimersByTimeAsync(250); });

async function open(lines: Line[], ticked: number[], managed = true) {
  const { result, rerender } = renderHook(({ cart }: { cart: Line[] }) => {
    const [selected, setSelected] = useState(ticked);
    const previews = useCartPromotionPreviews(cart, null, "exclusive", [], selected, managed ? setSelected : undefined);
    return { selected, previews };
  }, { initialProps: { cart: lines } });
  await wait();
  return { ticks: () => result.current.selected, previews: () => result.current.previews,
    cart: async (cart: Line[]) => { rerender({ cart }); await wait(); await wait(); } };
}

beforeEach(() => {
  vi.useFakeTimers();
  mocks.previewCartPromotions.mockImplementation(async (lines, _c, _t, _d, selected) => answer(lines, selected));
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.clearAllMocks(); });

describe("a ticked combo", () => {
  it("stays ticked while the cart holds all of its parts", async () => {
    const sale = await open([A, SOAP], [COMBO]);
    await sale.cart([A, SOAP, MILK]);
    expect(sale.ticks()).toEqual([COMBO]);
    expect(mocks.toast).not.toHaveBeenCalled();
  });

  it("loses its tick when a part is removed, says so, and the next request goes without it", async () => {
    const sale = await open([A, SOAP], [COMBO]);
    await sale.cart([A]);
    expect(sale.ticks()).toEqual([]);
    expect(mocks.previewCartPromotions.mock.lastCall![4]).toEqual([]);
    expect(mocks.toast).toHaveBeenCalledExactlyOnceWith(
      "Test Combo Min is no longer complete, so its items are now at their normal price.", expect.anything());
    // The offer itself stays on the list.
    expect(sale.previews()).toMatchObject([{ campaign_name: "Test Combo Min", selected: false }]);
  });

  it("loses its tick without a message when none of its parts is left", async () => {
    const sale = await open([A, SOAP, { product_id: 21, qty: 1 }], [COMBO]);
    await sale.cart([{ product_id: 21, qty: 1 }]);
    expect(sale.ticks()).toEqual([]);
    expect(mocks.toast).not.toHaveBeenCalled();
  });

  it("stays ticked when the server could not be asked", async () => {
    const sale = await open([A, SOAP], [COMBO]);
    mocks.previewCartPromotions.mockRejectedValue(new Error("Network Error"));
    await sale.cart([A]);
    expect(sale.ticks()).toEqual([COMBO]);
  });

  it("gives way to one ticked before it when the cart cannot fill both", async () => {
    const sale = await open([A, { ...SOAP, qty: 2 }, MILK], [WASH, COMBO]);
    expect(sale.ticks()).toEqual([WASH, COMBO]);
    // Both need Soap, and one Soap is taken out.
    await sale.cart([A, SOAP, MILK]);
    expect(sale.ticks()).toEqual([WASH]);
    expect(mocks.toast).toHaveBeenCalledExactlyOnceWith(
      "The cart does not have enough items for Test Combo Min as well, so it is not applied.", expect.anything());
    expect(sale.previews().filter((offer) => offer.selected)).toMatchObject([{ campaign_name: "Wash Combo" }]);
  });

  it("is left alone on a page that does not hand over its ticks", async () => {
    const sale = await open([A, SOAP], [COMBO], false);
    await sale.cart([A]);
    expect(sale.ticks()).toEqual([COMBO]);
  });
});
