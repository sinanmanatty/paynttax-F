import JSZip from "jszip";

import { getEan13DisplayValue } from "../../../../utils/barcode";
import { renderBarcodeToMarkup } from "../../../../utils/barcodeRender";
import {
  mmToPx,
  normalizeBarcodeSettings,
  weightToCss,
  type BarcodeContentFieldSetting,
  type BarcodeDesignerSettings,
  type BarcodeLabelData,
} from "./barcodeDesignerTypes";
import { currencyDecimals } from "../../../../utils/money";

type Positioned = Pick<BarcodeContentFieldSetting, "x" | "y" | "align" | "rotation">;

/** A field carrying the Appearance/Style/Weight settings this module reads
 * (fontSize/fontFamily/color/italic/weight), with or without a manual
 * position. Both BarcodeContentFieldSetting and CustomBarcodeField satisfy
 * this shape, matching the equivalent type in BarcodeDesignLabel.tsx (the
 * on-screen/print renderer) so the two stay visually in sync. */
type StyledPositioned = Positioned &
  Pick<BarcodeContentFieldSetting, "fontSize" | "fontFamily" | "color" | "italic" | "weight">;

function isPositioned(field: Positioned): boolean {
  return field.x !== undefined || field.y !== undefined;
}

function anchorFor(align: Positioned["align"]): string {
  if (align === "center") return "middle";
  if (align === "right") return "end";
  return "start";
}

// Reused across labels in one ZIP job instead of creating a canvas per call —
// only used for ctx.measureText, never drawn to.
let measureCanvas: HTMLCanvasElement | null = null;
function getMeasureCtx(): CanvasRenderingContext2D | null {
  if (!measureCanvas) measureCanvas = document.createElement("canvas");
  return measureCanvas.getContext("2d");
}

/** Truncates text with an ellipsis so it fits within maxWidthPx at the given
 * font, mirroring what the on-screen/print path gets for free from CSS
 * `truncate`/`line-clamp` — the ZIP path builds raw SVG text with no
 * wrapping, so without this a long product name or barcode value would
 * run past the label edge. */
function truncateToWidth(
  text: string,
  maxWidthPx: number,
  fontSize: number,
  fontFamily: string,
  weightCss: number,
): string {
  const ctx = getMeasureCtx();
  if (!ctx || maxWidthPx <= 0) return text;

  ctx.font = `${weightCss} ${fontSize}px ${fontFamily}, sans-serif`;
  if (ctx.measureText(text).width <= maxWidthPx) return text;

  const ellipsis = "…";
  let lo = 0;
  let hi = text.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    const candidate = text.slice(0, mid) + ellipsis;
    if (ctx.measureText(candidate).width <= maxWidthPx) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return lo > 0 ? text.slice(0, lo) + ellipsis : ellipsis;
}

