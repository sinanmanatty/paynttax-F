import { useState } from "react";
import { X } from "lucide-react";

import type {
  BarcodeContentFieldKey,
  BarcodeContentFieldSetting,
  BarcodeDesignerSettings,
  CustomBarcodeField,
} from "./barcodeDesignerTypes";

export type ModalState =
  | { mode: "create" }
  | { mode: "edit-fixed"; key: BarcodeContentFieldKey; editsPrefix?: boolean; row: string }
  | { mode: "edit-custom"; id: string };

/** Shared Create/Edit field modal — used by both the Fields tab (table)
 * and the Designer tab's "Contents to show" checklist, so editing a field
 * looks and behaves the same from either entry point. */
export default function BarcodeFieldModal({
  modal,
  designer,
  onClose,
  onCreate,
  onPatchField,
  onPatchCustom,
}: {
  modal: ModalState;
  designer: BarcodeDesignerSettings;
  onClose: () => void;
  onCreate: (displayName: string) => void;
  onPatchField: (
    key: BarcodeContentFieldKey,
    partial: Partial<BarcodeContentFieldSetting>,
  ) => void;
  onPatchCustom: (id: string, partial: Partial<CustomBarcodeField>) => void;
}) {
  const isCreate = modal.mode === "create";
  const [displayName, setDisplayName] = useState("");

  const fixed = modal.mode === "edit-fixed" ? designer.fields[modal.key] : null;
  const custom =
    modal.mode === "edit-custom"
      ? designer.customFields.find((field) => field.id === modal.id)
      : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <div className="w-full max-w-md overflow-hidden rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between bg-[#0146AD] px-5 py-4">
          <h3 className="text-[15px] font-semibold text-white">
            {isCreate ? "Create barcode label field" : "Edit barcode label field"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="text-white/80 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4 px-5 py-5">
          <label className="flex flex-col gap-1 text-[12px] text-gray-500">
            Field
            <select
              disabled
              value="Custom"
              className="h-10 rounded-lg border border-gray-300 px-3 text-[13px] text-gray-700 outline-none"
            >
              <option value="Custom">
                {isCreate
                  ? "Custom"
                  : modal.mode === "edit-fixed"
                    ? modal.row
                    : "Custom"}
              </option>
            </select>
          </label>

          {isCreate ? (
            <label className="flex flex-col gap-1 text-[12px] text-gray-500">
              Display name
              <input
                type="text"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                placeholder="e.g. Origin"
                className="h-10 rounded-lg border border-gray-300 px-3 text-[13px] outline-none focus:border-[#0146AD]"
                autoFocus
              />
            </label>
          ) : null}

          {fixed ? (
            <>
              <label className="flex flex-col gap-1 text-[12px] text-gray-500">
                Field name
                <input
                  type="text"
                  disabled
                  value={modal.mode === "edit-fixed" ? modal.key : ""}
                  className="h-10 rounded-lg border border-gray-300 bg-gray-50 px-3 text-[13px] text-gray-500 outline-none"
                />
              </label>
              <label className="flex flex-col gap-1 text-[12px] text-gray-500">
                Field value
                <input
                  type="text"
                  value={fixed.label ?? ""}
                  onChange={(event) =>
                    modal.mode === "edit-fixed" &&
                    onPatchField(modal.key, { label: event.target.value })
                  }
                  className="h-10 rounded-lg border border-gray-300 px-3 text-[13px] outline-none focus:border-[#0146AD]"
                />
              </label>
              <label className="flex items-center gap-2 text-[13px] text-slate-700">
                <input
                  type="checkbox"
                  checked={
                    modal.mode === "edit-fixed" && modal.editsPrefix
                      ? !!fixed.showLabel
                      : fixed.visible
                  }
                  onChange={() =>
                    modal.mode === "edit-fixed" &&
                    (modal.editsPrefix
                      ? onPatchField(modal.key, { showLabel: !fixed.showLabel })
                      : onPatchField(modal.key, { visible: !fixed.visible }))
                  }
                  className="h-4 w-4 rounded border-gray-300 accent-[#2f73d8]"
                />
                Static
              </label>
              <label className="flex flex-col gap-1 text-[12px] text-gray-500">
                Font size
                <input
                  type="number"
                  min={6}
                  max={24}
                  value={fixed.fontSize}
                  onChange={(event) =>
                    modal.mode === "edit-fixed" &&
                    onPatchField(modal.key, {
                      fontSize: Number(event.target.value) || 9,
                    })
                  }
                  className="h-10 w-24 rounded-lg border border-gray-300 px-3 text-[13px] outline-none focus:border-[#0146AD]"
                />
              </label>
            </>
          ) : null}

          {custom ? (
            <>
              <label className="flex flex-col gap-1 text-[12px] text-gray-500">
                Field name
                <input
                  type="text"
                  value={custom.name}
                  onChange={(event) =>
                    onPatchCustom(custom.id, { name: event.target.value })
                  }
                  className="h-10 rounded-lg border border-gray-300 px-3 text-[13px] outline-none focus:border-[#0146AD]"
                />
              </label>
              <label className="flex flex-col gap-1 text-[12px] text-gray-500">
                Field value
                <input
                  type="text"
                  value={custom.value}
                  onChange={(event) =>
                    onPatchCustom(custom.id, { value: event.target.value })
                  }
                  className="h-10 rounded-lg border border-gray-300 px-3 text-[13px] outline-none focus:border-[#0146AD]"
                />
              </label>
              <label className="flex items-center gap-2 text-[13px] text-slate-700">
                <input
                  type="checkbox"
                  checked={custom.visible}
                  onChange={() =>
                    onPatchCustom(custom.id, { visible: !custom.visible })
                  }
                  className="h-4 w-4 rounded border-gray-300 accent-[#2f73d8]"
                />
                Static
              </label>
              <label className="flex flex-col gap-1 text-[12px] text-gray-500">
                Font size
                <input
                  type="number"
                  min={6}
                  max={24}
                  value={custom.fontSize}
                  onChange={(event) =>
                    onPatchCustom(custom.id, {
                      fontSize: Number(event.target.value) || 9,
                    })
                  }
                  className="h-10 w-24 rounded-lg border border-gray-300 px-3 text-[13px] outline-none focus:border-[#0146AD]"
                />
              </label>
            </>
          ) : null}
        </div>

        <div className="flex justify-end gap-2 bg-[#fafafa] px-5 py-4">
          {isCreate ? (
            <button
              type="button"
              onClick={() => {
                if (!displayName.trim()) return;
                onCreate(displayName);
                onClose();
              }}
              className="h-9 rounded-lg bg-[#2f73d8] px-5 text-[13px] font-semibold text-white hover:bg-[#255fb3]"
            >
              Create
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg bg-[#2f73d8] px-5 text-[13px] font-semibold text-white hover:bg-[#255fb3]"
            >
              Update
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-lg border border-gray-300 bg-white px-5 text-[13px] font-semibold text-slate-600 hover:border-[#2f73d8] hover:text-[#2f73d8]"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

export function newCustomFieldId() {
  return `custom_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}
