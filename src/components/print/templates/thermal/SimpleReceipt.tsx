import UnitLines from "../UnitLines";
import type { PrintSettings } from "../../../../context/PrintSettingsContext";
import type { InvoiceTemplateProps } from "../invoice/invoiceTemplateTypes";
import { translate } from "../../../../i18n";
import { getTaxProfile, printTaxNumberLabel } from "../../../../utils/taxLabels";
import { thermalFooterText } from "../../../../utils/printDocumentFields";
import { amountInWords } from "../../../../utils/amountInWords";
import { formatMoney } from "../../../../utils/currency";
import { receiptLineAmounts, receiptTaxParts, receiptTaxSummary } from "./thermalReceiptMath";
import PoweredBy from "./PoweredBy";
import { gccTaxInvoice } from "../../../../utils/gccTaxInvoice";
import { GccTaxQr, LocalName } from "./GccReceiptParts";
import { billPaymentLabel, isRestaurantBill, restaurantExtraRows, showPaymentBreakdown } from "../../../../utils/restaurantBillRows";

export type SimpleStyle = "plain" | "compact" | "gst" | "big";

const money = (value: number | null | undefined) => formatMoney(Number(value ?? 0));
const count = (value: number) => String(Math.round(value * 1000) / 1000);
const right = "text-right whitespace-nowrap";

/** Text-and-lines thermal bills (no QR, no boxes). One saved bill, four arrangements:
 *  plain  - one line per item in columns, dashed rules
 *  compact - two short lines per item, least paper
 *  gst    - numbered items, rate-wise tax table, amount in words
 *  big    - centred, few details, large total
 *  Every figure is a saved value. */