function labelToPngBlob(
  label: BarcodeLabelData,
  rawSettings: BarcodeDesignerSettings,
): Promise<Blob | null> {
  // Same defensive normalization as BarcodeDesignLabel.tsx (the on-screen/
  // print renderer) — this path trusted the type at runtime with no guard.
  const settings = normalizeBarcodeSettings(rawSettings);

  return new Promise((resolve) => {
    const value = label.barcode || label.code || "";
    // D3 fix: same reasoning as BarcodeDesignLabel.tsx — printed EAN-13
    // human-readable text must match the check-digit-corrected value the
    // bars actually encode, not the raw stored value.
    const isEan13 = (label.barcodeType || "").toLowerCase() === "ean13";
    const displayValue = isEan13 ? getEan13DisplayValue(value) ?? value : value;
    const rendered = renderBarcodeToMarkup(value, label.barcodeType, {
      moduleWidth: settings.moduleWidth,
      barHeight: settings.barHeight,
    });

    if (!rendered) {
      // No encodable barcode value — skip this label entirely rather than
      // silently shipping a blank-barcode sticker with no visual cue
      // (the on-screen preview shows an explicit "No barcode" placeholder;
      // this path has no equivalent placeholder, so skipping is safer).
      resolve(null);
      return;
    }

    const widthPx = Math.round(mmToPx(settings.labelWidth, settings.dpi));
    const heightPx = Math.round(mmToPx(settings.labelHeight, settings.dpi));
    const fields = settings.fields;
    const maxTextWidth = Math.max(widthPx - 8, 0);

    const lines: string[] = [];
    const positionedLines: string[] = [];
    let y = 14;

    const addLine = (
      text: string,
      field: Pick<StyledPositioned, "fontSize" | "fontFamily" | "color" | "italic" | "weight">,
    ) => {
      const family = field.fontFamily || "Arial";
      const weightCss = weightToCss(field.weight);
      const fitted = truncateToWidth(text, maxTextWidth, field.fontSize, family, weightCss);
      lines.push(
        `<text x="${widthPx / 2}" y="${y}" text-anchor="middle" font-family="${escapeXml(family)}, sans-serif" font-size="${field.fontSize}" font-weight="${weightCss}" fill="${escapeXml(field.color || "#000000")}"${
          field.italic ? ' font-style="italic"' : ""
        }>${escapeXml(fitted)}</text>`,
      );
      y += field.fontSize + 3;
    };

    const addPositioned = (text: string, field: StyledPositioned) => {
      const px = mmToPx(field.x ?? 0, settings.dpi);
      const py = mmToPx(field.y ?? 0, settings.dpi) + field.fontSize;
      const family = field.fontFamily || "Arial";
      const weightCss = weightToCss(field.weight);
      // Positioned fields can start anywhere, so the true remaining width
      // depends on x/anchor/rotation — cap at the label's own width as a
      // safe upper bound rather than computing an exact per-field budget.
      const fitted = truncateToWidth(text, maxTextWidth, field.fontSize, family, weightCss);
      const transform = field.rotation ? ` transform="rotate(${field.rotation} ${px} ${py})"` : "";
      positionedLines.push(
        `<text x="${px}" y="${py}" text-anchor="${anchorFor(field.align)}" font-family="${escapeXml(family)}, sans-serif" font-size="${field.fontSize}" font-weight="${weightCss}" fill="${escapeXml(field.color || "#000000")}"${
          field.italic ? ' font-style="italic"' : ""
        }${transform}>${escapeXml(fitted)}</text>`,
      );
    };

    // Renders a field either into the auto-flow stack (addLine) or at its
    // manually pinned spot (addPositioned) when x/y has been set via the
    // Designer tab's position/align/rotation controls. Appearance (color/
    // font/style/weight) always comes from the field itself, matching
    // BarcodeDesignLabel.tsx's fieldStyle() so ZIP exports and the on-screen
    // preview render identically.
    const render = (text: string, field: StyledPositioned) => {
      if (isPositioned(field)) {
        addPositioned(text, field);
      } else {
        addLine(text, field);
      }
    };

    if (fields.companyName.visible && label.companyName) {
      render(label.companyName, fields.companyName);
    }
    if (fields.companyLocalName.visible && label.companyLocalName) {
      render(label.companyLocalName, fields.companyLocalName);
    }
    if (fields.name.visible && label.name) {
      render(label.name, fields.name);
    }
    if (fields.itemLocalName.visible && label.itemLocalName) {
      render(label.itemLocalName, fields.itemLocalName);
    }
    if (fields.itemCode.visible && label.itemCode) {
      render(label.itemCode, fields.itemCode);
    }
    if (fields.unit.visible && label.unitName) {
      render(label.unitName, fields.unit);
    }
    if (fields.manufacturer.visible && label.manufacturerName) {
      render(label.manufacturerName, fields.manufacturer);
    }
    if (fields.category.visible && label.categoryName) {
      render(label.categoryName, fields.category);
    }
    if (
      fields.price.visible &&
      label.price !== null &&
      label.price !== undefined &&
      label.price !== ""
    ) {
      const numeric = Number(label.price);
      const priceText = Number.isNaN(numeric)
        ? String(label.price)
        : numeric.toFixed(currencyDecimals());
      const prefix =
        fields.cursymbol.visible && fields.cursymbol.label
          ? `${fields.cursymbol.label} `
          : "";
      render(`${prefix}${priceText}`, fields.price);
    }
    if (
      fields.taxExclusiveRate.visible &&
      label.taxExclusiveRate !== null &&
      label.taxExclusiveRate !== undefined &&
      label.taxExclusiveRate !== ""
    ) {
      const numeric = Number(label.taxExclusiveRate);
      render(
        Number.isNaN(numeric) ? String(label.taxExclusiveRate) : numeric.toFixed(currencyDecimals()),
        fields.taxExclusiveRate,
      );
    }
    if (
      fields.minSellingRate.visible &&
      label.minSellingRate !== null &&
      label.minSellingRate !== undefined &&
      label.minSellingRate !== ""
    ) {
      const numeric = Number(label.minSellingRate);
      render(
        Number.isNaN(numeric) ? String(label.minSellingRate) : numeric.toFixed(currencyDecimals()),
        fields.minSellingRate,
      );
    }
    if (
      fields.maxSellingRate.visible &&
      label.maxSellingRate !== null &&
      label.maxSellingRate !== undefined &&
      label.maxSellingRate !== ""
    ) {
      const numeric = Number(label.maxSellingRate);
      render(
        Number.isNaN(numeric) ? String(label.maxSellingRate) : numeric.toFixed(currencyDecimals()),
        fields.maxSellingRate,
      );
    }

    // Always scale to fill the available width — matches BarcodeDesignLabel's
    // <svg style={{width: "100%"}}>, which stretches/shrinks the barcode to
    // exactly fill the label regardless of its natural bar width. Previously
    // this only shrank (capped at scale 1), so a narrow barcode on a wide
    // label rendered visibly smaller here than in the on-screen/print preview
    // for the identical settings.
    const scale = (widthPx - 8) / Math.max(rendered.width, 1);
    const barcodeMarkup = `<g transform="translate(4, ${y}) scale(${scale}, 1)">${rendered.markup}</g>`;
    y += settings.barHeight + 4;

    if (settings.showText && value) {
      render(displayValue, fields.code);
    }

    if (fields.batchNo.visible && label.batchNo) {
      const batchNoText = `${fields.batchNo.showLabel ? `${fields.batchNo.label} ` : ""}${label.batchNo}`;
      render(batchNoText, fields.batchNo);
    }

    const packDateText = fields.packDate.visible
      ? `${fields.packDate.showLabel ? `${fields.packDate.label} ` : ""}${label.packDate || ""}`
      : "";
    const expiryText = fields.expiry.visible
      ? `${fields.expiry.showLabel ? `${fields.expiry.label} ` : ""}${label.expiry || ""}`
      : "";

    if (
      fields.packDate.visible &&
      fields.expiry.visible &&
      !isPositioned(fields.packDate) &&
      !isPositioned(fields.expiry)
    ) {
      // Combined line renders with packDate's own styling (family/color/
      // italic/weight) — it's the same pragmatic single-field choice
      // BarcodeDesignLabel.tsx's combinedPackingNode makes implicitly by
      // rendering each half as its own independently-styled span.
      addLine([packDateText, expiryText].filter(Boolean).join("   "), {
        ...fields.packDate,
        fontSize: Math.min(fields.packDate.fontSize, fields.expiry.fontSize),
      });
    } else {
      if (fields.packDate.visible && packDateText) render(packDateText, fields.packDate);
      if (fields.expiry.visible && expiryText) render(expiryText, fields.expiry);
    }

    for (const custom of settings.customFields) {
      if (custom.visible && custom.value) {
        render(
          custom.name ? `${custom.name}: ${custom.value}` : custom.value,
          custom,
        );
      }
    }

    const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" width="${widthPx}" height="${heightPx}">
      <rect width="100%" height="100%" fill="white" stroke="#999" stroke-dasharray="2,2" />
      ${lines.join("\n")}
      ${barcodeMarkup}
      ${positionedLines.join("\n")}
    </svg>`;

    const img = new Image();
    const svgBlob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);

    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = widthPx * 2; // 2x for print-friendlier resolution
      canvas.height = heightPx * 2;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        resolve(null);
        return;
      }
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob((blob) => resolve(blob), "image/png");
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Renders every label to a PNG and bundles them into a ZIP, then triggers
 * a browser download. Labels with no encodable barcode value are skipped
 * (not included as blank-barcode stickers) — `included`/`skipped` are
 * reported separately so the caller can tell the user both numbers instead
 * of a single count that hides silent skips. */
export async function downloadBarcodeZip(
  labels: BarcodeLabelData[],
  settings: BarcodeDesignerSettings,
  zipFileName = "barcode-labels.zip",
): Promise<{ included: number; skipped: number }> {
  const zip = new JSZip();
  let included = 0;
  let skipped = 0;

  for (let i = 0; i < labels.length; i++) {
    const label = labels[i];
    const blob = await labelToPngBlob(label, settings);
    if (!blob) {
      skipped += 1;
      continue;
    }
    const safeName =
      (label.code || label.barcode || label.name || `label-${i + 1}`)
        .toString()
        .replace(/[^a-z0-9_-]+/gi, "_") || `label-${i + 1}`;
    zip.file(`${safeName}.png`, blob);
    included += 1;
  }

  if (included === 0) {
    return { included, skipped };
  }

  const zipBlob = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(zipBlob);
  const a = document.createElement("a");
  a.href = url;
  a.download = zipFileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);

  return { included, skipped };
}
