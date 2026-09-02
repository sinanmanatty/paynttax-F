import * as XLSX from "xlsx";

function exportTableToExcel_sim(columns, rows, fileName) {
  const aoa = [
    columns.map((c) => c.label),
    ...rows.map((row) => columns.map((c) => row?.[c.key] ?? "")),
  ];
  const worksheet = XLSX.utils.aoa_to_sheet(aoa);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Sheet1");
  const buffer = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
  return { buffer, safeName: fileName.replace(/[^a-z0-9_\-]+/gi, "_") };
}

// Caller 1: Category import result report (mirrors ImportWizard.tsx usage)
const cols = [{ key: "name", label: "Category Name" }, { key: "status", label: "Status" }];
const rows = [
  { name: "Electronics", status: "Imported" },
  { name: "الإلكترونيات نسخة", status: "Imported" },
  { name: "Stationery", status: "Duplicate" },
];
const { buffer } = exportTableToExcel_sim(cols, rows, "category_import_report");
const buf = Buffer.from(buffer);
console.log("caller1 magic bytes:", buf.slice(0, 4).toString("hex"), "(expect 504b0304 = PK.. real OOXML zip)");

// Round-trip read using the same library (no fs dependency, works in both node/browser build)
const wb2 = XLSX.read(buf, { type: "buffer" });
const sheet = wb2.Sheets[wb2.SheetNames[0]];
const back = XLSX.utils.sheet_to_json(sheet, { header: 1 });
console.log("caller1 round-trip rows:", JSON.stringify(back));

// Caller 2: unrelated existing caller shape (e.g. BankReconciliationPage-style numeric export)
const cols2 = [{ key: "date", label: "Date" }, { key: "amount", label: "Amount" }];
const rows2 = [{ date: "2026-08-01", amount: 1234.5 }, { date: "2026-08-02", amount: -50 }];
const { buffer: buf2 } = exportTableToExcel_sim(cols2, rows2, "bank_reconciliation_report");
const b2 = Buffer.from(buf2);
console.log("caller2 magic bytes:", b2.slice(0, 4).toString("hex"));
const wb3 = XLSX.read(b2, { type: "buffer" });
const back2 = XLSX.utils.sheet_to_json(wb3.Sheets[wb3.SheetNames[0]], { header: 1 });
console.log("caller2 round-trip rows:", JSON.stringify(back2));
