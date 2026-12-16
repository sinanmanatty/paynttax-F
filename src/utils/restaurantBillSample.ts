// Sample bills used by the Restaurant Bill previews (Print Settings, templates page, studio):
// each order type is filled in so every part of a layout has something to show.
import type { InvoiceTemplateProps } from "../components/print/templates/invoice/invoiceTemplateTypes";

type Data = Partial<InvoiceTemplateProps>;

export type RestaurantSampleKind = "dine_in" | "counter" | "delivery" | "online";

export const RESTAURANT_SAMPLE_KINDS: { value: RestaurantSampleKind; label: string }[] = [
  { value: "dine_in", label: "Dine In" },
  { value: "counter", label: "Counter / Takeaway" },
  { value: "delivery", label: "Delivery" },
  { value: "online", label: "Online" },
];

const base = (companyName: string): Data => ({
  companyName: companyName || "Your Restaurant",
  companyAddress: "MG Road, Kochi",
  companyPhone: "0484 2345678",
  trn: "32ABCDE1234F1Z5",
  country: "India",
  currencySymbol: "INR",
  invoiceNo: "INV-0042",
  invoiceDate: "2026-12-16",
  invoiceTime: "1:15 PM",
  customerName: "Ravi Kumar",
  customerPhone: "98XXXXX210",
  customerAddress: "",
  paymentMode: "CASH",
  cashierName: "Admin",
  counterName: "Counter 1",
  items: [
    { name: "Butter Chicken", description: "", qty: 2, price: 220, tax: 5, total: 462 },
    { name: "Garlic Naan", description: "", qty: 4, price: 40, tax: 5, total: 168 },
    { name: "Fresh Lime Soda", description: "", qty: 2, price: 60, tax: 5, total: 126, discountAmount: 12 },
  ],
  subtotal: 708,
  taxAmount: 35.4,
  discount: 12,
  adjustment: -0.4,
  total: 731,
});

/** Sample bill of an order type (the shop name comes from the shop's own print settings). */
export function restaurantSampleBill(kind: RestaurantSampleKind, companyName: string): Data {
  const data = base(companyName);
  switch (kind) {
    case "counter":
      return { ...data, orderTypeLabel: "Takeaway", tokenNumber: "T-17" };
    case "delivery":
      return {
        ...data,
        orderTypeLabel: "Delivery",
        deliveryAddress: "44 Hill View, Kakkanad",
        driverName: "Anil",
        isCod: true,
        payments: [{ mode: "CASH", amount: 731 }],
        paymentMode: "CASH",
      };
    case "online":
      return {
        ...data,
        orderTypeLabel: "Online",
        platformName: "Swiggy",
        platformOrderId: "SW-48213",
        paymentMode: "CREDIT",
        payments: [{ mode: "CREDIT", amount: 731 }],
      };
    default:
      return { ...data, orderTypeLabel: "Dine In", tableName: "T4", coverCount: 3 };
  }
}
