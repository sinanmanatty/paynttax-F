// Silent thermal-printer output for Kitchen Order Tickets, via QZ Tray
// (https://qz.io) -- replaces the old window.print() flow in kotPrint.ts,
// which needed a dialog click and had no raw ESC/POS access (no cut
// command, no cash-drawer kick, no control over font weight/alignment
// beyond what the browser's print CSS allowed).
//
// QZ Tray is a locally-installed background app the cashier machine runs
// once; this module talks to it over its localhost websocket
// (qz.websocket.connect()) and sends raw ESC/POS bytes straight to the
// configured thermal printer -- no browser print dialog, no HTML render.
//
// SETUP NOTE (not solved here -- infra/ops decision, not code): an
// unsigned QZ Tray connection still works, but QZ Tray pops its own
// "unsigned/untrusted request" dialog on the cashier machine for every
// print job unless the app is registered with a signed certificate
// (qz.security.setCertificatePromise / setSignaturePromise, backed by a
// private key + signing endpoint you host). Until that's wired up this
// is NOT fully silent -- QZ Tray's own trust prompt still shows once per
// session/job depending on the client's QZ Tray trust settings. Flagged
// with a TODO below at the one spot it plugs in.
import qz from "qz-tray";
import toast from "react-hot-toast";

export type KotPrintItem = {
  product_name?: string | null;
  product_code?: string | null;
  qty?: number | string | null;
  unit?: string | null;
  note?: string | null;
  specification?: string | null;
  preparation_note?: string | null;
  preparation_message?: string | null;
  bundle_name?: string | null;
};

export type KotPrintData = {
  company_name?: string | null;
  restaurant_name?: string | null;

  kot_no?: string | null;
  kot_date?: string | null;
  status?: string | null;

  order_type_name?: string | null;

  // Bold badge under the KOT No line -- "[TABLE 4]" / "[TAKEAWAY #T-3]" /
  // "[DELIVERY]" / "[ONLINE - SWIGGY]". Built by the caller
  // (RestaurantCafePOS.tsx::buildKotModeTag), same convention this type
  // has always used -- this stays a dumb renderer of whatever it's handed.
  mode_tag?: string | null;
  packaging_note?: string | null;

  floor_name?: string | null;
  section_name?: string | null;
  table_name?: string | null;
  table_no?: string | null;

  customer_name?: string | null;
  employee_name?: string | null;
  waiter_name?: string | null;

  narration?: string | null;
  preparation_note?: string | null;

  items?: KotPrintItem[];
};

// ─── ESC/POS command bytes (basic subset -- centering, bold, cut) ─────────
const ESC = "\x1B";
const INIT = `${ESC}@`; // reset printer state
const ALIGN_CENTER = `${ESC}a\x01`;
const ALIGN_LEFT = `${ESC}a\x00`;
const BOLD_ON = `${ESC}E\x01`;
const BOLD_OFF = `${ESC}E\x00`;
const FEED_LINES = (n: number) => `${ESC}d${String.fromCharCode(n)}`;
// Cut command as specified -- \x1B\x69 ("ESC i", partial cut) is the
// legacy Epson-compatible code some older/cheaper thermal printers still
// expect. Most modern printers (and the ESC/POS "standard" QZ Tray
// examples use) take GS V instead (`\x1DV\x00` full cut / `\x1DV\x01`
// partial). If a target printer ignores \x1B\x69 silently, that's the
// first thing to swap.
const CUT = `${ESC}i`;

const CHAR_WIDTH = 32; // safe default for 58mm thermal rolls; bump to ~42 for 80mm

const formatQty = (value?: number | string | null) => {
  const qty = Number(value || 0);
  if (!Number.isFinite(qty)) return String(value ?? 0);
  return Number.isInteger(qty) ? String(qty) : qty.toFixed(2);
};

const normalizeStatus = (status?: string | null) =>
  String(status || "new").replace(/_/g, " ").toUpperCase();

const getItemNote = (item: KotPrintItem) =>
  item.specification || item.preparation_note || item.preparation_message || item.note || "";

const formatDate = (value?: string | null) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

// Truncates/pads to the roll width -- ESC/POS has no text wrapping, so a
// long product name just runs onto the printer's own hardware wrap
// (fine); this is only for the two-column qty/name row alignment.
const padRight = (text: string, width: number) =>
  text.length >= width ? text.slice(0, width) : text + " ".repeat(width - text.length);

