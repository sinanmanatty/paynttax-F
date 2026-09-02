import * as XLSX from "xlsx";

export interface ExportColumn {
  key: string;
  label: string;
}

/**
 * Exports table data as a genuine .xlsx workbook (SheetJS — same library
 * already used to parse uploaded import files in importParser.ts).
 */
export function exportTableToExcel(
  columns: ExportColumn[],
  rows: any[],
  fileName: string,
) {
  const aoa: any[][] = [
    columns.map((column) => column.label),
    ...rows.map((row) => columns.map((column) => row?.[column.key] ?? "")),
  ];

  const worksheet = XLSX.utils.aoa_to_sheet(aoa);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Sheet1");

  const buffer: ArrayBuffer = XLSX.write(workbook, {
    bookType: "xlsx",
    type: "array",
  });

  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const safeName = fileName.replace(/[^a-z0-9_\-]+/gi, "_");
  const link = document.createElement("a");

  link.href = URL.createObjectURL(blob);
  link.download = `${safeName}.xlsx`;
  link.click();
  URL.revokeObjectURL(link.href);
}
