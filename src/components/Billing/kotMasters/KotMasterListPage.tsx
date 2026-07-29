import { useEffect, useMemo, useState } from "react";
import { Download, Pencil, Plus, Printer, Send, Trash2 } from "lucide-react";

import Layout from "../../layout/Layout";
import RightDrawer from "../../common/RightDrawer";
import DeleteConfirmPopup from "../../common/DeleteConfirmPopup";
import ActionButton from "../../common/ActionButton";
import type { Column } from "../NormalTable";
import type { PrintType } from "../../../context/PrintModalContext";
import { usePrintModal } from "../../../context/PrintModalContext";
import { getResponseList } from "../../../utils/apiResponse";
import {
  KotDataTable,
  KotEmptyIllustration,
  KotEmptyPlaceholder,
  KotFilterActions,
  KotPagination,
  KotSelect,
  toTitleLabel,
} from "./KotListPageParts";

interface KotMasterListPageProps<T> {
  breadcrumbType: PrintType;
  entityLabel: string;
  columns: Column<T>[];
  getAll: () => Promise<any>;
  create: (data: any) => Promise<any>;
  update: (id: number, data: any) => Promise<any>;
  remove?: (id: number) => Promise<any>;
  checkEditable: (id: number) => Promise<any>;
  FormComponent: React.ComponentType<{
    mode: "create" | "edit";
    initialData?: any;
    setFormData: (data: any) => void;
  }>;
  buildPayload: (formData: any) => any;
  emptyPayload?: any;
  headerActions?: "full" | "createOnly";
  showFilters?: boolean;
  emptyStateVariant?: "standard" | "illustration";
  emptyStateHeightClassName?: string;
  drawerVariant?: "default" | "kot";
}

const PAGE_SIZE = 10;

