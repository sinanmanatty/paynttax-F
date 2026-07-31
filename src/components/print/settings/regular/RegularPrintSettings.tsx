import { useEffect, useRef, useState } from "react";
import { Minus, Pencil, Plus, X } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { usePrintSettings } from "../../../../context/PrintSettingsContext";
import {
  getPrintSettings,
  savePrintSettings,
} from "../../../../services/printSettingsService";

type SettingItem =
  | { type: "toggle"; label: string; buttonLabel?: string }
  | { type: "copies"; label: "Copies In Sales Print" }
  | { type: "action"; label: string; actionLabel: string }
  | { type: "select"; label: string; key: "posPaperType" | "paperSize" };

type RegularPrintSettingsState = {
  actionTexts: Record<string, string>;
  copiesInSalesPrint: number;
  toggles: Record<string, boolean>;
};

const settingItems: SettingItem[] = [
  {
    type: "action",
    label: "Choose Invoice Design",
    actionLabel: "Choose Invoice Design",
  },
  { type: "select", label: "Default Paper Type In POS", key: "posPaperType" },
  { type: "select", label: "Paper Size", key: "paperSize" },
  { type: "toggle", label: "Enable T&C in Sales" },
  { type: "toggle", label: "Enable T&C In POS" },
  { type: "toggle", label: "Enable T&C in Service" },
  {
    type: "toggle",
    label: "Enable T&C in Quotation",
    buttonLabel: "Terms & Condition",
  },
  { type: "toggle", label: "Enable T & C In Service Quotation" },
  {
    type: "toggle",
    label: "Enable T&C in Delivery Note",
    buttonLabel: "Terms & Condition",
  },
  { type: "toggle", label: "Enable T&C in Sales Order" },
  { type: "toggle", label: "Footer Message in Sales Print" },
  { type: "toggle", label: "Footer Message in Service Print" },
  {
    type: "toggle",
    label: "Footer Message Quotation in Print",
    buttonLabel: "Footer Message",
  },
  {
    type: "toggle",
    label: "Footer Message DeliveryNote in Print",
    buttonLabel: "Footer Message",
  },
  { type: "toggle", label: "Narration in Sales Print" },
  { type: "toggle", label: "Narration in Service Print" },
  { type: "toggle", label: "Hide Header" },
  { type: "toggle", label: "Hide Footer" },
  { type: "toggle", label: "Enable Outstanding Balance In Sales Print" },
  { type: "toggle", label: "Enable Bank Details" },
  { type: "toggle", label: "Enable Specification" },
  { type: "toggle", label: "Display Amount In Stock Transfer" },
  { type: "toggle", label: "Item Barcode In Print" },
  { type: "toggle", label: "Enable Item Code In Print" },
  { type: "toggle", label: "Enable Covering Letter" },
  { type: "copies", label: "Copies In Sales Print" },
  { type: "toggle", label: "Enable Signature" },
  { type: "toggle", label: "Enable Seal" },
  { type: "toggle", label: "Enable Seal & Sign In Vouchers" },
  { type: "toggle", label: "Enable Ledger Balance in Voucher" },
  { type: "toggle", label: "Enable Alternative Unit Name" },
  { type: "toggle", label: "Enable Alternative Item Name" },
  { type: "toggle", label: "Enable Local Language In Print" },
  { type: "toggle", label: "Enable Delivery Note Print In Sale" },
  { type: "toggle", label: "Enable Material Receipt Note" },
  { type: "toggle", label: "Enable Packing List" },
  { type: "toggle", label: "Enable Paymode In Print" },
  { type: "toggle", label: "Enable CRN / License No In Print" },
  { type: "toggle", label: "Enable Stock Location In Print" },
  { type: "toggle", label: "Change Quotation Heading to Proforma invoice" },
  { type: "toggle", label: "Change Sale Order Heading to Proforma invoice" },
  { type: "toggle", label: "Change Purchase Reutrn Heading to Debit Note" },
  { type: "toggle", label: "Change Sale Reutrn Heading to Credit Note" },
  { type: "toggle", label: "Change Delivery Note Heading to Consignment Note" },
  { type: "toggle", label: "Change Delivery Note Heading to Job Completion" },
  { type: "toggle", label: "Change Template Color" },
  { type: "toggle", label: "Enable Template Color From Logo" },
  { type: "toggle", label: "Enable Alias Name Instead of Item Name" },
  { type: "toggle", label: "Enable Part Number In Print" },
  { type: "toggle", label: "Enable Adjustment Details In Print" },
  { type: "toggle", label: "Enable Ref No In Vouchers" },
  { type: "toggle", label: "Enable Receiver Signature In Print" },
  { type: "toggle", label: "Enable Invoice Time" },
  { type: "toggle", label: "Enable Credit Period & Due Date" },
  { type: "toggle", label: "Enable Delivery Details" },
  { type: "toggle", label: "Enable Sale Order Details" },
  { type: "toggle", label: "Enable Purchase Order Details" },
  { type: "toggle", label: "Enable Alternative Bar Code In Print" },
  { type: "toggle", label: "Enable Unit In Print" },
  { type: "toggle", label: "Enable Scope of Service" },
  { type: "toggle", label: "Hide Batch Details In Print" },
  { type: "toggle", label: "Template Customization" },
  { type: "toggle", label: "Enable Custom QR" },
  { type: "toggle", label: "Enable Before Ledger Balance In Print" },
];