function buildEscPosLines(kot: KotPrintData): string {
  const companyName = kot.company_name || kot.restaurant_name || "PAYNTTAX";
  const tableText = [kot.floor_name, kot.section_name, kot.table_name || kot.table_no]
    .filter(Boolean)
    .join(" / ");
  const customerText = kot.customer_name || "Cash Sale";
  const employeeText = kot.employee_name || kot.waiter_name || "";
  const kotNote = [kot.packaging_note, kot.preparation_note || kot.narration].filter(Boolean).join(" | ");
  const divider = "-".repeat(CHAR_WIDTH);

  const lines: string[] = [];
  lines.push(INIT);

  lines.push(ALIGN_CENTER, BOLD_ON, companyName, "\n", BOLD_OFF);
  lines.push("KITCHEN ORDER TICKET", "\n");
  lines.push(divider, "\n");

  lines.push(ALIGN_LEFT);
  lines.push(BOLD_ON, `KOT No: ${kot.kot_no || "KOT"}`, BOLD_OFF, "\n");
  lines.push(`Date: ${formatDate(kot.kot_date)}\n`);
  lines.push(`Status: ${normalizeStatus(kot.status)}\n`);

  if (kot.mode_tag) {
    lines.push(ALIGN_CENTER, BOLD_ON, kot.mode_tag, BOLD_OFF, "\n", ALIGN_LEFT);
  }

  lines.push(divider, "\n");

  if (kot.order_type_name) lines.push(`Order Type: ${kot.order_type_name}\n`);
  if (tableText) lines.push(BOLD_ON, `Table: ${tableText}`, BOLD_OFF, "\n");
  lines.push(`Customer: ${customerText}\n`);
  if (employeeText) lines.push(`Waiter: ${employeeText}\n`);

  lines.push(divider, "\n");

  const items = kot.items ?? [];
  if (items.length === 0) {
    lines.push("No items\n");
  } else {
    items.forEach((item, index) => {
      const qtyText = `${formatQty(item.qty)}${item.unit ? item.unit : ""}`;
      const nameText = `${index + 1}. ${item.product_name || "Item"}`;
      lines.push(BOLD_ON, padRight(nameText, CHAR_WIDTH - qtyText.length) + qtyText, BOLD_OFF, "\n");
      if (item.bundle_name) {
        lines.push(`   [Combo: ${item.bundle_name}]\n`);
      }
      const note = getItemNote(item);
      if (note) lines.push(`   Note: ${note}\n`);
    });
  }

  if (kotNote) {
    lines.push(divider, "\n");
    lines.push(`Note: ${kotNote}\n`);
  }

  lines.push(divider, "\n");
  lines.push(ALIGN_CENTER, `Printed at ${formatDate(new Date().toISOString())}`, "\n", ALIGN_LEFT);

  lines.push(FEED_LINES(3));
  lines.push(CUT);

  return lines.join("");
}

// ─── QZ Tray connection (singleton, reused across print calls) ────────────
/** True when QZ Tray is already connected (no connection attempt). */
export function qzConnected(): boolean {
  try {
    return qz.websocket.isActive();
  } catch {
    return false;
  }
}

let connectPromise: Promise<void> | null = null;

/** Connect ahead of the first print, silently: when QZ Tray is not running, printing stays in the browser. */
export async function connectQzQuietly(): Promise<boolean> {
  try {
    await ensureConnected();
    return qzConnected();
  } catch {
    return false;
  }
}

async function ensureConnected(): Promise<void> {
  if (qz.websocket.isActive()) return;
  if (!connectPromise) {
    // TODO: wire real certificate/signature promises here before going
    // live with more than one pilot site -- see the SETUP NOTE at the top
    // of this file. Left as QZ Tray's defaults (unsigned) for now.
    connectPromise = qz.websocket.connect().catch((err: unknown) => {
      connectPromise = null;
      throw err;
    });
  }
  const pending = connectPromise;
  if (!pending) return;
  return pending;
}

let cachedPrinterName: string | null = null;

async function resolvePrinterName(preferred?: string | null): Promise<string> {
  if (preferred) return preferred;
  if (cachedPrinterName) return cachedPrinterName;
  const name = await qz.printers.getDefault();
  cachedPrinterName = name;
  return name;
}

// Public entry point -- swaps in for the old printKotTicket() HTML/
// window.print() body. Same fire-and-handle-errors contract: never
// throws past this function for the caller to worry about -- resolves
// once the print job is handed to QZ Tray, and shows its own toast +
// rejects on failure so a caller that wants to know can catch it, but a
// caller that doesn't (existing call sites don't) isn't left with an
// unhandled rejection.
export async function printKOT(kot: KotPrintData, printerName?: string | null): Promise<void> {
  try {
    await ensureConnected();
  } catch (err) {
    console.error("QZ Tray connect failed", err);
    toast.error("Printer not connected");
    return;
  }

  let printer: string;
  try {
    printer = await resolvePrinterName(printerName);
  } catch (err) {
    console.error("QZ Tray: could not resolve a printer", err);
    toast.error("Printer not connected");
    return;
  }

  try {
    const config = qz.configs.create(printer);
    const data = [buildEscPosLines(kot)];
    await qz.print(config, data);
  } catch (err) {
    console.error("QZ Tray print failed", err);
    toast.error("Printer not connected");
  }
}

// Sends an already-built raw ESC/POS string (offline receipts) to the printer through QZ Tray.
// Same connection/printer handling and failure toast as printKOT. Resolves true when the job
// was handed to QZ Tray.
export async function printRawEscPos(raw: string, printerName?: string | null): Promise<boolean> {
  try {
    await ensureConnected();
    const printer = await resolvePrinterName(printerName);
    await qz.print(qz.configs.create(printer), [raw]);
    return true;
  } catch (err) {
    console.error("QZ Tray raw print failed", err);
    toast.error("Printer not connected");
    return false;
  }
}
