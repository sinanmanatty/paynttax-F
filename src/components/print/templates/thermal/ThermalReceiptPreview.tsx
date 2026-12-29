import UnitLines from "../UnitLines";
import { useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { usePrintSettings } from "../../../../context/PrintSettingsContext";
import type { InvoiceTemplateProps } from "../invoice/invoiceTemplateTypes";
import { formatMoney } from "../invoice/invoiceTemplateTypes";
import { translate, useLanguage } from "../../../../i18n";
import { getTaxProfile, printTaxNumberLabel } from "../../../../utils/taxLabels";
import { hasFinancialBreakdown } from "../../../../utils/printTotalLabel";
import { thermalFooterText } from "../../../../utils/printDocumentFields";
import { thermalVariant } from "./thermalVariants";
import SupermarketReceipt from "./SupermarketReceipt";
import SimpleReceipt from "./SimpleReceipt";
import PoweredBy from "./PoweredBy";
import { qrSvg } from "../../../../utils/qrSvg";
import { gccTaxInvoice } from "../../../../utils/gccTaxInvoice";
import { GccTaxQr, LocalName } from "./GccReceiptParts";
import { lineBorder, presetLineCss, type LineStyle, type LineWeight } from "../../../../utils/thermalLines";
import { receiptLineAmounts, receiptTaxParts, receiptTaxSummary } from "./thermalReceiptMath";
import {
  isLegacyThermalTaxPlaceholder,
  taxSummaryLabel,
} from "../../../../utils/printTaxSummaryLabel";
import { currencyCode, numberLocale } from "../../../../utils/currency";
import {
  billPaymentLabel,
  isRestaurantBill,
  restaurantExtraRows,
  showPaymentBreakdown,
} from "../../../../utils/restaurantBillRows";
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
  /** Line and table elements: rule weight and style. */
  thickness?: LineWeight;
  lineStyle?: LineStyle;
  /** Table only: rules under the heading and between items (both on unless false). */
  headerLine?: boolean;
  rowLines?: boolean;
  columns?: Array<{
    id: string;
    header: string;
    binding: string;
    offsetX: number;
    width: number;
  }>;
};

export type ThermalTemplateState = {
  name: string;
  widthCm: number;
  heightCm: number;
  elements: ThermalElement[];
};

/** Ready presets follow the shop's line settings; designer layouts carry their own per line. */
export default function ThermalReceiptPreview(props: Props) {
  const { settings } = usePrintSettings();
  const css = props.customTemplate && props.printData ? "" : presetLineCss(
    settings.thermalLineWeight, settings.thermalLineStyle, settings.thermalItemLines !== false,
  );
  const receipt = <ThermalReceipt {...props} />;
  return css ? (
    <div data-thermal-lines="" style={{ display: "contents" }}>
      <style>{css}</style>
      {receipt}
    </div>
  ) : receipt;
}

