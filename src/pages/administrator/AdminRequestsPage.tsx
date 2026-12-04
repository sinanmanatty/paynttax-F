import { useEffect, useState } from "react";
import hotToast from "react-hot-toast";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import { useTableFilter } from "../../components/hooks/useTableFilter";
import { adminRequestColumns } from "../../components/administrator/adminRequestColumns";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import { getAllAdmins, updateAdmin } from "../../services/adminService";
import { getAllSuperAdmins } from "../../services/superAdminService";
import { exportTableToExcel } from "../../utils/exportToExcel";
import AdminExpandedDetails from "../../components/superAdmin/AdminExpandedDetails";
import { usePrintModal } from "../../context/PrintModalContext";
import RightDrawer from "../../components/common/RightDrawer";
import CompanySubscriptionPanel from "../../components/subscription/CompanySubscriptionPanel";
import LoadErrorNotice from "../../components/common/LoadErrorNotice";
import { apiErrorMessage } from "../../utils/apiError";

export default function AdminRequestsPage() {
  const { openPrintForm } = usePrintModal();
  const [requests, setRequests] = useState<any[]>([]);
  // A failed load shows the error and Retry instead of an empty table.
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  // Generalized confirm popup — covers both Suspend and Reject (both are
  // destructive/impactful; previously only Suspend had a confirmation
  // dialog at all, Reject fired immediately with no confirmation).
  const [confirmAction, setConfirmAction] = useState<
    { type: "suspend" | "reject"; row: any } | null
  >(null);
  // In-flight guards — previously every action (Accept/Reject/Suspend/
  // Unsuspend) had no loading/disabled state, so a double-click could fire
  // duplicate requests, and success/failure were indistinguishable to the
  // user (both just left the row as-is with no toast). actionPendingId
  // tracks which row's non-suspend action is running (Accept/Reject/
  // Unsuspend); suspendConfirmLoading tracks the confirm-popup's own
  // in-flight state separately since it has its own "Yes" button.
  const [actionPendingId, setActionPendingId] = useState<number | null>(null);
  const [suspendConfirmLoading, setSuspendConfirmLoading] = useState(false);
  // Company whose subscription drawer is open (null = closed).
  const [subscriptionAdmin, setSubscriptionAdmin] = useState<any>(null);

  // Always a string, also for a 422 list or object detail.
  const extractErrorMessage = (error: unknown, fallback: string): string =>
    apiErrorMessage(error, fallback);

  // Route the row print through the shared pipeline (ReportPrintForm) instead
  // of a bare window.print() so Print Settings apply consistently.
  const handlePrintRequests = (rows: any[] = filteredData) => {
    openPrintForm("report", {
      title: "Admin Requests",
      columns: adminRequestColumns
        .filter((column: any) => column.key && column.label)
        .map((column: any) => ({
          key: column.key,
          label: column.label,
          align: "left",
          format: "text",
        })),
      rows,
    });
  };

  // LOAD REQUESTS
  const loadRequests = async () => {
    setLoading(true);
    setLoadError("");
    try {
      // Admin rows only carry super_admin_id (FK) -- the old
      // admin.created_by_super_admin string link was dropped from the DB
      // (migration 20260827b_drop_admin_created_by_super_admin). The
      // Super Admin's actual name isn't in the /admin response at all, so
      // it's resolved here from the existing /super_admin list (already
      // used by SuperAdminPage.tsx, same administrator-permitted
      // endpoint) -- no new backend field/API added for this.
      const [response, superAdminsResponse] = await Promise.all([
        getAllAdmins(),
        getAllSuperAdmins(),
      ]);

      const superAdminNameById: Record<number, string> = {};
      (superAdminsResponse.data || []).forEach((superAdmin: any) => {
        superAdminNameById[superAdmin.id] = superAdmin.full_name;
      });

      const formattedData = (response.data || []).map((admin: any) => ({
        ...admin,

        // SUPER ADMIN
        // Self-signup companies have no Super Admin; the Administrator manages them.
        superAdmin:
          admin.signup_source === "self"
            ? "Self signup"
            : superAdminNameById[admin.super_admin_id] || "-",

        // ADMIN
        company: admin.company_name,

        // EXPIRY
        duration: admin.expiry,

        // COUNTRY
        country: admin.country,

        // ACTION FUNCTION
        onAction: handleAction,

        // EXPANDABLE DETAILS
        info: [
          { label: "Company Name", value: admin.company_name },
          { label: "Admin Name", value: admin.admin_name },
          { label: "Username", value: admin.username },
          { label: "Email", value: admin.email },
          { label: "Phone", value: admin.phone },
          { label: "Country", value: admin.country },
          { label: "City", value: admin.city },
          { label: "Address", value: admin.address },
          { label: "Tax Number", value: admin.tax_number },
          { label: "Business Category", value: admin.business_category },
          {
            label: "Create Date",
            value: admin.created_at
              ? new Date(admin.created_at).toLocaleDateString()
              : "-",
          },
          { label: "Allowed Users", value: admin.allowed_users },
          { label: "Allowed Branches", value: admin.allowed_branches },
          { label: "Expiry", value: admin.expiry },
          { label: "Status", value: admin.status },
        ],
      }));

      setRequests(formattedData);
    } catch (error) {
      setLoadError(extractErrorMessage(error, "Failed to load admin requests"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
  }, []);

  // ACTIONS
  const handleAction = async (type: string, row: any) => {
    // SUSPEND and REJECT open the confirm popup — no request in flight
    // yet, so they don't need the pending guard below.
    if (type === "suspend" || type === "reject") {
      setConfirmAction({ type, row });
      return;
    }

    if (actionPendingId !== null) return; // already mid-action, ignore double-click

    const labels: Record<string, [string, string]> = {
      accept: ["Admin accepted", "Failed to accept admin"],
      unsuspend: ["Admin reactivated", "Failed to reactivate admin"],
    };
    const [successMessage, failureFallback] = labels[type] ?? ["Done", "Action failed"];

    setActionPendingId(row.id);
    try {
      // ACCEPT
      if (type === "accept") {
        await updateAdmin(row.id, {
          status: "Active",
        });
      }

      // UNSUSPEND
      if (type === "unsuspend") {
        await updateAdmin(row.id, {
          status: "Active",
        });
      }

      hotToast.success(successMessage);
      // RELOAD
      await loadRequests();
    } catch (error) {
      hotToast.error(extractErrorMessage(error, failureFallback));
    } finally {
      setActionPendingId(null);
    }
  };

  // FILTER
  const { filteredData, applyFilter } = useTableFilter(requests);

  // FILTER OPTIONS
  const filterColumns = adminRequestColumns

    .filter((col) => col.key && col.label)

    .map((col) => ({
      key: col.key as string,

      label: col.label as string,
    }));

  const handleSuspendRequest = (row: any) => {
    setConfirmAction({ type: "suspend", row });
  };

  const handleConfirmAction = async () => {
    if (!confirmAction) return;
    const { type, row } = confirmAction;
    const targetStatus = type === "suspend" ? "Suspended" : "Rejected";
    const successMessage = type === "suspend" ? "Admin suspended" : "Admin rejected";
    const failureFallback = type === "suspend" ? "Failed to suspend admin" : "Failed to reject admin";

    setSuspendConfirmLoading(true);
    try {
      await updateAdmin(row.id, { status: targetStatus });
      hotToast.success(successMessage);
      setConfirmAction(null);
      await loadRequests();
    } catch (error) {
      hotToast.error(extractErrorMessage(error, failureFallback));
    } finally {
      setSuspendConfirmLoading(false);
    }
  };

  const handleExport = () => {
    exportTableToExcel(filterColumns, filteredData, "Admin_Requests");
  };

  return (
    <Layout>
      <div className="flex min-h-[calc(100dvh-72px)] flex-col gap-3">
        {/* BREADCRUMB */}
        <div className="print:hidden">
          <Breadcrumb type="Admin_Requests" />
        </div>

        <MineWhiteBody fillHeight>
          {/* HEADER */}
          <div className="print:hidden">
            <BillingHeaderCard type="Admin_Requests" onAction={(action) => {
              if (action === "export") handleExport();
            }} />
          </div>

          {/* SEARCH */}
          <div className="print:hidden">
            <SearchAndNavigateRow
              columns={filterColumns}
              onFilter={(filters) => applyFilter(filters)}
            />
          </div>

          {/* TABLE */}
          <div className="flex min-h-0 flex-1 flex-col p-3 sm:p-4">
            {loadError ? (
              // min-h-80: keeps the table's place, so the search row does not stretch.
              <div className="min-h-80">
                <LoadErrorNotice message={loadError} onRetry={loadRequests} retrying={loading} />
              </div>
            ) : (
            <NormalTable
              cardsBelowDesktop
              columns={adminRequestColumns}
              data={filteredData.map((row) => ({
                ...row,
                actionPending: row.id === actionPendingId,
              }))}
              loading={loading}
              emptyMessage={
                requests.length === 0
                  ? "No company requests yet."
                  : "No requests match the search."
              }
              pagination
              fillHeight
              expandable
              actions={{
                print: true,
                payment: true,
              }}
              onActionClick={(type, row) => {
                if (type === "payment") {
                  setSubscriptionAdmin(row);
                }

                if (type === "suspend") {
                  handleSuspendRequest(row);
                }

                if (type === "print") {
                  handlePrintRequests([row]);
                }
              }}
              renderExpanded={(row: any) => (
                <AdminExpandedDetails
                  info={row.info || []}
                  businessCategory={row.business_category}
                  customRoles={row.custom_roles}
                />
              )}
            />
            )}
          </div>
        </MineWhiteBody>
      </div>

      {/* SUBSCRIPTION DRAWER */}
      <RightDrawer
        open={subscriptionAdmin !== null}
        onClose={() => setSubscriptionAdmin(null)}
        title="Subscription"
        showFooter={false}
        widthClassName="w-full sm:w-[520px]"
      >
        {subscriptionAdmin && (
          <CompanySubscriptionPanel
            key={subscriptionAdmin.id}
            adminId={subscriptionAdmin.id}
            companyName={subscriptionAdmin.company_name}
            onChanged={loadRequests}
          />
        )}
      </RightDrawer>

      <DeleteConfirmPopup
        open={confirmAction !== null}
        title={confirmAction?.type === "reject" ? "Reject Admin" : "Suspend Admin"}
        message={
          confirmAction?.type === "reject"
            ? "Are you sure you want to reject this admin request?"
            : "Are you sure you want to suspend this admin?"
        }
        onClose={() => setConfirmAction(null)}
        onConfirm={handleConfirmAction}
        confirmLoading={suspendConfirmLoading}
      />
    </Layout>
  );
}
