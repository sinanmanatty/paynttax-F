import { useMemo, useState } from "react";
import { Download, Printer, Search, X } from "lucide-react";
import toast from "react-hot-toast";

import { usePrintCompanyProfile } from "../../../../utils/printCompanyProfile";
import { usePrintSettings } from "../../../../context/PrintSettingsContext";
import { usePrintModal } from "../../../../context/PrintModalContext";
import ProductSearchInput from "../../../common/ProductSearchInput";
import BarcodeDesignLabel from "./BarcodeDesignLabel";
import {
  LABEL_PRESETS,
  applyLabelPreset,
  matchLabelPreset,
  normalizeBarcodeSettings,
  type BarcodeLabelData,
} from "./barcodeDesignerTypes";
import { downloadBarcodeZip } from "./zipBarcodeLabels";

type PickedProduct = {
  id: number;
  name?: string;
  product_name?: string;
  local_name?: string;
  code?: string;
  product_code?: string;
  barcode?: string;
  barcode_type?: string;
  selling_price_exc_tax?: number;
  selling_price_inc_tax?: number;
  min_selling_rate?: number;
  max_selling_rate?: number;
  unit_name?: string | null;
  manufacturer_name?: string | null;
  category_name?: string | null;
};

const samplePreviewLabel: BarcodeLabelData = {
  name: "PREMIUM COTTON T-SHIRT",
  itemLocalName: "قميص قطني فاخر",
  code: "TSHIRT001",
  itemCode: "TSHIRT001",
  barcode: "8901234567890",
  barcodeType: "code128",
  price: 12.5,
  taxExclusiveRate: 11.9,
  minSellingRate: 10,
  maxSellingRate: 15,
  companyName: "ABC Traders Pvt. Ltd.",
  companyLocalName: "شركة ايه بي سي للتجارة",
  unitName: "Nos",
  manufacturerName: "ABC Mills",
  categoryName: "Apparel",
};

const PRINT_FOR_OPTIONS = [
  { key: "a4", label: "Standard printer (A4)" },
  { key: "label_printer", label: "Barcode / label printer" },
] as const;

// NOTE: companyName/companyLocalName aren't populated here — ProductSearchInput
// only returns product fields, no company profile lookup. This page's "print
// all" path has always sent labels through without company info (same gap
// pre-dates this change); Product Master's own print/Purchase's print label
// flows are the ones that carry company profile data through.
function productToLabel(product: PickedProduct): BarcodeLabelData {
  return {
    name: product.name ?? product.product_name ?? "",
    itemLocalName: product.local_name ?? null,
    code: product.code ?? product.product_code ?? "",
    itemCode: product.code ?? product.product_code ?? "",
    barcode: product.barcode || product.code || product.product_code || "",
    barcodeType: product.barcode_type,
    price: product.selling_price_inc_tax ?? product.selling_price_exc_tax ?? null,
    taxExclusiveRate: product.selling_price_exc_tax ?? null,
    minSellingRate: product.min_selling_rate ?? null,
    maxSellingRate: product.max_selling_rate ?? null,
    unitName: product.unit_name ?? null,
    manufacturerName: product.manufacturer_name ?? null,
    categoryName: product.category_name ?? null,
  };
}

