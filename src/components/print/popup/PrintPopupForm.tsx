import { useEffect } from "react";

import { usePrintModal } from "../../../context/PrintModalContext";
import { usePrintSettings } from "../../../context/PrintSettingsContext";
import PrintRenderer from "../renderer/PrintRenderer";

export default function PrintPopupForm() {
  const { isOpen, printType, printData, closePrintForm } = usePrintModal();
  const { settings, saveStatus } = usePrintSettings();

  useEffect(() => {
    if (!isOpen || saveStatus === "loading") return;

    const timer = setTimeout(() => {
      window.print();
    }, 300);

    const handleAfterPrint = () => {
      closePrintForm();
    };

    window.addEventListener("afterprint", handleAfterPrint);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("afterprint", handleAfterPrint);
    };
  }, [isOpen, saveStatus, closePrintForm]);

  if (!isOpen) return null;

  const pageSize =
    settings.printMode === "thermal"
      ? `${settings.thermalReceiptWidth} auto`
      : "A4 landscape";

  const pageMargin = settings.printMode === "thermal" ? "0" : "8mm";

  return (
    <div
      id="print-area"
      className="fixed -left-[9999px] top-0 bg-white p-4 text-black print:static print:left-0 print:block"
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

      <PrintRenderer printType={printType} printData={printData} />
    </div>
  );
}
