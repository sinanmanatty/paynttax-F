// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PriceLists, ReturnReceipts } from "./UomGovernancePage";

const mocks = vi.hoisted(() => ({ getReturnReceipts: vi.fn(), createReturnReceipt: vi.fn(),
  reverseReturnReceipt: vi.fn(), setCreditOnly: vi.fn(), getPriceLists: vi.fn(), getPriceListItems: vi.fn(),
  getPriceListPreview: vi.fn(), createPriceList: vi.fn(), updatePriceList: vi.fn(), deletePriceList: vi.fn(),
  savePriceListItem: vi.fn(), updatePriceListItem: vi.fn(), deletePriceListItem: vi.fn(),
  bulkSavePriceListItems: vi.fn(), assignCustomerPriceList: vi.fn(), assignSupplierPriceList: vi.fn(),
  getAllCustomers: vi.fn(), getAllSuppliers: vi.fn(), getAllBranches: vi.fn() }));
vi.mock("../../services/inventory/uomV3Service", () => ({
  getReturnReceipts: mocks.getReturnReceipts, createReturnReceipt: mocks.createReturnReceipt,
  reverseReturnReceipt: mocks.reverseReturnReceipt, setCreditOnly: mocks.setCreditOnly,
  createPriceList: mocks.createPriceList, deletePriceList: mocks.deletePriceList, getInventoryFeatures: vi.fn(),
  getPriceListItems: mocks.getPriceListItems, getPriceLists: mocks.getPriceLists,
  getPriceListPreview: mocks.getPriceListPreview,
  savePriceListItem: mocks.savePriceListItem, updatePriceListItem: mocks.updatePriceListItem,
  deletePriceListItem: mocks.deletePriceListItem, bulkSavePriceListItems: mocks.bulkSavePriceListItems,
  setInventoryFeature: vi.fn(), updatePriceList: mocks.updatePriceList,
  assignCustomerPriceList: mocks.assignCustomerPriceList, assignSupplierPriceList: mocks.assignSupplierPriceList,
}));
vi.mock("../../services/creations/productService", () => ({
  getProducts: vi.fn().mockResolvedValue({ data: { data: [
    { id: 4, name: "Tomato", code: "TOM1", category_name: "General", purchase_cost: 100, sale_tax_percent: 5, selling_price_exc_tax: 100 },
    { id: 9, name: "Basmati rice", code: "RIC9", category_name: "General", purchase_cost: 150, sale_tax_percent: 5, selling_price_exc_tax: 200 },
  ] } }) }));
vi.mock("../../services/creations/unitService", () => ({
  getUnits: vi.fn().mockResolvedValue({ success: true, data: [{ id: 12, name: "Kilogram", short_name: "Kg" },
    { id: 15, name: "Crate", short_name: "Crate" }] }) }));
vi.mock("../../services/creations/productUomService", () => ({
  getProductUnits: vi.fn().mockResolvedValue({ data: { base_unit_id: 12, data: [
    { unit_id: 15, is_active: true, sales_enabled: true }] } }) }));
