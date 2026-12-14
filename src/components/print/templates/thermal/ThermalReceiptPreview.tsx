import type { ReactNode } from "react";
import { usePrintSettings } from "../../../../context/PrintSettingsContext";
import type { InvoiceTemplateProps } from "../invoice/invoiceTemplateTypes";
import { formatMoney } from "../invoice/invoiceTemplateTypes";
import { translate, useLanguage } from "../../../../i18n";
import { getTaxProfile, printTaxNumberLabel } from "../../../../utils/taxLabels";
import { hasFinancialBreakdown } from "../../../../utils/printTotalLabel";
import { thermalFooterText } from "../../../../utils/printDocumentFields";
import { thermalVariant } from "./thermalVariants";
import SupermarketReceipt from "./SupermarketReceipt";
import PoweredBy from "./PoweredBy";
import { receiptLineAmounts, receiptTaxParts, receiptTaxSummary } from "./thermalReceiptMath";
import {
  isLegacyThermalTaxPlaceholder,
  taxSummaryLabel,
} from "../../../../utils/printTaxSummaryLabel";
import { currencyCode, numberLocale } from "../../../../utils/currency";
import { currencyDecimals, moneyDigits } from "../../../../utils/money";

export function formatAmount(
  amount: number | null | undefined,
  currency?: string,
): string {
  return (amount ?? 0).toLocaleString(numberLocale(currency || currencyCode()), moneyDigits(currencyDecimals(currency || currencyCode())));
}

