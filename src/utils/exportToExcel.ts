export interface ExportColumn {
  key: string;
  label: string;
}

const escapeHtml = (value: unknown) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/**
 * Exports table data as an Excel-compatible .xls file using the column labels
 * as headers. This avoids requiring an extra runtime package in Vite.
 */
export function exportTableToExcel(
  columns: ExportColumn[],
  rows: any[],
  fileName: string,
) {
  const headerRow = columns
    .map((column) => `<th>${escapeHtml(column.label)}</th>`)
    .join("");
  const bodyRows = rows
    .map(
      (row) =>
        `<tr>${columns
          .map((column) => `<td>${escapeHtml(row?.[column.key])}</td>`)
          .join("")}</tr>`,
    )
    .join("");
  const html = `
    <html>
      <head><meta charset="utf-8" /></head>
      <body>
        <table>
          <thead><tr>${headerRow}</tr></thead>
          <tbody>${bodyRows}</tbody>
        </table>
      </body>
    </html>
  `;
  const blob = new Blob([html], {
    type: "application/vnd.ms-excel;charset=utf-8;",
  });
  const safeName = fileName.replace(/[^a-z0-9_\-]+/gi, "_");
  const link = document.createElement("a");

  link.href = URL.createObjectURL(blob);
  link.download = `${safeName}.xls`;
  link.click();
  URL.revokeObjectURL(link.href);
}
