// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Approvals, PriceLists, ReturnReceipts } from "./UomGovernancePage";

const mocks = vi.hoisted(() => ({ getReturnReceipts: vi.fn(), createReturnReceipt: vi.fn(),
  reverseReturnReceipt: vi.fn(), setCreditOnly: vi.fn(), getPriceLists: vi.fn(), getPriceListItems: vi.fn(),
  createPriceList: vi.fn(), updatePriceList: vi.fn(), savePriceListItem: vi.fn(), assignCustomerPriceList: vi.fn(),
  getAllCustomers: vi.fn(), getPriceApprovals: vi.fn(), decidePriceApproval: vi.fn() }));
vi.mock("../../services/inventory/uomV3Service", () => ({
  getReturnReceipts: mocks.getReturnReceipts, createReturnReceipt: mocks.createReturnReceipt,
  reverseReturnReceipt: mocks.reverseReturnReceipt, setCreditOnly: mocks.setCreditOnly,
  createPriceList: mocks.createPriceList, decidePriceApproval: mocks.decidePriceApproval, getInventoryFeatures: vi.fn(),
  getPriceApprovals: mocks.getPriceApprovals, getPriceListItems: mocks.getPriceListItems, getPriceLists: mocks.getPriceLists,
  savePriceListItem: mocks.savePriceListItem, setInventoryFeature: vi.fn(), updatePriceList: mocks.updatePriceList,
  assignCustomerPriceList: mocks.assignCustomerPriceList,
}));
vi.mock("../../services/creations/productService", () => ({
  getProducts: vi.fn().mockResolvedValue({ data: { data: [{ id: 4, name: "Tomato" }] } }) }));
vi.mock("../../services/creations/unitService", () => ({
  getUnits: vi.fn().mockResolvedValue({ success: true, data: [{ id: 12, name: "Kilogram", short_name: "Kg" },
    { id: 15, name: "Crate", short_name: "Crate" }] }) }));
vi.mock("../../services/creations/productUomService", () => ({
  getProductUnits: vi.fn().mockResolvedValue({ data: { base_unit_id: 12, data: [
    { unit_id: 15, is_active: true, sales_enabled: true }] } }) }));
vi.mock("../../services/creations/customerService", () => ({ getAllCustomers: mocks.getAllCustomers }));

vi.mock("../../services/creations/stockLocationService", () => ({
  getStockLocations: vi.fn().mockResolvedValue({ data: { data: [
    { id: 7, name: "Main store", is_sellable: true }, { id: 8, name: "Damaged bay", is_sellable: false }] } }),
}));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

const status = { sales_return_id: 5, receipt_mode: true, status: "posted", receipts: [], lines: [
  { sales_return_item_id: 9, product_name: "Tomato", returned_base_qty: "2", credit_only_qty: "0",
    received_base_qty: "0", outstanding_base_qty: "2" }] };

