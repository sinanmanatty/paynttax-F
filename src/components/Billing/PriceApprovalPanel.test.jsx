// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import PriceApprovalPanel, { checkLines, lineState } from "./PriceApprovalPanel";

const mocks = vi.hoisted(() => ({ getInventoryFeatures: vi.fn(), checkMinimumPrices: vi.fn(),
  requestPriceApproval: vi.fn() }));
vi.mock("../../services/inventory/uomV3Service", () => mocks);

const on = { data: { data: [{ feature: "MIN_PRICE_ENFORCEMENT", effective: true }] } };
const items = [{ product_id: 4, sales_unit_id: 12, batch_id: 0, rate: 45, qty: 1, package_content_qty: "" }];
const line = (approvals = []) => ({ index: 0, product_id: 4, product_name: "Tomato", unit_id: 12, batch_id: null,
  rate: "45", min_price: "50", approvals });

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("price approval helpers", () => {
  it("sends unit, batch and content of each line", () => {
    expect(checkLines(items)).toEqual([{ product_id: 4, unit_id: 12, batch_id: null, rate: "45", content: null, qty: "1" }]);
  });
  it("only an approved request for the exact price counts", () => {
    expect(lineState(line([{ status: "APPROVED", matches_price: false }])).kind).toBe("stale");
    expect(lineState(line([{ status: "APPROVED", matches_price: true }])).kind).toBe("approved");
    expect(lineState(line([{ status: "REJECTED", matches_price: true }])).kind).toBe("rejected");
    expect(lineState(line([{ status: "PENDING", matches_price: true }])).kind).toBe("pending");
  });
});

