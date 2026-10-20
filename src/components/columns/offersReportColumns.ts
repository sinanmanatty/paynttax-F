import type { Column } from "../Billing/NormalTable";

export interface OffersReportRow extends Record<string, unknown> {
  id: number;
  date: string;
  invoiceNo: string;
  customer: string;
  campaignId: number;
  offer: string;
  offerType: string;
  productId: number;
  product: string;
}

export const offersReportColumns: Column<OffersReportRow>[] = [
  { key: "date", label: "DATE" },
  { key: "invoiceNo", label: "INVOICE NO" },
  { key: "customer", label: "CUSTOMER" },
  { key: "offer", label: "OFFER / CAMPAIGN" },
  { key: "offerType", label: "OFFER TYPE" },
  { key: "product", label: "PRODUCT" },
  { key: "quantity", label: "QUANTITY" },
  { key: "buyProduct", label: "BUY PRODUCT" },
  { key: "buyQuantity", label: "BUY QTY" },
  { key: "rewardProduct", label: "REWARD PRODUCT" },
  { key: "rewardQuantity", label: "REWARD QTY" },
  { key: "normalRate", label: "NORMAL RATE" },
  { key: "grossValue", label: "GROSS VALUE" },
  { key: "discountAmount", label: "DISCOUNT" },
  { key: "netValue", label: "NET VALUE" },
  { key: "status", label: "STATUS" },
];
