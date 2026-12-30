import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import KDSPage from "./KDSPage";
import * as kotService from "../../services/creations/kotMasterService";
import { useAuthStore } from "../../store/authStore";

const printKot = vi.fn();
vi.mock("../../hooks/useKotPrint", () => ({ useKotPrint: () => ({ printKot }) }));
vi.mock("../../services/creations/kotMasterService", () => ({
  getKitchenQueue: vi.fn(), getKdsSettings: vi.fn(), getKitchens: vi.fn(), setSoldOut: vi.fn(), setKotFlags: vi.fn(),
  getExpoQueue: vi.fn(), setKotServed: vi.fn(), reprintKot: vi.fn(), setKotHold: vi.fn(),
  updateKdsSettings: vi.fn(),
}));
const playNewOrder = vi.fn();
vi.mock("../../hooks/useUiClickSound", () => ({ useUiClickSound: () => ({ playNewOrder, playClick: vi.fn() }) }));

const service = kotService as unknown as Record<string, ReturnType<typeof vi.fn>>;
const at = (minutes: number) => new Date(Date.now() - minutes * 60000).toISOString();
const line = (id: number, name: string, over: object = {}) => ({
  id, product_id: id * 10, product_name: name, qty: 1, unit: "Nos", line_status: "pending", kitchen_id: 7, specification: null, ...over,
});
const kot = (id: number, over: object = {}) => ({
  id, kot_no: `KOT-${id}`, kot_date: at(3), table_name: null, order_type_name: null, order_mode: null, is_held: false,
  narration: null, items: [line(id, `Dish ${id}`)], ...over,
});
const dineIn = kot(1, { table_name: "T1", order_mode: "Dine In" });
const takeaway = kot(2, { order_mode: "Takeaway", order_meta_json: { token_number: "TA-1", priority: "rush", allergy: "Nuts" } });
const delivery = kot(3, { order_mode: "Delivery" });
const answer = (data: object[], over: object = {}) => ({ data: { version: String(Math.random()), data, refires: [], cancellations: [], sold_out: [], ...over } });
const show = () => render(<KDSPage />, { wrapper: MemoryRouter });
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const inMenu = (name: string) => {
  click("Menu");
  click(name);
};
const bar = () => within(screen.getByRole("navigation"));

