// Types for PriceApprovalPanel.jsx (UOM v3 S12: below-minimum price approvals on the billing screen).
import type { ReactElement } from "react";
import type { ApprovalItem, MinimumCheckLine } from "./minimumPriceLines";

export interface PriceApprovalPanelProps {
  getItems: () => ApprovalItem[] | null | undefined;
  getHeaderDiscount?: () => unknown;
  customerId?: number | null;
  documentKey?: string | null;
  openSignal?: number;
  loadedItems?: unknown;
  held?: boolean;
  onRequested?: (linesLeft: number) => void;
  onCancelBill?: () => void;
  getDocumentKey?: () => string | null | undefined;
  invoiceId?: number | null;
  taxMode?: "exclusive" | "inclusive";
}

export function checkLines(items: ApprovalItem[] | null | undefined, headerDiscount?: unknown): MinimumCheckLine[];
export function approvalPrice(line: { net_rate?: unknown; rate?: unknown }): unknown;
export function lineState(line: { approvals?: Record<string, unknown>[] }):
  { kind: "approved" | "pending" | "stale" | "rejected" | "expired" | "qty_changed" | "none"; approval?: Record<string, unknown> };

export default function PriceApprovalPanel(props: PriceApprovalPanelProps): ReactElement | null;