function ThermalReceipt({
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
        logo={settings.thermalLogo || ""}
      />
    );
  }

  // Supermarket bill: 80mm sales documents only; others keep the layouts below.
  if (v.layout === "supermarket" && printData && !printData.thermalShowAll &&
      printData.partyLabel !== "Supplier" && settings.thermalReceiptWidth !== "58mm") {
    return <SupermarketReceipt data={printData} settings={settings} />;
  }

  // Text-and-lines bills. Purchase documents and documents that must print every row keep the layouts below.
  if ((v.layout === "plain" || v.layout === "compact" || v.layout === "gst" || v.layout === "big") &&
      printData && !printData.thermalShowAll && printData.partyLabel !== "Supplier") {
    return <SimpleReceipt style={v.layout} data={printData} settings={settings} />;
  }

  // Documents that must print every row (Service Invoice) override the
  // display toggles below; for every other receipt this is false.
  const showAll = Boolean(printData?.thermalShowAll);
  const showTax = settings.thermalShowTax || showAll || Boolean(printData && gccTaxInvoice(printData));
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
  // A VAT invoice of a Gulf company: bilingual title, tax number and (Saudi Arabia) the ZATCA code always print.
  const gcc = printData ? gccTaxInvoice(printData) : null;
  const companyTaxText = printData?.trn
    ? `${gcc?.idLabel ?? printTaxNumberLabel(printData.country)}: ${printData.trn}`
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
    gcc?.title || printData?.documentTitle?.trim() ||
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
    printData && showTax ? receiptTaxSummary(printData, gcc ? "VAT" : translate(taxProfile.taxLabel)) : null;
  const adjustment = Number(printData?.adjustment ?? 0);
  // Large figures do not fit side by side: the tax table then lists one value per row.
  const stackedSummary =
    !!taxSummary &&
    [...taxSummary.rows, { taxable: taxSummary.taxable, taxes: taxSummary.taxes }].some(
      (r) =>
        formatAmount(r.taxable, currency).length > (is58mm ? 10 : 12) ||
        r.taxes.some((t) => formatAmount(t, currency).length > (is58mm ? 8 : 12)),
    );

  // Item table: the name on its own line, Qty / Rate / Amount under their headings, on both
  // paper widths. Column Pro (and Supermarket on 58mm) also number the items.
  const numbered = columnLayout || v.layout === "column" || v.layout === "supermarket";
  const qtyColumn = showQty;
  const rateColumn = showRate;
  const columnCount = 2 + Number(qtyColumn) + Number(rateColumn);
  const firstWidth = qtyColumn && rateColumn
    ? "w-[24%]"
    : rateColumn
      ? "w-[38%]"
      : qtyColumn
        ? "w-[54%]"
        : "w-[68%]";
  const amountWidth = "w-[32%]";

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
        {(!settings.hideThermalHeader || showAll || gcc) && (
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
            {(showTax || gcc) && companyTaxText && <p data-thermal-part="company">{gcc ? <><bdi>{gcc.idLabel}</bdi>: {printData?.trn}</> : companyTaxText}</p>}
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
          {printData && restaurantExtraRows(printData).map((r) => detail(translate(r.label.toUpperCase()), r.value, r.key))}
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
                  {translate("Item")}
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
                const amount = (
                  <span data-thermal-cell="amount" className={`${amountWidth} min-w-max shrink-0 pl-1 text-right whitespace-nowrap`}>
                    {plain(amounts[index])}
                  </span>
                );
                const name = (
                  <div className="break-words">
                    {numbered && <span>{index + 1}. </span>}
                    <span>{item.name || "-"}</span>
                    <LocalName name={item.nameLocal} />
                  </div>
                );
                const notes = (
                  <>
                    {description && <div className="break-words">{description}</div>}
                    {v.layout === "supermarket" && item.code && <div className="break-all">{item.code}</div>}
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
                    <td colSpan={columnCount} className="pt-1 text-left align-top break-words">
                      {!qtyColumn && !rateColumn ? (
                        // Nothing to put under the name: amount beside it.
                        <div className="flex items-start">
                          <div className={`${firstWidth} min-w-0`}>{name}{notes}</div>
                          {amount}
                        </div>
                      ) : (
                        <>
                          {name}
                          {notes}
                          <div className="flex items-start">
                            <span data-thermal-cell="detail" className={`${firstWidth} min-w-0 pl-1`}>
                              {taxRate > 0 ? (is58mm ? `@${taxRate}%` : `${translate(taxProfile.taxLabel)} ${taxRate}%`) : ""}
                            </span>
                            {qtyColumn && (
                              <span data-thermal-cell="qty" className="w-[14%] text-right whitespace-nowrap">{quantity}</span>
                            )}
                            {rateColumn && (
                              <span data-thermal-cell="rate" className="w-[30%] min-w-max shrink-0 text-right whitespace-nowrap">{rate}</span>
                            )}
                            {amount}
                          </div>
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
              <span className="break-words">{gcc?.totalLabel ?? translate(totalLabelText || "TOTAL")}:</span>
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
                  : row(gcc?.taxLabel ?? translate(taxProfile.taxLabel), printData ? plain(printData.taxAmount) : "DETAILS.TAXAMOUNT", "tax"))}

              {showTax && taxBreakdown.map((r) => (
                <div key={r.label} className="flex justify-between items-baseline gap-2 pl-2">
                  <span className="break-words">{r.label}:</span>
                  <span className="shrink-0 text-right whitespace-nowrap">{plain(r.amount)}</span>
                </div>
              ))}

              {adjustment !== 0 &&
                row(translate(Math.abs(adjustment) < 1 ? "ROUND OFF" : "ADJUSTMENT"), plain(adjustment), "adjustment")}

              <div data-thermal-part="grand-total" className="mt-1.5 flex flex-wrap justify-between items-baseline gap-x-2 border-y-2 border-black py-1 text-[16px]">
                <span className="break-words">{gcc?.totalLabel ?? translate(totalLabelText || "GRAND TOTAL")}:</span>
                <span className="ml-auto text-right whitespace-nowrap">
                  {printData ? withCurrency(printData.total) : "DETAILS.NETAMOUNT"}
                </span>
              </div>
            </div>
          )}
        </div>

        {(settings.thermalShowPaymode || showAll) && (
          <div data-thermal-part="payments" className="mt-1.5">
            {detail(
              translate("PAYMODE"),
              billPaymentLabel(printData?.paymentMode, isRestaurantBill(printData ?? {})) || "DETAILS.PAYMODE",
            )}
            {Array.isArray(printData?.payments) && showPaymentBreakdown(printData.payments, isRestaurantBill(printData ?? {})) &&
              printData.payments.map((p, idx) =>
                row(billPaymentLabel(p.mode, isRestaurantBill(printData ?? {})), plain(p.amount), `${p.mode}-${idx}`))}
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

        {gcc?.qr ? <GccTaxQr gcc={gcc} /> : isPreview && settings.thermalShowQrCode && (
          <div className="mt-8 flex justify-center">
            <div className="flex h-20 w-20 items-center justify-center border border-slate-200 bg-slate-50 text-center text-[7px] text-slate-400">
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

/** Rows a saved layout has no field for, added from the saved bill: the CGST/SGST split and Round Off. */
export function prepareThermalElements(
  elements: ThermalElement[],
  printData: Partial<InvoiceTemplateProps>,
): ThermalElement[] {
  return withAdjustmentRow(withTaxSplitRows(withDiscountRow(elements, printData), printData), printData);
}

const ROW_CM = 0.6;
const sameRow = (a: ThermalElement, b: ThermalElement) => Math.abs((a.y || 0) - (b.y || 0)) < 0.05;

/** The label printed on the same line as a figure. */
const labelFor = (list: ThermalElement[], value: ThermalElement) =>
  list.find((el) => el !== value && el.type === "text" && sameRow(el, value) && (el.x || 0) < (value.x || 0));

/** A label and figure pair styled like `like`, printed at height y. */
function addedRow(list: ThermalElement[], like: ThermalElement, y: number, id: string, label: string, value: Partial<ThermalElement>): ThermalElement[] {
  const labelElem = labelFor(list, like);
  return [
    { id: `${id}-label`, type: "text", label, x: labelElem?.x ?? 0.25, y, width: labelElem?.width ?? 3, fontSize: labelElem?.fontSize ?? 7 },
    { id, type: "text", label: id, x: like.x, y, width: like.width ?? 3, fontSize: labelElem?.fontSize ?? 7, align: like.align ?? "right", ...value },
  ];
}

function withTaxSplitRows(list: ThermalElement[], printData: Partial<InvoiceTemplateProps>): ThermalElement[] {
  const tax = list.find((el) => el.binding === "details.taxAmount");
  const parts = receiptTaxParts(printData);
  if (!tax || parts.length === 0) return list;
  const label = labelFor(list, tax);
  const extra = (parts.length - 1) * ROW_CM;
  const rest = list
    .filter((el) => el !== tax && el !== label)
    .map((el) => (el.y > tax.y + 0.05 ? { ...el, y: Number((el.y + extra).toFixed(3)) } : el));
  return [
    ...rest,
    ...parts.flatMap((part, n) =>
      addedRow(list, tax, Number((tax.y + n * ROW_CM).toFixed(3)), `auto-tax-${n}`, `${part.name}:`, {
        label: formatMoney(part.amount, printData.currencySymbol || (printData as { currency?: string }).currency),
      })),
  ];
}

function withAdjustmentRow(list: ThermalElement[], printData: Partial<InvoiceTemplateProps>): ThermalElement[] {
  const adjustment = Number(printData.adjustment ?? 0);
  const net = list.find((el) => el.binding === "details.netAmount");
  if (!adjustment || !net || list.some((el) => el.binding === "details.adjustment")) return list;
  const shifted = list.map((el) => (el.y > net.y - 0.05 ? { ...el, y: Number((el.y + ROW_CM).toFixed(3)) } : el));
  return [
    ...shifted,
    ...addedRow(list, net, net.y, "auto-adjustment", Math.abs(adjustment) < 1 ? "Round Off:" : "Adjustment:", {
      binding: "details.adjustment",
    }),
  ];
}

function withDiscountRow(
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

/** Width a thermal head really prints: 72 mm on 80 mm paper, 48 mm on 58 mm paper. */
export const printableCm = (paperCm: number) => (paperCm <= 5.8 ? 4.8 : 7.2);
/** Text sizes saved by the designer are screen-small; these are the sizes that print. */
export const printFontPx = (size?: number) => Math.round(Math.max(10, (size || 8) * 1.25) * 10) / 10;
export const printTableFontPx = (size?: number) => Math.round(Math.max(11, (size || 8) * 1.1) * 10) / 10;

export type ThermalBand = { y: number; table: boolean; elements: ThermalElement[] };

/**
 * The layout as lines that flow down the paper. Elements at the same height (or beside a logo / QR) share a
 * band; the item table is a band of its own, so whatever is below it follows the last item.
 */
export function thermalBands(elements: ThermalElement[]): ThermalBand[] {
  const bands: (ThermalBand & { reach: number })[] = [];
  [...elements].sort((a, b) => (a.y || 0) - (b.y || 0)).forEach((element) => {
    const y = element.y || 0;
    const table = element.type === "table";
    const tall = element.type === "image" || element.type === "qr" ? element.height || 1 : 0;
    const last = bands[bands.length - 1];
    if (last && !table && !last.table && y < last.reach) {
      last.elements.push(element);
      last.reach = Math.max(last.reach, y + tall);
      return;
    }
    bands.push({ y, table, elements: [element], reach: y + Math.max(tall, 0.15) });
  });
  return bands.map(({ y, table, elements: list }) => ({ y, table, elements: list }));
}

/** What the receipt QR holds: the bill's own details as text; on a Saudi VAT invoice the ZATCA code. */
export function receiptQrText(printData: Partial<InvoiceTemplateProps>, currency?: string): string {
  // A Saudi VAT invoice carries the ZATCA code in every QR on it, never a second kind of code.
  const zatca = gccTaxInvoice(printData)?.qr;
  if (zatca) return zatca;
  return [
    printData.companyName,
    printData.trn ? `${printTaxNumberLabel(printData.country)}: ${printData.trn}` : "",
    printData.invoiceNo ? `Invoice: ${printData.invoiceNo}` : "",
    printData.invoiceDate ? `Date: ${printData.invoiceDate}` : "",
    `Total: ${formatMoney(printData.total, currency)}`,
  ].filter(Boolean).join("\n");
}

/** Studio editing: click to select, drag to move (cm). */
export type ThermalDesignControls = {
  selectedId: string;
  zoom: number;
  onSelect: (id: string) => void;
  onMove: (id: string, dxCm: number, dyCm: number) => void;
};

const CM_PX = 96 / 2.54;

export function CustomThermalReceipt({
  template,
  printData,
  receiptWidth,
  logo,
  design,
}: {
  template: ThermalTemplateState;
  printData: Partial<InvoiceTemplateProps>;
  receiptWidth?: "58mm" | "80mm";
  logo?: string;
  design?: ThermalDesignControls;
}) {
  const drag = useRef<{ id: string; x: number; y: number; dx: number; dy: number; moved: boolean } | null>(null);
  const [offset, setOffset] = useState<{ id: string; dx: number; dy: number } | null>(null);
  const rawElements = Array.isArray(template.elements) ? template.elements : [];
  const safeElements = prepareThermalElements(rawElements, printData);
  const currency = printData.currencySymbol || (printData as { currency?: string }).currency;

  // Paper width in cm (58mm is 5.8cm, 80mm is 8.0cm)
  const targetWidthCm =
    receiptWidth === "58mm" || template.widthCm === 5.8
      ? 5.8
      : (template.widthCm || 8);
  const is58mm = targetWidthCm <= 5.8;
  const sheetCm = printableCm(targetWidthCm);

  // Horizontal positions are a share of the paper, so the layout fits whatever width the driver gives.
  // A box that hangs past the paper edge is cut at the edge; it must not shrink the whole receipt.
  const spanCm = template.widthCm || targetWidthCm;
  const pct = (cm: number) => `${Math.round((cm / spanCm) * 10000) / 100}%`;
  const fit = (x: number, width: number) => pct(Math.max(0, Math.min(width, spanCm - x)));
  const bands = thermalBands(safeElements);

  /** Selection, drag handlers and drag ghost for one element (nothing on a real print). */
  const editing = (element: ThermalElement) => {
    if (!design) return { className: "", props: {}, style: {} };
    const moving = offset?.id === element.id;
    return {
      className: `cursor-move touch-none select-none outline-offset-1 ${design.selectedId === element.id
        ? "outline outline-2 outline-blue-500" : "hover:outline hover:outline-1 hover:outline-blue-300"}`,
      style: moving ? { transform: `translate(${offset.dx}px, ${offset.dy}px)`, opacity: 0.6, zIndex: 10 } : {},
      props: {
        role: "button",
        tabIndex: 0,
        "data-element": element.id,
        onClick: () => design.onSelect(element.id),
        onPointerDown: (e: PointerEvent<HTMLElement>) => {
          design.onSelect(element.id);
          drag.current = { id: element.id, x: e.clientX, y: e.clientY, dx: 0, dy: 0, moved: false };
          e.currentTarget.setPointerCapture?.(e.pointerId);
        },
        onPointerMove: (e: PointerEvent<HTMLElement>) => {
          const from = drag.current;
          if (!from) return;
          const zoom = design.zoom / 100;
          from.dx = (e.clientX - from.x) / zoom;
          from.dy = (e.clientY - from.y) / zoom;
          from.moved = from.moved || Math.hypot(from.dx, from.dy) > 3;
          if (from.moved) setOffset({ id: from.id, dx: from.dx, dy: from.dy });
        },
        onPointerUp: (e: PointerEvent<HTMLElement>) => {
          const from = drag.current;
          drag.current = null;
          setOffset(null);
          if (!from) return;
          // The release point counts even when no move event arrived before it.
          const zoom = design.zoom / 100;
          const dx = (e.clientX - from.x) / zoom;
          const dy = (e.clientY - from.y) / zoom;
          if (!from.moved && Math.hypot(dx, dy) <= 3) return;
          design.onMove(from.id, (dx / (sheetCm * CM_PX)) * spanCm, dy / CM_PX);
        },
        onPointerCancel: () => {
          drag.current = null;
          setOffset(null);
        },
      },
    };
  };

  /** One element inside its band; null when it has nothing to print. */
  const renderElement = (element: ThermalElement, bandY: number) => {
    const edit = editing(element);
    const box: CSSProperties = {
      gridArea: "1 / 1",
      alignSelf: "start",
      justifySelf: "start",
      marginLeft: pct(element.x || 0),
      marginTop: `${Math.round(((element.y || 0) - bandY) * 1000) / 1000}cm`,
      ...edit.style,
    };
    const placeholder = (text: string) => (design
      ? <div key={element.id} {...edit.props} className={`text-[9px] text-slate-400 ${edit.className}`} style={box}>{translate(text)}</div>
      : null);

    if (element.type === "line") {
      return (
        <div key={element.id} {...edit.props} data-thermal-line="" className={edit.className}
          style={{ ...box, width: fit(element.x || 0, element.width || 1), minHeight: design ? "3px" : undefined,
            borderTop: lineBorder(element.thickness, element.lineStyle) }} />
      );
    }

    if (element.type === "table") {
      return (
        <div key={element.id} {...edit.props} className={edit.className} style={{ ...box, width: fit(element.x || 0, element.width || 8) }}>
          <CustomThermalTable element={element} items={printData.items || []} currency={currency} is58mm={is58mm} />
        </div>
      );
    }

    if (element.type === "image") {
      if (!logo) return placeholder("Logo (add one in Print Settings)");
      return (
        <img key={element.id} {...edit.props} src={logo} alt="" draggable={false} className={edit.className}
          style={{ ...box, width: fit(element.x || 0, element.width || 2), height: `${element.height || 1}cm`, objectFit: "contain" }} />
      );
    }

    if (element.type === "qr") {
      const side = `${element.height || element.width || 2}cm`;
      return (
        <div key={element.id} {...edit.props} data-thermal-qr="" className={`[&>svg]:h-full [&>svg]:w-full ${edit.className}`}
          style={{ ...box, width: side, height: side }} dangerouslySetInnerHTML={{ __html: qrSvg(receiptQrText(printData, currency)) }} />
      );
    }

    const resolved = resolveThermalBinding(element, printData, currency);
    if (!resolved || !resolved.trim()) return placeholder(element.binding
      ? `${element.binding.split(".").pop()!.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (ch) => ch.toUpperCase())} (empty)`
      : element.label);

    const isRight = element.align === "right";
    // Without a set width, stop at the next element on the same line so larger text wraps instead of overlapping.
    const next = safeElements
      .filter((other) => other !== element && Math.abs((other.y || 0) - (element.y || 0)) < 0.15 && (other.x || 0) > (element.x || 0))
      .map((other) => other.x || 0);
    const widthCm = element.width || (next.length ? Math.min(...next) : spanCm) - (element.x || 0);

    return (
      <div
        key={element.id}
        {...edit.props}
        className={`${isRight ? "whitespace-nowrap" : "whitespace-pre-wrap break-words"} ${edit.className}`}
        style={{
          ...box,
          width: fit(element.x || 0, widthCm),
          fontSize: `${printFontPx(element.fontSize)}px`,
          lineHeight: 1.25,
          fontWeight: element.bold ? 900 : 700,
          textAlign: element.align || "left",
        }}
      >
        {translate(resolved)}
      </div>
    );
  };

  return (
    <div data-thermal-receipt="root" className="flex justify-center bg-[#f4f7fb] p-5">
      {/* Custom (designer) receipts print like the built-in thermal layouts:
          Arial, pure black, heavy weight. Thermal heads render 400-500 weight
          and grey text faint/dithered. */}
      <div
        data-thermal-custom="sheet"
        className="bg-white text-black shadow-sm"
        style={{
          width: `${sheetCm}cm`,
          paddingTop: `${bands[0]?.y || 0}cm`,
          paddingBottom: "4mm",
          fontFamily: "Arial, Helvetica, sans-serif",
          fontWeight: 700,
          color: "#000",
          WebkitPrintColorAdjust: "exact",
          printColorAdjust: "exact",
        }}
      >
        {bands.map((band, index) => {
          const content = band.elements.map((element) => renderElement(element, band.y)).filter(Boolean);
          if (!content.length) return null;
          const following = bands[index + 1];
          return (
            <div
              key={band.elements[0].id}
              data-thermal-band={band.table ? "items" : "row"}
              style={{
                display: "grid",
                gridTemplateColumns: "minmax(0, 1fr)",
                minHeight: !band.table && following ? `${Math.round((following.y - band.y) * 1000) / 1000}cm` : undefined,
                paddingBottom: band.table ? "2mm" : undefined,
              }}
            >
              {content}
            </div>
          );
        })}
        {!design && <CustomGccParts elements={safeElements} printData={printData} currency={currency} />}
      </div>
    </div>
  );
}

/** What a Gulf VAT invoice must show and the shop's own layout leaves out, below the layout. */
function CustomGccParts({ elements, printData, currency }: {
  elements: ThermalElement[];
  printData: Partial<InvoiceTemplateProps>;
  currency?: string;
}) {
  const gcc = gccTaxInvoice(printData);
  if (!gcc) return null;
  const printed = elements.filter((e) => e.type === "text").map((e) => resolveThermalBinding(e, printData, currency) || "").join("\n");
  const hasQr = elements.some((e) => e.type === "qr");
  return (
    <div data-thermal-part="gcc" className="mt-1 text-center" style={{ fontSize: "12px" }}>
      {!/فاتورة ضريبية/.test(printed) && <div>{gcc.title}</div>}
      {!printed.includes(String(printData.trn)) && <div><bdi>{gcc.idLabel}</bdi>: {printData.trn}</div>}
      <div><bdi>{gcc.taxLabel}</bdi>: {formatMoney(printData.taxAmount, currency)}</div>
      {!hasQr && <GccTaxQr gcc={gcc} />}
    </div>
  );
}

function CustomThermalTable({
  element,
  items,
  currency,
  is58mm = false,
}: {
  element: ThermalElement;
  items: NonNullable<InvoiceTemplateProps["items"]>;
  currency?: string;
  is58mm?: boolean;
}) {
  const columns = element.columns || [];
  const headRule = element.headerLine === false ? "0 none" : lineBorder(element.thickness, element.lineStyle);
  const rowRule = element.rowLines === false ? "0 none" : lineBorder(element.thickness, element.lineStyle, "dashed");

  if (is58mm && columns.length >= 4) {
    // Too narrow for five columns: the name takes its own line, the figures sit under their headings.
    const figures = (qty: ReactNode, rate: ReactNode, amount: ReactNode, lead: ReactNode) => (
      <div className="flex items-start gap-1">
        <span className="min-w-0 flex-1">{lead}</span>
        <span className="w-[14%] text-right whitespace-nowrap">{qty}</span>
        <span className="w-[30%] min-w-max shrink-0 text-right whitespace-nowrap">{rate}</span>
        <span className="w-[32%] min-w-max shrink-0 text-right whitespace-nowrap">{amount}</span>
      </div>
    );
    return (
      <div className="overflow-hidden" style={{ fontSize: `${printTableFontPx(element.fontSize)}px` }}>
        <div className="py-1 font-bold" style={{ borderBottom: headRule }}>
          {figures(translate("Qty"), translate("Rate"), translate("Amount"), translate("Item"))}
        </div>
        {items.map((item, index) => (
          <div key={`${item.name}-${index}`} className="py-0.5" style={{ borderBottom: rowRule }}>
            <div className="font-bold break-words leading-tight">
              {index + 1}. {item.name || item.description || "-"}
              <LocalName name={item.nameLocal} />
            </div>
            <UnitLines item={item} />
            {item.description && item.name && item.description !== item.name && (
              <div className="break-words">{item.description}</div>
            )}
            {figures(item.qty ?? 0, formatAmount(item.price, currency), formatAmount(item.total, currency), "")}
          </div>
        ))}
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
  // Item names need room: the description column is never under 40% of the table.
  const description = normalizedColumns.findIndex((col) => (col.binding || "").toLowerCase() === "description");
  if (description >= 0) {
    const others = normalizedColumns.reduce((acc, col, i) => acc + (i === description ? 0 : col.width || 1), 0);
    normalizedColumns[description] = {
      ...normalizedColumns[description],
      width: Math.max(normalizedColumns[description].width || 1, (others * 2) / 3),
    };
  }
  const totalColWidth = normalizedColumns.reduce((acc, col) => acc + (col.width || 1), 0);

  return (
    <div className="overflow-hidden">
      <table
        className="w-full table-fixed border-collapse"
        style={{
          fontSize: `${printTableFontPx(element.fontSize)}px`,
        }}
      >
        <thead>
          <tr style={{ borderBottom: headRule }}>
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
                  className={`py-1 px-0.5 font-bold ${alignClass}`}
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
              style={{ borderBottom: rowRule }}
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
                    className={`py-1 px-0.5 align-top ${alignClass}`}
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
    case "details.adjustment":
      return formatMoney(printData.adjustment, currency);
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
