import { getEan13DisplayValue } from "../../../../utils/barcode";
import { useBarcodeSvg } from "../../../../hooks/useBarcodeSvg";
import {
  mmToPx,
  normalizeBarcodeSettings,
  weightToCss,
  type BarcodeContentFieldSetting,
  type BarcodeDesignerSettings,
  type BarcodeLabelData,
  type CustomBarcodeField,
} from "./barcodeDesignerTypes";
import { currencyDecimals } from "../../../../utils/money";

type Props = {
  label: BarcodeLabelData;
  settings: BarcodeDesignerSettings | null | undefined;
};

type Positioned = Pick<
  BarcodeContentFieldSetting,
  "x" | "y" | "align" | "rotation"
>;

/** Fields carrying the Appearance/Style/Weight settings from the Designer
 * tab's per-field panel. Both BarcodeContentFieldSetting and
 * CustomBarcodeField satisfy this shape. */
type Styled = Pick<
  BarcodeContentFieldSetting,
  "fontSize" | "align" | "fontFamily" | "color" | "italic" | "weight"
>;

/** Turns a field's Appearance/Style/Weight settings into the inline style
 * every label text node renders with — the single place both the on-screen
 * preview and print output pick these up (the ZIP/PNG export path in
 * zipBarcodeLabels.ts mirrors this logic for its own SVG-text output). */
function fieldStyle(field: Styled): React.CSSProperties {
  return {
    fontSize: field.fontSize,
    textAlign: alignToTextAlign(field.align),
    fontFamily: field.fontFamily || "Arial",
    color: field.color || "#000000",
    fontStyle: field.italic ? "italic" : "normal",
    fontWeight: weightToCss(field.weight),
  };
}

