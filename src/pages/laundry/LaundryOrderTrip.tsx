// Order type badge and pickup / delivery details, shared by the POS order list, its eye popup and the order panel.
import { Bike, MapPin, Store, Truck } from "lucide-react";
import type { LaundryAny } from "../../services/laundry/laundryService";
import { STAGE_LABEL } from "./laundryOrderActions";

const TYPE_LABEL: Record<string, string> = {
  walk_in: "Walk-in", pickup: "Door pickup", delivery: "Home delivery", pickup_delivery: "Pickup & delivery",
};

const TYPE_TONE: Record<string, string> = {
  walk_in: "border-slate-300 bg-slate-50 text-slate-700",
  pickup: "border-violet-300 bg-violet-50 text-violet-800",
  delivery: "border-orange-300 bg-orange-50 text-orange-800",
  pickup_delivery: "border-cyan-300 bg-cyan-50 text-cyan-800",
};

// Type badge; for pickup/delivery orders it also names where the trip stands (unless the order is closed).
export function OrderTypeBadge({ order, withStage = true }: { order: LaundryAny; withStage?: boolean }) {
  const type = order.order_type || "walk_in";
  const Icon = type === "walk_in" ? Store : type === "pickup" ? Bike : Truck;
  const stage = withStage && type !== "walk_in" && order.status !== "DELIVERED" && !order.is_cancelled && order.delivery_stage
    ? STAGE_LABEL[order.delivery_stage] || order.delivery_stage : "";
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-sm border px-1.5 py-0.5 text-[11px] font-semibold ${TYPE_TONE[type] || TYPE_TONE.walk_in}`}>
      <Icon size={11} />{TYPE_LABEL[type] || type}{stage ? ` · ${stage}` : ""}
    </span>
  );
}

const when = (date?: string | null, slot?: string | null) => [date, slot].filter(Boolean).join(" · ");

function Block({ title, address, date, staff, contact, notes }: { title: string; address?: string; date?: string; staff?: string; contact?: string; notes?: string }) {
  return (
    <div className="flex-1 rounded border border-slate-200 bg-slate-50 p-2 text-sm">
      <div className="mb-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{title}</div>
      <div className="flex gap-1 text-slate-800"><MapPin size={14} className="mt-0.5 shrink-0 text-slate-400" />{address || "No address"}</div>
      {date ? <div className="text-xs text-slate-600">When: {date}</div> : null}
      {contact ? <div className="text-xs text-slate-600">Contact: {contact}</div> : null}
      <div className="text-xs text-slate-600">Staff: {staff || <span className="text-slate-400">not assigned</span>}</div>
      {notes ? <div className="text-xs text-slate-500">Note: {notes}</div> : null}
    </div>
  );
}

// Full pickup / delivery details from the order detail payload. Renders nothing for walk-in orders.
export function OrderTripDetails({ order }: { order: LaundryAny }) {
  const type = order.order_type || "walk_in";
  if (type === "walk_in") return null;
  const p = order.pickup || {};
  const d = order.delivery || {};
  const pickup = type === "pickup" || type === "pickup_delivery";
  const delivery = type === "delivery" || type === "pickup_delivery";
  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      {pickup ? <Block title="Pickup from customer" address={p.address} date={when(p.date, p.slot)} staff={p.staff_name} contact={p.contact} notes={p.notes} /> : null}
      {delivery ? <Block title="Deliver to customer" address={d.address || p.address} date={when(d.date, d.slot)} staff={d.staff_name} notes={d.notes} /> : null}
    </div>
  );
}