type Props = {
  printData?: Partial<InvoiceTemplateProps> | null;
  customTemplate?: ThermalTemplateState | null;
  /** Built-in layout id (thermal_template_1/2; older ids map to these).
   *  Unknown/absent = Retail Pro. */
  builtInTemplate?: string | null;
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
  builtInTemplate,
}: Props) {
  useLanguage();
  const v = thermalVariant(builtInTemplate);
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

  // Supermarket bill: 80mm sales documents only; others keep the layouts below.
  if (v.layout === "supermarket" && printData && !printData.thermalShowAll &&
      printData.partyLabel !== "Supplier" && settings.thermalReceiptWidth !== "58mm") {
    return <SupermarketReceipt data={printData} settings={settings} />;
  }

  // Documents that must print every row (Service Invoice) override the
  // display toggles below; for every other receipt this is false.
  const showAll = Boolean(printData?.thermalShowAll);
  const showTax = settings.thermalShowTax || showAll;
  const extraDetailRows = (printData?.extraDetailRows || []).filter((row) => row.value?.trim());
  const taxBreakdown = printData?.taxBreakdown || [];

  const is58mm = settings.thermalReceiptWidth === "58mm";
  const widthClass = is58mm ? "w-[220px]" : "w-[280px]";
  // Column layout needs the 80mm width; 58mm always uses the retail lines.
  const columnLayout = v.layout === "column" && !is58mm;

  // Print text size key (utils/printPage.ts THERMAL_PRINT_FONT_PX).
  const printFontSize =
    settings.thermalFontSize === "small" || settings.thermalFontSize === "large"
      ? settings.thermalFontSize
      : "normal";
  // The screen preview uses the same sizes as the printed receipt.
  const fontClass =
    printFontSize === "small" ? "text-[11px]" : printFontSize === "large" ? "text-[13px]" : "text-[12px]";
  const paddingClass = is58mm ? "px-2.5 py-4" : "px-3.5 py-4";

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
  const companyPhone = printData?.companyPhone?.trim();
  const companyPhoneText = companyPhone
    ? `${translate("Ph")}: ${companyPhone}`
    : isPreview
      ? "COMPANYDETAILS.PHONENO"
      : "";
  const companyTaxText = printData?.trn
    ? `${printTaxNumberLabel(printData.country)}: ${printData.trn}`
    : isPreview
      ? "COMPANYDETAILS.TAXNO"
      : "";
  // Document-specific final label (supplied by the snapshot builder); empty
  // keeps "GRAND TOTAL" (breakdown) / "TOTAL" (single total).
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
  const { amounts, subtotalLabel, gross } = receiptLineAmounts(printData || {});
  // A saved breakdown (Service Invoice) wins over the line components.
  const taxParts = printData && taxBreakdown.length === 0 ? receiptTaxParts(printData) : [];
  const taxSummary =
    printData && showTax ? receiptTaxSummary(printData, translate(taxProfile.taxLabel)) : null;
  const adjustment = Number(printData?.adjustment ?? 0);
  // Large figures do not fit side by side: the tax table then lists one value per row.
  const stackedSummary =
    !!taxSummary &&
    [...taxSummary.rows, { taxable: taxSummary.taxable, taxes: taxSummary.taxes }].some(
      (r) =>
        formatAmount(r.taxable, currency).length > (is58mm ? 10 : 12) ||
        r.taxes.some((t) => formatAmount(t, currency).length > (is58mm ? 8 : 12)),
    );

  // Column widths: amounts up to 12,50,000.00 must fit on 80mm. Header cells
  // and the figures under each item name use the same percentages.
  const qtyColumn = columnLayout && showQty;
  const rateColumn = columnLayout && showRate;
  const columnCount = columnLayout ? 2 + Number(qtyColumn) + Number(rateColumn) : 2;
  const firstWidth = !columnLayout
    ? "w-[62%]"
    : qtyColumn && rateColumn
      ? "w-[24%]"
      : rateColumn
        ? "w-[38%]"
        : qtyColumn
          ? "w-[54%]"
          : "w-[68%]";
  const amountWidth = columnLayout ? "w-[32%]" : "w-[38%]";

  const dashed = "my-1.5 border-t-2 border-dashed border-black";
  const solid = "my-1.5 border-t-2 border-black";

  const row = (label: string, value: string, key?: string) => (
    <div key={key ?? label} className="flex justify-between items-baseline gap-2">
      <span className="break-words">{label}:</span>
      <span className="shrink-0 text-right whitespace-nowrap">{value}</span>
    </div>
  );
  const plain = (amount: number | undefined) => formatAmount(amount, currency);
  const withCurrency = (amount: number | undefined) =>
    currency ? `${currency} ${plain(amount)}` : formatMoney(amount, currency);
  const detail = (label: string, value: ReactNode, key?: string) => (
    <div key={key ?? label} className="break-words">
      <span>{label}: </span>
      <span>{value}</span>
    </div>
  );

  // Employee on the document. Skipped when the snapshot already lists it.
  const salesman =
    printData?.partyLabel !== "Supplier" &&
    !extraDetailRows.some((r) => r.label.toLowerCase() === "salesman")
      ? (printData?.salesman || "").trim()
      : "";

  return (
    // data-thermal-receipt / data-thermal-part: hooks for the print-only
    // receipt geometry and typography in utils/printPage.ts
    // (THERMAL_RECEIPT_PRINT_CSS).
    <div data-thermal-receipt="root" className="flex justify-center bg-[#f4f7fb] p-5">
      <div
        data-thermal-receipt="sheet"
        data-thermal-font-size={printFontSize}
        data-thermal-layout={columnLayout ? "column" : "retail"}
        className={`${widthClass} ${fontClass} ${paddingClass} h-fit bg-white font-bold leading-snug text-black shadow-sm`}
        style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
      >
        {/* A Service Invoice is a tax invoice: the supplier name and tax
            number always print, even when the tenant hides the header. */}
        {(!settings.hideThermalHeader || showAll) && (
          <div className="text-center">
            {settings.thermalShowLogo && settings.thermalLogo ? (
              <img data-thermal-part="logo" src={settings.thermalLogo} alt="" className="mx-auto mb-1 max-h-20 max-w-full" />
            ) : settings.thermalShowLogo && (
              <div data-thermal-part="placeholder" className="mx-auto mb-2 flex h-12 w-16 flex-col items-center justify-center border border-slate-200 bg-slate-50 text-[7px] text-slate-400">
                <div className="mb-1 h-3 w-4 rounded-sm bg-slate-400" />
                {translate("LOGO")}
              </div>
            )}

            {companyNameText && (
              <h1 data-thermal-part="store" className="text-[18px] font-bold leading-tight break-words" style={{ textTransform: "uppercase" }}>
                {companyNameText}
              </h1>
            )}

            {headerSubtitle && (
              <h2 data-thermal-part="subtitle" className="mt-0.5 text-[13px] font-bold leading-tight">
                {headerSubtitle}
              </h2>
            )}

            {companyAddressText && <p data-thermal-part="company" className="mt-0.5">{companyAddressText}</p>}
            {companyPhoneText && <p data-thermal-part="company">{companyPhoneText}</p>}
            {showTax && companyTaxText && <p data-thermal-part="company">{companyTaxText}</p>}
            {String(settings.thermalHeaderLines || "").split("\n").filter((line) => line.trim()).map((line, n) => (
              <p key={n} data-thermal-part="company">{line.trim()}</p>
            ))}
          </div>
        )}

        <div data-thermal-part="rule" className={solid} />

        {documentTitleText && (
          <>
            <div className="text-center">
              <h3
                data-thermal-part="title"
                className={`text-[14px] font-bold ${showAll ? "uppercase" : ""}`}
                style={{ textTransform: "uppercase" }}
              >
                {documentTitleText}
              </h3>
            </div>
            <div className={solid} />
          </>
        )}

        <div data-thermal-part="meta">
          <div className="flex flex-wrap justify-between gap-x-2">
            <div className="break-words">
              <span>{translate(printData?.numberLabel ? printData.numberLabel.toUpperCase() : "INVOICE NO")}: </span>
              <span>{printData?.invoiceNo || "DETAILS.INVOICENO"}</span>
            </div>
            <div className="whitespace-nowrap">{printData?.invoiceDate || "DETAILS.SALEDATE"}</div>
          </div>

          {printData?.referenceNo &&
            detail(
              translate((printData.referenceLabel ?? "Reference").toUpperCase()),
              `${printData.referenceNo}${printData.referenceDate ? ` (${printData.referenceDate})` : ""}`,
              "reference",
            )}
          {printData?.orderTypeLabel && detail(translate("ORDER TYPE"), printData.orderTypeLabel)}
          {printData?.orderTypeLabel === "Dine In" && Number(printData?.coverCount) > 0 &&
            detail(translate("COVERS"), printData.coverCount)}
          {printData?.tableName && detail(translate("TABLE"), printData.tableName)}
          {printData?.tokenNumber && detail(translate("TOKEN"), printData.tokenNumber)}
          {printData?.deliveryAddress && detail(translate("ADDRESS"), printData.deliveryAddress)}
          {salesman && detail(translate("SALESMAN"), salesman)}
          {(settings.thermalShowCustomer || showAll) &&
            detail(
              translate(printData?.partyLabel === "Supplier" ? "SUPPLIER" : "CUSTOMER"),
              printData?.customerName || "DETAILS.CUSTOMERNAME",
              "party",
            )}
          {/* Designer preview (no printData) keeps its sample placeholder; a
              real print hides the row when there is no phone -- never the key. */}
          {settings.thermalShowCustomerPhone && (isPreview || Boolean(printData?.customerPhone?.trim())) &&
            detail(translate("PHONE"), printData?.customerPhone || "DETAILS.CUSTOMERPHONE")}
          {extraDetailRows.map((r) => detail(translate(r.label.toUpperCase()), r.value, r.label))}
        </div>

        <div data-thermal-part="rule" className={dashed} />

        {isPreview ? (
          <>
            <div className="border-y-2 border-black py-1 text-center">{translate("ITEMS TABLE.TABLE")}</div>
            <div className="h-24" />
          </>
        ) : (
          <table data-thermal-part="items" className="w-full table-fixed border-collapse">
            <thead style={{ textTransform: "uppercase" }}>
              <tr className="border-b-2 border-black">
                <th className={`py-0.5 pr-1 text-left align-bottom ${firstWidth}`}>
                  {translate(columnLayout || !(showQty || showRate) ? "Item" : "Item / Qty × Rate")}
                </th>
                {qtyColumn && <th className="w-[14%] py-0.5 text-right align-bottom">{translate("Qty")}</th>}
                {rateColumn && <th className="w-[30%] py-0.5 text-right align-bottom">{translate("Rate")}</th>}
                <th className={`py-0.5 pl-1 text-right align-bottom ${amountWidth}`}>{translate("Amount")}</th>
              </tr>
            </thead>

            <tbody>
              {items.map((item, index) => {
                const quantity = item.qty ?? 0;
                const rate = plain(item.price);
                const taxRate = showTax && Number(item.tax) > 0 ? Number(item.tax) : 0;
                const description =
                  (settings.thermalShowItemDescription || showAll) && item.description ? item.description : "";
                const quantityLine =
                  showQty && showRate
                    ? `${quantity} × ${rate}`
                    : showQty
                      ? `${translate("Qty")}: ${quantity}`
                      : showRate
                        ? `${translate("Rate")}: ${rate}`
                        : "";
                const amount = (
                  <span data-thermal-cell="amount" className={`${amountWidth} min-w-max shrink-0 pl-1 text-right whitespace-nowrap`}>
                    {plain(amounts[index])}
                  </span>
                );
                const name = (
                  <div className="break-words">
                    {columnLayout && <span>{index + 1}. </span>}
                    <span>{item.name || "-"}</span>
                  </div>
                );
                const notes = (
                  <>
                    {description && <div className="break-words">{description}</div>}
                    {item.comboName && (
                      <div className="break-words">
                        {translate("Combo")}: {item.comboName}
                      </div>
                    )}
                  </>
                );
                const discount = Number(item.discountAmount ?? 0);
                return (
                  <tr key={`${item.name}-${index}`}>
                    <td colSpan={columnCount} className="pt-1.5 text-left align-top break-words">
                      {!columnLayout && !quantityLine ? (
                        // Nothing to put under the name: amount beside it.
                        <div className="flex items-start">
                          <div className={`${firstWidth} min-w-0`}>{name}{notes}</div>
                          {amount}
                        </div>
                      ) : (
                        <>
                          {name}
                          {notes}
                          {columnLayout ? (
                            <div className="flex items-start">
                              <span className={`${firstWidth} min-w-0 pl-1`}>
                                {taxRate > 0 ? `${translate(taxProfile.taxLabel)} ${taxRate}%` : ""}
                              </span>
                              {qtyColumn && (
                                <span data-thermal-cell="qty" className="w-[14%] text-right whitespace-nowrap">{quantity}</span>
                              )}
                              {rateColumn && (
                                <span data-thermal-cell="rate" className="w-[30%] text-right whitespace-nowrap">{rate}</span>
                              )}
                              {amount}
                            </div>
                          ) : (
                            <div className="flex items-start">
                              <span data-thermal-cell="detail" className={`${firstWidth} min-w-0 pl-2`}>
                                {quantityLine}
                                {taxRate > 0 && <span className="whitespace-nowrap">  @{taxRate}%</span>}
                              </span>
                              {amount}
                            </div>
                          )}
                        </>
                      )}
                      {discount > 0 &&
                        (gross ? (
                          // Amount shows qty x rate: the saved discount is taken off in the same column.
                          <div className="flex items-start">
                            <span className="min-w-0 flex-1 pl-2">{translate("Disc")}</span>
                            <span data-thermal-cell="line-discount" className={`${amountWidth} min-w-max shrink-0 pl-1 text-right whitespace-nowrap`}>
                              -{plain(discount)}
                            </span>
                          </div>
                        ) : (
                          // The saved line total already carries the discount.
                          <div className="pl-2">
                            {translate("Disc")}: -{plain(discount)}
                          </div>
                        ))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {!isPreview && items.length > 0 && (
          <>
            <div className={dashed} />
            <div data-thermal-part="item-summary" className="flex justify-between gap-2">
              <span>{translate("Items")}: {items.length}</span>
              {showQty && (
                <span>
                  {translate("Qty")}: {Math.round(items.reduce((total, item) => total + Number(item.qty ?? 0), 0) * 1000) / 1000}
                </span>
              )}
            </div>
          </>
        )}

        <div className={dashed} />

        <div data-thermal-part="totals">
          {showSingleTotal ? (
            <div data-thermal-part="grand-total" className="flex flex-wrap justify-between items-baseline gap-x-2 border-y-2 border-black py-1 text-[16px]">
              <span className="break-words">{translate(totalLabelText || "TOTAL")}:</span>
              <span className="ml-auto text-right whitespace-nowrap">{withCurrency(printData?.total)}</span>
            </div>
          ) : (
            <div>
              {row(translate(subtotalLabel), printData ? plain(printData.subtotal) : "DETAILS.GROSSAMOUNT", "subtotal")}

              {(settings.thermalShowDiscount || showAll) &&
                (isPreview || Number(printData?.discount) > 0) &&
                row(translate("DISCOUNT"), printData ? plain(printData.discount) : "DETAILS.DISCOUNT", "discount")}

              {/* The saved tax amount, split by saved components when they add
                  up exactly. Printed only for real tax (or in the preview). */}
              {showTax && (isPreview || Number(printData?.taxAmount) > 0) &&
                (taxParts.length > 0
                  ? taxParts.map((part) => row(part.name, plain(part.amount)))
                  : row(translate(taxProfile.taxLabel), printData ? plain(printData.taxAmount) : "DETAILS.TAXAMOUNT", "tax"))}

              {showTax && taxBreakdown.map((r) => (
                <div key={r.label} className="flex justify-between items-baseline gap-2 pl-2">
                  <span className="break-words">{r.label}:</span>
                  <span className="shrink-0 text-right whitespace-nowrap">{plain(r.amount)}</span>
                </div>
              ))}

              {adjustment !== 0 &&
                row(translate(Math.abs(adjustment) < 1 ? "ROUND OFF" : "ADJUSTMENT"), plain(adjustment), "adjustment")}

              <div data-thermal-part="grand-total" className="mt-1.5 flex flex-wrap justify-between items-baseline gap-x-2 border-y-2 border-black py-1 text-[16px]">
                <span className="break-words">{translate(totalLabelText || "GRAND TOTAL")}:</span>
                <span className="ml-auto text-right whitespace-nowrap">
                  {printData ? withCurrency(printData.total) : "DETAILS.NETAMOUNT"}
                </span>
              </div>
            </div>
          )}
        </div>

        {(settings.thermalShowPaymode || showAll) && (
          <div data-thermal-part="payments" className="mt-1.5">
            {detail(translate("PAYMODE"), printData?.paymentMode || "DETAILS.PAYMODE")}
            {Array.isArray(printData?.payments) && printData.payments.length > 1 &&
              printData.payments.map((p, idx) => row(p.mode, plain(p.amount), `${p.mode}-${idx}`))}
          </div>
        )}

        {taxSummary && (
          <div data-thermal-part="tax-summary">
            <div className={dashed} />
            <div className="text-center">{translate("TAX SUMMARY")}</div>
            {stackedSummary ? (
              [
                ...taxSummary.rows.map((r) => ({ key: String(r.rate), title: `${r.rate}%`, taxable: r.taxable, taxes: r.taxes })),
                { key: "total", title: translate("Total"), taxable: taxSummary.taxable, taxes: taxSummary.taxes },
              ].map((group) => (
                <div key={group.key} className="border-t-2 border-black">
                  <div>{group.title}</div>
                  {row(translate("Taxable"), plain(group.taxable))}
                  {taxSummary.columns.map((column, n) => row(column, plain(group.taxes[n])))}
                </div>
              ))
            ) : (
              [
                { key: "head", border: "border-b-2 border-black", cells: [`${translate(taxProfile.taxLabel)}%`, translate("Taxable"), ...taxSummary.columns] },
                ...taxSummary.rows.map((r) => ({
                  key: String(r.rate), border: "", cells: [`${r.rate}%`, plain(r.taxable), ...r.taxes.map(plain)],
                })),
                { key: "total", border: "border-t-2 border-black", cells: [translate("Total"), plain(taxSummary.taxable), ...taxSummary.taxes.map(plain)] },
              ].map((line) => (
                <div key={line.key} className={`flex gap-1 ${line.border}`}>
                  {line.cells.map((cell, n) => (
                    <span
                      key={n}
                      className={n === 0 ? "w-[17%] min-w-max text-left" : n === 1 ? "flex-[1.3] text-right" : "flex-1 text-right"}
                    >
                      {cell}
                    </span>
                  ))}
                </div>
              ))
            )}
          </div>
        )}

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
          <>
            <div className={dashed} />
            <div data-thermal-part="footer" className="text-center break-words">
              {footerText.toUpperCase()}
            </div>
          </>
        )}
        <PoweredBy />
      </div>
    </div>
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
      {/* Custom (designer) receipts print like the built-in thermal layouts:
          Arial, pure black, heavy weight. Thermal heads render 400-500 weight
          and grey text faint/dithered, which is why designer-saved receipts
          looked lighter than the built-in ones. */}
      <div
        data-thermal-custom="sheet"
        className="relative bg-white text-black shadow-sm overflow-hidden"
        style={{
          width: `${targetWidthCm * scale}px`,
          minHeight: `${maxContentY * scale}px`,
          fontFamily: "Arial, Helvetica, sans-serif",
          fontWeight: 700,
          color: "#000",
          WebkitPrintColorAdjust: "exact",
          printColorAdjust: "exact",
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
                className="absolute flex items-center justify-center border border-black text-[8px]"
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
                fontWeight: element.bold ? 900 : 700,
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
                className="border-b border-dashed border-black"
              >
                <td className="py-1 px-1 text-left align-top">
                  <div className="font-bold break-words leading-tight">
                    {item.name || item.description || "-"}
                  </div>
                  {item.description && item.name && item.description !== item.name && (
                    <div className="text-[7px] text-black break-words mt-0.5">
                      {item.description}
                    </div>
                  )}
                  <div className="text-[7.5px] text-black mt-0.5">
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
              className="border-b border-dashed border-black"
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
