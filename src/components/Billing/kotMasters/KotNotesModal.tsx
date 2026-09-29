import { useEffect, useState } from "react";
import { backdropDismiss } from "../../../utils/backdropDismiss";

interface PresetMessage {
  id: number;
  message: string;
}

interface KotNotesModalProps {
  open: boolean;
  title?: string;
  presets: PresetMessage[];
  initialValue: string;
  onClose: () => void;
  onDone: (note: string) => void;
  onCreatePreset: (message: string) => Promise<PresetMessage | null>;
}

// Splits a stored "no onion, less spicy, extra crispy" note back into the
// preset tags it matches plus whatever free-text remainder is left over.
function splitNote(note: string, presets: PresetMessage[]) {
  const parts = note
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);

  const presetLabels = new Set(presets.map((p) => p.message.toLowerCase()));
  const selected = parts.filter((p) => presetLabels.has(p.toLowerCase()));
  const rest = parts.filter((p) => !presetLabels.has(p.toLowerCase()));

  return { selected, rest: rest.join(", ") };
}

export default function KotNotesModal({
  open,
  title = "Notes",
  presets,
  initialValue,
  onClose,
  onDone,
  onCreatePreset,
}: KotNotesModalProps) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [customText, setCustomText] = useState("");
  const [newPreset, setNewPreset] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!open) return;

    const { selected: sel, rest } = splitNote(initialValue || "", presets);
    setSelected(new Set(sel.map((s) => s.toLowerCase())));
    setCustomText(rest);
    setNewPreset("");
  }, [open, initialValue, presets]);

  if (!open) return null;

  const toggle = (message: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      const key = message.toLowerCase();
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleCreate = async () => {
    const label = newPreset.trim();
    if (!label) return;

    setCreating(true);
    try {
      const created = await onCreatePreset(label);
      if (created) {
        setSelected((prev) => new Set(prev).add(created.message.toLowerCase()));
      }
      setNewPreset("");
    } finally {
      setCreating(false);
    }
  };

  const handleDone = () => {
    const chosen = presets
      .filter((p) => selected.has(p.message.toLowerCase()))
      .map((p) => p.message);

    const note = [...chosen, customText.trim()].filter(Boolean).join(", ");
    onDone(note);
  };

  return (
    <div {...backdropDismiss(onClose)} className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
      <div className="w-full max-w-md rounded-lg bg-white shadow-xl">
        <div className="border-b border-slate-200 px-5 py-4">
          <h3 className="text-base font-semibold text-[#820911]">{title}</h3>
        </div>

        <div className="max-h-[60vh] space-y-3 overflow-y-auto px-5 py-4">
          <div className="flex gap-2">
            <input
              className="h-10 flex-1 rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-[#820911]"
              placeholder="Enter preparation message"
              value={newPreset}
              onChange={(e) => setNewPreset(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleCreate();
                }
              }}
            />
            <button
              type="button"
              onClick={handleCreate}
              disabled={creating || !newPreset.trim()}
              className="h-10 shrink-0 rounded-md bg-[#820911] px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              Create
            </button>
          </div>

          <div className="divide-y divide-slate-100 rounded-md border border-slate-200">
            {presets.length === 0 ? (
              <div className="px-3 py-3 text-sm text-slate-400">
                No preparation messages yet. Create one above.
              </div>
            ) : (
              presets.map((preset) => (
                <label
                  key={preset.id}
                  className="flex cursor-pointer items-center gap-3 px-3 py-3 text-sm hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-[#820911]"
                    checked={selected.has(preset.message.toLowerCase())}
                    onChange={() => toggle(preset.message)}
                  />
                  <span>{preset.message}</span>
                </label>
              ))
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-400">
              Custom note
            </label>
            <input
              className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-[#820911]"
              placeholder="Add any other note for the kitchen"
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-4">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-md border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handleDone}
            className="h-9 rounded-md bg-[#820911] px-4 text-sm font-semibold text-white hover:bg-[#6f0710]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
