// utils/importParser.ts
//
// Client-side Excel/CSV parsing for Master Data Import (SheetJS). The
// backend never receives raw file bytes for import — only already-parsed
// JSON rows (see services/importExportService.ts) — so no new
// server-side file-parsing dependency was needed for this feature.

import * as XLSX from "xlsx";

export type ParsedSheet = {
  headers: string[];
  rows: Record<string, any>[];
};

export type ParsedWorkbook = {
  sheetNames: string[];
  getSheet: (sheetName: string) => ParsedSheet;
};

// Matches the backend's MAX_IMPORT_ROWS (route_handler/import_export/
// importRouteHandler.py) — kept in sync manually since this is the only
// place on the frontend that needs it.
export const IMPORT_MAX_ROWS = 5000;

export async function parseWorkbookFile(file: File): Promise<ParsedWorkbook> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const sheetNames = workbook.SheetNames;

  return {
    sheetNames,
    getSheet: (sheetName: string) => {
      const sheet = workbook.Sheets[sheetName];
      if (!sheet) return { headers: [], rows: [] };

      // header:1 -> array-of-arrays so header detection is explicit
      // (first non-empty row) instead of SheetJS guessing.
      const grid: any[][] = XLSX.utils.sheet_to_json(sheet, {
        header: 1,
        blankrows: false,
        defval: null,
      });
      if (grid.length === 0) return { headers: [], rows: [] };

      const rawHeaders = (grid[0] || []).map((h) => (h == null ? "" : String(h).trim()));
      const headers = rawHeaders.map((h, i) => h || `Column ${i + 1}`);

      const dataRows = grid.slice(1, 1 + IMPORT_MAX_ROWS);
      const rows = dataRows
        .filter((rowArray) => rowArray.some((cell) => cell !== null && cell !== ""))
        .map((rowArray) => {
          const row: Record<string, any> = {};
          headers.forEach((header, i) => {
            const value = rowArray[i];
            row[header] = value === undefined ? null : value;
          });
          return row;
        });

      return { headers, rows };
    },
  };
}

export function isSpreadsheetFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return name.endsWith(".xlsx") || name.endsWith(".xls") || name.endsWith(".csv");
}
