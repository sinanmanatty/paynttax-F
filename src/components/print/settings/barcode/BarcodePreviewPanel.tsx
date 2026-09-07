import { useMemo, useState } from "react";
import { Download, Printer, X } from "lucide-react";
import toast from "react-hot-toast";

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
  };
}

export default function BarcodePreviewPanel() {
  const { settings, updateSetting } = usePrintSettings();
  const { openPrintForm } = usePrintModal();
  // See BarcodeFieldsPanel — normalize rather than `?? defaultBarcodeSettings`,
  // since settings.barcodeSettings can be a non-null but partial/stale shape.
  const designer = normalizeBarcodeSettings(settings.barcodeSettings);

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

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <h3 className="text-[15px] font-semibold text-slate-700">
            Barcode list
          </h3>

          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-[12px] text-gray-500">
              Label design
              <select
                value={presetKey ?? ""}
                onChange={(event) => handlePresetChange(event.target.value)}
                className="h-9 min-w-[220px] rounded-lg border border-gray-300 px-2 text-[13px] outline-none focus:border-[#0146AD]"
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

            <button
              type="button"
              onClick={handleDownloadZip}
              disabled={zipping}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 text-[13px] font-medium text-slate-600 hover:border-[#2f73d8] hover:text-[#2f73d8] disabled:opacity-60"
            >
              <Download size={14} />
              {zipping ? "Zipping…" : "Download ZIP"}
            </button>

            <label className="flex flex-col gap-1 text-[12px] text-gray-500">
              Print for
              <select
                value={printFor}
                onChange={(event) =>
                  setPrintFor(event.target.value as typeof printFor)
                }
                className="h-9 min-w-[180px] rounded-lg border border-gray-300 px-2 text-[13px] outline-none focus:border-[#0146AD]"
              >
                {PRINT_FOR_OPTIONS.map((option) => (
                  <option key={option.key} value={option.key}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={handlePrintAll}
              className="flex h-9 items-center gap-1.5 rounded-lg bg-[#2f73d8] px-3 text-[13px] font-medium text-white hover:bg-[#255fb3]"
            >
              <Printer size={14} />
              Print all
            </button>
          </div>
        </div>

        <div className="flex justify-end">
          <BarcodeDesignLabel label={samplePreviewLabel} settings={designer} />
        </div>

        {printFor === "label_printer" ? (
          <p className="mt-3 text-[11px] text-gray-500">
            Layout: 1 column, single strip per pass. Use the Barcode Designer
            tab for label size, gaps, and contents.
          </p>
        ) : null}
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <p className="mb-2 text-[12px] font-medium text-slate-600">
          Add item
        </p>
        <div className="max-w-md rounded-lg border border-gray-300 px-1">
          <ProductSearchInput onSelect={handleAddProduct} />
        </div>
      </div>

      {items.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item, index) => (
            <div
              key={`${item.code}-${index}`}
              className="relative rounded-xl border border-gray-200 bg-white p-4"
            >
              <button
                type="button"
                onClick={() => handleRemove(index)}
                className="absolute right-2 top-2 rounded-full p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                aria-label="Remove"
              >
                <X size={14} />
              </button>
              <div className="flex justify-center">
                <BarcodeDesignLabel label={item} settings={designer} />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-gray-300 bg-[#fafafa] p-8 text-center text-[13px] text-gray-400">
          No items in the barcode list yet — search and add products above.
        </div>
      )}
    </div>
  );
}
