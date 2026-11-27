import { usePrintSettings } from "../../../../context/PrintSettingsContext";
import type { InvoiceTemplateProps } from "../invoice/invoiceTemplateTypes";
import { formatMoney } from "../invoice/invoiceTemplateTypes";
import { translate, useLanguage } from "../../../../i18n";
import { getTaxProfile, printTaxNumberLabel } from "../../../../utils/taxLabels";
import { hasFinancialBreakdown } from "../../../../utils/printTotalLabel";
import { thermalFooterText } from "../../../../utils/printDocumentFields";
import {
  isLegacyThermalTaxPlaceholder,
  taxSummaryLabel,
} from "../../../../utils/printTaxSummaryLabel";

export function formatAmount(
  amount: number | null | undefined,
  currency?: string,
): string {
  const isIndian = currency === "INR" || currency === "₹";
  const locale = isIndian ? "en-IN" : "en-US";
  return (amount ?? 0).toLocaleString(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

type Props = {
  printData?: Partial<InvoiceTemplateProps> | null;
  customTemplate?: ThermalTemplateState | null;
};

export type ThermalElement = {
  id: string;
  type: "text" | "image" | "line" | "table" | "qr";
  label: string;
  binding?: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  fontSize?: number;
  bold?: boolean;
  align?: "left" | "center" | "right";
  columns?: Array<{
    id: string;
    header: string;
    binding: string;
    offsetX: number;
    width: number;
  }>;
};

type ThermalTemplateState = {
  name: string;
  widthCm: number;
  heightCm: number;
  elements: ThermalElement[];
};

export default function ThermalReceiptPreview({
  printData,
  customTemplate,
}: Props) {
  useLanguage();
  const { settings } = usePrintSettings();
  const isPreview = !printData;
  const items = printData?.items || [];
  const currency = printData?.currencySymbol;
  const taxProfile = getTaxProfile(printData?.country);

  if (customTemplate && printData) {
    return (
      <CustomThermalReceipt
        template={customTemplate}
        printData={printData}
        receiptWidth={settings.thermalReceiptWidth}
      />
    );
  }

  // Documents that must print every row (Service Invoice) override the
  // display toggles below; for every other receipt this is false.
  const showAll = Boolean(printData?.thermalShowAll);
  const extraDetailRows = (printData?.extraDetailRows || []).filter((row) => row.value?.trim());
  const taxBreakdown = printData?.taxBreakdown || [];

  const is58mm = settings.thermalReceiptWidth === "58mm";
  const widthClass = is58mm ? "w-[220px]" : "w-[280px]";

  const fontClass =
    settings.thermalFontSize === "small"
      ? "text-[8px]"
      : settings.thermalFontSize === "large"
        ? "text-[10px]"
        : "text-[9px]";

  const paddingClass = is58mm ? "px-2.5 py-4" : "px-3.5 py-4";
  // Print text size key (utils/printPage.ts THERMAL_PRINT_FONT_PX).
  const printFontSize =
    settings.thermalFontSize === "small" || settings.thermalFontSize === "large"
      ? settings.thermalFontSize
      : "normal";

  // Real receipts never show designer placeholder tokens: a missing company
  // field is omitted. Tokens are kept only for the designer preview
  // (no printData).
  const companyNameText =
    printData?.companyName?.trim() ||
    (isPreview ? "COMPANYDETAILS.COMPANYNAME" : "");
  const customHeaderText =
    typeof settings.thermalHeaderText === "string"
      ? settings.thermalHeaderText.trim()
      : "";
  const localName = (printData?.companyLocalName || "").trim();
  const companyName = (printData?.companyName || "").trim();
  const subtitleCandidate = customHeaderText || localName;
  // Custom header text or local company name is a subtitle; drop it when it repeats the company name.
  const headerSubtitle = isPreview
    ? subtitleCandidate || "COMPANYDETAILS.COMPANYLOCALNAME"
    : subtitleCandidate &&
        subtitleCandidate.toLowerCase() !== companyName.toLowerCase()
      ? subtitleCandidate
      : "";
  const companyAddressText =
    printData?.companyAddress?.trim() ||
    (isPreview ? "COMPANYDETAILS.ADDRESS" : "");
  const companyPhoneText =
    printData?.companyPhone?.trim() ||
    (isPreview ? "COMPANYDETAILS.PHONENO" : "");
  const companyTaxText = printData?.trn
    ? `${printTaxNumberLabel(printData.country)}: ${printData.trn}`
    : isPreview
      ? "COMPANYDETAILS.TAXNO"
      : "";
  // Document-specific final label (supplied by the snapshot builder); empty
  // keeps the legacy "NET AMOUNT" (breakdown) / "TOTAL" (single total).
  const totalLabelText =
    typeof printData?.totalLabel === "string"
      ? printData.totalLabel.trim().toUpperCase()
      : "";
  // One prominent total ONLY when the persisted values show no component at
  // all: no tax, discount or adjustment, and subtotal equals total. Any
  // component (or any unexplained difference) keeps the full breakdown.
  // Preview (no print data) always keeps the full designer layout.
  const showSingleTotal = !!printData && !hasFinancialBreakdown(printData);
  // No legal-document default for real prints: use the snapshot title or omit.
  const documentTitleText =
    printData?.documentTitle?.trim() ||
    (isPreview ? "SIMPLIFIED TAX INVOICE" : "");

  // Footer follows the document type (sales: configured text; purchase: none;
  // quotation/orders: the document's own terms). Previews keep the setting.
  const footerText = thermalFooterText(
    printData,
    typeof settings.thermalFooterText === "string" ? settings.thermalFooterText : "",
  );

  const showQty = settings.thermalShowQty;
  const showRate = settings.thermalShowRate;

  // On 80mm: generous width allocation for monetary columns so amounts up to 12,50,000.00 never overflow
  let itemWidth = "w-[34%]";
  let qtyWidth = "w-[11%]";
  let rateWidth = "w-[26%]";
  let totalWidth = "w-[29%]";

  if (showQty && !showRate) {
    itemWidth = "w-[56%]";
    qtyWidth = "w-[15%]";
    totalWidth = "w-[29%]";
  } else if (!showQty && showRate) {
    itemWidth = "w-[45%]";
    rateWidth = "w-[26%]";
    totalWidth = "w-[29%]";
  } else if (!showQty && !showRate) {
    itemWidth = "w-[70%]";
    totalWidth = "w-[30%]";
  }

  return (
    // data-thermal-receipt / data-thermal-part: hooks for the print-only
    // receipt geometry and typography in utils/printPage.ts
    // (THERMAL_RECEIPT_PRINT_CSS). Screen layout unchanged.
    <div data-thermal-receipt="root" className="flex justify-center bg-[#f4f7fb] p-5">
      <div
        data-thermal-receipt="sheet"
        data-thermal-font-size={printFontSize}
        className={`${widthClass} ${fontClass} ${paddingClass} ${showAll ? "" : "min-h-[760px]"} bg-white text-[#0f172a] shadow-sm`}
      >
        {/* A Service Invoice is a tax invoice: the supplier name and tax
            number always print, even when the tenant hides the header. */}
        {(!settings.hideThermalHeader || showAll) && (
          <div className="text-center">
            {settings.thermalShowLogo && (
              <div data-thermal-part="placeholder" className="mx-auto mb-2 flex h-12 w-16 flex-col items-center justify-center border border-slate-200 bg-slate-50 text-[7px] text-slate-400">
                <div className="mb-1 h-3 w-4 rounded-sm bg-slate-400" />
                {translate("LOGO")}
              </div>
            )}

            {companyNameText && (
              <h1 data-thermal-part="store" className="text-[12px] font-bold leading-tight">
                {companyNameText}
              </h1>
            )}

            {headerSubtitle && (
              <h2 data-thermal-part="subtitle" className="mt-1 text-[10px] font-bold leading-tight">
                {headerSubtitle}
              </h2>
            )}

            {companyAddressText && (
              <p data-thermal-part="company" className="mt-4 text-[7px] font-semibold text-slate-500">
                {companyAddressText}
              </p>
            )}

            {companyPhoneText && (
              <p data-thermal-part="company" className="mt-1 text-[7px] font-semibold text-slate-500">
                {companyPhoneText}
              </p>
            )}

            {(settings.thermalShowTax || showAll) && companyTaxText && (
              <p data-thermal-part="company" className="mt-3 text-[8px] font-bold">{companyTaxText}</p>
            )}
          </div>
        )}

        <div data-thermal-part="rule" className="my-4 border-t-2 border-slate-700" />

        {documentTitleText && (
          <div className="text-center">
            <h3 data-thermal-part="title" className={`text-[8px] font-bold ${showAll ? "uppercase" : ""}`}>{documentTitleText}</h3>
          </div>
        )}

        <div data-thermal-part="meta" className="mt-6 space-y-2">
          <div className="flex justify-between gap-2">
            <span className="text-[7px] text-slate-500 shrink-0">{translate(printData?.numberLabel ? printData.numberLabel.toUpperCase() : "INVOICE NO")}:</span>
            <span className="font-bold break-words text-right">
              {printData?.invoiceNo || "DETAILS.INVOICENO"}
            </span>
          </div>

          {printData?.referenceNo && (
            <div className="flex justify-between gap-2">
              <span className="text-[7px] text-slate-500 shrink-0">
                {translate((printData.referenceLabel ?? "Reference").toUpperCase())}:
              </span>
              <span className="break-words text-right">
                {printData.referenceNo}
                {printData.referenceDate ? ` (${printData.referenceDate})` : ""}
              </span>
            </div>
          )}

          <div className="flex justify-between gap-2">
            <span className="text-[7px] text-slate-500 shrink-0">{translate("DATE")}:</span>
            <span className="break-words text-right">{printData?.invoiceDate || "DETAILS.SALEDATE"}</span>
          </div>

          {printData?.orderTypeLabel && (
            <div className="flex justify-between gap-2">
              <span className="text-[7px] text-slate-500 shrink-0">{translate("ORDER TYPE")}:</span>
              <span className="font-bold break-words text-right">{printData.orderTypeLabel}</span>
            </div>
          )}

          {printData?.orderTypeLabel === "Dine In" && Number(printData?.coverCount) > 0 && (
            <div className="flex justify-between gap-2">
              <span className="text-[7px] text-slate-500 shrink-0">{translate("COVERS")}:</span>
              <span className="break-words text-right">{printData.coverCount}</span>
            </div>
          )}

          {printData?.tableName && (
            <div className="flex justify-between gap-2">
              <span className="text-[7px] text-slate-500 shrink-0">{translate("TABLE")}:</span>
              <span className="break-words text-right">{printData.tableName}</span>
            </div>
          )}

          {printData?.tokenNumber && (
            <div className="flex justify-between gap-2">
              <span className="text-[7px] text-slate-500 shrink-0">{translate("TOKEN")}:</span>
              <span className="break-words text-right">{printData.tokenNumber}</span>
            </div>
          )}

          {printData?.deliveryAddress && (
            <div className="flex justify-between gap-2">
              <span className="text-[7px] text-slate-500 shrink-0">{translate("ADDRESS")}:</span>
              <span className="break-words text-right">{printData.deliveryAddress}</span>
            </div>
          )}

          {(settings.thermalShowCustomer || showAll) && (
            <div className="flex justify-between gap-2">
              <span className="text-[7px] text-slate-500 shrink-0">
                {translate(printData?.partyLabel === "Supplier" ? "SUPPLIER" : "CUSTOMER")}:
              </span>
              <span className="break-words text-right">{printData?.customerName || "DETAILS.CUSTOMERNAME"}</span>
            </div>
          )}

          {/* Designer preview (no printData) keeps its sample placeholder; a
              real print hides the row when there is no phone -- never the key. */}
          {settings.thermalShowCustomerPhone && (isPreview || Boolean(printData?.customerPhone?.trim())) && (
            <div className="flex justify-between gap-2">
              <span className="text-[7px] text-slate-500 shrink-0">{translate("PHONE")}:</span>
              <span className="break-words text-right">{printData?.customerPhone || "DETAILS.CUSTOMERPHONE"}</span>
            </div>
          )}

          {(settings.thermalShowPaymode || showAll) && (
            <>
              <div className="flex justify-between gap-2">
                <span className="text-[7px] text-slate-500 shrink-0">{translate("PAYMODE")}:</span>
                <span className="break-words text-right">{printData?.paymentMode || "DETAILS.PAYMODE"}</span>
              </div>
              {Array.isArray(printData?.payments) && printData.payments.length > 1 && (
                <div className="pl-2 space-y-0.5 text-[7px] text-slate-600">
                  {printData.payments.map((p, idx) => (
                    <div key={idx} className="flex justify-between">
                      <span>{p.mode}:</span>
                      <span>{formatMoney(p.amount, currency)}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {extraDetailRows.map((row) => (
            <div key={row.label} className="flex justify-between gap-2">
              <span className="text-[7px] text-slate-500 shrink-0">{translate(row.label.toUpperCase())}:</span>
              <span className="break-words text-right">{row.value}</span>
            </div>
          ))}

          {currency && (
            <div className="flex justify-between gap-2">
              <span className="text-[7px] text-slate-500 shrink-0">{translate("CURRENCY")}:</span>
              <span className="font-bold text-right">{currency}</span>
            </div>
          )}
        </div>

        <div data-thermal-part="rule" className="my-4 border-t border-dashed border-slate-900" />

        <div>
          {isPreview ? (
            <>
              <div className="flex items-center gap-2 bg-emerald-50 px-2 py-2 text-emerald-600">
                <span className="text-[10px] font-black">|||</span>
                <span className="font-bold">{translate("ITEMS TABLE.TABLE")}</span>
              </div>

              <div className="h-[190px]" />
            </>
          ) : is58mm && (showQty || showRate) ? (
            <div>
              <div data-thermal-part="items-caption" className="mb-1 flex justify-between items-center text-[7px] text-slate-500 font-medium">
                <span>{translate("ITEMS")}</span>
                {currency && (
                  <span>({translate("Amounts in")} {currency})</span>
                )}
              </div>
              <table data-thermal-part="items" className="w-full table-fixed border-collapse">
                <thead>
                  <tr className="border-b border-dashed border-slate-900">
                    <th className="py-1 pr-1 text-left w-[62%]">{translate("Item / Details")}</th>
                    <th className="py-1 pl-1 text-right w-[38%]">{translate("Total")}</th>
                  </tr>
                </thead>

                <tbody>
                  {items.map((item, index) => (
                    <tr key={`${item.name}-${index}`} className="border-b border-dotted border-slate-300">
                      <td className="py-1.5 pr-1 text-left align-top">
                        <div className="font-medium break-words leading-tight">{item.name || "-"}</div>
                        {(settings.thermalShowItemDescription || showAll) && item.description && (
                          <div className="text-[7px] text-slate-500 break-words mt-0.5">
                            {item.description}
                          </div>
                        )}
                        <RestaurantLineNotes item={item} currency={currency} />
                        <div className="text-[7.5px] text-slate-600 mt-1">
                          {showQty && showRate ? (
                            `${item.qty ?? 0} × ${formatAmount(item.price, currency)}`
                          ) : showQty ? (
                            `${translate("Qty")}: ${item.qty ?? 0}`
                          ) : showRate ? (
                            `${translate("Rate")}: ${formatAmount(item.price, currency)}`
                          ) : null}
                        </div>
                      </td>
                      <td className="py-1.5 pl-1 text-right align-bottom whitespace-nowrap font-bold">
                        {formatAmount(item.total, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div>
              <div data-thermal-part="items-caption" className="mb-1 flex justify-between items-center text-[7px] text-slate-500 font-medium">
                <span>{translate("ITEMS")}</span>
                {currency && (
                  <span>({translate("Amounts in")} {currency})</span>
                )}
              </div>
              <table data-thermal-part="items" className="w-full table-fixed border-collapse">
                <thead>
                  <tr className="border-b border-dashed border-slate-900">
                    <th className={`py-1 pr-1 text-left ${itemWidth}`}>{translate("Item")}</th>
                    {showQty && (
                      <th className={`py-1 px-1 text-right ${qtyWidth}`}>{translate("Qty")}</th>
                    )}
                    {showRate && (
                      <th className={`py-1 px-1 text-right ${rateWidth}`}>{translate("Rate")}</th>
                    )}
                    <th className={`py-1 pl-1 text-right ${totalWidth}`}>{translate("Total")}</th>
                  </tr>
                </thead>

                <tbody>
                  {items.map((item, index) => (
                    <tr key={`${item.name}-${index}`} className="border-b border-dotted border-slate-300">
                      <td className="py-1 pr-1 text-left align-top break-words">
                        <span className="font-medium break-words">{item.name || "-"}</span>
                        {(settings.thermalShowItemDescription || showAll) && item.description && (
                          <div className="text-[7px] text-slate-500 break-words">
                            {item.description}
                          </div>
                        )}
                        <RestaurantLineNotes item={item} currency={currency} />
                      </td>
                      {showQty && (
                        <td className="py-1 px-1 text-right align-top whitespace-nowrap">
                          {item.qty ?? 0}
                        </td>
                      )}
                      {showRate && (
                        <td className="py-1 px-1 text-right align-top whitespace-nowrap">
                          {formatAmount(item.price, currency)}
                        </td>
                      )}
                      <td className="py-1 pl-1 text-right align-top whitespace-nowrap font-medium">
                        {formatAmount(item.total, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div data-thermal-part="totals" className="border-t-2 border-slate-700 pt-3">
          {showSingleTotal ? (
            <div data-thermal-part="grand-total" className="flex justify-between items-baseline gap-2">
              <span className="font-bold break-words">
                {translate(totalLabelText || "TOTAL")}:
              </span>
              <span className="shrink-0 text-right font-bold whitespace-nowrap">
                {formatMoney(printData?.total, currency)}
              </span>
            </div>
          ) : (
          <div className="space-y-2">
            <div className="flex justify-between items-baseline gap-2">
              <span className="font-semibold break-words">{translate("GROSS TOTAL")}:</span>
              <span className="shrink-0 text-right font-bold whitespace-nowrap">
                {printData ? formatMoney(printData.subtotal, currency) : "DETAILS.GROSSAMOUNT"}
              </span>
            </div>

            {(settings.thermalShowTax || showAll) &&
              // Was hardcoding "(15%)" in the label regardless of the actual
              // applied rate — wrong for anything but a flat single-rate 15%
              // sale (UAE VAT is 5%, plus zero-rated/mixed-rate lines are
              // routine). Also was showing "AED 0.00" on every receipt when
              // the setting was on, even for a genuinely zero-tax sale — now
              // only renders for a real, non-preview print with actual tax.
              (isPreview || Number(printData?.taxAmount) > 0) && (
                <div className="flex justify-between items-baseline gap-2">
                  <span className="break-words">{translate(taxProfile.taxLabel)}:</span>
                  <span className="shrink-0 text-right whitespace-nowrap">
                    {printData ? formatMoney(printData.taxAmount, currency) : "DETAILS.TAXAMOUNT"}
                  </span>
                </div>
              )}

            {(settings.thermalShowTax || showAll) && taxBreakdown.map((row) => (
              <div key={row.label} className="flex justify-between items-baseline gap-2 pl-2 text-[7.5px] text-slate-600">
                <span className="break-words">{row.label}:</span>
                <span className="shrink-0 text-right whitespace-nowrap">{formatMoney(row.amount, currency)}</span>
              </div>
            ))}

            {(settings.thermalShowDiscount || showAll) &&
              (isPreview || Number(printData?.discount) > 0) && (
                <div className="flex justify-between items-baseline gap-2">
                  <span className="break-words">{translate("DISCOUNT")}:</span>
                  <span className="shrink-0 text-right whitespace-nowrap">
                    {printData ? formatMoney(printData.discount, currency) : "DETAILS.DISCOUNT"}
                  </span>
                </div>
              )}

            {Number(printData?.adjustment) !== 0 && printData?.adjustment !== undefined && (
              <div className="flex justify-between items-baseline gap-2">
                <span className="break-words">{translate("ADJUSTMENT")}:</span>
                <span className="shrink-0 text-right whitespace-nowrap">
                  {formatMoney(printData.adjustment, currency)}
                </span>
              </div>
            )}

            <div data-thermal-part="grand-total" className="flex justify-between items-baseline gap-2 border-t border-dotted border-slate-400 pt-2">
              <span className="font-bold break-words">{translate(totalLabelText || (printData?.grandTotalLabel ? "GRAND TOTAL" : "NET AMOUNT"))}:</span>
              <span className="shrink-0 text-right font-bold whitespace-nowrap">
                {printData ? formatMoney(printData.total, currency) : "DETAILS.NETAMOUNT"}
              </span>
            </div>
          </div>
          )}
        </div>

        {settings.thermalShowQrCode && (
          <div className="mt-8 flex justify-center">
            <div className="flex h-20 w-20 flex-col items-center justify-center border border-slate-200 bg-slate-50 text-[7px] text-slate-400">
              <div className="mb-2 grid grid-cols-2 gap-1">
                <span className="h-2 w-2 bg-slate-400" />
                <span className="h-2 w-2 bg-slate-300" />
                <span className="h-2 w-2 bg-slate-300" />
                <span className="h-2 w-2 bg-slate-400" />
              </div>
              {translate("ZATCA QR")}
            </div>
          </div>
        )}

        {!settings.hideThermalFooter && footerText && (
          <div data-thermal-part="footer" className="mt-8 text-center text-[6px] font-semibold text-slate-500">
            {footerText.toUpperCase()}
          </div>
        )}
      </div>
    </div>
  );
}

/** Combo membership + persisted line discount under an item name. Renders
 *  nothing for ordinary (retail) lines, so existing receipts are unchanged. */
function RestaurantLineNotes({
  item,
  currency,
}: {
  item: InvoiceTemplateProps["items"][number];
  currency?: string;
}) {
  const discount = Number(item.discountAmount ?? 0);
  if (!item.comboName && !(discount > 0)) return null;
  return (
    <>
      {item.comboName && (
        <div className="text-[7px] text-slate-500 break-words">
          {translate("Combo")}: {item.comboName}
        </div>
      )}
      {discount > 0 && (
        <div className="text-[7px] text-slate-500">
          {translate("Disc")}: -{formatAmount(discount, currency)}
        </div>
      )}
    </>
  );
}

export function prepareThermalElements(
  elements: ThermalElement[],
  printData: Partial<InvoiceTemplateProps>,
): ThermalElement[] {
  const safeElements = Array.isArray(elements) ? elements : [];
  const discountAmount = Number(printData.discount ?? 0);
  const hasDiscount = discountAmount > 0;

  if (!hasDiscount) {
    return safeElements;
  }

  const hasExplicitDiscount = safeElements.some(
    (el) =>
      el.binding === "details.discount" ||
      el.binding === "details.discountAmount" ||
      el.binding === "discount",
  );

  if (hasExplicitDiscount) {
    return safeElements;
  }

  // Anchor element identification:
  // In standard receipts, summary order is Gross -> Discount -> Tax -> Net.
  // 1. If Gross exists, insert discount after Gross.
  // 2. Otherwise if Tax exists, insert discount before Tax.
  // 3. Otherwise if Net exists, insert discount before Net.
  const grossElem = safeElements.find(
    (el) => el.binding === "details.grossAmount" || el.id === "gross",
  );
  const taxElem = safeElements.find(
    (el) =>
      el.binding === "details.taxAmount" ||
      el.id === "tax" ||
      el.id === "vat",
  );
  const netElem = safeElements.find(
    (el) => el.binding === "details.netAmount" || el.id === "net",
  );

  const anchorElem = grossElem || taxElem || netElem;
  if (!anchorElem) {
    return safeElements;
  }

  const isGrossAnchor = anchorElem === grossElem;

  // Determine line spacing (dy) based on layout density of existing summary elements
  let rowSpacing = 0.9;
  const elementsBelow = safeElements.filter((el) => el.y > anchorElem.y + 0.05);
  if (elementsBelow.length > 0) {
    const minBelowY = Math.min(...elementsBelow.map((el) => el.y));
    const gap = minBelowY - anchorElem.y;
    if (gap >= 0.4 && gap <= 2.5) {
      rowSpacing = gap;
    }
  }

  const insertY = isGrossAnchor
    ? Number((anchorElem.y + rowSpacing).toFixed(3))
    : Number(anchorElem.y.toFixed(3));
  const shiftThreshold = isGrossAnchor ? anchorElem.y + 0.05 : anchorElem.y - 0.05;

  // Find reference label element on the same row (or corresponding label id) for styling & alignment
  const labelElem = safeElements.find(
    (el) =>
      (isGrossAnchor && (el.id === "gross-label" || el.binding === "details.grossLabel")) ||
      (!isGrossAnchor && taxElem && (el.id === "tax-label" || el.binding === "details.taxLabel")) ||
      (Math.abs(el.y - anchorElem.y) < 0.05 && (el.x || 0) < (anchorElem.x || 0)),
  );

  const injectedLabel: ThermalElement = {
    id: "auto-injected-discount-label",
    type: "text",
    label: "Discount:",
    binding: "details.discountLabel",
    x: labelElem?.x ?? 0.5,
    y: insertY,
    width: labelElem?.width,
    fontSize: labelElem?.fontSize ?? anchorElem.fontSize ?? 9,
    bold: labelElem?.bold ?? false,
    align: labelElem?.align ?? "left",
  };

  const injectedValue: ThermalElement = {
    id: "auto-injected-discount",
    type: "text",
    label: "DETAILS.DISCOUNT",
    binding: "details.discount",
    x: anchorElem.x,
    y: insertY,
    width: anchorElem.width ?? 3.0,
    fontSize: anchorElem.fontSize ?? 9,
    bold: anchorElem.bold ?? false,
    align: anchorElem.align ?? "right",
  };

  const shiftedElements = safeElements.map((el) => {
    if (el.y > shiftThreshold) {
      return {
        ...el,
        y: Number((el.y + rowSpacing).toFixed(3)),
      };
    }
    return el;
  });

  return [...shiftedElements, injectedLabel, injectedValue];
}

function CustomThermalReceipt({
  template,
  printData,
  receiptWidth,
}: {
  template: ThermalTemplateState;
  printData: Partial<InvoiceTemplateProps>;
  receiptWidth?: "58mm" | "80mm";
}) {
  const scale = 34;
  const rawElements = Array.isArray(template.elements) ? template.elements : [];
  const safeElements = prepareThermalElements(rawElements, printData);
  const currency = printData.currencySymbol || (printData as { currency?: string }).currency;

  // Determine target paper width in cm (58mm is 5.8cm, 80mm is 8.0cm)
  const targetWidthCm =
    receiptWidth === "58mm" || template.widthCm === 5.8
      ? 5.8
      : (template.widthCm || 8);
  const is58mm = targetWidthCm <= 5.8;

  // Compute maximum horizontal extent of template elements
  const maxContentX = Math.max(
    template.widthCm || targetWidthCm,
    ...safeElements.map((el) => {
      const x = el.x || 0;
      const w = el.width || 0;
      return x + w;
    }),
  );

  // Compute maximum vertical extent so paper fits shifted elements
  const maxContentY = Math.max(
    template.heightCm || 28,
    ...safeElements.map((el) => (el.y || 0) + (el.height || 1)),
  );

  // Scale coordinates horizontally if template elements exceed the target paper width
  const hScale = maxContentX > targetWidthCm ? targetWidthCm / maxContentX : 1;

  return (
    <div className="flex justify-center bg-[#f4f7fb] p-5">
      <div
        className="relative bg-white text-black shadow-sm overflow-hidden"
        style={{
          width: `${targetWidthCm * scale}px`,
          minHeight: `${maxContentY * scale}px`,
        }}
      >
        {safeElements.map((element) => {
          if (element.type === "line") {
            return (
              <div
                key={element.id}
                className="absolute border-t border-black"
                style={{
                  left: `${element.x * hScale * scale}px`,
                  top: `${element.y * scale}px`,
                  width: `${(element.width || 1) * hScale * scale}px`,
                }}
              />
            );
          }

          if (element.type === "table") {
            return (
              <CustomThermalTable
                key={element.id}
                element={element}
                items={printData.items || []}
                scale={scale}
                currency={currency}
                hScale={hScale}
                is58mm={is58mm}
              />
            );
          }

          if (element.type === "image" || element.type === "qr") {
            return (
              <div
                key={element.id}
                className="absolute flex items-center justify-center border border-slate-300 text-[8px]"
                style={{
                  left: `${element.x * hScale * scale}px`,
                  top: `${element.y * scale}px`,
                  width: `${(element.width || 2) * hScale * scale}px`,
                  height: `${(element.height || 1) * scale}px`,
                }}
              >
                {element.type === "qr" ? translate("QR") : translate(element.label)}
              </div>
            );
          }

          const resolved = resolveThermalBinding(element, printData, currency);
          if (!resolved || !resolved.trim()) {
            return null;
          }

          const isRight = element.align === "right";
          const isCenter = element.align === "center";

          return (
            <div
              key={element.id}
              className={`absolute ${
                isRight
                  ? "text-right whitespace-nowrap"
                  : isCenter
                    ? "text-center"
                    : "text-left"
              } ${isRight ? "" : "whitespace-pre-wrap break-words"}`}
              style={{
                left: `${element.x * hScale * scale}px`,
                top: `${element.y * scale}px`,
                width: element.width ? `${element.width * hScale * scale}px` : undefined,
                fontSize: `${element.fontSize || 8}px`,
                fontWeight: element.bold ? 800 : 500,
                textAlign: element.align || "left",
              }}
            >
              {translate(resolved)}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CustomThermalTable({
  element,
  items,
  scale,
  currency,
  hScale = 1,
  is58mm = false,
}: {
  element: ThermalElement;
  items: NonNullable<InvoiceTemplateProps["items"]>;
  scale: number;
  currency?: string;
  hScale?: number;
  is58mm?: boolean;
}) {
  const columns = element.columns || [];

  if (is58mm && columns.length >= 4) {
    return (
      <div
        className="absolute overflow-hidden"
        style={{
          left: `${element.x * hScale * scale}px`,
          top: `${element.y * scale}px`,
          width: `${(element.width || 8) * hScale * scale}px`,
        }}
      >
        <table
          className="w-full table-fixed border-collapse"
          style={{
            fontSize: `${element.fontSize || 8}px`,
          }}
        >
          <thead>
            <tr className="border-b border-black">
              <th className="py-1 px-1 text-left w-[62%] font-bold">
                {translate("Item / Details")}
              </th>
              <th className="py-1 px-1 text-right w-[38%] font-bold">
                {translate("Total")}
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, index) => (
              <tr
                key={`${item.name}-${index}`}
                className="border-b border-dotted border-slate-300"
              >
                <td className="py-1 px-1 text-left align-top">
                  <div className="font-medium break-words leading-tight">
                    {item.name || item.description || "-"}
                  </div>
                  {item.description && item.name && item.description !== item.name && (
                    <div className="text-[7px] text-slate-500 break-words mt-0.5">
                      {item.description}
                    </div>
                  )}
                  <div className="text-[7.5px] text-slate-600 mt-0.5">
                    {item.qty ?? 0} × {formatAmount(item.price, currency)}
                  </div>
                </td>
                <td className="py-1 px-1 text-right align-bottom whitespace-nowrap font-bold">
                  {formatAmount(item.total, currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  const normalizedColumns = columns.map((col) => {
    const binding = (col.binding || "").toLowerCase();
    const isAmount =
      ["rate", "price", "netamount", "total", "amount"].includes(binding) ||
      binding.includes("amount") ||
      binding.includes("rate");
    if (isAmount && (!col.width || col.width < 1.7)) {
      return { ...col, width: 1.7 };
    }
    return col;
  });
  const totalColWidth = normalizedColumns.reduce((acc, col) => acc + (col.width || 1), 0);

  return (
    <div
      className="absolute overflow-hidden"
      style={{
        left: `${element.x * hScale * scale}px`,
        top: `${element.y * scale}px`,
        width: `${(element.width || 8) * hScale * scale}px`,
      }}
    >
      <table
        className="w-full table-fixed border-collapse"
        style={{
          fontSize: `${element.fontSize || 8}px`,
        }}
      >
        <thead>
          <tr className="border-b border-black">
            {normalizedColumns.map((column) => {
              const widthPercent =
                totalColWidth > 0
                  ? ((column.width || 1) / totalColWidth) * 100
                  : 100 / (columns.length || 1);
              const binding = (column.binding || "").toLowerCase();
              const isNumeric =
                ["qty", "rate", "netamount", "total", "price", "amount", "tax", "vat"].includes(
                  binding,
                ) ||
                binding.includes("amount") ||
                binding.includes("rate");
              const isCenter = ["sl", "sr", "serial"].includes(binding);
              const alignClass = isNumeric
                ? "text-right"
                : isCenter
                  ? "text-center"
                  : "text-left";

              return (
                <th
                  key={column.id}
                  className={`py-1 px-1 font-bold ${alignClass}`}
                  style={{ width: `${widthPercent}%` }}
                >
                  {translate(column.header)}
                </th>
              );
            })}
          </tr>
        </thead>

        <tbody>
          {items.map((item, index) => (
            <tr
              key={`${item.name}-${index}`}
              className="border-b border-dotted border-slate-300"
            >
              {normalizedColumns.map((column) => {
                const widthPercent =
                  totalColWidth > 0
                    ? ((column.width || 1) / totalColWidth) * 100
                    : 100 / (columns.length || 1);
                const binding = (column.binding || "").toLowerCase();
                const isNumeric =
                  ["qty", "rate", "netamount", "total", "price", "amount", "tax", "vat"].includes(
                    binding,
                  ) ||
                  binding.includes("amount") ||
                  binding.includes("rate");
                const isCenter = ["sl", "sr", "serial"].includes(binding);
                const alignClass = isNumeric
                  ? "text-right whitespace-nowrap"
                  : isCenter
                    ? "text-center"
                    : "text-left break-words";

                return (
                  <td
                    key={column.id}
                    className={`py-1 px-1 align-top ${alignClass}`}
                    style={{ width: `${widthPercent}%` }}
                  >
                    {resolveItemBinding(column.binding, item, index, currency)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function resolveThermalBinding(
  element: ThermalElement,
  printData: Partial<InvoiceTemplateProps>,
  currency?: string,
) {
  const hasDiscount = Number(printData.discount ?? 0) > 0;
  switch (element.binding) {
    case "companyDetails.companyName":
      return printData.companyName || "-";
    case "companyDetails.companyLocalName": {
      const local = (printData.companyLocalName || "").trim();
      const english = (printData.companyName || "").trim();
      return local && local.toLowerCase() !== english.toLowerCase() ? local : "";
    }
    case "companyDetails.address":
      return printData.companyAddress || "-";
    case "companyDetails.phoneNo":
      return printData.companyPhone || "-";
    case "companyDetails.taxNo":
      return printData.trn ? `${printTaxNumberLabel(printData.country)}: ${printData.trn}` : "-";
    case "details.invoiceNo":
      return printData.invoiceNo || "-";
    case "details.saleDate":
      return printData.invoiceDate || "-";
    case "details.customerName":
      return printData.customerName || "-";
    case "details.customerPhone":
      return printData.customerPhone || "-";
    case "details.grossAmount":
      return formatMoney(printData.subtotal, currency);
    case "details.discount":
    case "details.discountAmount":
    case "discount":
      return hasDiscount ? formatMoney(printData.discount, currency) : "";
    case "details.discountLabel":
    case "discountLabel":
      return hasDiscount ? "Discount:" : "";
    case "details.taxAmount":
      return formatMoney(printData.taxAmount, currency);
    case "details.netAmount":
      return formatMoney(printData.total, currency);
    case "details.paymentMode":
      return printData.paymentMode || "-";
    case "details.taxLabel":
      return taxSummaryLabel(printData);
    default:
      // Layouts saved before details.taxLabel existed carry a fixed
      // "VAT (15%):" placeholder. Only that exact untouched text is replaced
      // at print time (the saved template is not changed); any wording the
      // user typed themselves prints as authored.
      if (isLegacyThermalTaxPlaceholder(element)) {
        return taxSummaryLabel(printData);
      }
      if (
        !hasDiscount &&
        (element.id === "discount-label" ||
          element.id === "dis-label" ||
          (element.label && element.label.trim().toLowerCase() === "discount:"))
      ) {
        return "";
      }
      return element.label;
  }
}

function resolveItemBinding(
  binding: string,
  item: InvoiceTemplateProps["items"][number],
  index: number,
  currency?: string,
) {
  switch (binding) {
    case "sl":
      return String(index + 1);
    case "description":
      return item.name || item.description || "-";
    case "qty":
      return String(item.qty ?? 0);
    case "rate":
    case "price":
      return formatAmount(item.price, currency);
    case "netAmount":
    case "total":
    case "amount":
      return formatAmount(item.total, currency);
    case "discount":
    case "discountAmount":
      return Number(item.discountAmount ?? 0) > 0 ? formatAmount(item.discountAmount, currency) : "-";
    case "discountPct":
    case "discountPercent":
      return Number(item.discountPercent ?? 0) > 0 ? `${item.discountPercent}%` : "-";
    default:
      return String(item[binding as keyof typeof item] ?? "-");
  }
}
