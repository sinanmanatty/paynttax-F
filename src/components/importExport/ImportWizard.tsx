// components/importExport/ImportWizard.tsx
//
// Generic Master Data Import wizard — Upload -> Sheet Select -> Column
// Mapping -> Preview/Validate -> Confirm -> Result. One component covers
// all 11 importable entities (customer, supplier, category, bank,
// employee, vehicle, stock_location, ledger, tax_model, tax, item); the
// entity-specific behaviour (required fields, synonyms, FK resolution,
// duplicate rules) lives entirely on the backend
// (services/import_export/entity_registry.py) and is fetched once via
// getImportSchema() — this component has no entity-specific logic of
// its own.
//
// Visual style deliberately mirrors the existing app: centered modal
// (same pattern as components/common/DeleteConfirmPopup.tsx), the same
// #0146AD brand color, ActionButton for actions — no new design system.

import { useEffect, useMemo, useState } from "react";
import { X, UploadCloud, CheckCircle2, AlertTriangle, FileWarning } from "lucide-react";
import toast from "react-hot-toast";

import {
  getImportSchema,
  previewImport,
  confirmImport,
  type ImportFieldMeta,
  type ImportResponse,
  type RowAction,
} from "../../services/importExportService";
import { parseWorkbookFile, isSpreadsheetFile, type ParsedSheet } from "../../utils/importParser";
import { exportTableToExcel } from "../../utils/exportToExcel";
import Select from "../common/Select";
import { backdropDismiss } from "../../utils/backdropDismiss";

type Step = "upload" | "sheet" | "mapping" | "preview" | "result";

type Props = {
  open: boolean;
  onClose: () => void;
  entity: string;
  entityLabel: string;
  /** Called after a confirm run that created at least one row, so the
   * caller can reload its list. */
  onImported: () => void;
};

// ── Auto column-matching ────────────────────────────────────────────────────

