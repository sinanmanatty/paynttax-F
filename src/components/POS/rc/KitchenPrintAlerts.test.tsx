import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import toast from "react-hot-toast";
import type { KitchenPrintState, SlipProblem } from "../../../utils/kitchenPrint";

const ring = vi.fn();
const retryPrintJob = vi.fn();
const closePrintJob = vi.fn();
const printHtmlDocument = vi.fn(async (..._a: unknown[]) => true);
vi.mock("../../../hooks/useUiClickSound", () => ({ useUiClickSound: () => ({ playNewOrder: ring }) }));
vi.mock("../../../services/creations/kotMasterService", () => ({
  retryPrintJob: (...a: unknown[]) => retryPrintJob(...a), closePrintJob: (...a: unknown[]) => closePrintJob(...a),
}));
vi.mock("../../../utils/printHtml", () => ({ printHtmlDocument: (...a: unknown[]) => printHtmlDocument(...a) }));
vi.mock("react-hot-toast", () => ({ default: { success: vi.fn(), error: vi.fn() } }));

import KitchenPrintAlerts from "./KitchenPrintAlerts";

const slip = (id: number, over: Partial<SlipProblem> = {}): SlipProblem => ({
  id, kot_id: id, kot_no: `KOT-${id}`, event_type: "new", kitchen_name: "Grill", table_name: "T4", token: null, copy_no: 1, total_copies: 1,
  status: "failed", error: "No printer mapped for station", created_at: "2026-12-28T08:00:00Z", ...over,
});
const state = (problems: SlipProblem[] = [], over: Partial<KitchenPrintState> = {}): KitchenPrintState => ({ live: true, online: true, problems, ...over });
const onChanged = vi.fn(async () => {});
const show = (s: KitchenPrintState | null, tillPaperMm?: number) => <KitchenPrintAlerts state={s} onChanged={onChanged} tillPaperMm={tillPaperMm} />;
const button = (name: string | RegExp) => screen.queryByRole("button", { name }) as HTMLButtonElement | null;

describe("KitchenPrintAlerts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    retryPrintJob.mockResolvedValue({});
    closePrintJob.mockResolvedValue({ data: { data: { picture: "UE5H" } } });
  });
  afterEach(cleanup);

  it("is silent while all is well, before the first answer, and at an outlet that is not live", () => {
    for (const s of [null, state(), state([], { live: false, online: false })]) {
      const { container, unmount } = render(show(s));
      expect(container.innerHTML).toBe("");
      unmount();
    }
    expect(ring).not.toHaveBeenCalled();
  });

  it("says loudly that the print agent is offline, once", () => {
    const { rerender } = render(show(state([], { online: false })));
    expect(screen.getByRole("alert").textContent).toMatch(/Print agent offline/);
    rerender(show(state([], { online: false })));
    expect(ring).toHaveBeenCalledTimes(1);
    rerender(show(state()));
    expect(screen.queryByRole("alert")).toBeNull();
    rerender(show(state([], { online: false })));
    expect(ring).toHaveBeenCalledTimes(2);
  });

  it("rings again for each new slip, not for the ones already known", () => {
    const { rerender } = render(show(state([slip(1)])));
    expect(screen.getByRole("alert").textContent).toMatch(/1 kitchen slip not printed/);
    rerender(show(state([slip(1)])));
    rerender(show(state([slip(2), slip(1)])));
    rerender(show(state([slip(2)])));
    expect(ring).toHaveBeenCalledTimes(2);
  });

  it("sends a slip again, and asks the floor what became of it", async () => {
    render(show(state([slip(7)])));
    fireEvent.click(button("Show")!);
    expect(screen.getByText("Grill · Table T4 · KOT-7")).toBeTruthy();
    expect(screen.getByText("No printer mapped for station")).toBeTruthy();
    fireEvent.click(button("Print again")!);
    await waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1));
    expect(retryPrintJob).toHaveBeenCalledExactlyOnceWith(7);
  });

  it("does not offer to send what is still waiting, or anything while direct printing is off", () => {
    const { rerender } = render(show(state([slip(7, { status: "queued", error: "The printer is out of paper" })])));
    fireEvent.click(button("Show")!);
    expect(screen.getByText("Waiting. The printer is out of paper")).toBeTruthy();
    expect(button("Print again")).toBeNull();
    rerender(show(state([slip(7)], { live: false })));
    expect(button("Print again")).toBeNull();
    expect(button("Kitchen told")).toBeTruthy();
  });

  it("prints the kitchen's own slip on the till's paper; a phone has no paper", async () => {
    const { rerender } = render(show(state([slip(7)])));
    fireEvent.click(button("Show")!);
    expect(button("Print here")).toBeNull();
    rerender(show(state([slip(7)]), 48));
    fireEvent.click(button("Print here")!);
    await waitFor(() => expect(printHtmlDocument).toHaveBeenCalledTimes(1));
    expect(closePrintJob).toHaveBeenCalledExactlyOnceWith(7, 58);
    expect(printHtmlDocument.mock.calls[0][0]).toContain("data:image/png;base64,UE5H");
    expect(printHtmlDocument.mock.calls[0][1]).toBe(48);
  });

  it("names the slip when the answer to Print here is lost: it may have left the list without paper", async () => {
    closePrintJob.mockRejectedValue(new Error("Network Error"));
    render(show(state([slip(7)]), 72));
    fireEvent.click(button("Show")!);
    fireEvent.click(button("Print here")!);
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/tell the kitchen: Grill · Table T4 · KOT-7/), expect.anything()));
    expect(printHtmlDocument).not.toHaveBeenCalled();
  });

  it("takes all off the list only after asking, and closes the window with the last one", async () => {
    const { rerender } = render(show(state([slip(2), slip(1)])));
    fireEvent.click(button("Show")!);
    fireEvent.click(button("Kitchen told about all 2")!);
    expect(closePrintJob).not.toHaveBeenCalled();
    fireEvent.click(button("Yes, all told")!);
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(closePrintJob.mock.calls).toEqual([[2], [1]]);
    rerender(show(state()));
    await act(async () => {});
    rerender(show(state([slip(3)])));
    expect(screen.queryByText("Kitchen slips not printed")).toBeNull(); // the next one rings, it does not pop up
  });
});