describe("PriceApprovalPanel", () => {
  it("renders nothing while minimum-price enforcement is not effective", async () => {
    mocks.getInventoryFeatures.mockResolvedValue({ data: { data: [{ feature: "MIN_PRICE_ENFORCEMENT", effective: false }] } });
    const { container } = render(<PriceApprovalPanel getItems={() => items} documentKey="k1" />);
    await waitFor(() => expect(mocks.getInventoryFeatures).toHaveBeenCalled());
    expect(container.textContent).toBe("");
  });

  it("requires a reason and binds the request to the billing document", async () => {
    mocks.getInventoryFeatures.mockResolvedValue(on);
    mocks.checkMinimumPrices.mockResolvedValueOnce({ data: { data: { enabled: true, lines: [line()] } } })
      .mockResolvedValueOnce({ data: { data: { enabled: true, lines: [line([{ id: 9, status: "PENDING",
        matches_price: true, requested_by_name: "cashier1" }])] } } });
    mocks.requestPriceApproval.mockResolvedValue({ data: { data: { id: 9 } } });
    render(<PriceApprovalPanel getItems={() => items} customerId="3" documentKey="k1" />);
    fireEvent.click(await screen.findByRole("button", { name: "Check prices" }));
    fireEvent.click(await screen.findByRole("button", { name: "Request approval" }));
    expect(await screen.findByText("Enter a reason for Tomato")).toBeTruthy();
    expect(mocks.requestPriceApproval).not.toHaveBeenCalled();
    fireEvent.change(screen.getByPlaceholderText("Reason for the lower price"), { target: { value: "damaged pack" } });
    fireEvent.click(screen.getByRole("button", { name: "Request approval" }));
    expect(await screen.findByText(/Waiting for approval \(requested by cashier1\)/)).toBeTruthy();
    expect(mocks.requestPriceApproval).toHaveBeenCalledWith({ product_id: 4, unit_id: 12, batch_id: null,
      customer_id: 3, requested_price: "45", qty: "1", reason: "damaged pack", document_type: "INVOICE", document_key: "k1" });
    expect(mocks.checkMinimumPrices).toHaveBeenLastCalledWith({ lines: checkLines(items), customer_id: 3,
      document_key: "k1" });
  });

  it("billing: a line discount below the minimum asks for the NET price and shows the breakdown", async () => {
    mocks.getInventoryFeatures.mockResolvedValue(on);
    const discounted = [{ product_id: 4, sales_unit_id: 12, rate: 60, qty: 2, discount_pct: 25 }];
    mocks.checkMinimumPrices.mockResolvedValue({ data: { data: { enabled: true, lines: [{ ...line(), rate: "60",
      net_rate: "45.000000" }] } } });
    mocks.requestPriceApproval.mockResolvedValue({ data: { data: { id: 5 } } });
    render(<PriceApprovalPanel getItems={() => discounted} getHeaderDiscount={() => 0} customerId="3"
      documentKey="k1" />);
    fireEvent.click(await screen.findByRole("button", { name: "Check prices" }));
    expect(await screen.findByText("Net unit price:")).toBeTruthy();
    expect(mocks.checkMinimumPrices).toHaveBeenCalledWith({ lines: [{ product_id: 4, unit_id: 12, batch_id: null,
      rate: "60", content: null, qty: "2", discount_pct: "25" }], customer_id: 3, document_key: "k1" });
    const item = screen.getByRole("listitem");
    expect(item.textContent).toContain("Qty: 2");
    expect(item.textContent).toContain("Rate: 60.00");
    expect(item.textContent).toContain("Discount: 25%");
    expect(item.textContent).toContain("Net unit price: 45.00");
    expect(item.textContent).toContain("Minimum: 50.00");
    expect(item.textContent).toContain("Approval needed for: 45.00 (net of discounts)");
    fireEvent.change(screen.getByPlaceholderText("Reason for the lower price"), { target: { value: "bulk" } });
    fireEvent.click(screen.getByRole("button", { name: "Request approval" }));
    await waitFor(() => expect(mocks.requestPriceApproval).toHaveBeenCalled());
    expect(mocks.requestPriceApproval.mock.calls[0][0]).toMatchObject({ requested_price: "45.000000",
      document_key: "k1", product_id: 4, unit_id: 12 });
  });

  it("billing: the invoice discount share is sent per line and counted in the net price", async () => {
    mocks.getInventoryFeatures.mockResolvedValue(on);
    mocks.checkMinimumPrices.mockResolvedValue({ data: { data: { enabled: true, lines: [{ ...line(), rate: "55",
      net_rate: "45.000000" }] } } });
    render(<PriceApprovalPanel getItems={() => [{ product_id: 4, sales_unit_id: 12, rate: 55, qty: 1 }]}
      getHeaderDiscount={() => 10} documentKey="k1" invoiceId={77} />);
    fireEvent.click(await screen.findByRole("button", { name: "Check prices" }));
    expect(await screen.findByText("Net unit price:")).toBeTruthy();
    expect(mocks.checkMinimumPrices.mock.calls[0][0]).toEqual({ lines: [{ product_id: 4, unit_id: 12, batch_id: null,
      rate: "55", content: null, qty: "1", header_discount_amt: "10.0000" }], customer_id: null, invoice_id: 77 });
    expect(screen.getByRole("listitem").textContent).toContain("Discount: 10.00 invoice");
  });

  it("a discounted price that stays at or above the minimum needs nothing", async () => {
    mocks.getInventoryFeatures.mockResolvedValue(on);
    mocks.checkMinimumPrices.mockResolvedValue({ data: { data: { enabled: true, lines: [] } } });
    render(<PriceApprovalPanel getItems={() => [{ product_id: 4, rate: 60, qty: 1, discount_pct: 10 }]}
      documentKey="k1" />);
    fireEvent.click(await screen.findByRole("button", { name: "Check prices" }));
    expect(await screen.findByText("No line is below its minimum price.")).toBeTruthy();
    expect(mocks.checkMinimumPrices.mock.calls[0][0].lines[0]).toMatchObject({ qty: "1", discount_pct: "10" });
  });

  it("an undiscounted line still requests its rate (no net_rate difference)", async () => {
    mocks.getInventoryFeatures.mockResolvedValue(on);
    mocks.checkMinimumPrices.mockResolvedValue({ data: { data: { enabled: true, lines: [{ ...line(),
      net_rate: "45" }] } } });
    mocks.requestPriceApproval.mockResolvedValue({ data: { data: { id: 6 } } });
    render(<PriceApprovalPanel getItems={() => items} documentKey="k1" />);
    fireEvent.click(await screen.findByRole("button", { name: "Check prices" }));
    expect((await screen.findByRole("listitem")).textContent).not.toContain("net of discounts");
    fireEvent.change(screen.getByPlaceholderText("Reason for the lower price"), { target: { value: "old stock" } });
    fireEvent.click(screen.getByRole("button", { name: "Request approval" }));
    await waitFor(() => expect(mocks.requestPriceApproval).toHaveBeenCalled());
    expect(mocks.requestPriceApproval.mock.calls[0][0].requested_price).toBe("45");
  });

  it("POS: binds to the reserved checkout key and spreads the bill discount over the whole cart", async () => {
    mocks.getInventoryFeatures.mockResolvedValue(on);
    mocks.checkMinimumPrices.mockResolvedValue({ data: { data: { enabled: true, lines: [] } } });
    const reserveKey = vi.fn(() => "pos-key");
    const cart = [{ product_id: 4, rate: 10, qty: 1 }, { product_id: 7, rate: 10, qty: 1, min_check: false },
                  { product_id: 9, rate: 10, qty: 1 }];
    render(<PriceApprovalPanel getItems={() => cart} getHeaderDiscount={() => 10} getDocumentKey={reserveKey} />);
    fireEvent.click(await screen.findByRole("button", { name: "Check prices" }));
    await screen.findByText("No line is below its minimum price.");
    const sent = mocks.checkMinimumPrices.mock.calls[0][0];
    expect(sent.document_key).toBe("pos-key");
    expect(sent.lines.map((l) => [l.product_id, l.header_discount_amt])).toEqual([[4, "3.3333"], [9, "3.3334"]]);
  });

  it("an invoice discount larger than the lines is reported and nothing is sent", async () => {
    mocks.getInventoryFeatures.mockResolvedValue(on);
    render(<PriceApprovalPanel getItems={() => [{ product_id: 4, rate: 5, qty: 1 }]} getHeaderDiscount={() => 6}
      documentKey="k1" />);
    fireEvent.click(await screen.findByRole("button", { name: "Check prices" }));
    expect(await screen.findByText("Invoice discount cannot exceed the invoice value")).toBeTruthy();
    expect(mocks.checkMinimumPrices).not.toHaveBeenCalled();
  });

  it("feature off: no request is built, no key is reserved, nothing renders", async () => {
    mocks.getInventoryFeatures.mockResolvedValue({ data: { data: [{ feature: "MIN_PRICE_ENFORCEMENT", effective: false }] } });
    const reserveKey = vi.fn();
    const getItems = vi.fn(() => items);
    const { container } = render(<PriceApprovalPanel getItems={getItems} getHeaderDiscount={() => 5}
      getDocumentKey={reserveKey} />);
    await waitFor(() => expect(mocks.getInventoryFeatures).toHaveBeenCalled());
    expect(container.textContent).toBe("");
    expect(reserveKey).not.toHaveBeenCalled();
    expect(getItems).not.toHaveBeenCalled();
    expect(mocks.checkMinimumPrices).not.toHaveBeenCalled();
  });

  it("uses the draft invoice id instead of the key when editing a draft, and shows rejections", async () => {
    mocks.getInventoryFeatures.mockResolvedValue(on);
    mocks.checkMinimumPrices.mockResolvedValue({ data: { data: { enabled: true, lines: [line([{ id: 2,
      status: "REJECTED", matches_price: true, decided_by_name: "manager", decision_reason: "too low" }])] } } });
    render(<PriceApprovalPanel getItems={() => items} documentKey="k1" invoiceId={77} />);
    fireEvent.click(await screen.findByRole("button", { name: "Check prices" }));
    expect(await screen.findByText(/Rejected by manager: too low/)).toBeTruthy();
    expect(mocks.checkMinimumPrices).toHaveBeenCalledWith({ lines: checkLines(items), customer_id: null, invoice_id: 77 });
  });
});

