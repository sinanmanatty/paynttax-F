import {
  encodeBarcode,
  code39ToSvgPath,
  getEan13DisplayValue,
} from "../../../utils/barcode";
import BarcodeDesignLabel from "../settings/barcode/BarcodeDesignLabel";
import type {
  BarcodeDesignerSettings,
  BarcodeLabelData,
} from "../settings/barcode/barcodeDesignerTypes";

export type BarcodeLabel = BarcodeLabelData;

export type BarcodePrintData = {
  title?: string;
  labels?: BarcodeLabel[];
  /** Overrides settings.columns for this print job only (e.g. the Barcode
   * Preview tab's "Barcode / label printer" mode prints a single strip). */
  columns?: 1 | 2 | 3 | 4;
};

type BarcodePrintFormProps = {
  data: BarcodePrintData;
  /** Saved designer settings. When absent/undefined, falls back to the
   * legacy fixed 3-column layout. */
  settings?: BarcodeDesignerSettings | null;
};

const COLUMN_CLASSES: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-2",
  3: "grid-cols-3",
  4: "grid-cols-4",
};

/** Legacy fixed-layout label card (fallback when no designer settings). */
function BarcodeCard({ label }: { label: BarcodeLabel }) {
  const value = label.barcode || label.code || "";
  // Same fix as BarcodeDesignLabel.tsx/zipBarcodeLabels.ts: EAN-13 bars
  // always encode a freshly computed check digit, discarding whatever the
  // 13th digit in the raw stored value was — printed text must show that
  // same corrected value, not the raw one, or it disagrees with what a
  // scanner reads off the bars right next to it.
  const isEan13 = (label.barcodeType || "").toLowerCase() === "ean13";
  const displayValue = isEan13 ? getEan13DisplayValue(value) ?? value : value;
  const elements = encodeBarcode(value, label.barcodeType);
  const svg = elements ? code39ToSvgPath(elements, 1.6, 40) : null;
  const text = (label.name || value).trim();

  return (
    <div className="flex flex-col items-center justify-between gap-1 rounded-md border border-dashed border-gray-400 p-2 text-black">
      <div className="line-clamp-2 h-7 w-full text-center text-[9px] font-semibold leading-tight">
        {text}
      </div>
      {svg ? (
        <svg
          width={svg.totalWidth}
          height={48}
          viewBox={`0 0 ${svg.totalWidth} 48`}
          className="max-w-full"
        >
          <path d={svg.d} fill="black" />
        </svg>
      ) : (
        <div className="flex h-10 items-center text-[9px] text-gray-400">
          No barcode
        </div>
      )}
      {value && (
        <div className="font-mono text-[9px] tracking-wider">{displayValue}</div>
      )}
    </div>
  );
}

export default function BarcodePrintForm({
  data,
  settings,
}: BarcodePrintFormProps) {
  const title = data?.title || "Barcode Labels";
  const labels = Array.isArray(data?.labels) ? data.labels : [];
  const useDesign = !!settings;

  return (
    <div className="bg-white p-6 text-black">
      <div className="mb-4 text-center">
        <h1 className="text-[15px] font-bold">{title}</h1>
        <p className="mt-1 text-[10px] text-gray-600">
          Total Labels: {labels.length}
        </p>
      </div>

      {labels.length === 0 ? (
        <div className="border border-gray-300 p-4 text-center text-[10px] text-gray-500">
          No labels to print
        </div>
      ) : useDesign ? (
        <div
          className={`grid justify-items-center gap-3 ${
            COLUMN_CLASSES[data?.columns ?? settings?.columns ?? 3]
          }`}
        >
          {labels.map((label, index) => (
            <BarcodeDesignLabel
              key={`${label.barcode || label.code || ""}-${index}`}
              label={label}
              settings={settings}
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-3">
          {labels.map((label, index) => (
            <BarcodeCard
              key={`${label.barcode || label.code || ""}-${index}`}
              label={label}
            />
          ))}
        </div>
      )}
    </div>
  );
}
