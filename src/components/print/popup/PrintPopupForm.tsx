import { useEffect, useState } from "react";

import { usePrintModal } from "../../../context/PrintModalContext";
import { usePrintSettings } from "../../../context/PrintSettingsContext";
import PrintRenderer from "../renderer/PrintRenderer";

export default function PrintPopupForm() {
  const { isOpen, printType, printData, closePrintForm } = usePrintModal();
  const { settings, saveStatus } = usePrintSettings();
  const [printReady, setPrintReady] = useState(false);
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

  const isInvoiceStylePrint =
    printType &&
    [
      "invoice",
      "purchase",
      "sales_return",
      "purchase_return",
      "quotation",
      "sales_order",
      "purchase_order",
      "delivery_note",
      "proforma_invoice",
    ].includes(printType);

  const pageSize =
    effectivePrintMode === "thermal"
      ? `${settings.thermalReceiptWidth} auto`
      : effectivePrintMode === "dot_matrix"
        ? "24.2cm 28cm"
        : isInvoiceStylePrint
          ? "A4 landscape"
          : "A4 portrait";

  const pageMargin =
    effectivePrintMode === "thermal" || effectivePrintMode === "dot_matrix"
      ? "0"
      : "10mm";

  return (
    <>
      <div className="fixed inset-0 z-[9998] bg-white print:hidden" />
      <div
        id="print-area"
        className="fixed -left-[9999px] top-0 z-[9999] bg-white p-4 text-black print:static print:left-0 print:block"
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
        }
      `}</style>

      <PrintRenderer
        printType={printType}
        printData={printData}
        onReady={() => setPrintReady(true)}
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
