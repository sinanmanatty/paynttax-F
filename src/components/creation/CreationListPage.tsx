import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import Layout from "../layout/Layout";
import Breadcrumb from "../common/Breadcrumb";
import MineWhiteBody from "../common/mineWhiteBody";
import BillingHeaderCard from "../Billing/BillingHeaderCard";
import CreditSummaryCards from "../Billing/CreditSummaryCards";
import SearchAndNavigateRow from "../Billing/SearchAndNavigateRow";
import NormalTable, { type Column } from "../Billing/NormalTable";
import RightDrawer from "../common/RightDrawer";
import DeleteConfirmPopup from "../common/DeleteConfirmPopup";
import { useTableFilter } from "../hooks/useTableFilter";
import { usePrintModal } from "../../context/PrintModalContext";
import { getResponseList } from "../../utils/apiResponse";
import { apiErrorMessage } from "../../utils/apiError";
import { exportTableToExcel } from "../../utils/exportToExcel";
import ImportWizard from "../importExport/ImportWizard";
import ModuleTabs from "../common/ModuleTabs";

// ─── Types ────────────────────────────────────────────────────────────────────

type FormProps = {
  mode: "create" | "edit";
  initialData: any;
  setFormData: (data: any) => void;
  onStatusChange?: (status: string) => void;
  [key: string]: any;
};

