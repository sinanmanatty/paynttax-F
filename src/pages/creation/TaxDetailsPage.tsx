import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import RightDrawer from "../../components/common/RightDrawer";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import ActionButton from "../../components/common/ActionButton";

import { useAuthStore } from "../../store/authStore";
import type { Tax, TaxComponent } from "../../types/creationTable";
import TaxComponentForm from "../../components/creation/TaxComponentForm";
import { taxComponentColumns } from "../../components/creation/taxComponentColumns";
import { useTableFilter } from "../../components/hooks/useTableFilter";
import { getResponseList } from "../../utils/apiResponse";
import { apiErrorMessage } from "../../utils/apiError";

import { getTaxById } from "../../services/creations/taxService";
import {
  getComponentsByTax,
  createTaxComponent,
  updateTaxComponent,
  deleteTaxComponent,
} from "../../services/creations/taxComponentService";
import { getAllLedgers } from "../../services/creations/ledgerService";

export default function TaxDetailsPage() {
  const navigate = useNavigate();
  const { taxId } = useParams();

  const [tax, setTax] = useState<Tax | null>(null);
  const [components, setComponents] = useState<TaxComponent[]>([]);
  const [loading, setLoading] = useState(true);
  const [ledgerNames, setLedgerNames] = useState<Record<number, string>>({});

  const [formData, setFormData] = useState<any>(null);
  const [openDrawer, setOpenDrawer] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [selectedComponent, setSelectedComponent] = useState<TaxComponent | null>(null);
  const [formKey, setFormKey] = useState(0);

  const [deletePopup, setDeletePopup] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<TaxComponent | null>(null);

  const [errorPopup, setErrorPopup] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const role = useAuthStore((state) => state.role);
  const isAdmin = role === "admin";
  const columns = taxComponentColumns(isAdmin);

  const { filteredData, applyFilter } = useTableFilter(components);

  const filterColumns = columns
    .filter((col) => col.key && col.label)
    .map((col) => ({ key: col.key as string, label: col.label as string }));

  const loadTax = async () => {
    if (!taxId) return;
    try {
      const res = await getTaxById(Number(taxId));
      setTax(res?.data?.data ?? null);
    } catch {
      setTax(null);
    }
  };

  const loadComponents = async () => {
    if (!taxId) return;
    try {
      const res = await getComponentsByTax(Number(taxId));
      setComponents(getResponseList<TaxComponent>(res));
    } catch (err: any) {
      setComponents([]);
      setErrorMessage(err?.response?.data?.detail || err?.message || "Unable to load tax components");
      setErrorPopup(true);
    }
  };

  useEffect(() => {
    setLoading(true);
    Promise.all([loadTax(), loadComponents()]).finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taxId]);

  // Single Tax's Ledger Mapping (Purchase/Input/Sales/Output) is stored as
  // ledger ids only — fetched once here to display names on the read-only
  // panel below instead of raw ids.
  useEffect(() => {
    getAllLedgers()
      .then((res) => {
        const list = getResponseList<any>(res);
        const map: Record<number, string> = {};
        list.forEach((l) => {
          map[l.id] = l.ledger_name;
        });
        setLedgerNames(map);
      })
      .catch(() => setLedgerNames({}));
  }, []);

  const handleCreate = () => {
    setDrawerMode("create");
    setSelectedComponent(null);
    setFormData(null);
    setFormKey((key) => key + 1);
    setOpenDrawer(true);
  };

  const handleEdit = (component: TaxComponent) => {
    setDrawerMode("edit");
    setFormData(null);
    setFormKey((key) => key + 1);
    setSelectedComponent(component);
    setOpenDrawer(true);
  };

  const handleSubmit = async () => {
    try {
      if (drawerMode === "create") {
        await createTaxComponent(formData);
      } else if (selectedComponent) {
        await updateTaxComponent(selectedComponent.id, formData);
      }
      await loadComponents();
      setFormData(null);
      setSelectedComponent(null);
      setOpenDrawer(false);
    } catch (error: any) {
      setErrorMessage(apiErrorMessage(error, "Something went wrong"));
      setErrorPopup(true);
    }
  };

  const handleStatusChange = async (status: string) => {
    if (!selectedComponent) return;
    try {
      await updateTaxComponent(selectedComponent.id, { status });
      await loadComponents();
      setOpenDrawer(false);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.detail || "Something went wrong");
      setErrorPopup(true);
    }
  };

  const handleDeleteClick = (component: TaxComponent) => {
    setPendingDelete(component);
    setDeletePopup(true);
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    try {
      await deleteTaxComponent(pendingDelete.id);
      await loadComponents();
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.detail || "Something went wrong");
      setErrorPopup(true);
    } finally {
      setDeletePopup(false);
      setPendingDelete(null);
    }
  };

  // Split Tax is derived from whether this Tax has any (non-deleted) Tax
  // Components — not a stored column — same signal TaxForm's edit mode
  // uses, so the two pages never disagree about what a given Tax "is".
  const isSplit = components.length > 0;

  // For a Split Tax the top-level Tax.purchase_rate/sales_rate are 0 (the
  // Create Tax form no longer collects them — see Part 3), so the
  // meaningful headline rate is the sum of the active components' own
  // per-side rates instead.
  const activeComponents = components.filter((c) => c.status === "Active");
  const displayPurchaseRate = isSplit
    ? activeComponents.reduce((sum, c) => sum + Number(c.purchase_rate ?? c.rate ?? 0), 0)
    : tax?.purchase_rate ?? 0;
  const displaySalesRate = isSplit
    ? activeComponents.reduce((sum, c) => sum + Number(c.sales_rate ?? c.rate ?? 0), 0)
    : tax?.sales_rate ?? 0;

  const ledgerMappingRows = tax
    ? [
        { label: "Purchase Ledger", id: tax.purchase_ledger_id },
        { label: "Input Tax Ledger", id: tax.input_tax_ledger_id },
        { label: "Sales Ledger", id: tax.sales_ledger_id },
        { label: "Output Tax Ledger", id: tax.output_tax_ledger_id },
        { label: "Reverse Charge Payable Ledger", id: tax.rcm_payable_ledger_id },
      ]
    : [];

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb
          type="tax_component"
          label={tax ? `${tax.tax_name} — Tax Components` : "Tax Details"}
          parent={{ label: "Tax", path: "/creation/tax" }}
        />
        <ModuleTabs type="creation" />

        <MineWhiteBody>
          <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => navigate("/creation/tax")}
                className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50"
                title="Back"
              >
                <ArrowLeft size={18} />
              </button>
              <div>
                <h1 className="text-lg font-bold text-[#0f2440]">
                  {loading ? "Loading..." : tax?.tax_name || "Tax Not Found"}
                </h1>
                <p className="text-sm text-slate-500">
                  {tax?.tax_model_name ? `${tax.tax_model_name} · ` : ""}
                  Manage Tax Components (CGST, SGST, IGST, VAT, ...) for this Tax.
                </p>
              </div>
            </div>

            {tax && (
              <div className="flex items-center gap-3">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    isSplit ? "bg-indigo-100 text-indigo-700" : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {isSplit ? "Split Tax" : "Single Tax"}
                </span>
                <ActionButton label="Create" icon={null} onClick={handleCreate} variant="primary" />
              </div>
            )}
          </div>

          {tax && (
            <div className="grid grid-cols-2 gap-x-6 gap-y-2 border-b border-gray-200 px-5 py-4 text-sm sm:grid-cols-3">
              <div>
                <span className="text-xs text-slate-400">Tax Model</span>
                <p className="font-medium text-[#0f2440]">{tax.tax_model_name || "—"}</p>
              </div>
              <div>
                <span className="text-xs text-slate-400">Tax Code</span>
                <p className="font-medium text-[#0f2440]">{tax.tax_code || "—"}</p>
              </div>
              <div>
                <span className="text-xs text-slate-400">Tax Rate</span>
                <p className="font-medium text-[#0f2440]">
                  {displayPurchaseRate === displaySalesRate
                    ? `${displaySalesRate}%`
                    : `Purchase ${displayPurchaseRate}% · Sales ${displaySalesRate}%`}
                </p>
              </div>
              <div>
                <span className="text-xs text-slate-400">Country</span>
                <p className="font-medium text-[#0f2440]">{tax.country || "—"}</p>
              </div>
              <div>
                <span className="text-xs text-slate-400">State</span>
                <p className="font-medium text-[#0f2440]">{tax.state || "—"}</p>
              </div>
              <div>
                <span className="text-xs text-slate-400">Mode</span>
                <p className="font-medium text-[#0f2440]">
                  {tax.is_inclusive ? "Inclusive" : "Exclusive"}
                </p>
              </div>
            </div>
          )}

          {tax && !isSplit && (
            <div className="border-b border-gray-200 px-5 py-4">
              <p className="text-sm font-medium text-[#0f2440]">Single Tax · No Components</p>
              <p className="mb-3 text-xs text-slate-500">
                This tax posts directly using its Ledger Mapping below — no Tax
                Components are configured for it.
              </p>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {ledgerMappingRows.map((row) => (
                  <div key={row.label}>
                    <span className="text-xs text-slate-400">{row.label}</span>
                    <p className="text-sm font-medium text-[#0f2440]">
                      {row.id ? ledgerNames[row.id] || `#${row.id}` : "Not mapped"}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tax && isSplit && (
            <>
              <SearchAndNavigateRow columns={filterColumns} onFilter={applyFilter} />

              <div className="p-4">
                <NormalTable<TaxComponent>
                  columns={columns}
                  data={filteredData}
                  pagination
                  actions={{ edit: true, delete: true }}
                  onActionClick={(type, row) => {
                    if (type === "edit") handleEdit(row);
                    if (type === "delete") handleDeleteClick(row);
                  }}
                />
              </div>
            </>
          )}
        </MineWhiteBody>
      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title={drawerMode === "create" ? "Create Tax Component" : "Edit Tax Component"}
        submitLabel={drawerMode === "create" ? "CREATE" : "UPDATE"}
        onSubmit={handleSubmit}
      >
        <TaxComponentForm
          key={`${drawerMode}-${selectedComponent?.id ?? "new"}-${formKey}`}
          mode={drawerMode}
          initialData={selectedComponent}
          tax={tax}
          setFormData={setFormData}
          onStatusChange={handleStatusChange}
        />
      </RightDrawer>

      <DeleteConfirmPopup
        open={deletePopup}
        title="Delete Tax Component"
        message={`Are you sure you want to delete "${pendingDelete?.component_name}"?`}
        onClose={() => setDeletePopup(false)}
        onConfirm={handleConfirmDelete}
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
