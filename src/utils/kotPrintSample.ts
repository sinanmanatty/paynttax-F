import type { KotPrintData } from "./kotPrint";

// A made-up two-station order for the Print Settings preview and test print.
export const SAMPLE_KOT: KotPrintData = {
  kot_no: "KOT-0001",
  kot_date: "2026-01-15T19:30:00",
  order_type_name: "Dine In",
  table_name: "T4",
  waiter_name: "Anil",
  customer_name: "Ravi Kumar",
  items: [
    { product_name: "Chicken Tikka", qty: 2, unit: "Nos", kitchen_id: 1, specification: "less spicy" },
    { product_name: "Butter Naan", qty: 3, unit: "Nos", kitchen_id: 1 },
    { product_name: "Fresh Lime Soda", qty: 2, unit: "Nos", kitchen_id: 2 },
  ],
};

export const SAMPLE_KOT_STATIONS: Record<number, string> = { 1: "Grill", 2: "Bar" };
