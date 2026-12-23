import { useEffect, useState } from "react";
import { X } from "lucide-react";
import type { ActiveRole } from "../../../store/posOrderStore";
import TableGridPicker, { type ActiveKot } from "../TableGridPicker";
import type { LoadStatus } from "../../../utils/loadStatus";

export type TableOption = {
  id: number;
  name: string;
  floor_name?: string | null;
  section_name?: string | null;
  number_of_chairs?: number | null;
  branch_id?: number | null;
};

export type NewOrderPayload = {
  tableId: number | null;
  tableName: string | null;
  // Always null from this modal now (2026-09-04) -- Waiter/Employee and
  // Customer selection was dropped (see below), the backend attributes
  // the order to the logged-in user's own session instead, and a
  // customer can still be attached later in the flow (CartPanel's own
  // "Add Customer" / CHANGE control). Kept on the payload shape since
  // handleConfirmOrderMode/OrderModeModal.tsx still fill these in for
  // their own flows -- only this modal stopped collecting them.
  waiterId: number | null;
  waiterName: string | null;
  customerId: number | null;
  customerName: string | null;
  tokenNumber: string;
};

type Props = {
  open: boolean;
  /** Header text; "New Order" by default. */
  title?: string;
  activeRole: ActiveRole;
  tables: TableOption[];
  // Today's running KOTs -- same data OrderModeModal's Dine In table grid
  // uses, so a table already occupied shows red (running KOT count +
  // total) here too instead of this modal not knowing which tables are
  // free. Empty array is fine (every table just renders Available).
  activeKots: ActiveKot[];
  tablesStatus?: LoadStatus;
  onRetryTables?: () => void;
  onConfirm: (payload: NewOrderPayload) => void;
  onClose: () => void;
};

// Opened by TopNav's "New Order (F1)" -- full-screen dashboard-style view
// (2026-09-04, matches the DineOpen reference layout). No form to fill
// anymore: Waiter/Employee and Customer dropdowns (and the top bar they
// sat in) are gone -- creator comes from the logged-in session, customer
// gets attached later. Restaurant: the whole screen is
// TableGridPicker.tsx's section-grouped touch grid, and tapping a table
// card instantly starts the order (no separate Confirm step). Cafe: no
// table to tap, so it keeps one field (Token #/Buzzer #) and one button,
// since there's nothing to hook an "instant" action off of there.
export default function NewOrderModal({ open, title = "New Order", activeRole, tables, activeKots, tablesStatus = "ready", onRetryTables, onConfirm, onClose }: Props) {
  const [tokenNumber, setTokenNumber] = useState("");

  // Reset fresh every time the modal opens -- this starts a new order, not
  // an edit of whatever the previous one had selected.
  useEffect(() => {
    if (!open) return;
    setTokenNumber("");
  }, [open]);

  if (!open) return null;

  const isRestaurant = activeRole === "RESTAURANT";

  // Restaurant path -- tapping a table card IS the confirm action, no
  // separate button. waiterId/customerId always null (see NewOrderPayload
  // comment above).
  const handleSelectTable = (table: TableOption) => {
    onConfirm({
      tableId: table.id,
      tableName: table.name,
      waiterId: null,
      waiterName: null,
      customerId: null,
      customerName: null,
      tokenNumber: "",
    });
  };

  // Cafe path -- no table grid to tap, so this is still its own explicit
  // action off the one remaining field.
  const handleStartCafeOrder = () => {
    onConfirm({
      tableId: null,
      tableName: null,
      waiterId: null,
      waiterName: null,
      customerId: null,
      customerName: null,
      tokenNumber,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#F1F3F6]">
      {/* Header -- still the one way to back out without picking a table,
          now that the footer's Cancel button is gone. */}
      <div className="flex items-center justify-between bg-[#0D47A1] px-6 py-3 text-white shadow">
        <span className="text-lg font-bold">{title}</span>
        <button type="button" onClick={onClose} className="text-white/80 hover:text-white">
          <X size={22} />
        </button>
      </div>

      {/* Main -- the entire rest of the screen is the table grid (no old
          Section/Table <Select> pair, no Waiter/Customer bar -- deleted).
          Tapping a card instantly starts the order. */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-6">
        {isRestaurant ? (
          <TableGridPicker
            tables={tables}
            activeKots={activeKots}
            onSelectTable={handleSelectTable}
            columnsClassName="grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8"
            emptyMessage="No tables configured yet."
            status={tablesStatus}
            onRetry={onRetryTables}
          />
        ) : (
          <div className="mx-auto mt-10 max-w-md rounded-lg border border-[#E0E0E0] bg-white p-6 text-center">
            <label className="mb-1 block text-left text-xs font-bold uppercase text-slate-500">
              Token # / Buzzer #
            </label>
            <input
              value={tokenNumber}
              onChange={(e) => setTokenNumber(e.target.value)}
              placeholder="e.g. 12"
              className="mb-4 h-10 w-full rounded-md border border-[#E0E0E0] px-3 text-sm outline-none focus:border-[#0D47A1]"
            />
            <button
              type="button"
              onClick={handleStartCafeOrder}
              className="h-11 w-full rounded-md bg-[#1565C0] text-sm font-bold text-white transition hover:bg-[#0d4e9e]"
            >
              Start Order
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
