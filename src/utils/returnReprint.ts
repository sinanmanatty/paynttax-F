// Overrides applied when a saved Sales Return / Purchase Return is reprinted
// from its report row. Everything comes from the saved record - nothing is
// recalculated. The generic report-row mapper used to take row.invoiceNo /
// row.invoiceDate first, which for a return are the ORIGINAL invoice's number
// and date, so the reprint showed the wrong document number and date.
type InfoRow = { label?: unknown; value?: unknown };

function info(row: any, labels: string[]): unknown {
  const list: InfoRow[] = Array.isArray(row?.info) ? row.info : [];
  const found = list.find((item) =>
    labels.some(
      (label) => String(item?.label || "").trim().toLowerCase() === label.toLowerCase(),
    ),
  );
  return found?.value;
}

const clean = (value: unknown): string => {
  const text = String(value ?? "").trim();
  return text === "-" ? "" : text;
};

const toNumber = (value: unknown) =>
  Number(String(value ?? "").replace(/[^0-9.-]/g, "") || 0);

/** Trailing currency token of a "123.45 INR" style info value. */
export function currencyFromInfoValue(value: unknown): string | undefined {
  const match = String(value ?? "").trim().match(/\d\s*([^\s\d.,-]+)$/);
  return match ? match[1] : undefined;
}

export function isReturnPrintType(printType: string) {
  return printType === "sales_return" || printType === "purchase_return";
}

export function returnReprintFields(row: any, printType: string) {
  if (!isReturnPrintType(printType)) return {};

  const isSales = printType === "sales_return";
  const returnNo = clean(
    (isSales ? row?.salesReturnNo : row?.purchaseReturnNo) ??
      info(row, [isSales ? "Sales Return No" : "Purchase Return No", "Return No"]),
  );
  const returnDate = clean(
    (isSales ? row?.salesReturnDate : row?.purchaseReturnDate) ??
      info(row, [isSales ? "Sales Return Date" : "Purchase Return Date", "Return Date"]),
  );
  const referenceNo = clean(row?.invoiceNo ?? row?.salesNo ?? info(row, ["Invoice No"]));
  const referenceDate = clean(row?.invoiceDate ?? row?.salesDate ?? info(row, ["Invoice Date"]));
  const currency = currencyFromInfoValue(info(row, ["Net Amount"]));
  const gross = info(row, ["Gross Amount"]);
  // Goods only on a sales return: the POS charges and fees it pays back are reported beside them.
  const charges = isSales ? toNumber(info(row, ["Additional Charges"])) + toNumber(info(row, ["Collected Fees"])) : 0;
  const status = clean(row?.status);

  return {
    ...(returnNo ? { invoiceNo: returnNo } : {}),
    ...(returnDate ? { invoiceDate: returnDate, dueDate: returnDate } : {}),
    numberLabel: "Return No",
    referenceLabel: isSales ? "Original Invoice" : "Original Purchase",
    ...(referenceNo ? { referenceNo } : {}),
    ...(referenceNo && referenceDate ? { referenceDate } : {}),
    ...(currency ? { currencySymbol: currency } : {}),
    // Saved gross, so Subtotal - Discount + Tax reads consistently with the
    // saved Total (the report's netValue is already net of discount).
    ...(gross !== undefined ? { subtotal: toNumber(gross) + charges } : {}),
    ...(status ? { documentStatus: status } : {}),
  };
}
