import { Fragment } from "react";
import type { InvoiceItem, InvoiceTemplateProps } from "../invoice/invoiceTemplateTypes";
import { formatMoney } from "../invoice/invoiceTemplateTypes";
import { resolveDocumentField } from "../../../../utils/dotMatrixFields";
import {
  isDotMatrixItemField,
  planDotMatrixPages,
} from "../../../../utils/dotMatrixPagination";
import { printTaxNumberLabel } from "../../../../utils/taxLabels";
import {
  designerPxToCss,
  paperCm,
  resolveDotMatrixPaper,
} from "../../../../utils/dotMatrixGeometry";
import { buildServiceInvoiceDotMatrixLines } from "../../../../utils/serviceInvoiceDotMatrixText";

type DotField = {
  id: string;
  label: string;
  kind?: "field" | "repeater";
  x: number;
  y: number;
  width: number;
  align?: "left" | "center" | "right";
};

type DotMatrixTemplateState = {
  pageSettings?: {
    name?: string;
    paperWidth?: number;
    paperHeight?: number;
    fontPt?: number;
    offsetX?: number;
    offsetY?: number;
    backgroundColor?: string;
  };
  designerFields?: DotField[];
  templateOptions?: Record<string, boolean>;
};

type Props = {
  printData: Partial<InvoiceTemplateProps>;
  customTemplate?: DotMatrixTemplateState | null;
};

const defaultFields: DotField[] = [
  { id: "customer", label: "CUSTOMER NAME", x: 24, y: 28, width: 130, align: "center" },
  { id: "invoice", label: "INVOICE NO", x: 62, y: 28, width: 88, align: "center" },
  { id: "date", label: "DATE", x: 62, y: 33, width: 52, align: "center" },
  { id: "salesman", label: "SALESMAN", x: 62, y: 38, width: 78, align: "center" },
  { id: "sl", label: "SL", x: 8, y: 49, width: 50, align: "center" },
  { id: "description", label: "DESCRIPTION", x: 13, y: 49, width: 340 },
  { id: "qty", label: "QTY", x: 54, y: 49, width: 70, align: "right" },
  // The right edge stays where it was (64% + 64px); the column grows to the left, into the gap before
  // QTY, so a 3-decimal price ("BHD 123.456") or a price of 1,000.00 and more is not cut off.
  { id: "rate", label: "RATE", x: 62, y: 49, width: 80, align: "right" },
  { id: "amount", label: "AMOUNT", x: 71, y: 49, width: 78, align: "right" },
  { id: "amount-in-words", label: "AMOUNT IN WORDS", x: 8, y: 86, width: 140 },
  { id: "sub-total", label: "SUB TOTAL", x: 66, y: 80, width: 86, align: "center" },
  { id: "discount", label: "DISCOUNT", x: 66, y: 84, width: 86, align: "center" },
  { id: "grand-total", label: "GRAND TOTAL", x: 66, y: 88, width: 104, align: "center" },
];

