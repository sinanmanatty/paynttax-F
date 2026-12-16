// Restaurant / cafe bill printed from its block layout (Print Settings > Restaurant Bill).
// Rendered into the print area like the other thermal receipts, so the same print flow prints it.
import type { InvoiceTemplateProps } from "../invoice/invoiceTemplateTypes";
import { slipCss } from "../../../../utils/laundryPrint";
import { RESTAURANT_BILL_CSS, buildRestaurantBillHtml } from "../../../../utils/restaurantBillSlip";
import { resolveRestaurantBillBlocks } from "../../../../utils/restaurantBillLayout";
import { papersFor, type TokenFontSize } from "../../../../utils/tokenPrintProfiles";
import type { PrintSettings } from "../../../../context/PrintSettingsContext";

const FONT_PX: Record<TokenFontSize, number> = { small: 11, normal: 12, large: 13 };

/** Paper width (mm) and font size of the bill, from the thermal receipt settings. */
export function restaurantSlipPaper(settings: Pick<PrintSettings, "thermalReceiptWidth" | "thermalFontSize">) {
  const width = String(settings.thermalReceiptWidth || "80mm").startsWith("58") ? "58mm" : "80mm";
  const size = (["small", "normal", "large"].includes(String(settings.thermalFontSize)) ? settings.thermalFontSize : "normal") as TokenFontSize;
  return { printable_mm: papersFor("same")[width]!.printableMm, font_size: size, font_px: FONT_PX[size] };
}

export default function RestaurantBillSlip({ printData, settings }: { printData: Partial<InvoiceTemplateProps>; settings: PrintSettings }) {
  const blocks = resolveRestaurantBillBlocks(settings, (printData as { orderTypeLabel?: string }).orderTypeLabel);
  const paper = restaurantSlipPaper(settings);
  const html = buildRestaurantBillHtml(printData, blocks, { logo: settings.thermalLogo, footer: settings.thermalFooterText });
  return (
    <div
      data-thermal-receipt="root"
      data-restaurant-bill="slip"
      style={{ width: `${paper.printable_mm}mm`, margin: "0 auto", background: "#fff", color: "#000", fontFamily: "Arial, Helvetica, sans-serif", fontWeight: 700 }}
    >
      <style>{`${slipCss(paper)}${RESTAURANT_BILL_CSS}
        [data-restaurant-bill="slip"] * { color: #000; }
        [data-restaurant-bill="slip"] .slip { padding-bottom: 0; page-break-after: auto; break-after: auto; }`}</style>
      <div dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}