describe("approval states from the server", () => {
  const withState = (status, state) => line([{ status, state, matches_price: state !== "price_changed", approved_qty: "2" }]);
  it("maps quantity, day and price changes", () => {
    expect(lineState(withState("APPROVED", "usable")).kind).toBe("approved");
    expect(lineState(withState("APPROVED", "expired")).kind).toBe("expired");
    expect(lineState(withState("APPROVED", "qty_changed")).kind).toBe("qty_changed");
    expect(lineState(withState("APPROVED", "price_changed")).kind).toBe("stale");
    expect(lineState(withState("PENDING", "price_changed")).kind).toBe("none");
    expect(lineState(withState("CONSUMED", "consumed")).kind).toBe("none");
  });

  it("a tax-included bill sends its tax mode and rate, and an expired approval can be asked again", async () => {
    mocks.getInventoryFeatures.mockResolvedValue(on);
    mocks.checkMinimumPrices.mockResolvedValue({ data: { data: { enabled: true,
      lines: [{ ...withState("APPROVED", "expired"), net_rate: "40" }] } } });
    mocks.requestPriceApproval.mockResolvedValue({ data: { data: { id: 10 } } });
    const taxed = [{ product_id: 4, sales_unit_id: 12, rate: 44.8, qty: 2, tax_pct: 12 }];
    render(<PriceApprovalPanel getItems={() => taxed} documentKey="k2" taxMode="inclusive" />);
    fireEvent.click(await screen.findByRole("button", { name: "Check prices" }));
    expect(await screen.findByText(/earlier day and has expired/)).toBeTruthy();
    expect(mocks.checkMinimumPrices).toHaveBeenCalledWith(expect.objectContaining({ tax_mode: "inclusive",
      lines: [expect.objectContaining({ tax_pct: "12" })] }));
    fireEvent.change(screen.getByPlaceholderText("Reason for the lower price"), { target: { value: "again" } });
    fireEvent.click(screen.getByRole("button", { name: "Request approval" }));
    await waitFor(() => expect(mocks.requestPriceApproval).toHaveBeenCalledWith(expect.objectContaining(
      { qty: "2", tax_pct: "12", requested_price: "40" })));
  });
});