export default function KotMasterListPage<T extends { id: number }>({
  breadcrumbType,
  entityLabel,
  columns,
  getAll,
  create,
  update,
  remove,
  checkEditable,
  FormComponent,
  buildPayload,
  headerActions = "full",
  showFilters = true,
  emptyStateVariant = "illustration",
  emptyStateHeightClassName = "min-h-[390px]",
  drawerVariant = "default",
}: KotMasterListPageProps<T>) {
  const [rows, setRows] = useState<T[]>([]);
  const [searchText, setSearchText] = useState("");
  const [searchBy, setSearchBy] = useState("All");
  const [sortBy, setSortBy] = useState("All");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);

  const [openDrawer, setOpenDrawer] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [selectedRow, setSelectedRow] = useState<T | null>(null);
  const [formData, setFormData] = useState<any>(null);
  const [formKey, setFormKey] = useState(0);

  const [deleteRow, setDeleteRow] = useState<T | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [errorPopup, setErrorPopup] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const { openPrintForm } = usePrintModal();
  const isKotDrawer = drawerVariant === "kot";

  const title = `${entityLabel} List`;

  const pluralLabel =
    entityLabel === "Order Type"
      ? "order types"
      : `${entityLabel.toLowerCase()}s`;

  const loadRows = async () => {
    try {
      const res = await getAll();
      setRows(getResponseList<T>(res));
    } catch (err) {
      console.log(err);
      setRows([]);
    }
  };

  useEffect(() => {
    loadRows();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filterColumns = columns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  const sortedRows = useMemo(() => {
    // Filter by search text
    let result = [...rows];
    const q = searchText.trim().toLowerCase();
    if (q) {
      const searchKey =
        searchBy === "All"
          ? null
          : filterColumns.find((col) => col.label === searchBy)?.key ?? null;
      result = result.filter((row: any) => {
        if (searchKey) return String(row[searchKey] ?? "").toLowerCase().includes(q);
        return filterColumns.some((col) =>
          String((row as any)[col.key] ?? "").toLowerCase().includes(q),
        );
      });
    }

    // Sort
    const key =
      sortBy === "All"
        ? (columns[0]?.key as string | undefined)
        : filterColumns.find((column) => column.label === sortBy)?.key;

    if (!key) return result;

    return result.sort((a: any, b: any) => {
      const left = String(a[key] ?? "").toLowerCase();
      const right = String(b[key] ?? "").toLowerCase();
      return sortOrder === "asc" ? left.localeCompare(right) : right.localeCompare(left);
    });
  }, [columns, filterColumns, rows, searchText, searchBy, sortBy, sortOrder]);

  const paginatedRows = sortedRows.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE,
  );

  const totalPages = Math.max(1, Math.ceil(sortedRows.length / PAGE_SIZE));

  const tableHeightClassName = showFilters
    ? "min-h-[calc(100vh-395px)]"
    : "min-h-[calc(100vh-315px)]";

  const handleCreate = () => {
    setDrawerMode("create");
    setSelectedRow(null);
    setFormData(null);
    setFormKey((key) => key + 1);
    setOpenDrawer(true);
  };

  const handleEdit = async (row: T) => {
    try {
      await checkEditable(row.id);

      setDrawerMode("edit");
      setSelectedRow(row);
      setFormData(null);
      setFormKey((key) => key + 1);
      setOpenDrawer(true);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.detail || "Something went wrong");
      setErrorPopup(true);
    }
  };

  const handlePrintClick = () => {
    openPrintForm(breadcrumbType, {
      title,
      columns: filterColumns,
      rows: sortedRows,
    });
  };

  const handleSubmit = async () => {
    try {
      const payload = buildPayload(formData || {});

      if (drawerMode === "create") {
        await create(payload);
      } else {
        if (!selectedRow) return;
        await update(selectedRow.id, payload);
      }

      await loadRows();

      setFormData(null);
      setSelectedRow(null);
      setOpenDrawer(false);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.detail || "Something went wrong");
      setErrorPopup(true);
    }
  };

  const handleDelete = async () => {
    if (!deleteRow || !remove) return;
    setDeleting(true);
    try {
      await remove(deleteRow.id);
      await loadRows();
      setDeleteRow(null);
    } catch (error: any) {
      setDeleteRow(null);
      setErrorMessage(error?.response?.data?.detail || "Delete failed");
      setErrorPopup(true);
    } finally {
      setDeleting(false);
    }
  };

  const handleClear = () => {
    setSearchText("");
    setSearchBy("All");
    setSortBy("All");
    setSortOrder("asc");
    setPage(1);
  };

  return (
    <Layout>
      <div className="space-y-3">
        <section className="flex min-h-[calc(100vh-100px)] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow">
          {/* HEADER */}
          <header className="flex items-start justify-between border-b border-slate-200 px-4 py-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-950">
                {title}
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Manage your {pluralLabel} here.
              </p>
            </div>

            <div className="flex items-center gap-3">
              {headerActions === "full" && (
                <>
                  <ActionButton
                    label="Print"
                    icon={<Printer size={14} />}
                    onClick={handlePrintClick}
                  />

                  <ActionButton label="Export" icon={<Download size={14} />} />

                  <ActionButton label="Send" icon={<Send size={14} />} />
                </>
              )}

              <ActionButton
                label="Create"
                icon={<Plus size={14} />}
                variant="primary"
                onClick={handleCreate}
              />
            </div>
          </header>

          {/* CONTENT */}
          <div className="flex min-h-0 flex-1 flex-col p-4">
            {showFilters && (
              <div className="mb-4 flex flex-wrap items-end gap-4">
                <div className="flex flex-col gap-1">
                  <label className="label">Search</label>
                  <input
                    className="input w-48"
                    placeholder="Search..."
                    value={searchText}
                    onChange={(e) => { setSearchText(e.target.value); setPage(1); }}
                  />
                </div>
                <KotSelect
                  label="Search By"
                  value={searchBy}
                  onChange={setSearchBy}
                  options={[
                    { label: "All", value: "All" },
                    ...filterColumns.map((column) => ({
                      label: toTitleLabel(column.label),
                      value: column.label,
                    })),
                  ]}
                />

                <KotSelect
                  label="Sort By"
                  value={sortBy}
                  onChange={setSortBy}
                  options={[
                    { label: "All", value: "All" },
                    ...filterColumns.map((column) => ({
                      label: toTitleLabel(column.label),
                      value: column.label,
                    })),
                  ]}
                />

                <KotSelect
                  label="Sort Order"
                  value={sortOrder}
                  onChange={(value) => setSortOrder(value as "asc" | "desc")}
                  options={[
                    { label: "Ascending", value: "asc" },
                    { label: "Descending", value: "desc" },
                  ]}
                />

                <KotFilterActions
                  onShow={() => setPage(1)}
                  onClear={handleClear}
                />
              </div>
            )}

            <div className="flex min-h-0 flex-1 flex-col">
              <KotDataTable
                columns={columns}
                rows={paginatedRows}
                minHeightClassName={tableHeightClassName}
                emptyState={
                  emptyStateVariant === "illustration" ? (
                    <KotEmptyIllustration
                      heightClassName={emptyStateHeightClassName}
                    />
                  ) : (
                    <KotEmptyPlaceholder
                      heightClassName={emptyStateHeightClassName}
                    />
                  )
                }
                renderActions={(row) => (
                  <div className="flex justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => handleEdit(row)}
                      className="text-[#087bc1]"
                      title="Edit"
                    >
                      <Pencil size={16} />
                    </button>
                    {remove && (
                      <button
                        type="button"
                        onClick={() => setDeleteRow(row)}
                        className="text-red-400 hover:text-red-600"
                        title="Delete"
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                )}
              />

              <KotPagination
                page={page}
                totalPages={totalPages}
                onPageChange={setPage}
              />
            </div>
          </div>
        </section>
      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title={
          drawerMode === "create"
            ? `Create ${entityLabel}`
            : `Edit ${entityLabel}`
        }
        submitLabel={drawerMode === "create" ? "Create" : "Update"}
        cancelLabel="Cancel"
        onSubmit={handleSubmit}
        widthClassName={isKotDrawer ? "w-[470px]" : undefined}
        headerClassName={isKotDrawer ? "bg-[#23395f]" : undefined}
        bodyClassName={isKotDrawer ? "p-4" : undefined}
        footerClassName={isKotDrawer ? "border-t-0 bg-[#23395f]" : undefined}
        submitClassName={
          isKotDrawer ? "bg-[#087bc1] text-white font-semibold" : undefined
        }
        cancelClassName={
          isKotDrawer
            ? "border border-white/80 bg-transparent text-white font-semibold"
            : undefined
        }
      >
        <FormComponent
          key={`${drawerMode}-${selectedRow?.id ?? "new"}-${formKey}`}
          mode={drawerMode}
          initialData={selectedRow}
          setFormData={setFormData}
        />
      </RightDrawer>

      <DeleteConfirmPopup
        open={!!deleteRow}
        title={`Delete ${entityLabel}`}
        message={`Are you sure you want to delete this ${entityLabel.toLowerCase()}? This cannot be undone.`}
        onClose={() => setDeleteRow(null)}
        onConfirm={handleDelete}
      />

      <DeleteConfirmPopup
        open={errorPopup}
        title="Error"
        message={errorMessage}
        onClose={() => setErrorPopup(false)}
        onConfirm={() => setErrorPopup(false)}
      />
    </Layout>
  );
}