vi.mock("../../services/creations/customerService", () => ({ getAllCustomers: mocks.getAllCustomers }));
vi.mock("../../services/creations/supplierService", () => ({ getAllSuppliers: mocks.getAllSuppliers }));
vi.mock("../../services/creations/branchService", () => ({ getAllBranches: mocks.getAllBranches }));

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
      { id: 7, product_id: 4, unit_id: 15, price: "900", valid_from: "2026-11-01", valid_to: null }] } });
    mocks.getAllCustomers.mockResolvedValue({ success: true, data: [{ id: 3, name: "Hotel Sea View", price_list_id: 1 }] });
    mocks.getAllSuppliers.mockResolvedValue({ success: true, data: [] });
    mocks.getAllBranches.mockResolvedValue({ success: true, data: [] });
    mocks.getPriceListPreview.mockResolvedValue({ data: { data: { price_list_id: 1, tax_inclusive: false,
      rule_type: "percent", rule_value: "-10", items: [{ product_id: 9, name: "Basmati rice", item_price_exc_tax: "100.00",
        item_price_inc_tax: "105.00", list_price_exc_tax: "90.00", list_price_inc_tax: "94.50", source: "rule" }] } } });
  };

  it("shows prices by product and unit name and the customers on the list", async () => {
    setup();
    render(<PriceLists />);
    fireEvent.click(await screen.findByRole("button", { name: "Wholesale" }));
    expect(await screen.findByText("Crate", { selector: "td" })).toBeTruthy();
    expect(await screen.findByText("Tomato", { selector: "td" })).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: /Customers/ }));
    expect(screen.getByText(/Customers on Wholesale: .*Hotel Sea View/, { selector: "p" })).toBeTruthy();
  });

  it("saves a percentage decrease as a negative rule value", async () => {
    setup();
    mocks.updatePriceList.mockResolvedValue({ data: { data: {} } });
    render(<PriceLists />);
    fireEvent.click(await screen.findByRole("tab", { name: "Rule, Scope & Preview" }));
    await screen.findByLabelText("Rate method");
    fireEvent.change(screen.getByLabelText("Rate method"), { target: { value: "percent" } });
    fireEvent.change(screen.getByLabelText("Increase or decrease"), { target: { value: "down" } });
    fireEvent.change(screen.getByLabelText("Adjustment"), { target: { value: "10" } });
    fireEvent.click(screen.getByRole("button", { name: "Save method" }));
    await waitFor(() => expect(mocks.updatePriceList).toHaveBeenCalledWith(1, { rule_type: "percent", rule_value: "-10" }));
  });

  it("refuses a percentage decrease of 100 or more", async () => {
    setup();
    render(<PriceLists />);
    fireEvent.click(await screen.findByRole("tab", { name: "Rule, Scope & Preview" }));
    await screen.findByLabelText("Rate method");
    fireEvent.change(screen.getByLabelText("Rate method"), { target: { value: "percent" } });
    fireEvent.change(screen.getByLabelText("Increase or decrease"), { target: { value: "down" } });
    fireEvent.change(screen.getByLabelText("Adjustment"), { target: { value: "100" } });
    fireEvent.click(screen.getByRole("button", { name: "Save method" }));
    expect(await screen.findByText("A percentage decrease must be below 100")).toBeTruthy();
    expect(mocks.updatePriceList).not.toHaveBeenCalled();
  });

  it("shows the rate preview and previews an unsaved rule", async () => {
    setup();
    render(<PriceLists />);
    fireEvent.click(await screen.findByRole("tab", { name: "Rule, Scope & Preview" }));
    const table = await screen.findByRole("table", { name: "Rate preview" });
    expect(table.textContent).toContain("Basmati rice");
    expect(table.textContent).toContain("90.00");
    expect(table.textContent).toContain("Rate method");
    fireEvent.change(screen.getByLabelText("Rate method"), { target: { value: "fixed" } });
    fireEvent.change(screen.getByLabelText("Adjustment"), { target: { value: "5" } });
    fireEvent.click(screen.getByRole("button", { name: "Preview before saving" }));
    await waitFor(() => expect(mocks.getPriceListPreview).toHaveBeenCalledWith(
      1, expect.objectContaining({ rule_type: "fixed", rule_value: "5" })));
  });

  it("moves a customer back to default prices", async () => {
    setup();
    mocks.assignCustomerPriceList.mockResolvedValue({ data: { data: {} } });
    render(<PriceLists />);
    fireEvent.click(await screen.findByRole("tab", { name: /Customers/ }));
    await screen.findByRole("option", { name: "Hotel Sea View" });
    fireEvent.change(screen.getByLabelText("Customer"), { target: { value: "3" } });
    expect(screen.getByLabelText("Customer price list").value).toBe("1");
    fireEvent.change(screen.getByLabelText("Customer price list"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Assign" }));
    await waitFor(() => expect(mocks.assignCustomerPriceList).toHaveBeenCalledWith(3, null));
    expect(await screen.findByText("Customer now uses the default prices")).toBeTruthy();
  });

  it("renames and deletes a price list when no customers are assigned", async () => {
    setup();
    mocks.getAllCustomers.mockResolvedValue({ success: true, data: [] });
    mocks.updatePriceList.mockResolvedValue({ data: { data: {} } });
    mocks.deletePriceList.mockResolvedValue({ data: { data: { deleted: true } } });
    render(<PriceLists />);
    fireEvent.click(await screen.findByRole("button", { name: "Rename" }));
    fireEvent.change(screen.getByLabelText("Rename price list"), { target: { value: "VIP" } });
    fireEvent.click(screen.getByRole("button", { name: "Save name" }));
    await waitFor(() => expect(mocks.updatePriceList).toHaveBeenCalledWith(1, { name: "VIP" }));

    fireEvent.click(screen.getByRole("button", { name: "Delete list" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm delete" }));
    await waitFor(() => expect(mocks.deletePriceList).toHaveBeenCalledWith(1));
  });

  it("edits and deletes a price list item row and filters products", async () => {
    setup();
    mocks.updatePriceListItem.mockResolvedValue({ data: { data: {} } });
    mocks.deletePriceListItem.mockResolvedValue({ data: { data: { deleted: true } } });
    render(<PriceLists />);
    await screen.findByText("Tomato", { selector: "td" });
    fireEvent.change(screen.getByLabelText("Search item to add"), { target: { value: "RIC9" } });
    expect(screen.queryByRole("option", { name: /Tomato/ })).toBeNull();
    expect(screen.getByRole("option", { name: /Basmati rice/ })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.change(screen.getByLabelText("Edit price"), { target: { value: "950" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(mocks.updatePriceListItem).toHaveBeenCalledWith(1, 7, expect.objectContaining({
      unit_id: 15, price: "950",
    })));

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await waitFor(() => expect(mocks.deletePriceListItem).toHaveBeenCalledWith(1, 7));
  });

  it("submits bulk price entries", async () => {
    setup();
    mocks.bulkSavePriceListItems.mockResolvedValue({ data: { data: [] } });
    render(<PriceLists />);
    fireEvent.click(await screen.findByRole("button", { name: "+ Bulk entry" }));
    fireEvent.change(screen.getByLabelText("Bulk price for Tomato"), { target: { value: "88" } });
    fireEvent.change(screen.getByLabelText("Bulk price for Basmati rice"), { target: { value: "180" } });
    fireEvent.click(screen.getByRole("button", { name: /Save bulk prices/ }));
    await waitFor(() => expect(mocks.bulkSavePriceListItems).toHaveBeenCalledWith(1, [
      { product_id: 4, unit_id: null, min_qty: "1", price: "88", valid_from: null, valid_to: null },
      { product_id: 9, unit_id: null, min_qty: "1", price: "180", valid_from: null, valid_to: null },
    ]));
  });

  it("paginates the rate preview when more items exist", async () => {
    setup();
    mocks.getPriceListPreview.mockResolvedValue({ data: { data: {
      price_list_id: 1, tax_inclusive: false, rule_type: "none", rule_value: "0",
      total: 3, offset: 0, limit: 1,
      items: [{ product_id: 4, name: "Tomato", item_price_exc_tax: "100.00", item_price_inc_tax: "105.00",
        list_price_exc_tax: "100.00", list_price_inc_tax: "105.00", source: "item" }],
    } } });
    render(<PriceLists />);
    fireEvent.click(await screen.findByRole("tab", { name: "Rule, Scope & Preview" }));
    expect(await screen.findByText("Showing 1–1 of 3")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(mocks.getPriceListPreview).toHaveBeenCalledWith(1, { search: undefined, offset: 1 }));
  });

  it("auto-calculates Margin %, Margin Amt, Rate Exc and Rate Inc in bulk entry", async () => {
    setup();
    mocks.bulkSavePriceListItems.mockResolvedValue({ data: { data: [] } });
    render(<PriceLists />);
    fireEvent.click(await screen.findByRole("button", { name: "+ Bulk entry" }));
    fireEvent.change(screen.getByLabelText("Bulk margin percent for Tomato"), { target: { value: "10" } });
    expect(screen.getByLabelText("Bulk margin amount for Tomato").value).toBe("10");
    expect(screen.getByLabelText("Bulk price for Tomato").value).toBe("110");
    expect(screen.getByLabelText("Bulk price inc for Tomato").value).toBe("115.5");
    fireEvent.change(screen.getByLabelText("Bulk min price for Tomato"), { target: { value: "95" } });
    fireEvent.change(screen.getByLabelText("Bulk max price for Tomato"), { target: { value: "130" } });
    fireEvent.click(screen.getByRole("button", { name: /Save bulk prices/ }));
    await waitFor(() => expect(mocks.bulkSavePriceListItems).toHaveBeenCalledWith(1, [
      { product_id: 4, unit_id: null, min_qty: "1", price: "110", min_price: "95", max_price: "130", valid_from: null, valid_to: null },
    ]));
  });
});