export default function BarcodePreviewPanel() {
  const { settings, updateSetting } = usePrintSettings();
  const { openPrintForm } = usePrintModal();
  // See BarcodeFieldsPanel — normalize rather than `?? defaultBarcodeSettings`,
  // since settings.barcodeSettings can be a non-null but partial/stale shape.
  const companyProfile = usePrintCompanyProfile();
  // Only a successfully loaded tenant currency; never the neutral fallback.
  const currencySymbol = companyProfile.currencyResolved ? companyProfile.currencySymbol : undefined;
  const designer = normalizeBarcodeSettings(settings.barcodeSettings, currencySymbol);

  const [items, setItems] = useState<BarcodeLabelData[]>([]);
  const [printFor, setPrintFor] = useState<(typeof PRINT_FOR_OPTIONS)[number]["key"]>("a4");
  const [zipping, setZipping] = useState(false);

  const presetKey = useMemo(() => matchLabelPreset(designer), [designer]);

  const handlePresetChange = (key: string) => {
    const preset = LABEL_PRESETS.find((p) => p.key === key);
    if (!preset) return;
    updateSetting("barcodeSettings", applyLabelPreset(designer, preset));
  };

  const handleAddProduct = (product: PickedProduct) => {
    const label = productToLabel(product);
    setItems((prev) => {
      if (prev.some((item) => item.code === label.code && item.name === label.name)) {
        return prev;
      }
      return [...prev, label];
    });
  };

  const handleRemove = (index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleDownloadZip = async () => {
    if (items.length === 0) {
      toast.error("Add at least one item to the barcode list first");
      return;
    }
    setZipping(true);
    try {
      const { included, skipped } = await downloadBarcodeZip(items, designer);
      if (included === 0) {
        toast.error("None of the selected items had an encodable barcode");
      } else if (skipped > 0) {
        toast.success(
          `Downloaded ${included} label${included === 1 ? "" : "s"} — skipped ${skipped} with no barcode`,
        );
      } else {
        toast.success(`Downloaded ${included} label${included === 1 ? "" : "s"}`);
      }
    } catch {
      toast.error("Could not build the ZIP — check your connection and try again");
    } finally {
      setZipping(false);
    }
  };

  const handlePrintAll = () => {
    if (items.length === 0) {
      toast.error("Add at least one item to the barcode list first");
      return;
    }
    openPrintForm("barcode", {
      title: "Barcode Labels",
      labels: items,
      columns: printFor === "label_printer" ? 1 : undefined,
    });
  };

  const previewLabel = items[items.length - 1] ?? samplePreviewLabel;

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        {/* ── Label Queue ────────────────────────────────────────────── */}
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <h3 className="mb-3 text-[13px] font-semibold text-slate-700">
            Label Queue
          </h3>

          <div className="relative max-w-md">
            <Search
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <div className="rounded-lg border border-gray-300 pl-8 pr-1">
              <ProductSearchInput onSelect={handleAddProduct} />
            </div>
          </div>

          <div className="mt-4 space-y-2">
            {items.length > 0 ? (
              items.map((item, index) => (
                <div
                  key={`${item.code}-${index}`}
                  className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 bg-[#fafafa] px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-slate-700">
                      {item.name || "—"}
                    </p>
                    <p className="truncate text-[11px] text-gray-500">
                      {item.code || item.barcode || "—"}
                      {item.price != null ? ` · ${designer.fields.cursymbol.label || currencySymbol || ""} ${item.price}` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemove(index)}
                    aria-label="Remove"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-gray-400 hover:bg-gray-100 hover:text-red-600"
                  >
                    <X size={14} />
                  </button>
                </div>
              ))
            ) : (
              <div className="rounded-lg border border-dashed border-gray-300 bg-[#fafafa] px-4 py-8 text-center">
                <p className="text-[13px] font-medium text-slate-500">
                  No labels added yet
                </p>
                <p className="mt-1 text-[12px] text-gray-400">
                  Search for a product to start printing labels.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* ── Print Setup ────────────────────────────────────────────── */}
        <div className="h-fit rounded-xl border border-gray-200 bg-white p-5">
          <h3 className="mb-3 text-[13px] font-semibold text-slate-700">
            Print Setup
          </h3>

          <div className="space-y-3">
            <label className="flex flex-col gap-1 text-[12px] text-gray-500">
              Label Design
              <select
                value={presetKey ?? ""}
                onChange={(event) => handlePresetChange(event.target.value)}
                className="h-9 rounded-lg border border-gray-300 px-2 text-[13px] outline-none focus:border-[#0146AD]"
              >
                <option value="" disabled>
                  {presetKey ? "" : "Custom"}
                </option>
                {LABEL_PRESETS.map((preset) => (
                  <option key={preset.key} value={preset.key}>
                    {preset.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-[12px] text-gray-500">
              Printer
              <select
                value={printFor}
                onChange={(event) =>
                  setPrintFor(event.target.value as typeof printFor)
                }
                className="h-9 rounded-lg border border-gray-300 px-2 text-[13px] outline-none focus:border-[#0146AD]"
              >
                {PRINT_FOR_OPTIONS.map((option) => (
                  <option key={option.key} value={option.key}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            {printFor === "label_printer" ? (
              <p className="text-[11px] text-gray-500">
                Layout: 1 column, single strip per pass. Use the Designer tab
                for label size, gaps, and contents.
              </p>
            ) : null}
          </div>

          <div className="mt-4 space-y-2 border-t border-gray-100 pt-4">
            <button
              type="button"
              onClick={handlePrintAll}
              className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#0146AD] text-[13px] font-medium text-white hover:bg-[#003f98]"
            >
              <Printer size={14} />
              Print All
            </button>
            <button
              type="button"
              onClick={handleDownloadZip}
              disabled={zipping}
              className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-gray-300 bg-white text-[13px] font-medium text-slate-600 hover:border-[#0146AD] hover:text-[#0146AD] disabled:opacity-60"
            >
              <Download size={14} />
              {zipping ? "Zipping…" : "Download ZIP"}
            </button>
          </div>
        </div>
      </div>

      {/* ── Label Preview / Sheet Preview ───────────────────────────── */}
      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <h3 className="mb-3 text-[13px] font-semibold text-slate-700">
          Label Preview
        </h3>
        <div className="flex flex-col items-center rounded-lg bg-[#f5f6f8] p-6">
          <BarcodeDesignLabel label={previewLabel} settings={designer} />
          <p className="mt-3 text-[11px] text-gray-500">
            {designer.labelWidth} × {designer.labelHeight} mm ·{" "}
            {designer.columns} labels per row · {designer.dpi} DPI
          </p>
        </div>

        {items.length > 1 ? (
          <div className="mt-4 grid gap-4 border-t border-gray-100 pt-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item, index) => (
              <div
                key={`sheet-${item.code}-${index}`}
                className="flex justify-center rounded-lg border border-gray-200 bg-[#f5f6f8] p-4"
              >
                <BarcodeDesignLabel label={item} settings={designer} />
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
