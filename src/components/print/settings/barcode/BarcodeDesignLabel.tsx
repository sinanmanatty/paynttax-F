import { useMemo } from "react";
import { encodeBarcode, code39ToSvgPath } from "../../../../utils/barcode";
import {
  MM_TO_PX,
  normalizeBarcodeSettings,
  type BarcodeContentFieldSetting,
  type BarcodeDesignerSettings,
  type BarcodeLabelData,
  type CustomBarcodeField,
} from "./barcodeDesignerTypes";

type Props = {
  label: BarcodeLabelData;
  settings: BarcodeDesignerSettings | null | undefined;
};

type Positioned = Pick<
  BarcodeContentFieldSetting,
  "x" | "y" | "align" | "rotation"
>;

function formatPrice(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "";
  const numeric = Number(value);
  if (Number.isNaN(numeric)) return String(value);
  return numeric.toFixed(2);
}

/** A field is pulled out of the normal top-to-bottom stack and drawn at an
 * exact spot once it has an explicit x or y (set via the Designer tab's
 * per-field position/align/rotation controls). Leave both unset to keep it
 * in the automatic flow layout. */
function isPositioned(field: Positioned): boolean {
  return field.x !== undefined || field.y !== undefined;
}

function alignToTextAlign(
  align: Positioned["align"],
): React.CSSProperties["textAlign"] {
  return align ?? "left";
}

/**
 * Renders one barcode label exactly as it will print, honoring the designer
 * settings: label size, content fields, barcode visuals, code text, and
 * per-field manual position/alignment/rotation.
 */
