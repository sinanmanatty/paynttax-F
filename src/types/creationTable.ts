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
};

export type Employee = {
  id: number;
  name: string;
  email: string;
  address: string;
  mobile: string;
};

export type Bank = {
  is_primary: any;
  is_default: any;
  id: number;
  name: string;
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

export type Category = {
  id: number;
  name: string;
  localName: string;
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
  sub_ledger?: boolean;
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

export type AccountGroup = {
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

export type Warehouse = {
  id: number;
  name: string;
  code: string;
  location: string;
};

export type Counter = {
  id: number;
  name: string;
  localName: string;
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