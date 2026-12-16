import type { DeliverySlipData } from "./kotPrint";

export type DeliverySampleKind = "delivery_cod" | "delivery_paid" | "online";

export const DELIVERY_SAMPLE_KINDS: { value: DeliverySampleKind; label: string }[] = [
  { value: "delivery_cod", label: "Delivery (COD)" },
  { value: "delivery_paid", label: "Delivery (paid)" },
  { value: "online", label: "Online" },
];

/** A made-up order for the Print Settings preview, the gallery and the studio. */
export function sampleDeliverySlip(kind: DeliverySampleKind, companyName: string): DeliverySlipData {
  const base: DeliverySlipData = {
    company_name: companyName,
    kot_no: "KOT-0012",
    invoice_no: "INV-0042",
    order_date: "2026-01-15T19:30:00",
    customer_name: "Ravi Kumar",
    customer_phone: "9876543210",
    delivery_address: "Flat 4B, Sunrise Apartments, MG Road, Kochi",
    item_count: 3,
    grand_total: 731,
  };
  if (kind === "online") {
    return { ...base, mode_tag: "[ONLINE - SWIGGY]", aggregator_platform: "Swiggy", platform_order_id: "SW-88231", rider_pickup_pin: "4821", is_cod: false };
  }
  return { ...base, mode_tag: "[DELIVERY]", is_cod: kind === "delivery_cod" };
}