describe("kitchen screen in service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    useAuthStore.setState({ role: "user", userId: 2, assignedKitchenId: 7 });
    service.getKdsSettings.mockResolvedValue({ data: { data: null } });
    service.getKitchenQueue.mockResolvedValue(answer([dineIn, takeaway, delivery]));
    for (const name of ["setSoldOut", "setKotFlags", "setKotServed", "setKotHold"]) service[name].mockResolvedValue({});
  });
  afterEach(cleanup);

  it("keeps the bar for the cook: with nothing to cook a kitchen login sees its kitchen, Recall and the menu", async () => {
    service.getKdsSettings.mockResolvedValue({ data: { data: { name: "Grill", caution_minutes: 5, critical_minutes: 10 } } });
    service.getKitchenQueue.mockResolvedValue(answer([]));
    show();
    expect(await screen.findByText(/Queue empty/)).toBeTruthy();
    expect(bar().getAllByRole("button").map((b) => b.getAttribute("aria-label") ?? b.textContent)).toEqual(["Recall", "Menu"]);
    expect(await bar().findByRole("option", { name: "Grill", selected: true })).toBeTruthy();
    // a list has its button only while there is something on it
    service.getKitchenQueue.mockResolvedValue(answer([dineIn, kot(8, { is_held: true })], { sold_out: [{ product_id: 1, product_name: "Dal", since: at(0) }] }));
    inMenu("Refresh");
    expect(await screen.findByText("KOT-8")).toBeTruthy();
    expect(bar().getAllByRole("button").map((b) => b.getAttribute("aria-label") ?? b.textContent)).toEqual([
      "All 2", "Pending 1", "Cooking 0", "Ready 0", "On hold 1", "Sold out (1)", "Recall", "Menu",
    ]);
  });

  it("filters by order type from the menu, says so in the bar, and tells table T1 from token TA-1", async () => {
    show();
    expect(await screen.findByText("Table T1")).toBeTruthy();
    click("Menu");
    expect(screen.queryByRole("button", { name: /^Online/ })).toBeNull();
    click("Takeaway 1");
    expect(screen.getByText("Token TA-1")).toBeTruthy();
    expect(screen.queryByText("KOT-1")).toBeNull();
    expect(screen.getByRole("button", { name: "All 1" })).toBeTruthy(); // the counters are those of the tickets one sees
    click("Takeaway only");
    expect(screen.getByText("KOT-1")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Takeaway only" })).toBeNull();
  });

  it("lists the held tickets under On hold, and shows all again when the last one goes on", async () => {
    service.getKitchenQueue.mockResolvedValue(answer([dineIn, kot(8, { is_held: true })]));
    show();
    fireEvent.click(await screen.findByRole("button", { name: "On hold 1" }));
    expect(screen.queryByText("KOT-1")).toBeNull();
    service.getKitchenQueue.mockResolvedValue(answer([dineIn, kot(8)]));
    click("Resume");
    await waitFor(() => expect(service.setKotHold).toHaveBeenCalledWith(8, false));
    expect(await screen.findByText("KOT-1")).toBeTruthy();
    expect(screen.getByRole("button", { name: "All 2", pressed: true })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^On hold/ })).toBeNull();
  });

  it("a ticket held later does not bring the On hold list back over the new orders", async () => {
    service.getKitchenQueue.mockResolvedValue(answer([dineIn, kot(8, { is_held: true })]));
    show();
    fireEvent.click(await screen.findByRole("button", { name: "On hold 1" }));
    service.getKitchenQueue.mockResolvedValue(answer([dineIn, kot(8)]));
    click("Resume");
    expect(await screen.findByText("KOT-1")).toBeTruthy();
    service.getKitchenQueue.mockResolvedValue(answer([dineIn, kot(8, { is_held: true }), kot(9)]));
    inMenu("Refresh");
    expect(await screen.findByRole("button", { name: "On hold 1", pressed: false })).toBeTruthy();
    expect(screen.getByRole("button", { name: "All 3", pressed: true })).toBeTruthy();
    for (const no of ["KOT-1", "KOT-8", "KOT-9"]) expect(screen.getByText(no)).toBeTruthy();
  });

  it("the owner reads and sets when a ticket is late for the kitchen on the screen", async () => {
    localStorage.setItem("kds:pickedKitchen", "3");
    useAuthStore.setState({ role: "admin", userId: 1, assignedKitchenId: null });
    service.getKitchens.mockResolvedValue({ data: { data: [{ id: 3, name: "Grill" }, { id: 4, name: "Bar" }] } });
    service.getKdsSettings.mockImplementation(async (id: number) => ({
      data: { data: id === 3 ? { name: "Grill", caution_minutes: 2, critical_minutes: 9 } : { name: "Bar", caution_minutes: 1, critical_minutes: 2 } },
    }));
    service.updateKdsSettings.mockResolvedValue({});
    show();
    const card = () => screen.getByRole("region", { name: "KOT-1" }); // 3 minutes old
    await screen.findByText("KOT-1");
    await waitFor(() => expect(card().className).toContain("border-amber-500"));
    fireEvent.change(screen.getByRole("combobox", { name: "Kitchen" }), { target: { value: "4" } });
    await screen.findByText("KOT-1");
    await waitFor(() => expect(card().className).toContain("border-red-500"));
    click("Menu");
    fireEvent.change(screen.getByRole("spinbutton", { name: "Amber" }), { target: { value: "10" } });
    fireEvent.change(screen.getByRole("spinbutton", { name: "Red" }), { target: { value: "20" } });
    click("Save");
    await waitFor(() => expect(service.updateKdsSettings).toHaveBeenCalledWith(10, 20, 4));
    await waitFor(() => expect(card().className).toContain("border-neutral-600"));
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull(); // saved: the menu closes
  });

  it("asks before it logs out, and the answer does not close the question", async () => {
    show();
    await screen.findByText("KOT-1");
    inMenu("Log out");
    const yes = within(screen.getByRole("dialog")).getByRole("button", { name: "Yes" });
    fireEvent.mouseDown(yes); // a tap outside of the menu closes the menu, and the question with it
    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("button", { name: "Refresh" })).toBeNull();
  });

  it("puts a rush ticket first with its rush and allergy badges, and can take the rush off", async () => {
    show();
    const numbers = (await screen.findAllByText(/^KOT-\d$/)).map((n) => n.textContent);
    expect(numbers).toEqual(["KOT-2", "KOT-1", "KOT-3"]);
    expect(screen.getByText("Allergy: Nuts")).toBeTruthy();
    click("More for KOT-2");
    click("No rush");
    await waitFor(() => expect(service.setKotFlags).toHaveBeenCalledWith(2, { priority: null }));
  });

  it("stays silent while muted, also after a reload", async () => {
    show();
    await screen.findByText("KOT-1");
    expect(screen.queryByRole("button", { name: "Turn sound on" })).toBeNull();
    inMenu("Sound On");
    service.getKitchenQueue.mockResolvedValue(answer([dineIn, kot(4)]));
    click("Refresh");
    expect(await screen.findByText("KOT-4")).toBeTruthy();
    expect(playNewOrder).not.toHaveBeenCalled();
    cleanup();
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Turn sound on" })); // in the bar: a silent kitchen is seen
    service.getKitchenQueue.mockResolvedValue(answer([dineIn, kot(4), kot(5)]));
    inMenu("Refresh");
    expect(await screen.findByText("KOT-5")).toBeTruthy();
    expect(playNewOrder).toHaveBeenCalledTimes(1);
  });

  it("prints a ticket again, marked as a reprint", async () => {
    service.reprintKot.mockResolvedValue({ data: { data: { direct_print_kitchen_ids: [] } } });
    show();
    fireEvent.click(await screen.findByRole("button", { name: "More for KOT-2" }));
    click("Print again");
    await waitFor(() => expect(printKot).toHaveBeenCalledWith(expect.objectContaining({
      kot_no: "KOT-2", table_no: "TA-1", mode_tag: "REPRINT - TOKEN TA-1", items: [expect.objectContaining({ product_name: "Dish 2" })],
    })));
  });

  it("prints it on the kitchen's own printer where the outlet has direct printing", async () => {
    service.reprintKot.mockResolvedValue({ data: { data: { direct_print_kitchen_ids: [7] } } });
    show();
    fireEvent.click(await screen.findByRole("button", { name: "More for KOT-2" }));
    click("Print again");
    await waitFor(() => expect(service.reprintKot).toHaveBeenCalledExactlyOnceWith(2, expect.any(String), null));
    await act(async () => {});
    expect(printKot).not.toHaveBeenCalled();
  });

  it("marks a dish sold out only after a yes, and brings it back from the list", async () => {
    show();
    fireEvent.click(await screen.findByRole("button", { name: "More for KOT-1" }));
    click("Mark Dish 1 sold out");
    expect(service.setSoldOut).not.toHaveBeenCalled();
    service.getKitchenQueue.mockResolvedValue(answer([dineIn], { sold_out: [{ product_id: 10, product_name: "Dish 1", since: at(0) }] }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Mark sold out" })).getByRole("button", { name: "Sold out" }));
    await waitFor(() => expect(service.setSoldOut).toHaveBeenCalledWith(10, true));
    fireEvent.click(await screen.findByRole("button", { name: "Sold out (1)" }));
    click("More for KOT-1");
    expect(screen.queryByRole("button", { name: "Mark Dish 1 sold out" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Back on menu" }));
    await waitFor(() => expect(service.setSoldOut).toHaveBeenCalledWith(10, false));
  });

  it("shows the pass: all stations of a table on one card, served only when everything is ready", async () => {
    const round = (id: number, station: string, line_status: string) => ({
      ...kot(id, { table_id: 5, table_name: "T5", order_mode: "Dine In", pos_order_id: 9 }), refires: [],
      items: [{ ...line(id, `Dish ${id}`), line_status, kitchen_name: station, requires_kitchen: true }],
    });
    service.getExpoQueue.mockResolvedValue({ data: { version: "a", data: [round(1, "Grill", "completed"), round(2, "Bar", "in_progress")] } });
    show();
    fireEvent.change(await screen.findByRole("combobox", { name: "Kitchen" }), { target: { value: "expo" } });
    const card = await screen.findByRole("region", { name: "Table T5" });
    for (const text of ["Grill", "Bar", "1 of 2 ready", "KOT-1, KOT-2"]) expect(within(card).getByText(text)).toBeTruthy();
    expect((within(card).getByRole("button", { name: "Served" }) as HTMLButtonElement).disabled).toBe(true);
    cleanup();
    service.getExpoQueue.mockResolvedValue({ data: { version: "b", data: [round(1, "Grill", "completed"), round(2, "Bar", "completed")] } });
    show(); // the screen remembers that it is the pass
    fireEvent.click(await screen.findByRole("button", { name: "Served" }));
    await waitFor(() => expect(service.setKotServed.mock.calls).toEqual([[1, true], [2, true]]));
  });
});
