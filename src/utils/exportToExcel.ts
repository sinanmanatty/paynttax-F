import * as XLSX from "xlsx";

export interface ExportColumn {
  key: string;
  label: string;
}

/**
 * Exports table data to a real .xlsx spreadsheet using column labels as
 * headers. Works with the same `{ key, label }` column shape already used
 * across NormalTable-driven pages (e.g. adminRequestColumns, superAdminReportColumns).
 */
export function exportTableToExcel(
  columns: ExportColumn[],
  rows: any[],
  fileName: string,
) {
  const sheetRows = rows.map((row) => {
    const record: Record<string, any> = {};

    columns.forEach((col) => {
      const value = row?.[col.key];

      record[col.label] = value == null ? "" : value;
    });

    return record;
  });

  const worksheet = XLSX.utils.json_to_sheet(sheetRows, {
    header: columns.map((col) => col.label),
  });

  // AUTO-SIZE COLUMNS (ROUGH ESTIMATE BASED ON CONTENT LENGTH)
  worksheet["!cols"] = columns.map((col) => {
    const longest = sheetRows.reduce((max, row) => {
      const cellText = String(row[col.label] ?? "");

      return Math.max(max, cellText.length);
    }, col.label.length);

    return { wch: Math.min(Math.max(longest + 2, 10), 40) };
  });

  const workbook = XLSX.utils.book_new();

  XLSX.utils.book_append_sheet(workbook, worksheet, "Sheet1");

  const safeName = fileName.replace(/[^a-z0-9_\-]+/gi, "_");

  XLSX.writeFile(workbook, `${safeName}.xlsx`);
}
