import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";

import { usePrintCompanyProfile } from "../../../../utils/printCompanyProfile";
import { usePrintSettings } from "../../../../context/PrintSettingsContext";
import {
  ADDABLE_SYSTEM_FIELD_KEYS,
  normalizeBarcodeSettings,
  type BarcodeContentFieldKey,
  type BarcodeContentFieldSetting,
  type BarcodeDesignerSettings,
  type CustomBarcodeField,
} from "./barcodeDesignerTypes";
import { buildFieldRows } from "./barcodeFieldRows";
import BarcodeFieldModal, {
  newCustomFieldId,
  type ModalState,
} from "./BarcodeFieldModal";

/** Fields tab — table of the content lines a label can print, matching the
 * reference Barcode Fields screen: Field Name / Field Value / Static /
 * Actions columns, a Create button for adding custom fields, and a
 * Create/Edit modal (not inline editing) for changing a row's value. The 9
 * built-in fields can't be renamed or deleted; custom fields (added via
 * Create) support both. */
export default function BarcodeFieldsPanel() {
  const { settings, updateSetting } = usePrintSettings();
  // normalizeBarcodeSettings (not just `?? defaultBarcodeSettings`) — the
  // synchronous localStorage hydration on mount, and the GET-failure
  // fallback in PrintSettingsContext, can both leave settings.barcodeSettings
  // as a non-null but partial/stale-shape object (e.g. missing a `fields.*`
  // key added since it was saved), which would otherwise throw here.
  const companyProfile = usePrintCompanyProfile();
  // Only a successfully loaded tenant currency; never the neutral fallback.
  const currencySymbol = companyProfile.currencyResolved ? companyProfile.currencySymbol : undefined;
  const designer = normalizeBarcodeSettings(settings.barcodeSettings, currencySymbol);
  const [modal, setModal] = useState<ModalState | null>(null);

  const save = (next: BarcodeDesignerSettings) =>
    updateSetting("barcodeSettings", next);

  const patchField = (
    key: BarcodeContentFieldKey,
    partial: Partial<BarcodeContentFieldSetting>,
  ) => {
    save({
      ...designer,
      fields: { ...designer.fields, [key]: { ...designer.fields[key], ...partial } },
    });
  };

  const patchCustom = (id: string, partial: Partial<CustomBarcodeField>) => {
    save({
      ...designer,
      customFields: designer.customFields.map((field) =>
        field.id === id ? { ...field, ...partial } : field,
      ),
    });
  };

  const deleteCustom = (id: string) => {
    save({
      ...designer,
      customFields: designer.customFields.filter((field) => field.id !== id),
    });
  };

  // isStatic mirrors the existing edit-custom modal's "Static" checkbox,
  // which is really this field's print-visibility toggle (same dual-duty
  // "Static" naming the fixed-field rows use — see BarcodeFieldModal.tsx).
  const createCustom = (name: string, value: string, isStatic: boolean) => {
    const field: CustomBarcodeField = {
      id: newCustomFieldId(),
      name: name.trim() || "Custom Field",
      value,
      visible: isStatic,
      fontSize: 9,
      fontFamily: "Arial",
      color: "#000000",
      italic: false,
      weight: "normal",
    };
    save({ ...designer, customFields: [...designer.customFields, field] });
  };

  const addableKeys = ADDABLE_SYSTEM_FIELD_KEYS.filter(
    (key) => !designer.activeFields.includes(key),
  );

  const addSystemField = (key: BarcodeContentFieldKey) => {
    save({
      ...designer,
      activeFields: [...designer.activeFields, key],
      fields: { ...designer.fields, [key]: { ...designer.fields[key], visible: true } },
    });
  };

  // Swaps an active row's field key in place (same position in
  // activeFields) — old key deactivated, new key activated with its own
  // stored styling (not the old key's, since they're different fields with
  // different default appearance).
  const swapField = (oldKey: BarcodeContentFieldKey, newKey: BarcodeContentFieldKey) => {
    save({
      ...designer,
      activeFields: designer.activeFields.map((k) => (k === oldKey ? newKey : k)),
      fields: {
        ...designer.fields,
        [oldKey]: { ...designer.fields[oldKey], visible: false },
        [newKey]: { ...designer.fields[newKey], visible: true },
      },
    });
  };

  const swapToCustom = (oldKey: BarcodeContentFieldKey) => {
    const field: CustomBarcodeField = {
      id: newCustomFieldId(),
      name: "Custom Field",
      value: "",
      visible: true,
      fontSize: 9,
      fontFamily: "Arial",
      color: "#000000",
      italic: false,
      weight: "normal",
    };
    save({
      ...designer,
      activeFields: designer.activeFields.filter((k) => k !== oldKey),
      fields: { ...designer.fields, [oldKey]: { ...designer.fields[oldKey], visible: false } },
      customFields: [...designer.customFields, field],
    });
    setModal({ mode: "edit-custom", id: field.id });
  };

  const removeSystemField = (key: BarcodeContentFieldKey) => {
    save({
      ...designer,
      activeFields: designer.activeFields.filter((active) => active !== key),
      fields: { ...designer.fields, [key]: { ...designer.fields[key], visible: false } },
    });
  };

  return (
    <div className="rounded-xl border border-gray-200 bg-white">
      <div className="flex items-center justify-between px-5 py-4">
        <div>
          <h3 className="text-[15px] font-semibold text-slate-700">
            Label Data Fields
          </h3>
          <p className="mt-0.5 text-[12px] text-gray-500">
            Control which product information is available to barcode layouts.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModal({ mode: "create" })}
          className="flex h-9 items-center gap-1.5 rounded-lg bg-[#0146AD] px-4 text-[13px] font-medium text-white hover:bg-[#003f98]"
        >
          <Plus size={14} />
          Add Field
        </button>
      </div>

      <table className="w-full text-left text-[13px]">
        <thead>
          <tr className="border-y border-gray-100 bg-gray-50 text-[12px] font-semibold uppercase tracking-wide text-slate-500">
            <th className="px-5 py-3">Field</th>
            <th className="px-5 py-3">Display Label / Prefix</th>
            {/* This checkbox is the field's on-label visibility toggle (it
                shows/hides the field, or — for prefix fields — the prefix
                text). It is not a "fixed text vs dynamic product data"
                switch, so it keeps its existing name rather than being
                relabeled Dynamic/Fixed, which would misdescribe what it
                does. */}
            <th className="px-5 py-3">Show on Label</th>
            <th className="px-5 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {buildFieldRows(designer.activeFields).map(({ key, row, editsPrefix }) => {
            const field = designer.fields[key];
            const staticChecked = editsPrefix ? !!field.showLabel : field.visible;
            const canHaveValue = editsPrefix || key === "cursymbol";
            const fieldValue = canHaveValue ? field.label || "–" : "–";
            // cursymbol is the one fixed default row (matches the reference
            // app, whose Field dropdown never offers a currency-symbol
            // field either) — every other row was added via Create and can
            // be removed the same way it was added.
            const removable = key !== "cursymbol";

            return (
              <tr key={`${key}-${row}`} className="border-b border-gray-100">
                <td className="px-5 py-3 font-medium text-[#0146AD]">{row}</td>
                <td className="px-5 py-3 text-gray-600">{fieldValue}</td>
                <td className="px-5 py-3">
                  <input
                    type="checkbox"
                    checked={staticChecked}
                    onChange={() =>
                      editsPrefix
                        ? patchField(key, { showLabel: !field.showLabel })
                        : patchField(key, { visible: !field.visible })
                    }
                    className="h-4 w-4 rounded border-gray-300 accent-[#2f73d8]"
                  />
                </td>
                <td className="px-5 py-3">
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setModal({ mode: "edit-fixed", key, editsPrefix, row })}
                      aria-label={`Edit ${row}`}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-200 text-[#0146AD] hover:bg-blue-50"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      disabled={!removable}
                      onClick={removable ? () => removeSystemField(key) : undefined}
                      title={removable ? undefined : "Fixed default field — cannot be removed"}
                      aria-label={`Delete ${row}`}
                      className={
                        removable
                          ? "flex h-8 w-8 items-center justify-center rounded-full border border-gray-200 text-red-600 hover:bg-red-50"
                          : "flex h-8 w-8 cursor-not-allowed items-center justify-center rounded-full border border-gray-200 text-gray-300"
                      }
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}

          {designer.customFields.map((field) => (
            <tr key={field.id} className="border-b border-gray-100">
              <td className="px-5 py-3 font-medium text-[#0146AD]">{field.name}</td>
              <td className="px-5 py-3 text-gray-600">{field.value || "–"}</td>
              <td className="px-5 py-3">
                <input
                  type="checkbox"
                  checked={field.visible}
                  onChange={() => patchCustom(field.id, { visible: !field.visible })}
                  className="h-4 w-4 rounded border-gray-300 accent-[#2f73d8]"
                />
              </td>
              <td className="px-5 py-3">
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setModal({ mode: "edit-custom", id: field.id })}
                    aria-label={`Edit ${field.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-200 text-[#0146AD] hover:bg-blue-50"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteCustom(field.id)}
                    aria-label={`Delete ${field.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-200 text-red-600 hover:bg-red-50"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {modal ? (
        <BarcodeFieldModal
          modal={modal}
          designer={designer}
          addableKeys={addableKeys}
          onClose={() => setModal(null)}
          onCreate={createCustom}
          onAddSystemField={addSystemField}
          onSwapField={swapField}
          onSwapToCustom={swapToCustom}
          onPatchField={patchField}
          onPatchCustom={patchCustom}
        />
      ) : null}
    </div>
  );
}