const defaultSettings: RegularPrintSettingsState = {
  actionTexts: {},
  copiesInSalesPrint: 1,
  toggles: Object.fromEntries(
    settingItems
      .filter((item) => item.type === "toggle")
      .map((item) => [item.label, false]),
  ),
};

function ToggleSwitch({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onChange}
      className={`flex h-8 w-[62px] items-center rounded-full px-1 text-[10px] font-bold shadow-inner transition ${
        checked ? "bg-green-500 text-white" : "bg-gray-200 text-gray-600"
      }`}
    >
      <span
        className={`h-6 w-6 rounded-full bg-white shadow transition ${
          checked ? "translate-x-7" : "translate-x-0"
        }`}
      />
      <span className={checked ? "-ml-5" : "ml-1"}>
        {checked ? "ON" : "OFF"}
      </span>
    </button>
  );
}

export default function RegularPrintSettings({
  search = "",
}: {
  search?: string;
}) {
  const navigate = useNavigate();
  const { settings: printSettings, updateSetting } = usePrintSettings();
  const hydrated = useRef(false);

  const [settings, setSettings] = useState<RegularPrintSettingsState>(defaultSettings);
  const [editLabel, setEditLabel] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");

  useEffect(() => {
    const saved = localStorage.getItem("regularPrintSettings");
    if (saved) {
      const parsed = JSON.parse(saved);

      setSettings({
        actionTexts: {
          ...defaultSettings.actionTexts,
          ...(parsed.actionTexts || {}),
        },
        copiesInSalesPrint:
          parsed.copiesInSalesPrint || defaultSettings.copiesInSalesPrint,
        toggles: {
          ...defaultSettings.toggles,
          ...(parsed.toggles || {}),
        },
      });
    }

    getPrintSettings()
      .then((response) => {
        const backendSettings = response.data.data?.regular_settings
          ?.regular_panel as Partial<RegularPrintSettingsState> | undefined;

        if (!backendSettings) return;

        setSettings({
          actionTexts: {
            ...defaultSettings.actionTexts,
            ...(backendSettings.actionTexts || {}),
          },
          copiesInSalesPrint:
            backendSettings.copiesInSalesPrint ||
            defaultSettings.copiesInSalesPrint,
          toggles: {
            ...defaultSettings.toggles,
            ...(backendSettings.toggles || {}),
          },
        });
      })
      .catch(() => {
        // Local storage remains the offline/dev fallback.
      })
      .finally(() => {
        hydrated.current = true;
      });
  }, []);

  useEffect(() => {
    localStorage.setItem("regularPrintSettings", JSON.stringify(settings));

    if (!hydrated.current) return;

    savePrintSettings({
      print_mode: "regular",
      regular_settings: {
        regular_panel: settings as unknown as Record<string, unknown>,
      },
    }).catch(() => {
      // Local save has already succeeded.
    });
  }, [settings]);

  const filteredItems = settingItems.filter((item) =>
    item.label.toLowerCase().includes(search.trim().toLowerCase()),
  );

  const updateToggle = (label: string) => {
    setSettings((prev) => ({
      ...prev,
      toggles: {
        ...prev.toggles,
        [label]: !prev.toggles[label],
      },
    }));
  };

  const updateCopies = (type: "inc" | "dec") => {
    setSettings((prev) => ({
      ...prev,
      copiesInSalesPrint:
        type === "inc"
          ? prev.copiesInSalesPrint + 1
          : Math.max(1, prev.copiesInSalesPrint - 1),
    }));
  };

  const openEditLabel = (label: string) => {
    setEditLabel(label);
    setEditValue(settings.actionTexts[label] || "");
  };

  const saveEditLabel = () => {
    if (!editLabel) return;
    setSettings((prev) => ({
      ...prev,
      actionTexts: {
        ...prev.actionTexts,
        [editLabel]: editValue,
      },
    }));
    setEditLabel(null);
  };

  return (
    <>
    {editLabel && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
        <div className="w-[380px] rounded-xl bg-white p-5 shadow-xl">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-[14px] font-semibold text-slate-800">{editLabel}</h3>
            <button type="button" onClick={() => setEditLabel(null)} className="text-slate-400 hover:text-slate-600">
              <X size={18} />
            </button>
          </div>
          <input
            className="input w-full"
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && saveEditLabel()}
            autoFocus
          />
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={() => setEditLabel(null)} className="rounded-lg border border-gray-300 px-4 py-2 text-sm hover:bg-gray-50">
              Cancel
            </button>
            <button type="button" onClick={saveEditLabel} className="rounded-lg bg-[#0072bc] px-4 py-2 text-sm font-semibold text-white hover:bg-[#005f9e]">
              Save
            </button>
          </div>
        </div>
      </div>
    )}
    <div className="mx-auto w-full max-w-[980px] space-y-2">
      {filteredItems.map((item) => {
        if (item.type === "action") {
          return (
            <div
              key={item.label}
              className="flex min-h-[48px] items-center justify-between rounded-xl border-l-4 border-green-500 bg-white px-4 py-1.5 shadow-sm"
            >
              <span className="text-[13px] font-semibold text-[#061b44]">
                {item.label}
              </span>
              <button
                type="button"
                onClick={() => navigate("/settings/print/templates")}
                className="h-8 rounded-md bg-[#0073c8] px-4 text-xs font-semibold text-white hover:bg-[#005fa6]"
              >
                {item.actionLabel}
              </button>
            </div>
          );
        }

        if (item.type === "select") {
          const value =
            item.key === "posPaperType"
              ? printSettings.posPaperType
              : printSettings.paperSize;

          return (
            <div
              key={item.label}
              className="flex min-h-[48px] items-center justify-between rounded-xl border-l-4 border-green-500 bg-white px-4 py-1.5 shadow-sm"
            >
              <span className="text-[13px] font-semibold text-[#061b44]">
                {item.label}
              </span>
              <select
                value={value}
                onChange={(event) =>
                  updateSetting(item.key, event.target.value as any)
                }
                className="h-8 w-[190px] rounded-lg border border-gray-300 bg-white px-3 text-[13px] text-[#061b44]"
              >
                {item.key === "posPaperType" ? (
                  <>
                    <option value="Thermal">Thermal</option>
                    <option value="Regular">Regular</option>
                  </>
                ) : (
                  <>
                    <option value="A4">A4</option>
                    <option value="A5">A5</option>
                    <option value="Letter">Letter</option>
                  </>
                )}
              </select>
            </div>
          );
        }

        if (item.type === "copies") {
          return (
            <div
              key={item.label}
              className="flex min-h-[48px] items-center justify-between rounded-xl border-l-4 border-green-500 bg-white px-4 py-1.5 shadow-sm"
            >
              <span className="text-[13px] font-semibold text-[#061b44]">
                {item.label}
              </span>
              <div className="flex items-center gap-5 text-[#0146AD]">
                <button type="button" onClick={() => updateCopies("dec")}>
                  <Minus size={18} />
                </button>
                <span className="min-w-5 text-center text-[13px] font-semibold">
                  {settings.copiesInSalesPrint}
                </span>
                <button type="button" onClick={() => updateCopies("inc")}>
                  <Plus size={18} />
                </button>
              </div>
            </div>
          );
        }

        const enabled = Boolean(settings.toggles[item.label]);

        return (
          <div
            key={item.label}
            className={`flex min-h-[48px] items-center justify-between rounded-xl border-l-4 bg-white px-4 py-1.5 shadow-sm ${
              enabled ? "border-green-500" : "border-red-500"
            }`}
          >
            <span
              className={`text-[13px] font-semibold ${enabled ? "text-[#061b44]" : "text-gray-600"}`}
            >
              {item.label}
            </span>

            <div className="flex items-center gap-4">
              {item.buttonLabel && enabled && (
                <button
                  type="button"
                  onClick={() => openEditLabel(item.buttonLabel!)}
                  className="flex h-8 items-center gap-2 rounded-md bg-orange-500 px-4 text-xs font-semibold text-white shadow hover:bg-orange-600"
                >
                  <Pencil size={15} />
                  {item.buttonLabel}
                </button>
              )}

              <ToggleSwitch
                checked={enabled}
                onChange={() => updateToggle(item.label)}
              />
            </div>
          </div>
        );
      })}
    </div>
    </>
  );
}
