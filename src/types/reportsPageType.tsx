export type PurchaseDetail = {
  siNo: string;
  item: string;
  qty: string;
  freeQty: string;
  rateInc: string;
  rateExc: string;
  gross: string;
  discount: string;
  net: string;
  tax: string;
  taxAmount: string;
  netAmount: string;
};

export type PurchaseReportRow = {
  id: number;
  purchaseNo: string;
  date: string;
  createdTime?: string;
  invoice: string;
  invoiceDate: string;
  vendor: string;
  payMode: string;
  netValue: string;
  taxAmount: string;
  netAmount: string;

  info?: { label: string; value: string }[];

  details?: {
    rows: PurchaseDetail[];
    summary?: {
      totalQty: string;
      totalFree: string;
      totalTax: string;
      grandTotal: string;
    };
  };
};

export interface PurchaseReturnReportRow {
  id: number;
  purchaseReturnNo: string;
  purchaseReturnDate: string;
  createdTime?: string;
  invoiceNo: string;
  invoiceDate: string;
  supplierName: string;
  stockLocation?: string;
  payMode: string;
  netValue: number;
  taxAmount: number;
  netAmount: number;

  info?: { label: string; value: string }[];
  details?: any[];
}

export interface SalesReportRow {
  id: number;

  salesNo: string;
  salesDate: string;
  invoiceNo: string;
  invoiceDate: string;
  createdTime?: string;
  customerName: string;
  stockLocation?: string;
  payMode: string;
  salesType?: "Cash" | "Credit" | string;
  paymentMode?: string;
  invoiceStatus?: string;
  documentStatus?: string;
  paymentStatus?: string;

  netValue: number;
  additionalCharges?: number;
  /** Fees collected for others (a municipality fee): in the bill, but no sales. */
  collectedFees?: number;
  taxAmount: number;
  netAmount: number;

  info?: { label: string; value: string }[];

  details?: {
    siNo: string;
    itemName: string;
    quantity: string;
    freeQty: string;
    rateIncl: string;
    rateExcl: string;
    grossAmount: string;
    discount: string;
    netValue: string;
    tax: string;
    taxAmount: string;
    netAmount: string;
  }[];

  detailsSummary?: {
    totalQty: string;
    totalFreeQty: string;
    totalTax: string;
    totalNet: string;
  };
}

export interface SalesReturnRow {
  id: number;

  salesReturnNo: string;
  salesReturnDate: string;
  createdTime?: string;
  invoiceNo: string;
  invoiceDate: string;
  customerName: string;
  stockLocation?: string;
  payMode: string;
  paymentStatus?: string;

  netValue: number;
  additionalCharges?: number;
  collectedFees?: number;
  taxAmount: number;
  netAmount: number;

  info?: { label: string; value: string }[];

  details?: {
    siNo: string;
    itemName: string;
    quantity: string;
    freeQty: string;
    rateIncl: string;
    rateExcl: string;
    grossAmount: string;
    discount: string;
    netValue: string;
    tax: string;
    taxAmount: string;
    netAmount: string;
  }[];

  detailsSummary?: {
    totalQty: string;
    totalFreeQty: string;
    totalTax: string;
    totalNet: string;
  };
}

export interface StockRow {
  id: number;
  baseUnitId?: number | null;
  itemName: string;
  itemCode: string;
  barCode: string;
  category: string;
  sellingPrice: number;
  vat: number;
  cost: number;
  stock: number;
  stockValue: number;
  status: "IN STOCK" | "LOW STOCK" | "OUT OF STOCK";
  /** Product's real Unit Master name (e.g. PCS, BOX, KG) — falls back to
   * "Nos" only when the product genuinely has no unit assigned. */
  unit?: string;
  /** Expanded-panel "DETAILS" tab rows (stock movements) — lazy-loaded. */
  details?: Record<string, any>[];
}
