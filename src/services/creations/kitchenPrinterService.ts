// Kitchen printers of one outlet: the printers, which station prints where, and the PC that prints for the outlet.
import api from "../../api/api";

export type KitchenPrinter = {
  id: number;
  name: string;
  connection: "lan" | "windows";
  address: string | null;
  port: number | null;
  paper_mm: 58 | 80;
  backup_printer_id: number | null;
  last_test: { status: string; error: string | null; created_at: string; printed_at: string | null } | null;
};
export type PrinterStation = {
  kitchen_id: number; kitchen_name: string; printer_id: number | null; copies: number; print_with_kds: boolean;
};
export type PrintOutlet = {
  live: boolean; stale_minutes: number; paired: boolean; online: boolean; device_name: string | null; paired_at: string | null;
  last_seen_at: string | null;
};
export type KitchenPrinting = {
  branch_id: number;
  printers: KitchenPrinter[];
  stations: PrinterStation[];
  kitchen_mode: "screen" | "printer" | "none";
  outlet: PrintOutlet;
  /** Why it cannot be switched on yet, ready to show. */
  blockers: string[];
};
export type PrinterInput = {
  name: string; connection: "lan"; address: string; port: number | null; paper_mm: 58 | 80; backup_printer_id: number | null;
};

// Without a branch the server takes the staff member's own outlet, or the one the admin works in.
const at = (branchId: number | null) => (branchId ? { params: { branch_id: branchId } } : undefined);

export const getKitchenPrinting = (branchId: number | null) =>
  api.get<{ data: KitchenPrinting }>("/kot-masters/printers", at(branchId)).then((r) => r.data.data);
export const savePrinter = (branchId: number | null, id: number | null, data: PrinterInput) =>
  id ? api.put(`/kot-masters/printers/${id}`, data, at(branchId)) : api.post("/kot-masters/printers", data, at(branchId));
export const deletePrinter = (branchId: number | null, id: number) => api.delete(`/kot-masters/printers/${id}`, at(branchId));
export const testPrinter = (branchId: number | null, id: number) => api.post(`/kot-masters/printers/${id}/test`, undefined, at(branchId));
export const saveStationPrinter = (
  branchId: number | null, kitchenId: number, data: { printer_id: number | null; copies: number; print_with_kds: boolean },
) => api.put(`/kot-masters/kitchens/${kitchenId}/printer`, data, at(branchId));
export const savePrintOutlet = (branchId: number | null, data: { live?: boolean; stale_minutes?: number }) =>
  api.put("/kot-masters/print-agent", data, at(branchId));
export const newPairingCode = (branchId: number | null) =>
  api.post<{ data: { code: string; minutes: number } }>("/kot-masters/print-agent/pairing-code", undefined, at(branchId)).then((r) => r.data.data);
export const removePrintPc = (branchId: number | null) => api.delete("/kot-masters/print-agent", at(branchId));