export type CreationListPageConfig<T extends { id: number }> = {
  /** Used for Breadcrumb, BillingHeaderCard, and openPrintForm type */
  breadcrumbType: string;
  /** Optional combined-page label without changing entity-specific actions. */
  pageTitle?: string;
  /** Beside the title, e.g. a chip that says whether the page is in use. */
  titleExtra?: React.ReactNode;
  breadcrumbLabel?: string;
  sectionTabs?: React.ReactNode;
  /**
   * Renders ModuleTabs (the Item/Stock/Purchase-style quick-switch row)
   * right below the Breadcrumb -- opt-in only, so unrelated Creation
   * pages (Users, Customer, Unit, etc) sharing this same component don't
   * pick up tabs meant for a different page group. Currently only the 7
   * KOT Master pages (Order Type/Kitchen/Floor/Section/Table/
   * Preparation Message) set this, to 'kot' -- see
   * project_kot_masters_module_tabs_2026_09_09.md.
   */
  moduleTabsType?: "kot" | "creation" | "none";
  /** For a login that may only look: no Create, no Edit, no Delete. The server decides, this only hides the buttons. */
  readOnly?: boolean;
  /**
   * Entity key in services/import_export/entity_registry.py (backend) —
   * enables the Import button/wizard for this page. Omit to leave Import
   * disabled (existing pages that don't set this are unaffected — no new
   * button appears unless config/headerActions.ts also lists "import" for
   * that breadcrumbType). Export needs no opt-in: it reuses printColumns/
   * filterColumns + already-loaded rows, same as Item's Export today.
   */
  importEntity?: string;
  /** Singular label e.g. "Customer", "Branch" — used in titles and messages */
  entityLabel: string;
  columns: Column<T>[];
  getAll: (...args: any[]) => Promise<any>;
  create: (payload: any) => Promise<any>;
  update: (id: number, payload: any) => Promise<any>;
  FormComponent: React.ComponentType<FormProps>;
  /** Build the API payload from formData. Not used when customSubmit is provided. */
  buildPayload: (formData: any) => any;
  /**
   * Optional pre-submit guard for the generic (non-customSubmit) save path.
   * Return a user-facing message to block the save entirely -- no create()/
   * update() call is made, the drawer stays open, and formData is left
   * untouched so nothing the user typed is lost. Return null/undefined to
   * let the save proceed. Pages using customSubmit must do this check
   * themselves inside customSubmit instead (see SupplierPage/CustomerPage).
   */
  validate?: (formData: any) => string | null | undefined;

  // ── Optional: edit guard ──────────────────────────────────────────────────
  checkEditable?: (id: number) => Promise<any>;

  // ── Optional: delete ──────────────────────────────────────────────────────
  // Only shown when provided — existing pages that don't pass this are
  // unaffected (no delete column, no confirm popup).
  remove?: (id: number) => Promise<any>;

  // ── Optional: summary cards ───────────────────────────────────────────────
  /** Type string passed to CreditSummaryCards e.g. "customer" */
  summaryType?: string;
  /** Async function that returns the summary data object */
  loadSummary?: () => Promise<any>;
  /** Optional quick-filter predicate driven by summary-card actions. */
  summaryFilter?: (row: T, filter: string) => boolean;

  // ── Optional: status change popup ─────────────────────────────────────────
  statusPopupTitle?: (status: string) => string;
  statusPopupMessage?: (status: string) => string;
  /** Override the confirm-status handler entirely (for complex cases) */
  customConfirmStatus?: (
    row: T,
    pendingStatus: string,
    reload: () => void,
    reloadSummary?: () => void,
  ) => Promise<void>;

  // ── Optional: print ───────────────────────────────────────────────────────
  /** Falls back to filterColumns when not provided */
  printColumns?: { key: string; label: string }[];

  // ── Optional: table ───────────────────────────────────────────────────────
  expandable?: boolean;
  fillHeight?: boolean;
  /**
   * When provided, renders this instead of the default info/details grid
   * for the expandable row. Passed straight through to NormalTable's own
   * renderExpanded prop. Use this to add sections beyond a flat info grid
   * (e.g. a grouped Roles display) without forking NormalTable per page.
   */
  renderExpanded?: (row: T) => React.ReactNode;
  /**
   * When provided, each row gets an eye icon that opens this read-only detail
   * page (e.g. a user's profile + everything they did).
   */
  viewPath?: (row: T) => string;

  // ── Optional: extra props spread onto FormComponent ───────────────────────
  formExtraProps?: Record<string, any>;
  drawerClassNames?: {
    widthClassName?: string;
    headerClassName?: string;
    bodyClassName?: string;
    footerClassName?: string;
    submitClassName?: string;
    cancelClassName?: string;
    submitLabel?: string;
    cancelLabel?: string;
  };

  // ── Optional: custom response parsing (for non-standard API shapes) ───────
  processResponse?: (res: any) => T[];

  // ── Optional: full submit override ───────────────────────────────────────
  customSubmit?: (params: {
    mode: "create" | "edit";
    formData: any;
    selectedRow: T | null;
    reload: () => Promise<void>;
    reloadSummary?: () => Promise<void>;
    setError: (msg: string) => void;
    closeDrawer: () => void;
  }) => Promise<void>;
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function CreationListPage<T extends { id: number }>({
  config,
}: {
  config: CreationListPageConfig<T>;
}) {
  const [rows, setRows] = useState<T[]>([]);
  const [loadingRows, setLoadingRows] = useState(true);
  const [formData, setFormData] = useState<any>(null);
  const [openDrawer, setOpenDrawer] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [selectedRow, setSelectedRow] = useState<T | null>(null);
  const [errorPopup, setErrorPopup] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [openStatusPopup, setOpenStatusPopup] = useState(false);
  const [pendingStatus, setPendingStatus] = useState("");
  const [deleteRow, setDeleteRow] = useState<T | null>(null);
  const navigate = useNavigate();
  const [, setDeleting] = useState(false);
  const [summary, setSummary] = useState<any>(undefined);
  const [activeSummaryFilter, setActiveSummaryFilter] = useState<string | null>(null);
  const [filterResetKey, setFilterResetKey] = useState(0);
  const [formKey, setFormKey] = useState(0);
  const [importOpen, setImportOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  // A ref blocks a second click that lands before React re-renders.
  const submittingRef = useRef(false);

  const { openPrintForm } = usePrintModal();
  const { filteredData, applyFilter } = useTableFilter(rows);

  const filterColumns = config.columns
    .filter((col) => col.key && col.label)
    .map((col) => ({ key: col.key as string, label: col.label as string }));

  const printColumns = config.printColumns ?? filterColumns;
  const displayedData = activeSummaryFilter && config.summaryFilter
    ? filteredData.filter((row) => config.summaryFilter?.(row, activeSummaryFilter))
    : filteredData;

  // ── Data loading ───────────────────────────────────────────────────────────

  const loadData = async () => {
    try {
      const res = await config.getAll();
      const data = config.processResponse
        ? config.processResponse(res)
        : getResponseList<T>(res);
      setRows(data);
    } catch (error: any) {
      setRows([]);
      setErrorMessage(error?.response?.data?.detail || error?.message || "Unable to load data");
      setErrorPopup(true);
    } finally {
      setLoadingRows(false);
    }
  };

  const doLoadSummary = async () => {
    if (!config.loadSummary) return;
    try {
      const data = await config.loadSummary();
      setSummary(data);
    } catch {}
  };

  useEffect(() => {
    loadData();
    if (config.loadSummary) doLoadSummary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Handlers ───────────────────────────────────────────────────────────────

  const handleCreate = () => {
    setDrawerMode("create");
    setSelectedRow(null);
    setFormData(null);
    setFormKey((key) => key + 1);
    setOpenDrawer(true);
  };

  const getRowId = (row: any) => row?.id ?? row?._id ?? row?.bank_id;

  const handleEdit = async (row: T) => {
    const rowId = getRowId(row);
    if (rowId === undefined || rowId === null || rowId === "") {
      setErrorMessage(`Unable to open this ${config.entityLabel.toLowerCase()} because its id is missing.`);
      setErrorPopup(true);
      return;
    }

    if (config.checkEditable) {
      try {
        await config.checkEditable(Number(rowId));
      } catch (error: any) {
        setErrorMessage(apiErrorMessage(error, "Something went wrong"));
        setErrorPopup(true);
        return;
      }
    }
    setDrawerMode("edit");
    setSelectedRow(row);
    setFormData(null);
    setFormKey((key) => key + 1);
    setOpenDrawer(true);
  };

  const handlePrint = () => {
    openPrintForm(config.breadcrumbType as any, {
      title: `${config.entityLabel}s`,
      columns: printColumns,
      rows: displayedData,
    });
  };

  const handleExport = () => {
    exportTableToExcel(printColumns, displayedData, config.breadcrumbType);
  };

  const handleHeaderAction = (action: string) => {
    if (action === "export") {
      handleExport();
      return;
    }
    if (action === "import") {
      if (!config.importEntity) {
        setErrorMessage("Import is not available for this page yet.");
        setErrorPopup(true);
        return;
      }
      setImportOpen(true);
    }
  };

  const handleSubmit = async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      await submitForm();
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const submitForm = async () => {
    if (config.customSubmit) {
      await config.customSubmit({
        mode: drawerMode,
        formData,
        selectedRow,
        reload: loadData,
        reloadSummary: config.loadSummary ? doLoadSummary : undefined,
        setError: (msg) => { setErrorMessage(msg); setErrorPopup(true); },
        closeDrawer: () => {
          setFormData(null);
          setSelectedRow(null);
          setOpenDrawer(false);
        },
      });
      return;
    }

    if (config.validate) {
      const validationError = config.validate(formData);
      if (validationError) {
        setErrorMessage(validationError);
        setErrorPopup(true);
        return;
      }
    }

    try {
      const payload = config.buildPayload(formData);
      if (drawerMode === "create") {
        await config.create(payload);
      } else {
        if (!selectedRow) return;
        const rowId = getRowId(selectedRow);
        if (rowId === undefined || rowId === null || rowId === "") {
          setErrorMessage(`Unable to update this ${config.entityLabel.toLowerCase()} because its id is missing.`);
          setErrorPopup(true);
          return;
        }
        await config.update(Number(rowId), payload);
      }
      loadData();
      if (config.loadSummary) doLoadSummary();
      setFormData(null);
      setSelectedRow(null);
      setOpenDrawer(false);
    } catch (error: any) {
      setErrorMessage(apiErrorMessage(error, "Something went wrong"));
      setErrorPopup(true);
    }
  };

  const handleDelete = async () => {
    if (!deleteRow || !config.remove) return;
    const rowId = getRowId(deleteRow);
    if (rowId === undefined || rowId === null || rowId === "") {
      setDeleteRow(null);
      setErrorMessage(`Unable to delete this ${config.entityLabel.toLowerCase()} because its id is missing.`);
      setErrorPopup(true);
      return;
    }
    setDeleting(true);
    try {
      await config.remove(Number(rowId));
      await loadData();
      if (config.loadSummary) doLoadSummary();
      setDeleteRow(null);
    } catch (error: any) {
      setDeleteRow(null);
      setErrorMessage(error?.response?.data?.detail || "Delete failed");
      setErrorPopup(true);
    } finally {
      setDeleting(false);
    }
  };

  const handleStatusChange = (status: string) => {
    setPendingStatus(status);
    setOpenStatusPopup(true);
  };

  const handleConfirmStatus = async () => {
    if (!selectedRow) return;
    try {
      if (config.customConfirmStatus) {
        await config.customConfirmStatus(
          selectedRow,
          pendingStatus,
          loadData,
          config.loadSummary ? doLoadSummary : undefined,
        );
        setOpenStatusPopup(false);
        setOpenDrawer(false);
        return;
      }
      const rowId = getRowId(selectedRow);
      if (rowId === undefined || rowId === null || rowId === "") {
        setErrorMessage(`Unable to update this ${config.entityLabel.toLowerCase()} because its id is missing.`);
        setErrorPopup(true);
        return;
      }
      await config.update(Number(rowId), { ...(selectedRow as any), status: pendingStatus });
      loadData();
      if (config.loadSummary) doLoadSummary();
      setOpenStatusPopup(false);
      setOpenDrawer(false);
    } catch (error) {
      setOpenStatusPopup(false);
      setErrorMessage(apiErrorMessage(error, "Unable to change the status"));
      setErrorPopup(true);
    }
  };

  // ── Derived labels ─────────────────────────────────────────────────────────

  const label = config.entityLabel;
  const drawerTitle = drawerMode === "create" ? `Create ${label}` : `Edit ${label}`;

  const statusTitle = config.statusPopupTitle
    ?? ((s: string) => s === "Suspended" ? `Suspend ${label}` : `Activate ${label}`);
  const statusMessage = config.statusPopupMessage
    ?? ((s: string) =>
        s === "Suspended"
          ? `Are you sure you want to suspend this ${label.toLowerCase()}?`
          : `Are you sure you want to activate this ${label.toLowerCase()}?`);

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb
          type={config.breadcrumbType as any}
          label={config.breadcrumbLabel}
        />
        {config.moduleTabsType !== "none" && (
          <ModuleTabs type={config.moduleTabsType ?? "creation"} />
        )}

        <MineWhiteBody>
          <BillingHeaderCard
            type={config.breadcrumbType as any}
            title={config.pageTitle}
            titleExtra={config.titleExtra}
            hiddenActions={config.readOnly ? ["create", "import"] : undefined}
            onCreateClick={handleCreate}
            onPrintClick={handlePrint}
            onAction={handleHeaderAction}
          />

          {config.sectionTabs}

          {config.summaryType && summary !== undefined && (
            <div className="border-b border-gray-200 p-4">
              <CreditSummaryCards
                type={config.summaryType as any}
                summary={summary}
                activeFilter={activeSummaryFilter}
                onFilterClick={config.summaryFilter
                  ? (filter) => {
                      applyFilter(null);
                      setFilterResetKey((key) => key + 1);
                      setActiveSummaryFilter(filter === "ALL" ? null : filter);
                    }
                  : undefined}
              />
            </div>
          )}

          <SearchAndNavigateRow
            key={filterResetKey}
            columns={filterColumns}
            onFilter={(filters) => {
              applyFilter(filters);
              if (!filters) setActiveSummaryFilter(null);
            }}
          />

          <div className="p-4">
            <NormalTable<T>
              columns={config.columns}
              data={displayedData}
              loading={loadingRows}
              pagination
              fillHeight={config.fillHeight}
              showActions={!config.readOnly || Boolean(config.viewPath)}
              actions={{ eye: Boolean(config.viewPath), edit: !config.readOnly, delete: !config.readOnly && Boolean(config.remove) }}
              onActionClick={(type, row) => {
                if (type === "eye" && config.viewPath) navigate(config.viewPath(row));
                if (type === "edit") handleEdit(row);
                if (type === "delete") setDeleteRow(row);
              }}
            />
          </div>
        </MineWhiteBody>
      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title={drawerTitle}
        submitLabel={config.drawerClassNames?.submitLabel ?? (drawerMode === "create" ? "CREATE" : "UPDATE")}
        cancelLabel={config.drawerClassNames?.cancelLabel}
        onSubmit={handleSubmit}
        submitDisabled={submitting}
        widthClassName={config.drawerClassNames?.widthClassName}
        headerClassName={config.drawerClassNames?.headerClassName}
        bodyClassName={config.drawerClassNames?.bodyClassName}
        footerClassName={config.drawerClassNames?.footerClassName}
        submitClassName={config.drawerClassNames?.submitClassName}
        cancelClassName={config.drawerClassNames?.cancelClassName}
      >
        <config.FormComponent
          key={`${drawerMode}-${selectedRow ? getRowId(selectedRow) : "new"}-${formKey}`}
          mode={drawerMode}
          initialData={selectedRow}
          setFormData={setFormData}
          onStatusChange={handleStatusChange}
          {...(config.formExtraProps ?? {})}
        />
      </RightDrawer>

      <DeleteConfirmPopup
        open={!!deleteRow}
        title={`Delete ${config.entityLabel}`}
        message={`Are you sure you want to delete this ${config.entityLabel.toLowerCase()}? This cannot be undone.`}
        onClose={() => setDeleteRow(null)}
        onConfirm={handleDelete}
      />

      <DeleteConfirmPopup
        open={openStatusPopup}
        title={statusTitle(pendingStatus)}
        message={statusMessage(pendingStatus)}
        onClose={() => setOpenStatusPopup(false)}
        onConfirm={handleConfirmStatus}
      />

      <DeleteConfirmPopup
        open={errorPopup}
        title="Error"
        message={errorMessage}
        onClose={() => setErrorPopup(false)}
        onConfirm={() => setErrorPopup(false)}
      />

      {config.importEntity && (
        <ImportWizard
          open={importOpen}
          onClose={() => setImportOpen(false)}
          entity={config.importEntity}
          entityLabel={config.entityLabel}
          onImported={() => {
            loadData();
            if (config.loadSummary) doLoadSummary();
          }}
        />
      )}
    </Layout>
  );
}
