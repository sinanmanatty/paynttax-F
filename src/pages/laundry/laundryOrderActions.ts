// Order actions shared by the POS screens (the old Billing / Pickup & Delivery pages are gone).
import toast from "react-hot-toast";
import { apiErrorMessage } from "../../utils/apiError";
import { laundryApi } from "../../services/laundry/laundryService";
import { printLaundryInvoice, type PrintChannel } from "../../utils/laundryPrint";

// Where a pickup / delivery order is (logistics step), in the words staff use.
export const STAGE_LABEL: Record<string, string> = {
  PICKUP_PENDING: "Pickup pending", PICKED_UP: "Picked up", AT_STORE: "At store", PROCESSING: "Processing",
  READY: "Ready for pickup", READY_FOR_DELIVERY: "Ready for delivery", OUT_FOR_DELIVERY: "Out for delivery", DELIVERED: "Delivered",
};

// Print (or reprint) the customer invoice of a billed order. Read only: never records a payment.
export async function printOrderInvoice(orderId: number, channel: PrintChannel, reprint: boolean): Promise<boolean> {
  try {
    const payload = await laundryApi.invoice(orderId);
    const ok = await printLaundryInvoice(payload, channel, reprint);
    await laundryApi.printEvent(orderId, { kind: "invoice", result: ok ? (channel === "qz" ? "printed" : "browser") : "failed", reprint });
    if (!ok) toast.error("Printing failed. Try Browser print.");
    return ok;
  } catch (error) {
    toast.error(apiErrorMessage(error, "Could not load the invoice."));
    return false;
  }
}

// POS Orders view link, optionally on a tab and with one order open.
export const posOrdersPath = (opts: { order?: number | string; tab?: string } = {}) => {
  const params = new URLSearchParams({ view: "orders" });
  if (opts.tab) params.set("tab", opts.tab);
  if (opts.order) params.set("order", String(opts.order));
  return `/laundry/new?${params.toString()}`;
};