function formatPrice(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "";
  const numeric = Number(value);
  if (Number.isNaN(numeric)) return String(value);
  return numeric.toFixed(currencyDecimals());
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
  // D3 fix: EAN-13 bars always encode a freshly computed check digit (see
  // getEan13DisplayValue/encodeEAN13 in utils/barcode.ts), discarding
  // whatever the 13th digit in the raw stored value was. The printed
  // human-readable text must show that SAME corrected value, not the raw
  // one — otherwise a stale/wrong stored check digit prints a number that
  // disagrees with what a scanner reads off the bars right next to it.
  const isEan13 = (label.barcodeType || "").toLowerCase() === "ean13";
  const displayValue = isEan13 ? getEan13DisplayValue(value) ?? value : value;
  // useBarcodeSvg only re-renders (jsbarcode call) when value/type/size
  // actually change, same guard the old useMemo gave -- a Barcode Preview
  // list rendering 50-100 of these, or a Designer-tab edit re-rendering
  // all of them, doesn't re-run jsbarcode on labels whose barcode itself
  // didn't change.
  const { ref: svgRef, dims } = useBarcodeSvg(
    value,
    label.barcodeType,
    settings.moduleWidth,
    settings.barHeight,
  );

  const widthPx = Math.round(mmToPx(settings.labelWidth, settings.dpi));
  const minHeightPx = Math.round(mmToPx(settings.labelHeight, settings.dpi));

  const hasPrice =
    fields.price.visible &&
    label.price !== null &&
    label.price !== undefined &&
    label.price !== "";

  const companyNameNode =
    fields.companyName.visible && label.companyName ? (
      <div className="w-full truncate" style={fieldStyle(fields.companyName)}>
        {label.companyName}
      </div>
    ) : null;

  const companyLocalNameNode =
    fields.companyLocalName.visible && label.companyLocalName ? (
      <div className="w-full truncate" style={fieldStyle(fields.companyLocalName)}>
        {label.companyLocalName}
      </div>
    ) : null;

  const nameNode =
    fields.name.visible && label.name ? (
      <div className="line-clamp-2 w-full leading-tight" style={fieldStyle(fields.name)}>
        {label.name}
      </div>
    ) : null;

  const itemLocalNameNode =
    fields.itemLocalName.visible && label.itemLocalName ? (
      <div className="line-clamp-2 w-full leading-tight" style={fieldStyle(fields.itemLocalName)}>
        {label.itemLocalName}
      </div>
    ) : null;

  const itemCodeNode =
    fields.itemCode.visible && label.itemCode ? (
      <div className="w-full truncate" style={fieldStyle(fields.itemCode)}>
        {label.itemCode}
      </div>
    ) : null;

  const unitNode =
    fields.unit.visible && label.unitName ? (
      <div className="w-full truncate" style={fieldStyle(fields.unit)}>
        {label.unitName}
      </div>
    ) : null;

  const manufacturerNode =
    fields.manufacturer.visible && label.manufacturerName ? (
      <div className="w-full truncate" style={fieldStyle(fields.manufacturer)}>
        {label.manufacturerName}
      </div>
    ) : null;

  const categoryNode =
    fields.category.visible && label.categoryName ? (
      <div className="w-full truncate" style={fieldStyle(fields.category)}>
        {label.categoryName}
      </div>
    ) : null;

  const priceNode = hasPrice ? (
    <div className="w-full" style={fieldStyle(fields.price)}>
      {fields.cursymbol.visible && fields.cursymbol.label
        ? `${fields.cursymbol.label} `
        : ""}
      {formatPrice(label.price)}
    </div>
  ) : null;

  const hasTaxExclusiveRate =
    fields.taxExclusiveRate.visible &&
    label.taxExclusiveRate !== null &&
    label.taxExclusiveRate !== undefined &&
    label.taxExclusiveRate !== "";
  const taxExclusiveRateNode = hasTaxExclusiveRate ? (
    <div className="w-full" style={fieldStyle(fields.taxExclusiveRate)}>
      {formatPrice(label.taxExclusiveRate)}
    </div>
  ) : null;

  const hasMinSellingRate =
    fields.minSellingRate.visible &&
    label.minSellingRate !== null &&
    label.minSellingRate !== undefined &&
    label.minSellingRate !== "";
  const minSellingRateNode = hasMinSellingRate ? (
    <div className="w-full" style={fieldStyle(fields.minSellingRate)}>
      {formatPrice(label.minSellingRate)}
    </div>
  ) : null;

  const hasMaxSellingRate =
    fields.maxSellingRate.visible &&
    label.maxSellingRate !== null &&
    label.maxSellingRate !== undefined &&
    label.maxSellingRate !== "";
  const maxSellingRateNode = hasMaxSellingRate ? (
    <div className="w-full" style={fieldStyle(fields.maxSellingRate)}>
      {formatPrice(label.maxSellingRate)}
    </div>
  ) : null;

  const codeTextNode =
    settings.showText && fields.code.visible && value ? (
      <div className="w-full truncate tracking-wider" style={fieldStyle(fields.code)}>
        {displayValue}
      </div>
    ) : null;

  const batchNoNode =
    fields.batchNo.visible && label.batchNo ? (
      <div className="w-full truncate" style={fieldStyle(fields.batchNo)}>
        {fields.batchNo.showLabel ? fields.batchNo.label : ""} {label.batchNo}
      </div>
    ) : null;
  const batchNoPositioned = isPositioned(fields.batchNo);

  const packDateOnlyNode =
    fields.packDate.visible && label.packDate ? (
      <span className="truncate" style={fieldStyle(fields.packDate)}>
        {fields.packDate.showLabel ? fields.packDate.label : ""} {label.packDate}
      </span>
    ) : null;

  const expiryOnlyNode =
    fields.expiry.visible && label.expiry ? (
      <span className="truncate" style={fieldStyle(fields.expiry)}>
        {fields.expiry.showLabel ? fields.expiry.label : ""} {label.expiry}
      </span>
    ) : null;

  const packDatePositioned = isPositioned(fields.packDate);
  const expiryPositioned = isPositioned(fields.expiry);

  // Combined packing line only makes sense when neither half is manually
  // positioned — otherwise each renders (or doesn't) independently.
  const combinedPackingNode =
    !packDatePositioned && !expiryPositioned && (packDateOnlyNode || expiryOnlyNode) ? (
      <div className="flex w-full items-center justify-between gap-1">
        {packDateOnlyNode}
        {expiryOnlyNode}
      </div>
    ) : null;

  const positionStyle = (field: Positioned, widthMm: number) => ({
    position: "absolute" as const,
    left: mmToPx(field.x ?? 0, settings.dpi),
    top: mmToPx(field.y ?? 0, settings.dpi),
    width: mmToPx(widthMm, settings.dpi),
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
  if (companyLocalNameNode && isPositioned(fields.companyLocalName)) {
    positionedOverlays.push({
      key: "companyLocalName",
      node: (
        <div style={positionStyle(fields.companyLocalName, settings.labelWidth)}>
          {companyLocalNameNode}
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
  if (itemLocalNameNode && isPositioned(fields.itemLocalName)) {
    positionedOverlays.push({
      key: "itemLocalName",
      node: (
        <div style={positionStyle(fields.itemLocalName, settings.labelWidth)}>
          {itemLocalNameNode}
        </div>
      ),
    });
  }
  if (itemCodeNode && isPositioned(fields.itemCode)) {
    positionedOverlays.push({
      key: "itemCode",
      node: <div style={positionStyle(fields.itemCode, settings.labelWidth)}>{itemCodeNode}</div>,
    });
  }
  if (unitNode && isPositioned(fields.unit)) {
    positionedOverlays.push({
      key: "unit",
      node: <div style={positionStyle(fields.unit, settings.labelWidth)}>{unitNode}</div>,
    });
  }
  if (manufacturerNode && isPositioned(fields.manufacturer)) {
    positionedOverlays.push({
      key: "manufacturer",
      node: <div style={positionStyle(fields.manufacturer, settings.labelWidth)}>{manufacturerNode}</div>,
    });
  }
  if (categoryNode && isPositioned(fields.category)) {
    positionedOverlays.push({
      key: "category",
      node: <div style={positionStyle(fields.category, settings.labelWidth)}>{categoryNode}</div>,
    });
  }
  if (priceNode && isPositioned(fields.price)) {
    positionedOverlays.push({
      key: "price",
      node: <div style={positionStyle(fields.price, settings.labelWidth)}>{priceNode}</div>,
    });
  }
  if (taxExclusiveRateNode && isPositioned(fields.taxExclusiveRate)) {
    positionedOverlays.push({
      key: "taxExclusiveRate",
      node: (
        <div style={positionStyle(fields.taxExclusiveRate, settings.labelWidth)}>
          {taxExclusiveRateNode}
        </div>
      ),
    });
  }
  if (minSellingRateNode && isPositioned(fields.minSellingRate)) {
    positionedOverlays.push({
      key: "minSellingRate",
      node: (
        <div style={positionStyle(fields.minSellingRate, settings.labelWidth)}>
          {minSellingRateNode}
        </div>
      ),
    });
  }
  if (maxSellingRateNode && isPositioned(fields.maxSellingRate)) {
    positionedOverlays.push({
      key: "maxSellingRate",
      node: (
        <div style={positionStyle(fields.maxSellingRate, settings.labelWidth)}>
          {maxSellingRateNode}
        </div>
      ),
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
      node: <div style={positionStyle(fields.batchNo, settings.labelWidth)}>{batchNoNode}</div>,
    });
  }
  if (packDateOnlyNode && packDatePositioned) {
    positionedOverlays.push({
      key: "packDate",
      node: <div style={positionStyle(fields.packDate, settings.labelWidth)}>{packDateOnlyNode}</div>,
    });
  }
  if (expiryOnlyNode && expiryPositioned) {
    positionedOverlays.push({
      key: "expiry",
      node: <div style={positionStyle(fields.expiry, settings.labelWidth)}>{expiryOnlyNode}</div>,
    });
  }

  const customFlow: CustomBarcodeField[] = [];
  for (const field of settings.customFields) {
    if (!field.visible || !field.value) continue;
    const node = (
      <div className="w-full truncate" style={fieldStyle(field)}>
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
        {companyLocalNameNode && !isPositioned(fields.companyLocalName) ? companyLocalNameNode : null}
        {nameNode && !isPositioned(fields.name) ? nameNode : null}
        {itemLocalNameNode && !isPositioned(fields.itemLocalName) ? itemLocalNameNode : null}
        {itemCodeNode && !isPositioned(fields.itemCode) ? itemCodeNode : null}
        {unitNode && !isPositioned(fields.unit) ? unitNode : null}
        {manufacturerNode && !isPositioned(fields.manufacturer) ? manufacturerNode : null}
        {categoryNode && !isPositioned(fields.category) ? categoryNode : null}
        {priceNode && !isPositioned(fields.price) ? priceNode : null}
        {taxExclusiveRateNode && !isPositioned(fields.taxExclusiveRate) ? taxExclusiveRateNode : null}
        {minSellingRateNode && !isPositioned(fields.minSellingRate) ? minSellingRateNode : null}
        {maxSellingRateNode && !isPositioned(fields.maxSellingRate) ? maxSellingRateNode : null}

        <svg
          ref={svgRef}
          viewBox={dims ? `0 0 ${dims.width} ${dims.height}` : undefined}
          className="max-w-full"
          style={{ width: dims ? "100%" : 0, height: dims ? "auto" : 0, display: "block" }}
          preserveAspectRatio="xMidYMid meet"
        />
        {!dims && (
          <div className="flex h-6 items-center text-[9px] text-gray-400">
            No barcode
          </div>
        )}

        {codeTextNode && !isPositioned(fields.code) ? codeTextNode : null}
        {batchNoNode && !batchNoPositioned ? batchNoNode : null}

        {combinedPackingNode}
        {!combinedPackingNode && packDateOnlyNode && !packDatePositioned ? (
          <div className="w-full">{packDateOnlyNode}</div>
        ) : null}
        {!combinedPackingNode && expiryOnlyNode && !expiryPositioned ? (
          <div className="w-full">{expiryOnlyNode}</div>
        ) : null}

        {customFlow.map((field) => (
          <div key={field.id} className="w-full truncate" style={fieldStyle(field)}>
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