describe("Sales return receipts screen", () => {
  it("explains that a return restocked at posting takes no receipts", async () => {
    mocks.getReturnReceipts.mockResolvedValue({ data: { data: { ...status, receipt_mode: false } } });
    render(<ReturnReceipts />);
    fireEvent.change(screen.getByPlaceholderText("Sales return ID"), { target: { value: "5" } });
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    expect(await screen.findByText(/takes no receipts/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Record receipt" })).toBeNull();
  });

  it("submits one receipt with an idempotency key and shows server errors", async () => {
    mocks.getReturnReceipts.mockResolvedValue({ data: { data: status } });
    mocks.createReturnReceipt.mockRejectedValueOnce({ response: { data: { detail: "receipt exceeds the outstanding quantity" } } });
    render(<ReturnReceipts />);
    fireEvent.change(screen.getByPlaceholderText("Sales return ID"), { target: { value: "5" } });
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    fireEvent.change(await screen.findByLabelText("Received quantity"), { target: { value: "1.5" } });
    await screen.findByRole("option", { name: "Main store" });
    fireEvent.change(screen.getByLabelText("Location"), { target: { value: "7" } });
    fireEvent.click(screen.getByRole("button", { name: "Record receipt" }));
    expect(await screen.findByText(/exceeds the outstanding quantity/)).toBeTruthy();
    await waitFor(() => expect(mocks.createReturnReceipt).toHaveBeenCalledWith(5, expect.objectContaining({
      idempotency_key: expect.stringMatching(/^rcpt-/),
      lines: [{ sales_return_item_id: 9, condition: "GOOD", base_qty: "1.5", location_id: 7 }] })));
  });

  it("offers only non-sellable locations for damaged goods", async () => {
    mocks.getReturnReceipts.mockResolvedValue({ data: { data: status } });
    render(<ReturnReceipts />);
    fireEvent.change(screen.getByPlaceholderText("Sales return ID"), { target: { value: "5" } });
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    fireEvent.change(await screen.findByLabelText("Condition"), { target: { value: "DAMAGED" } });
    expect(await screen.findByRole("option", { name: "Damaged bay" })).toBeTruthy();
    expect(screen.queryByRole("option", { name: "Main store" })).toBeNull();
  });

  it("does not accept receipts on a return that is not posted", async () => {
    mocks.getReturnReceipts.mockResolvedValue({ data: { data: { ...status, status: "draft" } } });
    render(<ReturnReceipts initialReturnId="5" />);
    expect(await screen.findByText(/only on a posted return/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Record receipt" })).toBeNull();
  });
});

describe("Price lists screen", () => {
  const lists = [{ id: 1, name: "Wholesale", tax_inclusive: false, is_default: false, is_active: true }];
  const setup = () => {
    mocks.getPriceLists.mockResolvedValue({ data: { data: lists } });
    mocks.getPriceListItems.mockResolvedValue({ data: { data: [
      { id: 7, product_id: 4, unit_id: 15, price: "900", min_price: null, valid_from: "2026-11-01", valid_to: null }] } });
    mocks.getAllCustomers.mockResolvedValue({ success: true, data: [{ id: 3, name: "Hotel Sea View", price_list_id: 1 }] });
  };

  it("shows prices by product and unit name and the customers on the list", async () => {
    setup();
    render(<PriceLists />);
    fireEvent.click(await screen.findByRole("button", { name: "Wholesale" }));
    expect(await screen.findByText("Crate", { selector: "td" })).toBeTruthy();
    expect(await screen.findByText("Tomato", { selector: "td" })).toBeTruthy();
    expect(screen.getByText(/Customers on Wholesale: .*Hotel Sea View/, { selector: "p" })).toBeTruthy();
  });

  it("refuses a minimum above the price before calling the server", async () => {
    setup();
    render(<PriceLists />);
    fireEvent.click(await screen.findByRole("button", { name: "Wholesale" }));
    await screen.findByRole("option", { name: "Tomato" });
    fireEvent.change(screen.getByLabelText("Product"), { target: { value: "4" } });
    fireEvent.change(screen.getByLabelText("Price"), { target: { value: "50" } });
    fireEvent.change(screen.getByLabelText("Minimum price"), { target: { value: "60" } });
    fireEvent.click(screen.getByRole("button", { name: "Save price" }));
    expect(await screen.findByText("The minimum cannot be above the price")).toBeTruthy();
    expect(mocks.savePriceListItem).not.toHaveBeenCalled();
  });

  it("moves a customer back to default prices", async () => {
    setup();
    mocks.assignCustomerPriceList.mockResolvedValue({ data: { data: {} } });
    render(<PriceLists />);
    await screen.findByRole("option", { name: "Hotel Sea View" });
    fireEvent.change(screen.getByLabelText("Customer"), { target: { value: "3" } });
    expect(screen.getByLabelText("Customer price list").value).toBe("1");
    fireEvent.change(screen.getByLabelText("Customer price list"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Assign" }));
    await waitFor(() => expect(mocks.assignCustomerPriceList).toHaveBeenCalledWith(3, null));
    expect(await screen.findByText("Customer now uses the default prices")).toBeTruthy();
  });
});

// ─── UOM v3 S6: approver inbox (F1-F4) ────────────────────────────────────────
describe("Price approvals inbox", () => {
  const pending = { id: 41, status: "PENDING", product_id: 4, product_name: "Tomato", unit_id: 15,
    unit_name: "Crate", customer_id: 3, customer_name: "Hotel Sea View", batch_id: 6, batch_no: "B-77",
    document_ref: "key:pos-abc", requested_price: "45", min_price: "50", reason: "damaged lot",
    requested_by_name: "cashier1", created_at: "2026-11-18T10:15:00" };
  const decided = { ...pending, id: 42, status: "CONSUMED", decided_by_name: "manager", decision_reason: "ok",
    consumed_document_id: 900 };
  const forbidden = (detailText) => Object.assign(new Error("403"),
    { response: { status: 403, data: { detail: detailText } } });

  it("shows product, unit, batch, customer, document and prices of a pending request", async () => {
    mocks.getPriceApprovals.mockResolvedValue({ data: { data: [pending] } });
    render(<Approvals />);
    const row = await screen.findByTestId("approval-41");
    expect(mocks.getPriceApprovals).toHaveBeenCalledWith("PENDING");
    expect(row.textContent).toContain("Tomato");
    expect(row.textContent).toContain("Crate");
    expect(row.textContent).toContain("Batch B-77");
    expect(row.textContent).toContain("Hotel Sea View");
    expect(row.textContent).toContain("Billing document pos-abc");
    expect(row.textContent).toContain("Requested 45 (minimum 50)");
    expect(row.textContent).toContain("requested by cashier1");
  });

  it("sends the typed reason when approving and the default text when rejecting without one", async () => {
    mocks.getPriceApprovals.mockResolvedValue({ data: { data: [pending] } });
    mocks.decidePriceApproval.mockResolvedValue({ data: { data: {} } });
    render(<Approvals />);
    fireEvent.change(await screen.findByLabelText("Decision reason for request 41"),
      { target: { value: "regular guest" } });
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    await waitFor(() => expect(mocks.decidePriceApproval).toHaveBeenCalledWith(41, true, "regular guest"));
    await waitFor(() => expect(mocks.getPriceApprovals).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.getByRole("button", { name: "Reject" }).disabled).toBe(false));
    expect(screen.getByLabelText("Decision reason for request 41").value).toBe("");   // reason cleared after use
    fireEvent.click(screen.getByRole("button", { name: "Reject" }));
    await waitFor(() => expect(mocks.decidePriceApproval).toHaveBeenLastCalledWith(41, false, "Rejected"));
  });

  it("lists decided requests read-only with the decision and the invoice that used it", async () => {
    mocks.getPriceApprovals.mockImplementation((status) => Promise.resolve(
      { data: { data: status === "PENDING" ? [] : [decided] } }));
    render(<Approvals />);
    expect(await screen.findByText("No pending requests.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Decided" }));
    const row = await screen.findByTestId("approval-42");
    expect(mocks.getPriceApprovals).toHaveBeenLastCalledWith("APPROVED,REJECTED,CONSUMED");
    expect(row.textContent).toContain("CONSUMED by manager · ok · used by invoice #900");
    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
  });

  it("refresh reloads the current view", async () => {
    mocks.getPriceApprovals.mockResolvedValue({ data: { data: [] } });
    render(<Approvals />);
    await screen.findByText("No pending requests.");
    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
    await waitFor(() => expect(mocks.getPriceApprovals).toHaveBeenCalledTimes(2));
    expect(mocks.getPriceApprovals).toHaveBeenLastCalledWith("PENDING");
  });

  it("explains a 403 on the inbox instead of showing an empty list", async () => {
    mocks.getPriceApprovals.mockRejectedValue(forbidden("PRICE_OVERRIDE_APPROVE Permission Required"));
    render(<Approvals />);
    expect((await screen.findByRole("alert")).textContent).toContain("PRICE_OVERRIDE_APPROVE");
    expect(screen.queryByText("No pending requests.")).toBeNull();
  });

  it("shows the server's reason when a decision is refused", async () => {
    mocks.getPriceApprovals.mockResolvedValue({ data: { data: [pending] } });
    mocks.decidePriceApproval.mockRejectedValue(forbidden("A request cannot be approved by the person who made it"));
    render(<Approvals />);
    fireEvent.click(await screen.findByRole("button", { name: "Approve" }));
    expect((await screen.findByRole("alert")).textContent)
      .toBe("Not allowed: A request cannot be approved by the person who made it");
  });
});
