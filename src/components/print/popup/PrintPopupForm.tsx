import { useEffect, useState } from "react";

import { usePrintModal } from "../../../context/PrintModalContext";
import { usePrintSettings } from "../../../context/PrintSettingsContext";
import PrintRenderer from "../renderer/PrintRenderer";
import { dotMatrixPageSize } from "../../../utils/dotMatrixGeometry";
import {
  REGULAR_DOCUMENT_ISOLATION_CSS,
  THERMAL_PAGE_CSS,
  THERMAL_PAGE_SIZE,
  THERMAL_RECEIPT_PRINT_CSS,
  isDotMatrixDocumentPrint,
  isRegularDocumentPrint,
  isThermalDocumentPrint,
  regularPageSize,
  type RegularLayoutKind,
} from "../../../utils/printPage";

export default function PrintPopupForm() {
  const { isOpen, printType, printData, closePrintForm } = usePrintModal();
  const { settings, saveStatus } = usePrintSettings();
  const [printReady, setPrintReady] = useState(false);
  // Set by PrintRenderer once it knows whether a custom designer layout is
  // the active template (it can only be known after the template loads).
  const [layoutKind, setLayoutKind] = useState<RegularLayoutKind>("standard");
  // Saved dot-matrix template page settings (paper size), reported by
  // PrintRenderer once the template has loaded.
  const [dotMatrixPage, setDotMatrixPage] = useState<{
    paperWidth?: unknown;
    paperHeight?: unknown;
  } | null>(null);
  const selectedPrintMode =
    typeof printData === "object" &&
    printData !== null &&
    "_printMode" in printData
      ? (printData as { _printMode?: typeof settings.printMode })._printMode
      : undefined;
  const effectivePrintMode = selectedPrintMode || settings.printMode;

  useEffect(() => {
    if (!isOpen) {
      setPrintReady(false);
    }
  }, [isOpen, printType, printData]);

  useEffect(() => {
    if (!isOpen || saveStatus === "loading" || !printReady) return;

    let cancelled = false;

    const handleAfterPrint = () => {
      closePrintForm();
    };

    window.addEventListener("afterprint", handleAfterPrint);

    waitForPrintContent().then(() => {
      if (!cancelled) {
        window.print();
      }
    });

    return () => {
      cancelled = true;
      window.removeEventListener("afterprint", handleAfterPrint);
    };
  }, [isOpen, printReady, saveStatus, closePrintForm]);

  if (!isOpen) return null;

  const isRegularDocument = isRegularDocumentPrint(printType, effectivePrintMode);
  const isThermalDocument = isThermalDocumentPrint(printType, effectivePrintMode);
  // The app shell must not add height behind any document flow (on a receipt
  // roll that height would be fed as blank paper).
  const isolatesAppShell =
    isRegularDocument ||
    isThermalDocument ||
    isDotMatrixDocumentPrint(printType, effectivePrintMode);

  // D1 fix: barcode prints previously fell through to the generic A4
  // branch below regardless of the Designer's configured label size —
  // "Barcode / label printer" mode only changed the CSS grid column
  // count (BarcodePreviewPanel.tsx), never the actual @page geometry.
  // labelWidth/labelHeight/margins are always stored in mm (see
  // barcodeDesignerTypes.ts), independent of the display unit shown in
  // the Designer UI, so no unit conversion is needed here.
  const isBarcodePrint = printType === "barcode";
  const barcode = settings.barcodeSettings;

  const pageSize = isBarcodePrint
    ? `${barcode.labelWidth}mm ${barcode.labelHeight}mm`
    : effectivePrintMode === "thermal"
      ? THERMAL_PAGE_SIZE
      : effectivePrintMode === "dot_matrix"
        ? dotMatrixPageSize(dotMatrixPage)
        : isRegularDocument
          ? regularPageSize(printType, settings.paperSize, layoutKind)
          : "A4 portrait";

  const pageMargin = isBarcodePrint
    ? `${barcode.margins.top}mm ${barcode.margins.right}mm ${barcode.margins.bottom}mm ${barcode.margins.left}mm`
    : effectivePrintMode === "thermal" || effectivePrintMode === "dot_matrix"
      ? "0"
      : "10mm";

  return (
    <>
      <div className="fixed inset-0 z-[9998] bg-white print:hidden" />
      <div
        id="print-area"
        className="fixed -left-[9999px] top-0 z-[9999] bg-white p-4 text-black print:static print:left-0 print:block print:p-0"
      >
      <style>{`
        @page {
          size: ${pageSize};
          margin: ${pageMargin};
        }

        @media print {
          html,
          body {
            margin: 0;
            padding: 0;
            background: white;
          }

          #root {
            background: white !important;
          }

          body * {
            visibility: hidden;
          }

          #print-area,
          #print-area * {
            visibility: visible;
          }

          #print-area {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            padding: 0 !important;
            background: white !important;
          }

          ${isolatesAppShell ? REGULAR_DOCUMENT_ISOLATION_CSS : ""}

          ${effectivePrintMode === "thermal" && !isBarcodePrint ? THERMAL_PAGE_CSS : ""}

          ${isThermalDocument ? THERMAL_RECEIPT_PRINT_CSS : ""}

          table {
            page-break-inside: auto;
          }

          tr {
            page-break-inside: avoid;
            page-break-after: auto;
          }

          thead {
            display: table-header-group;
          }

          tfoot {
            display: table-footer-group;
          }

          .invoice-print-root {
            min-height: 0 !important;
            height: auto !important;
            margin: 0 !important;
            padding-bottom: 0 !important;
            page-break-inside: avoid;
            break-inside: avoid;
          }
        }
      `}</style>

      <PrintRenderer
        printType={printType}
        printData={printData}
        onReady={() => setPrintReady(true)}
        onLayoutKind={setLayoutKind}
        onDotMatrixPage={setDotMatrixPage}
      />
      </div>
    </>
  );
}

async function waitForPrintContent() {
  await document.fonts?.ready;
  await waitForImages();
  await new Promise((resolve) => requestAnimationFrame(resolve));
  await new Promise((resolve) => requestAnimationFrame(resolve));
}

function waitForImages() {
  const images = Array.from(
    document.querySelectorAll<HTMLImageElement>("#print-area img"),
  );

  return Promise.all(
    images.map((image) => {
      if (image.complete) return Promise.resolve();

      return new Promise<void>((resolve) => {
        image.addEventListener("load", () => resolve(), { once: true });
        image.addEventListener("error", () => resolve(), { once: true });
      });
    }),
  );
}
