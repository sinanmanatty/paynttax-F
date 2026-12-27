
export type Customer = {
  id: number;
  ledger_name: string;
  ledger_code: string;
  ledger_local_name: string;
  account_group: string;
  maintain_billwise: boolean;
  is_vendor: boolean;
  opening_type: string;
  opening_balance: number;
  phone_number: string;
  pricelist: string;
  sub_ledger: boolean;
  address: string;
  local_address: string;
  trn: string;
  zipcode: string;
  phone: string;
  mobile: string;
  email: string;
  country: string;
  state: string;
  status: string;
  created_by?: string;
  created_by_role?: string;
  is_auto_created?: boolean;
  source_supplier_id?: number;
};

export type Supplier = {
  id: number;
  ledger_name: string;
  ledger_code: string;
  ledger_local_name?: string;
  account_group?: string;
  maintain_billwise?: boolean;
  is_customer?: boolean;
  opening_type?: "Credit" | "Debit";
  opening_balance?: number;
  phone_number?: string;
  pricelist?: string;
  sub_ledger?: boolean;
  address?: string;
  local_address?: string;
  trn?: string;
  zipcode?: string;
  phone?: string;
  mobile?: string;
  email?: string;
  country?: string;
  state?: string;
  status: "Active" | "Suspended";
  admin_id?: number;
  created_by_admin?: string;
  created_by?: string;
  created_by_role?: string;
  created_at?: string;
  is_auto_created?: boolean;
  source_customer_id?: number;
};

export type Employee = {
  id: number;
  name: string;
  email: string;
  address: string;
  mobile: string;
  status?: string;
};

export type Bank = {
  is_primary?: boolean;
  is_default?: boolean;
  id: number;
  name: string;
  local_name?: string | null;
  account_number?: string | null;
  account_name?: string | null;
  iban?: string | null;
  swift?: string | null;
  branch_name?: string | null;
  branch_address?: string | null;
  account: string;
  branch: string;
};

export type Unit = {
  id: number;
  name: string;
  short: string;
  parent?: string;
  conversion: string;
  category: "VOLUME" | "AREA" | "QUANTITY";
};

export type BarcodeSeries = {
  id: number;
  name: string;
  local_name?: string | null;
  prefix?: string | null;
  suffix?: string | null;
  number_of_digits: number;
  starting_number: number;
  current_number: number;
  is_active: boolean;
};

export type Category = {
  id: number;
  name: string;
  local_name?: string;
  parent_category?: string;
  localName?: string;
  parent?: string;
  image?: string;
  isOnline?: boolean;
};

export type Ledger = {
  id: number;
  ledger_name: string;
  ledger_code: string;
  ledger_local_name?: string;
  account_group?: string;
  maintain_billwise?: boolean;
  taxable?: boolean;
  sub_ledger?: boolean;
  list_in_payment_mode?: boolean;
  is_petty_cash_fund?: boolean;
  fund_branch_id?: number | null;
  opening_type?: "Credit" | "Debit";
  opening_balance?: number;
  is_customer?: boolean;
  is_supplier?: boolean;
  is_general?: boolean;
  customer_id?: number;
  supplier_id?: number;
  status: "Active" | "Suspended";
  admin_id?: number;
  created_by_admin?: string;
  created_by?: string;
  created_by_role?: string;
  created_at?: string;
};

export type TaxModel = {
  id: number;
  name: string;
  code?: string;
  description?: string;
  status: "Active" | "Inactive";
  admin_id?: number;
  created_by?: string;
  created_by_role?: string;
  created_at?: string;
  updated_at?: string;
};

export type Tax = {
  id: number;
  tax_model_id: number;
  tax_model_name?: string;
  tax_name: string;
  tax_code?: string;
  purchase_rate: number;
  sales_rate: number;
  calculation_type: "percentage" | "fixed";
  is_inclusive: boolean;
  country?: string;
  state?: string;
  purchase_ledger_id?: number;
  input_tax_ledger_id?: number;
  sales_ledger_id?: number;
  output_tax_ledger_id?: number;
  rcm_payable_ledger_id?: number | null;
  status: "Active" | "Inactive";
  admin_id?: number;
  created_by?: string;
  created_by_role?: string;
  created_at?: string;
  updated_at?: string;
  components?: TaxComponent[];
};

export type OfferCampaign = {
  id: number;
  admin_id?: number;
  name: string;
  promotion_type?: "PRICE_DISCOUNT" | "BUY_X_GET_Y" | "BILL_VALUE_DISCOUNT";
  description?: string;
  scope: "ALL_PRODUCTS" | "SELECTED_PRODUCTS";
  start_at: string;
  end_at: string;
  status: "Active" | "Inactive";
  default_discount_type: "PERCENTAGE" | "RATE";
  default_discount_value: number;
  default_max_qty_per_customer?: number | null;
  return_note_available?: boolean;
  created_by?: string;
  created_by_role?: string;
  created_at?: string;
  updated_at?: string;
};

