import type { PrintSettings } from "../../../../context/PrintSettingsContext";
import type { InvoiceTemplateProps } from "../invoice/invoiceTemplateTypes";
import { translate } from "../../../../i18n";
import { getTaxProfile, printTaxNumberLabel } from "../../../../utils/taxLabels";
import { thermalFooterText } from "../../../../utils/printDocumentFields";
import { receiptLineAmounts, receiptTaxSummary, receiptYouSaved } from "./thermalReceiptMath";
import BillBarcode from "./BillBarcode";
import PoweredBy from "./PoweredBy";
import { gccTaxInvoice } from "../../../../utils/gccTaxInvoice";
import { GccTaxQr, LocalName } from "./GccReceiptParts";
import { formatMoney } from "../../../../utils/currency";

// Narrow columns: no thousands separators, so six figures fit on 80mm.
const money = (value: number | null | undefined) => formatMoney(Number(value ?? 0));
const count = (value: number) => String(Math.round(value * 1000) / 1000);

/** 80mm supermarket bill: each item takes a name line and a figures line
 *  (code, qty, MRP, price, discount, amount). Every figure is a saved value;
 *  nothing is recalculated except the "You Saved" difference against MRP. */
export default function SupermarketReceipt({
  data,
  settings,
}: {
  data: Partial<InvoiceTemplateProps>;
  settings: PrintSettings;
}) {
  const items = data.items || [];
  const gcc = gccTaxInvoice(data);
  const taxName = gcc ? "VAT" : translate(getTaxProfile(data.country).taxLabel);
  const showTax = settings.thermalShowTax || gcc !== null;
  const { amounts, subtotalLabel, gross } = receiptLineAmounts(data);
  const net = items.map((item, n) => amounts[n] - (gross ? Number(item.discountAmount ?? 0) : 0));
  // Lines that already carry their tax.
  const inclusive = subtotalLabel === "TAXABLE VALUE";
  const taxSummary = showTax ? receiptTaxSummary(data, taxName) : null;
  const saved = receiptYouSaved(data);
  const showMrp = items.some((item) => Number(item.mrp) > 0);
  const showDiscount = settings.thermalShowDiscount;
  const discount = Number(data.discount ?? 0);
  const adjustment = Number(data.adjustment ?? 0);
  const taxAmount = Number(data.taxAmount ?? 0);
  const payments = data.payments?.length
    ? data.payments
    : data.paymentMode
      ? [{ mode: data.paymentMode, amount: Number(data.total ?? 0) }]
      : [];
  const headerLines = String(settings.thermalHeaderLines || "").split("\n").map((l) => l.trim()).filter(Boolean);
  const headerText = String(settings.thermalHeaderText || "").trim();
  const subtitle = headerText || String(data.companyLocalName || "").trim();
  const footer = thermalFooterText(data, settings.thermalFooterText || "");
  const title = (data.documentTitle || "").trim();
  const staff = (data.salesman || data.cashierName || "").trim();
  const size =
    settings.thermalFontSize === "small" || settings.thermalFontSize === "large"
      ? settings.thermalFontSize
      : "normal";

  const dashed = <div className="my-1.5 border-t-2 border-dashed border-black" />;
  const row = (label: string, value: string, key?: string) => (
    <div key={key ?? label} className="flex justify-between items-baseline gap-2">
      <span className="break-words">{label}:</span>
      <span className="shrink-0 whitespace-nowrap">{value}</span>
    </div>
  );
  const columns = [
    "minmax(0,2fr)", // fits a 13 digit barcode used as the code
    "0.6fr",
    showMrp ? "1.1fr" : "",
    "1.1fr",
    showDiscount ? "0.9fr" : "",
    "1.2fr",
  ].filter(Boolean).join(" ");
  const grid = { display: "grid", gridTemplateColumns: columns, columnGap: 3, fontSize: "0.9em" } as const;
  const right = "text-right whitespace-nowrap";

  return (
    <div data-thermal-receipt="root" className="flex justify-center bg-[#f4f7fb] p-5">
      <div
        data-thermal-receipt="sheet"
        data-thermal-font-size={size}
        data-thermal-layout="supermarket"
        className="h-fit w-[280px] bg-white px-2 py-4 text-[11px] font-bold leading-snug text-black shadow-sm"
        style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
      >
        {(!settings.hideThermalHeader || gcc) && (
          <div className="text-center">
            {settings.thermalShowLogo && settings.thermalLogo && (
              <img data-thermal-part="logo" src={settings.thermalLogo} alt="" className="mx-auto mb-1 max-h-20 max-w-full" />
            )}
            {data.companyName && (
              <h1 data-thermal-part="store" className="text-[18px] font-bold uppercase leading-tight break-words">
                {data.companyName}
              </h1>
            )}
            {subtitle && subtitle.toLowerCase() !== String(data.companyName || "").toLowerCase() && (
              <div data-thermal-part="subtitle">{subtitle}</div>
            )}
            {data.companyAddress && <div>{data.companyAddress}</div>}
            {data.companyPhone && <div>{translate("Ph")}: {data.companyPhone}</div>}
            {data.trn && <div><bdi>{gcc?.idLabel ?? printTaxNumberLabel(data.country)}</bdi>: {data.trn}</div>}
            {headerLines.map((line, n) => <div key={n}>{line}</div>)}
          </div>
        )}
        {dashed}

        {title && (
          <div data-thermal-part="title" className="text-center uppercase">
            {gcc ? gcc.title : title === "Invoice" && taxAmount > 0 ? translate("TAX INVOICE") : translate(title)}
          </div>
        )}

        <div data-thermal-part="meta">
          <div className="flex flex-wrap justify-between gap-x-2">
            <span>{translate(data.numberLabel || "Invoice No")}: {data.invoiceNo}</span>
            {data.invoiceTime && <span>{translate("Time")}: {data.invoiceTime}</span>}
          </div>
          <div>{translate("Date")}: {String(data.invoiceDate ?? "").replace(/^(\d{4}-\d{2}-\d{2})T.*$/, "$1")}</div>
          {settings.thermalShowCustomer && data.customerName && (
            <div className="break-words">{translate("Customer")}: {data.customerName}</div>
          )}
          {settings.thermalShowCustomerPhone && data.customerPhone?.trim() && (
            <div>{translate("Phone")}: {data.customerPhone}</div>
          )}
        </div>

        <div data-thermal-part="items">
          <div className="my-1 border-y-2 border-black py-0.5">
            <div>{translate("SlNo")}  {translate("Item Name")}</div>
            <div style={grid}>
              <span>{translate("Code")}</span>
              <span className={right}>{translate("Qty")}</span>
              {showMrp && <span className={right}>{translate("MRP")}</span>}
              <span className={right}>{translate("Price")}</span>
              {showDiscount && <span className={right}>{translate("Disc")}</span>}
              <span className={right}>{translate("Amount")}</span>
            </div>
          </div>
          {items.map((item, n) => (
            <div key={`${item.name}-${n}`} data-thermal-part="item" className="mb-1">
              <div className="break-words">{n + 1}  {item.name || "-"}<LocalName name={item.nameLocal} /></div>
              {/* A long code (13 digit barcode) would break inside its column. */}
              {(item.code || "").length > 10 && <div className="break-all">{item.code}</div>}
              <div style={grid}>
                <span className="min-w-0 break-all">{(item.code || "").length > 10 ? "" : item.code}</span>
                <span className={right}>{count(Number(item.qty ?? 0))}</span>
                {showMrp && <span className={right}>{Number(item.mrp) > 0 ? money(item.mrp) : "-"}</span>}
                <span className={right}>{money(item.price)}</span>
                {showDiscount && (
                  <span className={right}>{Number(item.discountAmount) > 0 ? money(item.discountAmount) : "0"}</span>
                )}
                <span data-thermal-cell="amount" className={right}>{money(net[n])}</span>
              </div>
            </div>
          ))}
        </div>
        {dashed}

        <div data-thermal-part="totals">
          {row(translate("Total Quantity"), count(items.reduce((t, item) => t + Number(item.qty ?? 0), 0)))}
          {row(translate("Total"), money(net.reduce((t, n) => t + n, 0)))}
          {discount > 0 && row(translate("Bill Discount"), `-${money(discount)}`)}
          {showTax && !inclusive && taxAmount > 0 && row(gcc?.taxLabel ?? taxName, money(taxAmount), "tax")}
          {adjustment !== 0 &&
            row(translate(Math.abs(adjustment) < 1 ? "Rounding Off" : "Adjustment"), money(adjustment), "adjustment")}
          {payments.map((p, n) => row(p.mode, money(p.amount), `pay-${n}`))}
        </div>

        {taxSummary && (
          <div data-thermal-part="tax-summary">
            {dashed}
            {(() => {
              const split = taxSummary.columns.length > 1;
              const taxGrid = {
                display: "grid",
                gridTemplateColumns: `1.2fr 1.2fr ${taxSummary.columns.map(() => "1fr").join(" ")}${split ? " 1fr" : ""}`,
                columnGap: 3,
              } as const;
              const line = (key: string, cells: string[], border = "") => (
                <div key={key} style={taxGrid} className={border}>
                  {cells.map((cell, n) => <span key={n} className={n === 0 ? "" : right}>{cell}</span>)}
                </div>
              );
              const withTotal = (taxes: number[]) =>
                split ? [...taxes.map(money), money(taxes.reduce((t, n) => t + n, 0))] : taxes.map(money);
              return [
                line("head", [translate("Tax Type"), translate("Taxable"), ...taxSummary.columns, ...(split ? [translate("Total")] : [])], "border-b-2 border-black"),
                ...taxSummary.rows.map((r) => line(String(r.rate), [`${taxName} ${r.rate}%`, money(r.taxable), ...withTotal(r.taxes)])),
                line("total", [translate("Total"), money(taxSummary.taxable), ...withTotal(taxSummary.taxes)], "border-t-2 border-black"),
              ];
            })()}
          </div>
        )}

        <div data-thermal-part="grand-total" className="mt-1.5 flex flex-wrap justify-between items-baseline gap-x-2 border-y-2 border-black py-1 text-[17px]">
          <span>{gcc?.totalLabel ?? translate("GRAND TOTAL")}:</span>
          <span className="ml-auto whitespace-nowrap">
            {data.currencySymbol ? `${data.currencySymbol} ` : ""}{money(data.total)}
          </span>
        </div>

        <div className="mt-1 text-center">
          {saved > 0 && <div data-thermal-part="you-saved" style={{ fontSize: "1.25em" }}>{translate("You Saved")} {money(saved)}</div>}
          {inclusive && <div>({translate("Price inclusive of all taxes")})</div>}
        </div>
        {data.counterName && <div>{translate("POS")}: {data.counterName}</div>}
        {staff && <div>{translate("Staff")}: {staff}</div>}

        <GccTaxQr gcc={gcc} />
        {!settings.hideThermalFooter && footer && (
          <>
            {dashed}
            <div data-thermal-part="footer" className="whitespace-pre-line text-center break-words">{footer}</div>
          </>
        )}
        {data.invoiceNo && <BillBarcode value={data.invoiceNo} />}
        <PoweredBy />
      </div>
    </div>
  );
}