export default function SimpleReceipt({
  style,
  data,
  settings,
}: {
  style: SimpleStyle;
  data: Partial<InvoiceTemplateProps>;
  settings: PrintSettings;
}) {
  const items = data.items || [];
  const is58mm = settings.thermalReceiptWidth === "58mm";
  const gcc = gccTaxInvoice(data);
  const taxName = gcc?.taxLabel ?? translate(getTaxProfile(data.country).taxLabel);
  const showTax = settings.thermalShowTax || gcc !== null;
  const showQty = settings.thermalShowQty;
  const showRate = settings.thermalShowRate;
  const { amounts, subtotalLabel, gross } = receiptLineAmounts(data);
  const discount = Number(data.discount ?? 0);
  const adjustment = Number(data.adjustment ?? 0);
  const taxAmount = Number(data.taxAmount ?? 0);
  const taxParts = receiptTaxParts(data);
  const taxSummary = style === "gst" && showTax ? receiptTaxSummary(data, gcc ? "VAT" : taxName) : null;
  const totalQty = count(items.reduce((t, item) => t + Number(item.qty ?? 0), 0));
  const currency = data.currencySymbol;
  const total = `${currency ? `${currency} ` : ""}${money(data.total)}`;
  const totalLabel = (data.totalLabel || "").trim().toUpperCase() || (style === "big" ? "TOTAL" : "GRAND TOTAL");
  const title = (data.documentTitle || "").trim();
  const date = String(data.invoiceDate ?? "").replace(/^(\d{4}-\d{2}-\d{2})T.*$/, "$1");
  const headerLines = String(settings.thermalHeaderLines || "").split("\n").map((l) => l.trim()).filter(Boolean);
  const subtitle = String(settings.thermalHeaderText || "").trim() || String(data.companyLocalName || "").trim();
  const footer = thermalFooterText(data, settings.thermalFooterText || "");
  const staff = (data.salesman || data.cashierName || "").trim();
  const payments = data.payments?.length
    ? data.payments
    : data.paymentMode
      ? [{ mode: data.paymentMode, amount: Number(data.total ?? 0) }]
      : [];
  const size =
    settings.thermalFontSize === "small" || settings.thermalFontSize === "large" ? settings.thermalFontSize : "normal";
  const fontClass = size === "small" ? "text-[11px]" : size === "large" ? "text-[13px]" : "text-[12px]";

  const rule =
    style === "compact" ? "my-1 border-t-2 border-dotted border-black"
      : style === "gst" ? "my-1.5 border-t-2 border-black"
        : "my-1.5 border-t-2 border-dashed border-black";
  const line = <div className={rule} />;
  const pair = (label: string, value: string, key?: string) => (
    <div key={key ?? label} className="flex items-baseline justify-between gap-2">
      <span className="min-w-0 break-words">{label}</span>
      <span className={right}>{value}</span>
    </div>
  );

  const itemName = (item: (typeof items)[number]) => (
    <>
      {item.name || item.description || "-"}
      {item.comboName ? ` (${translate("Combo")}: ${item.comboName})` : ""}
      <LocalName name={item.nameLocal} />
      <UnitLines item={item} />
    </>
  );
  const note = (item: (typeof items)[number]) =>
    settings.thermalShowItemDescription && item.description && item.name && item.description !== item.name
      ? <div className="break-words pl-2">{item.description}</div>
      : null;
  const lineDiscount = (item: (typeof items)[number]) =>
    Number(item.discountAmount) > 0
      ? pair(`  ${translate("Disc")}`, `-${money(item.discountAmount)}`, "disc")
      : null;

  // Item table: the name on its own line, figures under their headings. Columns are as wide as
  // their longest figure so large amounts are never cut.
  const widest = (label: string, values: string[]) => Math.max(translate(label).length, ...values.map((v) => v.length));
  const rateChars = showRate ? widest("Rate", items.map((i) => money(i.price))) : 0;
  const amountChars = widest("Amount", amounts.map(money));
  const columns = [
    "minmax(0,1fr)",
    showQty ? "2.4em" : "",
    showRate ? `${rateChars + 0.5}ch` : "",
    `${amountChars + 0.5}ch`,
  ].filter(Boolean).join(" ");
  const grid = { display: "grid", gridTemplateColumns: columns, columnGap: 4, alignItems: "start" } as const;
  const tableItems = (numbered: boolean) => (
    <div data-thermal-part="items">
      <div style={grid}>
        <span>{numbered ? "# " : ""}{translate("Item")}</span>
        {showQty && <span className={right}>{translate("Qty")}</span>}
        {showRate && <span className={right}>{translate("Rate")}</span>}
        <span className={right}>{translate("Amount")}</span>
      </div>
      {line}
      {items.map((item, n) => (
        <div key={`${item.name}-${n}`} data-thermal-part="item" className="mb-0.5">
          <div className="break-words">{numbered ? `${n + 1}. ` : ""}{itemName(item)}</div>
          <div style={grid}>
            {/* Code and tax rate sit in the free space beside the figures. */}
            <span className="min-w-0 break-words pl-3" style={{ fontSize: "0.9em" }}>
              {numbered
                ? [item.code || "", showTax && Number(item.tax) > 0 ? `${item.tax}%` : ""].filter(Boolean).join("  ")
                : ""}
            </span>
            {showQty && <span className={right}>{count(Number(item.qty ?? 0))}</span>}
            {showRate && <span className={right}>{money(item.price)}</span>}
            <span data-thermal-cell="amount" className={right}>{money(amounts[n])}</span>
          </div>
          {note(item)}
          {gross && lineDiscount(item)}
        </div>
      ))}
    </div>
  );
  const listItems = (
    <div data-thermal-part="items">
      {items.map((item, n) => (
        <div key={`${item.name}-${n}`} data-thermal-part="item" className="mb-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="min-w-0 break-words">
              {itemName(item)}{showQty ? `  x${count(Number(item.qty ?? 0))}` : ""}
            </span>
            <span data-thermal-cell="amount" className={right}>{money(amounts[n])}</span>
          </div>
          {note(item)}
          {gross && lineDiscount(item)}
        </div>
      ))}
    </div>
  );

  const taxRows = showTax && taxAmount > 0
    ? taxParts.length > 0
      ? taxParts.map((part) => pair(part.name, money(part.amount)))
      : [pair(taxName, money(taxAmount), "tax")]
    : null;
  const breakdown = discount > 0 || taxRows || adjustment !== 0;
  const summary = breakdown && (
    <div data-thermal-part="totals">
      {pair(translate(subtotalLabel === "TAXABLE VALUE" ? "Taxable Value" : "Sub Total"), money(data.subtotal))}
      {settings.thermalShowDiscount && discount > 0 && pair(translate("Discount"), `-${money(discount)}`)}
      {taxRows}
      {adjustment !== 0 && pair(translate(Math.abs(adjustment) < 1 ? "Round Off" : "Adjustment"), money(adjustment))}
    </div>
  );

  const taxTable = taxSummary && (
    <div data-thermal-part="tax-summary">
      {line}
      {is58mm ? (
        taxSummary.rows.map((r) => (
          <div key={r.rate}>
            <div>{taxName} {r.rate}%</div>
            {pair(translate("Taxable"), money(r.taxable))}
            {taxSummary.columns.map((name, n) => pair(name, money(r.taxes[n]), name))}
          </div>
        ))
      ) : (
        [["head", `${taxName}%`, translate("Taxable"), ...taxSummary.columns],
          ...taxSummary.rows.map((r) => [String(r.rate), `${r.rate}%`, money(r.taxable), ...r.taxes.map(money)])]
          .map(([key, ...cells]) => (
            <div key={key} style={{ display: "grid", gridTemplateColumns: `3.6em repeat(${cells.length - 1}, minmax(0,1fr))`, columnGap: 4 }}>
              {cells.map((cell, n) => <span key={n} className={n === 0 ? "" : right}>{cell}</span>)}
            </div>
          ))
      )}
    </div>
  );

  const centred = style === "plain" || style === "gst" || style === "big";
  const words = style === "gst" ? data.amountInWords || amountInWords(data.total, currency) : "";

  return (
    <div data-thermal-receipt="root" className="flex justify-center bg-[#f4f7fb] p-5">
      <div
        data-thermal-receipt="sheet"
        data-thermal-font-size={size}
        data-thermal-layout={style}
        className={`${is58mm ? "w-[220px]" : "w-[280px]"} ${fontClass} h-fit bg-white px-2.5 py-4 font-bold leading-snug text-black shadow-sm`}
        style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
      >
        {(!settings.hideThermalHeader || gcc) && (
          <div className={centred ? "text-center" : ""}>
            {settings.thermalShowLogo && settings.thermalLogo && (
              <img data-thermal-part="logo" src={settings.thermalLogo} alt="" className={`mb-1 max-h-20 max-w-full ${centred ? "mx-auto" : ""}`} />
            )}
            {data.companyName && (
              <h1 data-thermal-part="store" className={`text-[18px] font-bold uppercase leading-tight break-words ${style === "big" ? "tracking-[0.2em]" : ""}`}>
                {data.companyName}
              </h1>
            )}
            {subtitle && subtitle.toLowerCase() !== String(data.companyName || "").toLowerCase() && <div>{subtitle}</div>}
            {data.companyAddress && <div className="break-words">{data.companyAddress}</div>}
            {data.companyPhone && <div>{translate("Ph")}: {data.companyPhone}</div>}
            {showTax && data.trn && <div><bdi>{gcc?.idLabel ?? printTaxNumberLabel(data.country)}</bdi>: {data.trn}</div>}
            {headerLines.map((text, n) => <div key={n}>{text}</div>)}
          </div>
        )}
        {style === "gst" ? <div className="mt-1.5 border-t-4 border-double border-black" /> : style === "big" ? <div className="h-3" /> : line}

        {title && (
          <div data-thermal-part="title" className={`uppercase ${centred ? "text-center" : ""}`}>
            {gcc ? gcc.title : title === "Invoice" && showTax && taxAmount > 0 ? translate("TAX INVOICE") : translate(title)}
          </div>
        )}

        <div data-thermal-part="meta" className={style === "big" ? "text-center" : ""}>
          <div className={`flex flex-wrap gap-x-2 ${style === "big" ? "justify-center" : "justify-between"}`}>
            <span>{style === "big" ? "" : `${translate(data.numberLabel || "No")}: `}{data.invoiceNo}</span>
            <span>{[date, data.invoiceTime].filter(Boolean).join(" ")}</span>
          </div>
          {data.referenceNo && <div>{translate(data.referenceLabel ?? "Reference")}: {data.referenceNo}</div>}
          {data.orderTypeLabel && <div>{translate("Order Type")}: {data.orderTypeLabel}</div>}
          {data.tableName && <div>{translate("Table")}: {data.tableName}</div>}
          {data.tokenNumber && <div>{translate("Token")}: {data.tokenNumber}</div>}
          {data.orderTypeLabel === "Dine In" && Number(data.coverCount) > 0 && <div>{translate("Covers")}: {data.coverCount}</div>}
          {restaurantExtraRows(data).map((r) => <div key={r.key} className="break-words">{translate(r.label)}: {r.value}</div>)}
          {data.deliveryAddress && <div className="break-words">{translate("Address")}: {data.deliveryAddress}</div>}
          {settings.thermalShowCustomer && data.customerName && (
            <div className="break-words">{translate("Customer")}: {data.customerName}</div>
          )}
          {settings.thermalShowCustomerPhone && data.customerPhone?.trim() && (
            <div>{translate("Phone")}: {data.customerPhone}</div>
          )}
          {style !== "big" && staff && <div>{translate("Staff")}: {staff}</div>}
        </div>
        {style === "big" ? <div className="h-3" /> : line}

        {(style === "plain" || style === "compact") && tableItems(false)}
        {style === "gst" && tableItems(true)}
        {style === "big" && listItems}
        {line}

        {style === "compact" && items.length > 0 && (
          <div>{translate("Items")} {items.length}{showQty ? `   ${translate("Qty")} ${totalQty}` : ""}</div>
        )}
        {style === "plain" && items.length > 0 && showQty && pair(`${translate("Items")}: ${items.length}`, `${translate("Qty")}: ${totalQty}`)}
        {summary}
        {taxTable}

        <div
          data-thermal-part="grand-total"
          className={
            style === "big"
              ? "mt-2 border-t-2 border-black pt-2 text-center"
              : `mt-1.5 flex flex-wrap items-baseline justify-between gap-x-2 py-1 ${style === "compact" ? "" : "border-y-2 border-black"}`
          }
          style={{ fontSize: "1.35em" }}
        >
          <div>{gcc?.totalLabel ?? translate(totalLabel)}</div>
          <div className="ml-auto whitespace-nowrap" style={style === "big" ? { fontSize: "1.5em", marginRight: "auto" } : undefined}>
            {total}
          </div>
        </div>
        {words && <div className="break-words">{words}</div>}

        {settings.thermalShowPaymode && payments.length > 0 && (
          <div data-thermal-part="payments" className={`mt-1 ${style === "big" ? "text-center" : ""}`}>
            {!showPaymentBreakdown(payments, isRestaurantBill(data))
              ? <div>{translate("Paid")}: {payments[0].mode}</div>
              : payments.map((p, n) => pair(billPaymentLabel(p.mode, isRestaurantBill(data)), money(p.amount), `pay-${n}`))}
          </div>
        )}
        {data.counterName && <div className={style === "big" ? "text-center" : ""}>{translate("POS")}: {data.counterName}</div>}

        <GccTaxQr gcc={gcc} />
        {!settings.hideThermalFooter && footer && (
          <>
            {style === "big" ? <div className="h-2" /> : line}
            <div data-thermal-part="footer" className="whitespace-pre-line text-center break-words">{footer}</div>
          </>
        )}
        <PoweredBy />
      </div>
    </div>
  );
}