// Resolved (live-computed) product row for a campaign's product table --
// shape matches backend's ResolvedCampaignProduct schema exactly
// (schemas/creations/offerSchema.py / repository/creations/offerRepository.py
// :: get_campaign_products). Not a raw OfferCampaignItem: normal_rate/
// offer_rate/offer_percent are always freshly computed from the product's
// current selling price, never cached.
export type OfferCampaignProduct = {
  product_id: number;
  product_name: string;
  normal_rate: number;
  offer_rate: number;
  offer_percent: number;
  max_qty_per_customer?: number | null;
  // Present only when this product has its own OfferCampaignItem override
  // row (is_override true). Null/undefined = this row is just showing the
  // campaign's default_discount_type/default_discount_value (ALL_PRODUCTS
  // scope only) -- there is nothing to edit/delete via the item endpoints.
  campaign_item_id?: number | null;
  is_override: boolean;
};

export type TaxComponent = {
  id: number;
  tax_id: number;
  component_name: string;
  component_code?: string;
  /** @deprecated mirrored from sales_rate/purchase_rate — use those instead */
  rate: number;
  /** @deprecated mirrored from output_ledger_id/input_ledger_id — use those instead */
  ledger_id: number;
  ledger_name?: string;
  purchase_rate?: number;
  sales_rate?: number;
  input_ledger_id?: number;
  output_ledger_id?: number;
  input_ledger_name?: string;
  output_ledger_name?: string;
  calculation_type: "percentage" | "fixed";
  priority: number;
  status: "Active" | "Inactive";
  soft_delete: boolean;
  admin_id?: number;
  created_by?: string;
  created_by_role?: string;
  created_at?: string;
  updated_at?: string;
};

export type AccountGroup = {
  is_system?: any;
  account_type: string;
  id: number;
  name: string;
  parent: string;
  primary: "Balance Sheet" | "Profit & Loss";
  isDefault?: boolean;
};

export interface Branch {
  id: number;
  name: string;
  code: string;
  type: string;
  description: string;
  address: string;
  city: string;
  state: string;
  country: string;
  zip: string;
  contact_person: string;
  phone: string;
  email: string;
  status: string;
  po_box: string;
  trn: string;
  logo: string;
}

export type Vehicle = {
  id: number;
  name: string;
  plate: string;
  type: string;
  driver: string;
  status: "ACTIVE" | "MAINTENANCE";
};

export type StockLocation = {
  id: number;
  name: string;
  code: string;
  local_name?: string;
  location: string;
  category?: string;
  vehicle_id?: number;
  additional_info?: string;
};

export type Counter = {
  id: number;
  name: string;
  code?: string | null;
  branch_id?: number | null;
  branch_name?: string | null;
  is_active?: boolean;
  local_name?: string | null;
  localName?: string;
  display_order?: number | null;
  /** Who has the counter open now (null when it is closed). */
  open_shift?: { shift_id: number; opened_at: string; opened_by: string } | null;
  createdDate: string;
};

export type Department = {
  id: number;
  name: string;
  code: string;
  description?: string;
  createdDate: string;
};

// types/creationTable.ts

export type User = {
  id: number;
  username: string;
  fullName: string;
  email: string;
  branch: string;
};

// ─── Opening stock entry ──────────────────────────────────────────────────────
export interface OpeningStockEntry {
  id: number;
  product_id: number;
  location_id: number;
  unit_id: number;
  quantity: number;
  purchase_cost: number;
  created_at: string;
}

// ─── Product ──────────────────────────────────────────────────────────────────
export interface Product {
  id: number;
  admin_id: number;
  item_type: string;
  category_id: number | null;
  category_name?: string | null;
  name: string;
  code: string | null;
  local_name: string | null;
  manufacturer_id: number | null;
  manufacturer_name?: string | null;
  unit_id: number | null;
  base_unit_id?: number | null;
  base_unit_name?: string | null;
  base_unit_status?: "configured" | "reconciliation_pending" | "unconfigured";
  barcode: string | null;
  barcode_source: string | null;
  is_non_inventory: boolean;

  sale_tax_id: number | null;
  purchase_tax_id: number | null;
  default_purchase_tax_id?: number | null;
  default_sales_tax_id?: number | null;
  default_purchase_tax_name?: string | null;
  default_purchase_tax_rate?: number | null;
  default_sales_tax_name?: string | null;
  default_sales_tax_rate?: number | null;
  purchase_cost: number;
  margin_percent: number;
  margin_amount: number;
  selling_price_exc_tax: number;
  selling_price_inc_tax: number;
  min_selling_rate: number;
  max_selling_rate: number;

  min_stock_qty: number;
  max_stock_qty: number;
  reorder_level: number;
  stock_unit_id: number | null;

  image_url: string | null;
  specifications?: string | null;
  created_at: string;
  updated_at: string;

  opening_stocks: OpeningStockEntry[];
}