export default function DotMatrixPrintPreview({
  printData,
  customTemplate,
}: Props) {
  // A saved template always wins. Without one, a document that asks for it
  // (saved Service Invoice) prints the fixed-width text invoice.
  if (!customTemplate && printData.dotMatrixTextLayout) {
    return <DotMatrixTextInvoice printData={printData} />;
  }

  const pageSettings = customTemplate?.pageSettings || {};
  const fields =
    customTemplate?.designerFields && customTemplate.designerFields.length > 0
      ? customTemplate.designerFields
      : defaultFields;

  const paper = resolveDotMatrixPaper(pageSettings);
  const items = printData.items || [];
  const fontPx = pageSettings.fontPt || 11;
  const ledger = Boolean(
    (printData as { isVoucher?: boolean; isLedgerDocument?: boolean }).isVoucher ||
      (printData as { isLedgerDocument?: boolean }).isLedgerDocument,
  );

  // E3: split long item lists over identical sheets. When the rows fit (or
  // the layout cannot be paginated) this is a single sheet, exactly as before.
  const plan = planDotMatrixPages({
    fields,
    itemCount: items.length,
    paperHeightCm: pageSettings.paperHeight,
    fontPx,
    ledgerDocument: ledger,
    rowsPerItem: 1 + Math.max(0, ...items.map((item) =>
      ((item as { unitLines?: string[] }).unitLines || []).flatMap((line) => line.split(", ")).length)),
  });
  const pageCount = plan.pageCount;
  const capacity = plan.status === "paged" ? plan.capacity : items.length;

  return (
    <div
      className={
        pageCount > 1
          ? "flex flex-col items-center gap-6 bg-[#f4f7fb] p-6 print:block print:bg-white print:p-0"
          : "flex justify-center bg-[#f4f7fb] p-6 print:block print:bg-white print:p-0"
      }
      data-pagination={plan.status}
      data-page-count={pageCount}
    >
      {Array.from({ length: pageCount }, (_, pageIndex) => {
        const isLast = pageIndex === pageCount - 1;
        const start = pageIndex * capacity;
        const pageItems = pageCount > 1 ? items.slice(start, start + capacity) : items;
        const pageFields =
          plan.status === "paged" && !isLast
            ? fields.filter((f) => !plan.footerFieldIds.has(f.id))
            : fields;

        return (
          // The page box is the paper itself in cm, so the saved x / y
          // percents land where the Designer showed them; field widths and
          // the print offset are Designer px converted with the Designer's
          // scale. Every sheet is a full page box (break after all but last).
          <div
            key={pageIndex}
            data-dot-matrix-page={pageIndex + 1}
            className="relative bg-white font-mono text-black shadow-sm print:shadow-none"
            style={{
              width: paperCm(paper.width),
              height: paperCm(paper.height),
              fontSize: `${fontPx}px`,
              backgroundColor: pageSettings.backgroundColor || "#ffffff",
              transform: `translate(${designerPxToCss(pageSettings.offsetX || 0)}, ${designerPxToCss(pageSettings.offsetY || 0)})`,
              ...(isLast ? {} : { breakAfter: "page", pageBreakAfter: "always" }),
              ...(pageCount > 1 ? { breakInside: "avoid", overflow: "hidden" } : {}),
            }}
          >
            {pageFields.map((field) => {
              if (isDotMatrixItemField(field.id)) {
                return (
                  <ItemField
                    key={field.id}
                    field={field}
                    items={pageItems}
                    startIndex={pageCount > 1 ? start : 0}
                    currency={printData.currencySymbol}
                  />
                );
              }

              return (
                <span
                  key={field.id}
                  className="absolute whitespace-pre-wrap px-1"
                  style={{
                    left: `${field.x}%`,
                    top: `${field.y}%`,
                    width: designerPxToCss(field.width),
                    textAlign: field.align || "left",
                  }}
                >
                  {resolveFieldValue(field, printData, printData.currencySymbol)}
                </span>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

// 80 columns of 12pt Courier = 20.3cm, inside the default 24.2cm form with a
// ~1.9cm left margin; 1/6in line pitch (6 lines per inch), the dot-matrix
// standard. The box grows with the content and breaks across sheets.
function DotMatrixTextInvoice({ printData }: { printData: Partial<InvoiceTemplateProps> }) {
  const paper = resolveDotMatrixPaper(null);
  const lines = buildServiceInvoiceDotMatrixLines(printData);
  return (
    <div className="flex justify-center bg-[#f4f7fb] p-6 print:block print:bg-white print:p-0" data-dot-matrix-text="true">
      <div
        data-dot-matrix-page={1}
        className="bg-white text-black shadow-sm print:shadow-none"
        style={{ width: paperCm(paper.width), minHeight: paperCm(paper.height), padding: "1cm 1.9cm" }}
      >
        <pre
          className="m-0 whitespace-pre"
          style={{ fontFamily: '"Courier New", Courier, monospace', fontSize: "12pt", lineHeight: "0.4233cm" }}
        >
          {lines.join("\n")}
        </pre>
      </div>
    </div>
  );
}

function ItemField({
  field,
  items,
  startIndex = 0,
  currency,
}: {
  field: DotField;
  items: InvoiceItem[];
  /** Index of items[0] in the whole document, so numbering stays continuous. */
  startIndex?: number;
  currency?: string;
}) {
  return (
    <div
      className="absolute px-1"
      style={{
        left: `${field.x}%`,
        top: `${field.y}%`,
        width: designerPxToCss(field.width),
        textAlign: field.align || "left",
      }}
    >
      {items.map((item, index) => (
        <Fragment key={`${item.name}-${index}`}>
          <div className="min-h-[18px] truncate">
            {resolveItemField(field.id, item, startIndex + index, currency)}
          </div>
          {/* One row per IMEI / serial / warranty under the name; the other columns leave the same gap. */}
          {((item as { unitLines?: string[] }).unitLines || []).flatMap((line) => line.split(", ")).map((part) => (
            <div key={part} className="min-h-[18px] truncate">{field.id === "description" ? part : "\u00a0"}</div>
          ))}
        </Fragment>
      ))}
    </div>
  );
}

function resolveFieldValue(
  field: DotField,
  printData: Partial<InvoiceTemplateProps>,
  currency?: string,
) {
  switch (field.id) {
    // Optional letterhead fields — not in defaultFields, so hidden/disabled
    // unless a tenant explicitly adds one via the Designer's "Add
    // Letterhead Field" dropdown. Dot matrix documents traditionally print
    // onto pre-printed letterhead stationery (company details already on
    // the paper), so these stay opt-in rather than auto-added like the A4/
    // thermal templates' letterhead.
    case "company-name":
      return printData.companyName || "-";
    case "company-address":
      return printData.companyAddress || "-";
    case "company-phone":
      return printData.companyPhone || "-";
    case "company-trn":
      return printData.trn ? `${printTaxNumberLabel(printData.country)}: ${printData.trn}` : "-";
    case "customer":
      return printData.customerName || "-";
    case "invoice":
      return printData.invoiceNo || "-";
    case "date":
      return printData.invoiceDate || "-";
    case "salesman":
      return printData.salesman || "-";
    case "amount-in-words":
      return printData.amountInWords || "-";
    case "narration":
      return printData.terms || "-";
    case "sub-total":
      return formatMoney(printData.subtotal, currency);
    case "discount":
      return formatMoney(printData.discount, currency);
    case "grand-total":
      return formatMoney(printData.total, currency);
    default:
      // E2 optional document fields (blank when the snapshot has no value);
      // any other unknown id keeps the legacy behaviour of printing its label.
      return resolveDocumentField(field.id, printData, currency) ?? field.label;
  }
}

function resolveItemField(
  fieldId: string,
  item: InvoiceItem,
  index: number,
  currency?: string,
) {
  switch (fieldId) {
    case "sl":
      return String(index + 1);
    case "description":
      return item.name || item.description || "-";
    case "qty":
      return String(item.qty ?? 0);
    case "rate":
      return formatMoney(item.price, currency);
    case "amount":
      return formatMoney(item.total, currency);
    default:
      return "-";
  }
}
