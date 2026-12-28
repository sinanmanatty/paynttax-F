// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import toast from "react-hot-toast";

const reprintKot = vi.fn();
vi.mock("../services/creations/kotMasterService", () => ({ reprintKot: (...a: unknown[]) => reprintKot(...a) }));
vi.mock("react-hot-toast", () => ({ default: { success: vi.fn(), error: vi.fn() } }));

import { useKotReprint } from "./useKotReprint";

const slip = { kot_no: "KOT-0009", items: [{ product_name: "Tikka", kitchen_id: 1 }, { product_name: "Soda", kitchen_id: 2 }] };
const answer = (...ids: number[]) => ({ data: { data: { direct_print_kitchen_ids: ids } } });
const printKot = vi.fn();
const hook = (live?: boolean) => renderHook(() => useKotReprint(printKot, live)).result.current;
afterEach(() => vi.clearAllMocks());

describe("useKotReprint", () => {
  it("prints here only what the kitchen printers do not", async () => {
    reprintKot.mockResolvedValueOnce(answer(1));
    await hook()(9, slip);
    expect(reprintKot).toHaveBeenCalledWith(9, expect.any(String), undefined);
    expect(printKot).toHaveBeenCalledExactlyOnceWith({ ...slip, items: [slip.items[1]] });

    reprintKot.mockResolvedValueOnce(answer(1, 2));
    await hook()(9, slip, 1);
    expect(printKot).toHaveBeenCalledTimes(1);
    expect(toast.success).toHaveBeenLastCalledWith("Sent to the kitchen printer");
  });

  it("prints at once, without asking, where direct printing is off", async () => {
    await hook(false)(9, slip);
    expect(reprintKot).not.toHaveBeenCalled();
    expect(printKot).toHaveBeenCalledExactlyOnceWith(slip);
  });

  it("prints nothing when the answer is lost, and repeats the same reprint on the next press", async () => {
    const reprint = hook();
    reprintKot.mockRejectedValueOnce(new Error("Network Error")).mockResolvedValue(answer(1, 2));
    await reprint(9, slip);
    expect(printKot).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/press print again/));
    await reprint(9, slip);
    await reprint(9, slip);
    const [lost, repeated, next] = reprintKot.mock.calls.map((c) => c[1]);
    expect(repeated).toBe(lost);
    expect(next).not.toBe(lost);
  });

  it("shows the server's reason and prints nothing for a cancelled KOT or a KOT without kitchen dishes", async () => {
    reprintKot.mockRejectedValueOnce({ response: { status: 409, data: { detail: "KOT-0009 is cancelled" } } });
    await hook()(9, slip);
    expect(toast.error).toHaveBeenLastCalledWith("KOT-0009 is cancelled");
    await hook()(9, { ...slip, items: [] });
    expect(reprintKot).toHaveBeenCalledTimes(1);
    expect(printKot).not.toHaveBeenCalled();
  });
});
