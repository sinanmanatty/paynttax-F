// A sent KOT printed again from a kitchen or waiter screen: its own lines as they were sent, marked REPRINT so nobody
// cooks it twice.
import type { KotPrintData } from "./kotPrint";
import { buildKotReprintItems, type TicketLine } from "./kotTicketLines";
import { orderModeStyle } from "./kdsTickets";

type SentKot = {
  kot_no: string;
  kot_date: string;
  table_name?: string | null;
  order_type_name?: string | null;
  order_mode?: string | null;
  order_meta_json?: { token_number?: string | null } | null;
  customer_name?: string | null;
  narration?: string | null;
  items?: TicketLine[];
};

export function kotReprintData(kot: SentKot): KotPrintData {
  const token = kot.order_meta_json?.token_number ?? null;
  const place = kot.table_name ? `TABLE ${kot.table_name.replace(/^table\s*/i, "").toUpperCase()}` : token ? `TOKEN ${token}` : "";
  return {
    kot_no: kot.kot_no,
    kot_date: kot.kot_date,
    order_type_name: kot.order_type_name ?? orderModeStyle(kot).label,
    table_name: kot.table_name,
    table_no: kot.table_name ? null : token,
    customer_name: kot.customer_name,
    mode_tag: ["REPRINT", place].filter(Boolean).join(" - "),
    narration: kot.narration,
    items: buildKotReprintItems(kot),
  };
}