describe("a held POS sale", () => {
  const props = { getItems: () => items, getDocumentKey: () => "held-key", openSignal: 0 };
  const answer = (approvals) => ({ data: { data: { enabled: true, lines: [line(approvals)] } } });

  it("opens by itself when it has a request, and a rejected one can be cancelled", async () => {
    mocks.getInventoryFeatures.mockResolvedValue(on);
    mocks.checkMinimumPrices.mockResolvedValue(answer([{ id: 9, status: "REJECTED", matches_price: true }]));
    const onCancelBill = vi.fn();
    render(<PriceApprovalPanel {...props} held onCancelBill={onCancelBill} />);
    fireEvent.click(await screen.findByRole("button", { name: "Cancel bill" }, { timeout: 2000 }));
    expect(onCancelBill).toHaveBeenCalled();
    expect(mocks.checkMinimumPrices).toHaveBeenCalledWith({ lines: checkLines(items), customer_id: null,
      document_key: "held-key" });
  });

  it("stays hidden until a save is refused, then reports how many lines are still to be asked", async () => {
    mocks.getInventoryFeatures.mockResolvedValue(on);
    mocks.checkMinimumPrices.mockResolvedValueOnce(answer([]))
      .mockResolvedValueOnce(answer([{ id: 9, status: "PENDING", matches_price: true }]));
    mocks.requestPriceApproval.mockResolvedValue({ data: { data: { id: 9 } } });
    const onRequested = vi.fn();
    const view = render(<PriceApprovalPanel {...props} onRequested={onRequested} />);
    await waitFor(() => expect(mocks.getInventoryFeatures).toHaveBeenCalled());
    expect(view.container.textContent).toBe("");
    expect(mocks.checkMinimumPrices).not.toHaveBeenCalled();
    view.rerender(<PriceApprovalPanel {...props} openSignal={1} onRequested={onRequested} />);
    fireEvent.change(await screen.findByPlaceholderText("Reason for the lower price"), { target: { value: "damaged" } });
    fireEvent.click(screen.getByRole("button", { name: "Request approval" }));
    await waitFor(() => expect(onRequested).toHaveBeenCalledWith(0));
  });
});

describe("a new bill starts clean", () => {
  it("drops the previous result when the billing document changes", async () => {
    mocks.getInventoryFeatures.mockResolvedValue(on);
    mocks.checkMinimumPrices.mockResolvedValue({ data: { data: { enabled: true, lines: [line()] } } });
    const view = render(<PriceApprovalPanel getItems={() => items} documentKey="first" />);
    fireEvent.click(await screen.findByRole("button", { name: "Check prices" }));
    expect(await screen.findByText(/Line 1: Tomato/)).toBeTruthy();
    view.rerender(<PriceApprovalPanel getItems={() => items} documentKey="second" />);
    await waitFor(() => expect(screen.queryByText(/Line 1: Tomato/)).toBeNull());
    expect(screen.getByRole("button", { name: "Check prices" })).toBeTruthy();
  });
});
