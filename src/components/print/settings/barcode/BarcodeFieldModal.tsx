import { useState } from "react";
import { X } from "lucide-react";

import type {
  BarcodeContentFieldKey,
  BarcodeContentFieldSetting,
  BarcodeDesignerSettings,
  CustomBarcodeField,
} from "./barcodeDesignerTypes";
import { SYSTEM_FIELD_LABELS } from "./barcodeFieldRows";
import { backdropDismiss } from "../../../../utils/backdropDismiss";

export type ModalState =
  | { mode: "create" }
  | { mode: "edit-fixed"; key: BarcodeContentFieldKey; editsPrefix?: boolean; row: string }
  | { mode: "edit-custom"; id: string };

const CUSTOM_OPTION = "__custom__";

/** Shared Create/Edit field modal — used by both the Fields tab (table)
 * and the Designer tab's "Contents to show" checklist, so editing a field
 * looks and behaves the same from either entry point.
 *
 * Create mode's Field dropdown lists whichever system fields aren't already
 * active (addableKeys) plus "Custom", matching the reference app's Create
 * modal — picking a system field adds it with its default styling
 * immediately (no extra input needed, since its row label is fixed); picking
 * Custom falls through to the existing free-text name/value flow. */
export default function BarcodeFieldModal({
  modal,
  designer,
  addableKeys,
  onClose,
  onCreate,
  onAddSystemField,
  onSwapField,
  onSwapToCustom,
  onPatchField,
  onPatchCustom,
}: {
  modal: ModalState;
  designer: BarcodeDesignerSettings;
  addableKeys: BarcodeContentFieldKey[];
  onClose: () => void;
  onCreate: (name: string, value: string, isStatic: boolean) => void;
  onAddSystemField: (key: BarcodeContentFieldKey) => void;
  /** Swaps an already-active system field row for a different one — same
   * position in activeFields, old key deactivated (visible:false), new key
   * activated with its own default styling. */
  onSwapField: (oldKey: BarcodeContentFieldKey, newKey: BarcodeContentFieldKey) => void;
  /** Deactivates a system field row and opens a brand-new Custom field in
   * its place — used when the edit modal's Field dropdown is switched to
   * "Custom" on an existing system-field row. */
  onSwapToCustom: (oldKey: BarcodeContentFieldKey) => void;
  onPatchField: (
    key: BarcodeContentFieldKey,
    partial: Partial<BarcodeContentFieldSetting>,
  ) => void;
  onPatchCustom: (id: string, partial: Partial<CustomBarcodeField>) => void;
}) {
  const isCreate = modal.mode === "create";
  const isEditFixed = modal.mode === "edit-fixed";
  // cursymbol is the one fixed default row that was never addable/removable
  // (see BarcodeFieldsPanel.tsx) — its Field dropdown stays locked, matching
  // the reference app never offering a currency-symbol field to swap to.
  const canSwapField = isEditFixed && modal.key !== "cursymbol";
  const [displayName, setDisplayName] = useState("");
  const [customValue, setCustomValue] = useState("");
  const [customStatic, setCustomStatic] = useState(false);
  // Starts unselected (matches reference app) — user must explicitly pick a
  // field rather than having the first addable one silently pre-chosen.
  const [selectedField, setSelectedField] = useState<string>("");
  const [fieldRequiredError, setFieldRequiredError] = useState(false);

  const fixed = modal.mode === "edit-fixed" ? designer.fields[modal.key] : null;
  const custom =
    modal.mode === "edit-custom"
      ? designer.customFields.find((field) => field.id === modal.id)
      : null;

  const creatingCustom = isCreate && selectedField === CUSTOM_OPTION;

  return (
    <div {...backdropDismiss(onClose)} className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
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
              disabled={!isCreate && !canSwapField}
              value={
                isCreate
                  ? selectedField
                  : isEditFixed
                    ? modal.key
                    : CUSTOM_OPTION
              }
              onChange={(event) => {
                if (isCreate) {
                  setSelectedField(event.target.value);
                  if (event.target.value) setFieldRequiredError(false);
                  return;
                }
                if (!isEditFixed) return;
                const next = event.target.value;
                if (next === modal.key) return;
                if (next === CUSTOM_OPTION) {
                  onSwapToCustom(modal.key);
                } else {
                  onSwapField(modal.key, next as BarcodeContentFieldKey);
                }
                onClose();
              }}
              className={`h-10 rounded-lg border px-3 text-[13px] text-gray-700 outline-none disabled:bg-gray-50 disabled:text-gray-500 ${
                fieldRequiredError ? "border-red-500" : "border-gray-300"
              }`}
            >
              {isCreate ? (
                <>
                  <option value="" disabled>
                    Select field
                  </option>
                  {addableKeys.map((key) => (
                    <option key={key} value={key}>
                      {SYSTEM_FIELD_LABELS[key]}
                    </option>
                  ))}
                  <option value={CUSTOM_OPTION}>Custom</option>
                </>
              ) : isEditFixed ? (
                <>
                  <option value={modal.key}>{SYSTEM_FIELD_LABELS[modal.key]}</option>
                  {addableKeys.map((key) => (
                    <option key={key} value={key}>
                      {SYSTEM_FIELD_LABELS[key]}
                    </option>
                  ))}
                  {canSwapField ? <option value={CUSTOM_OPTION}>Custom</option> : null}
                </>
              ) : (
                <option value={CUSTOM_OPTION}>Custom</option>
              )}
            </select>
            {fieldRequiredError ? (
              <span className="text-[12px] font-medium text-red-600">Required</span>
            ) : null}
          </label>

          {isCreate && !creatingCustom ? (
            <label className="flex flex-col gap-1 text-[12px] text-gray-500">
              Display name
              <input
                type="text"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                placeholder="Optional"
                className="h-10 rounded-lg border border-gray-300 px-3 text-[13px] outline-none focus:border-[#0146AD]"
              />
            </label>
          ) : null}

          {creatingCustom ? (
            <>
              <label className="flex flex-col gap-1 text-[12px] text-gray-500">
                Field name
                <input
                  type="text"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  className="h-10 rounded-lg border border-gray-300 px-3 text-[13px] outline-none focus:border-[#0146AD]"
                  autoFocus
                />
              </label>
              <label className="flex flex-col gap-1 text-[13px] font-semibold text-slate-700">
                Field value
                <input
                  type="text"
                  value={customValue}
                  onChange={(event) => setCustomValue(event.target.value)}
                  placeholder="Field value"
                  className="h-10 rounded-lg border border-gray-300 px-3 text-[13px] font-normal outline-none focus:border-[#0146AD]"
                />
              </label>
              <label className="flex items-center gap-2 text-[13px] text-slate-700">
                <input
                  type="checkbox"
                  checked={customStatic}
                  onChange={() => setCustomStatic((v) => !v)}
                  className="h-4 w-4 rounded border-gray-300 accent-[#2f73d8]"
                />
                Static
              </label>
            </>
          ) : null}

          {fixed ? (
            <>
              <label className="flex flex-col gap-1 text-[12px] text-gray-500">
                Field name
                <input
                  type="text"
                  disabled
                  value={modal.mode === "edit-fixed" ? modal.row : ""}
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
                if (!selectedField) {
                  setFieldRequiredError(true);
                  return;
                }
                if (creatingCustom) {
                  if (!displayName.trim()) return;
                  onCreate(displayName, customValue, customStatic);
                } else {
                  onAddSystemField(selectedField as BarcodeContentFieldKey);
                }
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
