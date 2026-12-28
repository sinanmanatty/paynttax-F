import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as kotService from "../services/creations/kotMasterService";
import * as posSettings from "../services/creations/posSettingsService";
import { useRefire } from "./useRefire";

vi.mock("../services/creations/kotMasterService", () => ({ getKotById: vi.fn(), refireKotItem: vi.fn(), undoKotRefire: vi.fn() }));
vi.mock("../services/creations/posSettingsService", () => ({ getPosSettings: vi.fn() }));
vi.mock("react-hot-toast", () => ({ default: { success: vi.fn(), error: vi.fn() } }));

const kot = {
  id: 3, kot_no: "KOT-0003", table_name: "T4",
  items: [{ id: 11, product_name: "Tikka", qty: 2, unit: "Nos", kitchen_id: 7, requires_kitchen: true }],
};
const saved = {
  id: 1, refire_no: "RF-0001", kot_id: 3, item_id: 11, product_name: "Tikka", qty: 1, unit: "Nos", specification: "No onion",
  kitchen_id: 7, reason_code: "burnt", reason: "Burnt", note: null, status: "pending", completed_at: null,
};
const printRefire = vi.fn();
const onDone = vi.fn();
const refireItem = kotService.refireKotItem as ReturnType<typeof vi.fn>;
const mode = (kitchen_mode: string) =>
  (posSettings.getPosSettings as ReturnType<typeof vi.fn>).mockResolvedValue({ data: { data: { kitchen_mode } } });

function Screen() {
  const { dialog, openRefireById, undoRefire } = useRefire(printRefire, onDone);
  return (
    <>
      <button onClick={() => void openRefireById(3, 11)}>open</button>
      <button onClick={() => void undoRefire(kot, saved as never, "Dish was fine")}>undo</button>
      {dialog}
    </>
  );
}

const open = async () => {
  render(<Screen />);
  fireEvent.click(screen.getByText("open"));
  return screen.findByRole("button", { name: "Refire" });
};

describe("useRefire", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    (kotService.getKotById as ReturnType<typeof vi.fn>).mockResolvedValue({ data: { data: kot } });
    refireItem.mockResolvedValue({ data: { created: true, data: saved } });
    mode("screen");
  });
  afterEach(cleanup);

  it("needs a reason, then sends quantity, reason, note and a key once for a double tap", async () => {
    const button = (await open()) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fireEvent.click(screen.getByRole("radio", { name: "Burnt" }));
    fireEvent.click(screen.getByRole("button", { name: "More" }));
    fireEvent.click(screen.getByRole("button", { name: "More" })); // only 2 were ordered
    fireEvent.change(screen.getByPlaceholderText(/less spicy/i), { target: { value: " well done " } });
    act(() => {
      button.click();
      button.click();
    });
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(refireItem).toHaveBeenCalledTimes(1);
    expect(refireItem.mock.calls[0].slice(0, 3)).toEqual([3, 11, {
      qty: 2, reason_code: "burnt", note: "well done", idempotency_key: expect.any(String),
    }]);
    expect(screen.queryByRole("button", { name: "Refire" })).toBeNull();
    expect(printRefire).not.toHaveBeenCalled(); // the kitchen has a screen
  });

  it("prints the slip where the kitchen has only a printer", async () => {
    mode("printer");
    const button = await open();
    fireEvent.click(screen.getByRole("radio", { name: "Dropped" }));
    fireEvent.click(button);
    await waitFor(() => expect(printRefire).toHaveBeenCalledTimes(1));
    expect(printRefire).toHaveBeenCalledWith(
      expect.objectContaining({ kot_no: "KOT-0003" }),
      { product_name: "Tikka", qty: 1, unit: "Nos", specification: "No onion", kitchen_id: 7 },
      expect.objectContaining({ refire_no: "RF-0001" }), undefined);
  });

  it("keeps the dialog open after a lost answer; pressing again repeats the same request", async () => {
    refireItem.mockRejectedValueOnce(new Error("Network Error"));
    const button = await open();
    fireEvent.click(screen.getByRole("radio", { name: "Quality issue" }));
    fireEvent.click(button);
    expect((await screen.findByRole("alert")).textContent).toMatch(/not be done twice/);
    fireEvent.click(screen.getByRole("button", { name: "Refire" }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    const [first, second] = refireItem.mock.calls.map((c) => c[2].idempotency_key);
    expect(second).toBe(first);
  });

  it("shows the server's refusal", async () => {
    refireItem.mockRejectedValue(Object.assign(new Error("409"), { response: { status: 409, data: { detail: "KOT KOT-0003 is cancelled" } } }));
    const button = await open();
    fireEvent.click(screen.getByRole("radio", { name: "Wrong item" }));
    fireEvent.click(button);
    expect((await screen.findByRole("alert")).textContent).toBe("KOT KOT-0003 is cancelled");
    expect(printRefire).not.toHaveBeenCalled();
  });

  it("undoing prints a stop slip for a printer kitchen", async () => {
    mode("printer");
    (kotService.undoKotRefire as ReturnType<typeof vi.fn>).mockResolvedValue({});
    render(<Screen />);
    fireEvent.click(screen.getByText("undo"));
    await waitFor(() => expect(printRefire).toHaveBeenCalledTimes(1));
    expect(kotService.undoKotRefire).toHaveBeenCalledWith(3, 1, "Dish was fine", true); // "I print it here"
    expect(printRefire.mock.calls[0][3]).toBe("Dish was fine");
  });

  it("prints nothing here when the outlet's print PC has the station, neither the refire nor its undo", async () => {
    mode("printer");
    refireItem.mockResolvedValue({ data: { created: true, data: { ...saved, direct_print_kitchen_ids: [7] } } });
    (kotService.undoKotRefire as ReturnType<typeof vi.fn>).mockResolvedValue({ data: { data: { ...saved, direct_print_kitchen_ids: [7] } } });
    const button = await open();
    fireEvent.click(screen.getByRole("radio", { name: "Dropped" }));
    fireEvent.click(button);
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(refireItem.mock.calls[0][4]).toBe(true);
    fireEvent.click(screen.getByText("undo"));
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(2));
    await act(async () => {});
    expect(printRefire).not.toHaveBeenCalled();
    expect(posSettings.getPosSettings).not.toHaveBeenCalled();
  });
});
