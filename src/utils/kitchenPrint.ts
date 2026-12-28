// Kitchen slips come out of the outlet's print PC or out of this browser, never both and never neither. The server
// decides that together with the order (void, cancel, refire ...) and its answer names the stations the print PC prints.
import { placeLabel } from "./kdsTickets";
import { printHtmlDocument } from "./printHtml";

/** The server's answer to anything that makes a kitchen slip. */
export type PrintedBy = { direct_print_kitchen_ids?: number[] } | null | undefined;

/** The slips this browser still has to print: those of the stations the print PC did not take. */
export function leftForBrowser<T extends { kitchen_id?: number | null }>(items: T[], answer: PrintedBy): T[] {
  const taken = new Set(answer?.direct_print_kitchen_ids);
  return items.filter((i) => i.kitchen_id == null || !taken.has(i.kitchen_id));
}

export type SlipProblem = {
  id: number;
  kot_id: number;
  kot_no: string | null;
  event_type: string;
  kitchen_name: string | null;
  table_name: string | null;
  token: string | null;
  copy_no: number;
  total_copies: number;
  /** queued: still waiting. failed: surely not printed. unknown: nobody knows. */
  status: "queued" | "failed" | "unknown";
  error: string | null;
  created_at: string;
};

/** Part of GET /kot/floor-state. `online` is false when the print PC has been silent for 45 seconds. */
export type KitchenPrintState = { live: boolean; online: boolean; problems: SlipProblem[] };

const EVENTS: Record<string, string> = {
  new: "New order", void: "Cancelled dish", cancel: "Cancelled KOT", refire: "Refire", refire_cancel: "Refire undone",
  transfer: "Table changed", flags: "Rush or allergy", reprint: "Reprint",
};

export const slipTitle = (p: SlipProblem): string =>
  [p.kitchen_name || "Kitchen", placeLabel({ table_name: p.table_name, order_meta_json: { token_number: p.token } }), p.kot_no].filter(Boolean).join(" · ");

export const slipEvent = (p: SlipProblem): string =>
  (EVENTS[p.event_type] ?? "Slip") + (p.total_copies > 1 ? `, copy ${p.copy_no} of ${p.total_copies}` : "");

export function slipReason(p: SlipProblem): string {
  if (p.status === "unknown") return "It may be on paper or not. Look at the printer first.";
  if (p.status === "queued") return p.error ? `Waiting. ${p.error}` : "Waiting for the print PC";
  return p.error || "Not printed";
}

/** The kitchen's own slip, drawn by the server, on this till's printer. */
export const printSlipPicture = (pngBase64: string, widthMm: number): Promise<boolean> =>
  printHtmlDocument(`<img alt="" src="data:image/png;base64,${pngBase64}">`, widthMm, "body { padding: 0; } img { display: block; width: 100%; image-rendering: pixelated; }");
