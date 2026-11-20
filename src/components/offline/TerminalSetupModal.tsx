import { useState, useEffect } from "react";
import { X, Monitor, Check } from "lucide-react";
import toast from "react-hot-toast";
import { getTerminalId, setTerminalId, DEFAULT_TERMINAL_ID } from "../../offline/offlineBilling";

interface TerminalSetupModalProps {
  open: boolean;
  onClose: () => void;
  onSaved?: (newTerminalId: string) => void;
}

export default function TerminalSetupModal({ open, onClose, onSaved }: TerminalSetupModalProps) {
  const [terminalId, setTerminalInput] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTerminalInput(getTerminalId());
      setError(null);
    }
  }, [open]);

  if (!open) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = terminalId.trim().toUpperCase();
    if (!clean) {
      setError("Terminal ID is required");
      return;
    }
    if (!/^[A-Z0-9]{1,12}$/.test(clean)) {
      setError("Must be 1-12 letters or digits only (e.g. POS1, TILL2, DRIVE1)");
      return;
    }

    const ok = setTerminalId(clean);
    if (!ok) {
      setError("Failed to save terminal ID");
      return;
    }

    toast.success(`Terminal set to ${clean}`);
    onSaved?.(clean);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 px-4"
      role="dialog"
      aria-label="Terminal Setup"
    >
      <div className="flex w-full max-w-md flex-col overflow-hidden rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b px-5 py-3">
          <div className="flex items-center gap-2">
            <Monitor className="text-blue-600" size={18} />
            <h3 className="text-base font-semibold text-gray-800">Register / Terminal Setup</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded p-1 text-gray-500 hover:bg-gray-100"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4">
          <div>
            <label htmlFor="terminalIdInput" className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1">
              Terminal Identifier
            </label>
            <input
              id="terminalIdInput"
              type="text"
              value={terminalId}
              onChange={(e) => {
                setTerminalInput(e.target.value);
                setError(null);
              }}
              placeholder={`e.g. ${DEFAULT_TERMINAL_ID}`}
              maxLength={12}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm font-mono font-semibold uppercase text-gray-800 focus:border-blue-500 focus:outline-none"
            />
            <p className="mt-1 text-xs text-gray-500">
              Unique 1-12 letter/number code for this physical checkout (e.g. POS1, TILL2, COUNTERA).
            </p>
            {error && <p className="mt-1 text-xs font-medium text-red-600">{error}</p>}
          </div>

          <div className="rounded-lg bg-gray-50 border border-gray-200 p-3 text-xs text-gray-600 space-y-1">
            <p className="font-semibold text-gray-700">Offline Numbering Notice:</p>
            <p>
              Each register automatically leases sequential invoice numbers under this identifier (e.g.{" "}
              <span className="font-mono font-semibold text-gray-800">{terminalId || DEFAULT_TERMINAL_ID}-0001</span>).
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 shadow-sm"
            >
              <Check size={14} />
              Save Register ID
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
