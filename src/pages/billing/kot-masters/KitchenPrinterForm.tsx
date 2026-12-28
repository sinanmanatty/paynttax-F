import { useState } from "react";

import RightDrawer from "../../../components/common/RightDrawer";
import Select from "../../../components/common/Select";
import type { KitchenPrinter, PrinterInput } from "../../../services/creations/kitchenPrinterService";

type Props = {
  /** null: a new one. */
  printer: KitchenPrinter | null;
  others: KitchenPrinter[];
  saving: boolean;
  error: string;
  onSave: (data: PrinterInput) => void;
  onClose: () => void;
};

export default function KitchenPrinterForm({ printer, others, saving, error, onSave, onClose }: Props) {
  const [name, setName] = useState(printer?.name ?? "");
  const [address, setAddress] = useState(printer?.address ?? "");
  const [port, setPort] = useState(String(printer?.port ?? 9100));
  const [paper, setPaper] = useState<58 | 80>(printer?.paper_mm ?? 80);
  const [backup, setBackup] = useState(printer?.backup_printer_id ? String(printer.backup_printer_id) : "");

  const save = () =>
    onSave({
      name: name.trim(), connection: "lan", address: address.trim(), port: Number(port) || null, paper_mm: paper,
      backup_printer_id: backup ? Number(backup) : null,
    });

  return (
    <RightDrawer
      open
      onClose={onClose}
      title={printer ? "Edit printer" : "Add printer"}
      submitLabel={saving ? "Saving..." : "Save"}
      cancelLabel="Cancel"
      submitDisabled={saving || !name.trim() || !address.trim()}
      onSubmit={save}
    >
      <div className="space-y-4 text-sm">
        <div>
          <label className="label" htmlFor="printer-name">Name</label>
          <input id="printer-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Grill printer" maxLength={80} />
        </div>
        <div className="flex gap-3">
          <div className="flex-1">
            <label className="label" htmlFor="printer-address">IP address</label>
            <input id="printer-address" className="input" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="192.168.1.50" inputMode="decimal" />
          </div>
          <div className="w-24">
            <label className="label" htmlFor="printer-port">Port</label>
            <input id="printer-port" className="input" value={port} onChange={(e) => setPort(e.target.value.replace(/\D/g, ""))} inputMode="numeric" />
          </div>
        </div>
        <p className="text-xs text-gray-500">
          Network (LAN) printers only. Most print their IP address when you hold the feed button while switching them on. Give each
          one a fixed address in the router.
        </p>
        <div>
          <span className="label">Paper</span>
          <div className="flex gap-2" role="radiogroup" aria-label="Paper">
            {([80, 58] as const).map((mm) => (
              <button
                key={mm}
                type="button"
                role="radio"
                aria-checked={paper === mm}
                onClick={() => setPaper(mm)}
                className={`h-9 flex-1 rounded-md border text-sm font-semibold ${paper === mm ? "border-[#0146AD] bg-blue-50 text-[#0146AD]" : "border-slate-300 text-slate-700"}`}
              >
                {mm} mm
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="label">Backup printer</label>
          <Select className="input" value={backup} onChange={(e) => setBackup(e.target.value)} aria-label="Backup printer">
            <option value="">None</option>
            {others.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
          <p className="mt-1 text-xs text-gray-500">Used when this one is off, open or out of paper.</p>
        </div>
        {error && <p role="alert" className="text-sm font-semibold text-red-600">{error}</p>}
      </div>
    </RightDrawer>
  );
}
