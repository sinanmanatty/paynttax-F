import type { Column } from "../Billing/NormalTable";

export type ItemRow = {
  id: number;
  name: string;
  code: string;
  category: string;
  landingCost: string;
  sellingPrice: string;
  openingStock: string;
  currentStock: string;

  info?: { label: string; value: string }[];
};

export const AddItemColumns: Column<ItemRow>[] = [
  { key: "name", label: "PRODUCT" },
  { key: "code", label: "CODE" },
  { key: "category", label: "CATEGORY" },
  { key: "landingCost", label: "LANDING COST" },
  { key: "sellingPrice", label: "SELLING PRICE" },
  { key: "openingStock", label: "OPENING" },
  { key: "currentStock", label: "CURRENT" },
];