export default function BarcodeDesignLabel({ label, settings: raw }: Props) {
  const settings = normalizeBarcodeSettings(raw);
  const fields = settings.fields;

  const value = label.barcode || label.code || "";
  // Re-encoding is cheap per call, but a Barcode Preview list can render
  // 50-100 of these at once, and any Designer-tab edit (a new settings
  // object reference on every keystroke) re-renders all of them — memoize
  // so only labels whose actual value/type/visual params changed re-encode.
  const svg = useMemo(() => {
    const elements = encodeBarcode(value, label.barcodeType);
    return elements
      ? code39ToSvgPath(elements, settings.moduleWidth, settings.barHeight)
      : null;
  }, [value, label.barcodeType, settings.moduleWidth, settings.barHeight]);

  const widthPx = Math.round(settings.labelWidth * MM_TO_PX);
  const minHeightPx = Math.round(settings.labelHeight * MM_TO_PX);

  const hasPrice =
    fields.price.visible &&
    label.price !== null &&
    label.price !== undefined &&
    label.price !== "";

  const companyNameNode =
    fields.companyName.visible && label.companyName ? (
      <div
        className="w-full truncate text-gray-600"
        style={{ fontSize: fields.companyName.fontSize, textAlign: alignToTextAlign(fields.companyName.align) }}
      >
        {label.companyName}
      </div>
    ) : null;

  const nameNode =
    fields.name.visible && label.name ? (
      <div
        className="line-clamp-2 w-full font-semibold leading-tight"
        style={{ fontSize: fields.name.fontSize, textAlign: alignToTextAlign(fields.name.align) }}
      >
        {label.name}
      </div>
    ) : null;

  const priceNode = hasPrice ? (
    <div
      className="w-full font-medium"
      style={{ fontSize: fields.price.fontSize, textAlign: alignToTextAlign(fields.price.align) }}
    >
      {fields.cursymbol.visible && fields.cursymbol.label
        ? `${fields.cursymbol.label} `
        : ""}
      {formatPrice(label.price)}
    </div>
  ) : null;

  const codeTextNode =
    settings.showText && fields.code.visible && value ? (
      <div
        className="w-full truncate font-mono tracking-wider"
        style={{ fontSize: fields.code.fontSize, textAlign: alignToTextAlign(fields.code.align) }}
      >
        {value}
      </div>
    ) : null;

  const batchNoNode =
    fields.batchNo.visible && label.batchNo ? (
      <div
        className="w-full truncate"
        style={{ fontSize: fields.batchNo.fontSize, textAlign: alignToTextAlign(fields.batchNo.align) }}
      >
        {fields.batchNo.showLabel ? fields.batchNo.label : ""} {label.batchNo}
      </div>
    ) : null;
  const batchNoPositioned = isPositioned(fields.batchNo);

  const packDateOnlyNode =
    fields.packDate.visible && label.packDate ? (
      <span className="truncate">
        {fields.packDate.showLabel ? fields.packDate.label : ""} {label.packDate}
      </span>
    ) : null;

  const expiryOnlyNode =
    fields.expiry.visible && label.expiry ? (
      <span className="truncate">
        {fields.expiry.showLabel ? fields.expiry.label : ""} {label.expiry}
      </span>
    ) : null;

  const packDatePositioned = isPositioned(fields.packDate);
  const expiryPositioned = isPositioned(fields.expiry);

  // Combined packing line only makes sense when neither half is manually
  // positioned — otherwise each renders (or doesn't) independently.
  const combinedPackingNode =
    !packDatePositioned && !expiryPositioned && (packDateOnlyNode || expiryOnlyNode) ? (
      <div
        className="flex w-full items-center justify-between gap-1"
        style={{ fontSize: Math.min(fields.packDate.fontSize, fields.expiry.fontSize) }}
      >
        {packDateOnlyNode}
        {expiryOnlyNode}
      </div>
    ) : null;

  const positionStyle = (field: Positioned, widthMm: number) => ({
    position: "absolute" as const,
    left: (field.x ?? 0) * MM_TO_PX,
    top: (field.y ?? 0) * MM_TO_PX,
    width: widthMm * MM_TO_PX,
    transform: field.rotation ? `rotate(${field.rotation}deg)` : undefined,
    transformOrigin: "left top",
    textAlign: alignToTextAlign(field.align),
  });

  const positionedOverlays: { key: string; node: React.ReactNode }[] = [];

  if (companyNameNode && isPositioned(fields.companyName)) {
    positionedOverlays.push({
      key: "companyName",
      node: (
        <div style={positionStyle(fields.companyName, settings.labelWidth)}>
          {companyNameNode}
        </div>
      ),
    });
  }
  if (nameNode && isPositioned(fields.name)) {
    positionedOverlays.push({
      key: "name",
      node: <div style={positionStyle(fields.name, settings.labelWidth)}>{nameNode}</div>,
    });
  }
  if (priceNode && isPositioned(fields.price)) {
    positionedOverlays.push({
      key: "price",
      node: <div style={positionStyle(fields.price, settings.labelWidth)}>{priceNode}</div>,
    });
  }
  if (codeTextNode && isPositioned(fields.code)) {
    positionedOverlays.push({
      key: "code",
      node: <div style={positionStyle(fields.code, settings.labelWidth)}>{codeTextNode}</div>,
    });
  }
  if (batchNoNode && batchNoPositioned) {
    positionedOverlays.push({
      key: "batchNo",
      node: (
        <div
          style={{
            ...positionStyle(fields.batchNo, settings.labelWidth),
            fontSize: fields.batchNo.fontSize,
          }}
        >
          {batchNoNode}
        </div>
      ),
    });
  }
  if (packDateOnlyNode && packDatePositioned) {
    positionedOverlays.push({
      key: "packDate",
      node: (
        <div
          style={{
            ...positionStyle(fields.packDate, settings.labelWidth),
            fontSize: fields.packDate.fontSize,
          }}
        >
          {packDateOnlyNode}
        </div>
      ),
    });
  }
  if (expiryOnlyNode && expiryPositioned) {
    positionedOverlays.push({
      key: "expiry",
      node: (
        <div
          style={{
            ...positionStyle(fields.expiry, settings.labelWidth),
            fontSize: fields.expiry.fontSize,
          }}
        >
          {expiryOnlyNode}
        </div>
      ),
    });
  }

  const customFlow: CustomBarcodeField[] = [];
  for (const field of settings.customFields) {
    if (!field.visible || !field.value) continue;
    const node = (
      <div className="w-full truncate" style={{ fontSize: field.fontSize, textAlign: alignToTextAlign(field.align) }}>
        {field.name ? `${field.name}: ` : ""}
        {field.value}
      </div>
    );
    if (isPositioned(field)) {
      positionedOverlays.push({
        key: field.id,
        node: <div style={positionStyle(field, settings.labelWidth)}>{node}</div>,
      });
    } else {
      customFlow.push(field);
    }
  }

  return (
    <div
      className="relative rounded-md border border-dashed border-gray-400 bg-white p-1 text-black"
      style={{ width: widthPx, minHeight: minHeightPx }}
    >
      <div className="flex flex-col items-center gap-0.5 text-center">
        {companyNameNode && !isPositioned(fields.companyName) ? companyNameNode : null}
        {nameNode && !isPositioned(fields.name) ? nameNode : null}
        {priceNode && !isPositioned(fields.price) ? priceNode : null}

        {svg ? (
          <svg
            viewBox={`0 0 ${svg.totalWidth} ${settings.barHeight}`}
            className="max-w-full"
            style={{ width: "100%", height: "auto", display: "block" }}
            preserveAspectRatio="xMidYMid meet"
          >
            <path d={svg.d} fill="black" />
          </svg>
        ) : (
          <div className="flex h-6 items-center text-[9px] text-gray-400">
            No barcode
          </div>
        )}

        {codeTextNode && !isPositioned(fields.code) ? codeTextNode : null}
        {batchNoNode && !batchNoPositioned ? batchNoNode : null}

        {combinedPackingNode}
        {!combinedPackingNode && packDateOnlyNode && !packDatePositioned ? (
          <div className="w-full" style={{ fontSize: fields.packDate.fontSize }}>
            {packDateOnlyNode}
          </div>
        ) : null}
        {!combinedPackingNode && expiryOnlyNode && !expiryPositioned ? (
          <div className="w-full" style={{ fontSize: fields.expiry.fontSize }}>
            {expiryOnlyNode}
          </div>
        ) : null}

        {customFlow.map((field) => (
          <div key={field.id} className="w-full truncate" style={{ fontSize: field.fontSize }}>
            {field.name ? `${field.name}: ` : ""}
            {field.value}
          </div>
        ))}
      </div>

      {positionedOverlays.map(({ key, node }) => (
        <div key={key}>{node}</div>
      ))}
    </div>
  );
}