function normalize(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function autoMapHeaders(headers: string[], fields: ImportFieldMeta[]): Record<string, string> {
  const mapping: Record<string, string> = {};
  const used = new Set<string>();

  headers.forEach((header) => {
    const normalizedHeader = normalize(header);
    if (!normalizedHeader) return;

    const match = fields.find((f) => {
      if (used.has(f.key)) return false;
      const candidates = [f.label, f.key, ...f.synonyms];
      return candidates.some((c) => normalize(c) === normalizedHeader);
    });

    if (match) {
      mapping[header] = match.key;
      used.add(match.key);
    }
  });

  return mapping;
}

// ── Component ────────────────────────────────────────────────────────────────

export default function ImportWizard({ open, onClose, entity, entityLabel, onImported }: Props) {
  const [step, setStep] = useState<Step>("upload");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [schemaFields, setSchemaFields] = useState<ImportFieldMeta[]>([]);
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [getSheetFn, setGetSheetFn] = useState<((name: string) => ParsedSheet) | null>(null);
  const [sheetName, setSheetName] = useState<string>("");
  const [parsedSheet, setParsedSheet] = useState<ParsedSheet>({ headers: [], rows: [] });
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [previewResult, setPreviewResult] = useState<ImportResponse | null>(null);
  const [rowActions, setRowActions] = useState<Record<number, RowAction>>({});
  const [confirmResult, setConfirmResult] = useState<ImportResponse | null>(null);

  // Reset everything whenever the wizard is (re)opened for a fresh run.
  useEffect(() => {
    if (!open) return;
    setStep("upload");
    setBusy(false);
    setError(null);
    setSheetNames([]);
    setGetSheetFn(null);
    setSheetName("");
    setParsedSheet({ headers: [], rows: [] });
    setMapping({});
    setPreviewResult(null);
    setRowActions({});
    setConfirmResult(null);

    getImportSchema(entity)
      .then((res) => setSchemaFields(res.fields))
      .catch(() => setError("Could not load the field list for this entity. Please try again."));
  }, [open, entity]);

  // Must run on every render (even when the wizard is closed) -- this
  // component stays mounted across open/close toggles, so a hook placed
  // after the `if (!open) return null;` below would only run on SOME
  // renders and break React's hook-order invariant. See PAYNTTAX E2E
  // report: "Rendered more hooks than during the previous render."
  const mappedFieldKeys = useMemo(() => new Set(Object.values(mapping)), [mapping]);

  if (!open) return null;

  // ── Step handlers ──────────────────────────────────────────────────────

  const handleFile = async (file: File) => {
    setError(null);
    if (!isSpreadsheetFile(file)) {
      setError("Please choose an Excel (.xlsx/.xls) or CSV file.");
      return;
    }
    try {
      setBusy(true);
      const workbook = await parseWorkbookFile(file);
      setSheetNames(workbook.sheetNames);
      setGetSheetFn(() => workbook.getSheet);
      if (workbook.sheetNames.length === 1) {
        selectSheet(workbook.sheetNames[0], workbook.getSheet);
      } else {
        setStep("sheet");
      }
    } catch {
      setError("Could not read this file. Make sure it's a valid Excel or CSV file.");
    } finally {
      setBusy(false);
    }
  };

  const selectSheet = (name: string, getSheet: (n: string) => ParsedSheet) => {
    const sheet = getSheet(name);
    if (sheet.rows.length === 0) {
      setError(`"${name}" has no data rows.`);
      return;
    }
    setSheetName(name);
    setParsedSheet(sheet);
    setMapping(autoMapHeaders(sheet.headers, schemaFields));
    setStep("mapping");
  };

  const runPreview = async () => {
    setError(null);
    const requiredMissing = schemaFields
      .filter((f) => f.required)
      .filter((f) => !Object.values(mapping).includes(f.key));
    if (requiredMissing.length > 0) {
      setError(`Please map all required fields: ${requiredMissing.map((f) => f.label).join(", ")}`);
      return;
    }
    try {
      setBusy(true);
      const result = await previewImport(entity, mapping, parsedSheet.rows);
      setPreviewResult(result);
      setStep("preview");
    } catch (err: any) {
      setError(err?.response?.data?.detail || "Validation failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const runConfirm = async () => {
    setError(null);
    try {
      setBusy(true);
      const result = await confirmImport(entity, mapping, parsedSheet.rows, rowActions);
      setConfirmResult(result);
      setStep("result");
      if (result.summary.created > 0) {
        toast.success(`${result.summary.created} ${entityLabel}${result.summary.created === 1 ? "" : "s"} imported`);
        onImported();
      }
    } catch (err: any) {
      setError(err?.response?.data?.detail || "Import failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const downloadReport = (result: ImportResponse) => {
    const columns = [
      { key: "row_number", label: "Row" },
      { key: "status", label: "Status" },
      { key: "messages", label: "Details" },
    ];
    const rows = result.results.map((r) => ({
      row_number: r.row_number,
      status: r.status,
      messages: [...r.errors, ...r.warnings].join(" | "),
    }));
    exportTableToExcel(columns, rows, `${entity}_import_report`);
  };

  // ── Derived ────────────────────────────────────────────────────────────
  // (mappedFieldKeys computed above, before the `if (!open)` early return)

  return (
    <div {...backdropDismiss(onClose)} className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-[920px] max-w-full max-h-[90vh] flex flex-col shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-[#102c57]">Import {entityLabel}s</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={20} />
          </button>
        </div>

        {/* Step indicator */}
        <div className="px-5 pt-3 text-xs font-medium text-gray-400 flex gap-2">
          {(["upload", "mapping", "preview", "result"] as Step[]).map((s, i) => (
            <span
              key={s}
              className={
                step === s || (step === "sheet" && s === "upload")
                  ? "text-[#0146AD]"
                  : ""
              }
            >
              {i > 0 && <span className="mx-1 text-gray-300">/</span>}
              {s === "upload" ? "1. Upload" : s === "mapping" ? "2. Mapping" : s === "preview" ? "3. Preview" : "4. Result"}
            </span>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {error && (
            <div className="mb-4 rounded-md border border-red-100 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
              {error}
            </div>
          )}

          {step === "upload" && (
            <div className="border-2 border-dashed border-gray-300 rounded-lg py-16 flex flex-col items-center gap-3">
              <UploadCloud size={40} className="text-gray-400" />
              <p className="text-sm text-gray-500">Upload an Excel (.xlsx) or CSV file with your {entityLabel.toLowerCase()} data</p>
              <label className="cursor-pointer rounded-md bg-[#0146AD] text-white text-sm font-bold px-4 py-2 hover:bg-[#003f98]">
                {busy ? "Reading…" : "Choose File"}
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  disabled={busy}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFile(file);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
          )}

          {step === "sheet" && getSheetFn && (
            <div>
              <p className="text-sm text-gray-600 mb-3">This file has multiple sheets. Choose the one to import:</p>
              <div className="space-y-2">
                {sheetNames.map((name) => (
                  <button
                    key={name}
                    onClick={() => selectSheet(name, getSheetFn)}
                    className="w-full text-left border border-gray-200 rounded-md px-4 py-3 text-sm hover:border-[#0146AD] hover:bg-blue-50"
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === "mapping" && (
            <div>
              <p className="text-sm text-gray-600 mb-3">
                {parsedSheet.rows.length} row{parsedSheet.rows.length === 1 ? "" : "s"} found in "{sheetName}". Match each column to the right {entityLabel} field.
              </p>
              <div className="border border-gray-200 rounded-md overflow-x-auto">
                <table className="w-full min-w-[480px] text-sm">
                  <thead className="bg-gray-50 text-gray-500">
                    <tr>
                      <th className="text-left px-3 py-2 font-medium">Source Column</th>
                      <th className="text-left px-3 py-2 font-medium">Example</th>
                      <th className="text-left px-3 py-2 font-medium">Maps To</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parsedSheet.headers.map((header) => {
                      const example = parsedSheet.rows.find((r) => r[header] != null && r[header] !== "")?.[header];
                      return (
                        <tr key={header} className="border-t border-gray-100">
                          <td className="px-3 py-2 font-medium text-gray-700">{header}</td>
                          <td className="px-3 py-2 text-gray-400 truncate max-w-[200px]">{example != null ? String(example) : "—"}</td>
                          <td className="px-3 py-2">
                            <Select
                              className="w-full border border-gray-300 rounded-md px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-[#0146AD]"
                              value={mapping[header] || ""}
                              onChange={(e) =>
                                setMapping((prev) => ({ ...prev, [header]: e.target.value }))
                              }
                            >
                              <option value="">Ignore this column</option>
                              {schemaFields.map((f) => (
                                <option
                                  key={f.key}
                                  value={f.key}
                                  disabled={mappedFieldKeys.has(f.key) && mapping[header] !== f.key}
                                >
                                  {f.label}
                                  {f.required ? " *" : ""}
                                </option>
                              ))}
                            </Select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-gray-400 mt-2">* required field</p>
            </div>
          )}

          {step === "preview" && previewResult && (
            <PreviewTable
              result={previewResult}
              rowActions={rowActions}
              onRowActionChange={(index, action) => setRowActions((prev) => ({ ...prev, [index]: action }))}
            />
          )}

          {step === "result" && confirmResult && (
            <ResultSummary result={confirmResult} onDownloadReport={() => downloadReport(confirmResult)} />
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-gray-200 px-5 py-4 flex justify-between items-center">
          <button
            onClick={onClose}
            className="px-4 py-2 border rounded-lg text-sm hover:bg-gray-50"
          >
            {step === "result" ? "Close" : "Cancel"}
          </button>

          <div className="flex gap-2">
            {step === "mapping" && (
              <button
                onClick={runPreview}
                disabled={busy}
                className="px-4 py-2 bg-[#0146AD] text-white rounded-lg text-sm font-bold hover:bg-[#003f98] disabled:opacity-60"
              >
                {busy ? "Validating…" : "Validate & Preview"}
              </button>
            )}
            {step === "preview" && previewResult && (
              <button
                onClick={runConfirm}
                disabled={busy || previewResult.summary.valid + previewResult.summary.duplicates === 0}
                className="px-4 py-2 bg-[#0146AD] text-white rounded-lg text-sm font-bold hover:bg-[#003f98] disabled:opacity-60"
              >
                {busy ? "Importing…" : `Confirm Import (${previewResult.summary.valid} new)`}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Preview table ────────────────────────────────────────────────────────────

function statusBadge(status: string) {
  const styles: Record<string, string> = {
    valid: "bg-green-50 text-green-700 border-green-200",
    created: "bg-green-50 text-green-700 border-green-200",
    invalid: "bg-red-50 text-red-700 border-red-200",
    failed: "bg-red-50 text-red-700 border-red-200",
    duplicate: "bg-amber-50 text-amber-700 border-amber-200",
    skipped: "bg-gray-100 text-gray-500 border-gray-200",
    updated: "bg-blue-50 text-blue-700 border-blue-200",
  };
  return (
    <span className={`inline-block rounded-full border px-2 py-0.5 text-xs font-semibold ${styles[status] || ""}`}>
      {status}
    </span>
  );
}

function PreviewTable({
  result,
  rowActions,
  onRowActionChange,
}: {
  result: ImportResponse;
  rowActions: Record<number, RowAction>;
  onRowActionChange: (index: number, action: RowAction) => void;
}) {
  const { summary, results } = result;
  return (
    <div>
      <div className="flex flex-wrap gap-3 mb-4 text-sm">
        <SummaryPill icon={<CheckCircle2 size={14} />} label="New" value={summary.valid} tone="green" />
        <SummaryPill icon={<AlertTriangle size={14} />} label="Duplicates" value={summary.duplicates} tone="amber" />
        <SummaryPill icon={<FileWarning size={14} />} label="Errors" value={summary.invalid} tone="red" />
      </div>

      <div className="border border-gray-200 rounded-md max-h-[360px] overflow-auto">
        <table className="w-full min-w-[480px] text-sm">
          <thead className="bg-gray-50 text-gray-500 sticky top-0">
            <tr>
              <th className="text-left px-3 py-2 font-medium">Row</th>
              <th className="text-left px-3 py-2 font-medium">Status</th>
              <th className="text-left px-3 py-2 font-medium">Details</th>
              <th className="text-left px-3 py-2 font-medium">Action</th>
            </tr>
          </thead>
          <tbody>
            {results.map((r) => {
              const index = r.row_number - 1;
              return (
                <tr key={r.row_number} className="border-t border-gray-100 align-top">
                  <td className="px-3 py-2 text-gray-500">{r.row_number}</td>
                  <td className="px-3 py-2">{statusBadge(r.status)}</td>
                  <td className="px-3 py-2 text-gray-600 text-xs max-w-[380px]">
                    {[...r.errors, ...r.warnings].map((m, i) => (
                      <div key={i}>{m}</div>
                    ))}
                  </td>
                  <td className="px-3 py-2">
                    {r.status === "duplicate" ? (
                      <Select
                        className="border border-gray-300 rounded-md px-2 py-1 text-xs"
                        value={rowActions[index] || "skip"}
                        onChange={(e) => onRowActionChange(index, e.target.value as RowAction)}
                      >
                        <option value="skip">Skip</option>
                      </Select>
                    ) : r.status === "valid" ? (
                      <span className="text-xs text-gray-400">Will be created</span>
                    ) : (
                      <span className="text-xs text-gray-400">Will not be imported</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SummaryPill({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: number; tone: "green" | "amber" | "red" }) {
  const tones: Record<string, string> = {
    green: "bg-green-50 text-green-700",
    amber: "bg-amber-50 text-amber-700",
    red: "bg-red-50 text-red-700",
  };
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold ${tones[tone]}`}>
      {icon} {value} {label}
    </span>
  );
}

// ── Result step ──────────────────────────────────────────────────────────────

function ResultSummary({ result, onDownloadReport }: { result: ImportResponse; onDownloadReport: () => void }) {
  const { summary } = result;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
        <ResultStat label="Created" value={summary.created} tone="green" />
        <ResultStat label="Skipped" value={summary.skipped} tone="gray" />
        <ResultStat label="Failed" value={summary.failed} tone="red" />
        <ResultStat label="Total Rows" value={summary.total} tone="gray" />
      </div>
      <button
        onClick={onDownloadReport}
        className="px-4 py-2 border border-[#0146AD] text-[#0146AD] rounded-lg text-sm font-bold hover:bg-blue-50"
      >
        Download Result Report (Excel)
      </button>
    </div>
  );
}

function ResultStat({ label, value, tone }: { label: string; value: number; tone: "green" | "red" | "gray" }) {
  const tones: Record<string, string> = {
    green: "text-green-600",
    red: "text-red-600",
    gray: "text-gray-600",
  };
  return (
    <div className="border border-gray-200 rounded-lg py-3">
      <div className={`text-2xl font-bold ${tones[tone]}`}>{value}</div>
      <div className="text-xs text-gray-500">{label}</div>
    </div>
  );
}
