import { useCallback, useEffect, useRef, useState } from "react";
import { useAuthStore } from "../../store/authStore";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";

import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import {
  serviceReportColumns,
  type ServiceReportRow,
} from "../../components/columns/serviceReportColumns";
import {
  getAllServiceInvoices,
  getServiceInvoiceById,
  type ServiceInvoiceOut,
} from "../../services/billing/serviceInvoiceService";
import { buildSavedServiceInvoicePrintSnapshot } from "../../utils/savedServiceInvoicePrint";
import { usePrintableBanks } from "../../utils/printBankDetails";
import { apiErrorMessage } from "../../utils/apiError";
import { buildServiceReportRows } from "./serviceReportRows";

// SI-0 hid the old browser-stored invoices (one key shared by every tenant on
// the browser, no tenant id on the rows). SI-2 reads ONLY the tenant- and
// branch-scoped server list (GET /service-invoice). The legacy browser data
// is left untouched for possible recovery and is never read here.

const localDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

type Filters = { fromDate?: string; toDate?: string } | null | undefined;

export default function ServiceReportPage() {
  const navigate = useNavigate();
  // LAUNDRY companies bill garments only through Laundry orders (spec F18): no manual Service Invoice.
  const isLaundry = useAuthStore((state) => state.businessCategory) === "LAUNDRY";
  const banks = usePrintableBanks();
  const today = localDate(new Date());
  const [initialFilters] = useState(() => ({ fromDate: today, toDate: today }));
  const [data, setData] = useState<ServiceReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // Only the latest request may write state (a slow older filter must not
  // overwrite a newer one).
  const requestId = useRef(0);

  const loadServiceReport = useCallback((filters?: Filters) => {
    const id = ++requestId.current;
    setLoading(true);
    setErrorMessage(null);
    getAllServiceInvoices({
      from_date: filters?.fromDate || undefined,
      to_date: filters?.toDate || undefined,
    })
      .then((invoices) => {
        if (id === requestId.current) setData(buildServiceReportRows(invoices));
      })
      .catch((error) => {
        if (id !== requestId.current) return;
        setData([]);
        setErrorMessage(apiErrorMessage(error, "Failed to load the Service Report"));
      })
      .finally(() => {
        if (id === requestId.current) setLoading(false);
      });
  }, []);

  useEffect(() => {
    let ignore = false;
    const id = ++requestId.current;
    getAllServiceInvoices({
      from_date: initialFilters?.fromDate || undefined,
      to_date: initialFilters?.toDate || undefined,
    })
      .then((invoices) => {
        if (!ignore && id === requestId.current) {
          setData(buildServiceReportRows(invoices));
          setLoading(false);
        }
      })
      .catch((error) => {
        if (!ignore && id === requestId.current) {
          setData([]);
          setErrorMessage(apiErrorMessage(error, "Failed to load the Service Report"));
          setLoading(false);
        }
      });
    return () => {
      ignore = true;
    };
  }, [initialFilters]);

  // Reprint from the persisted invoice (re-read from the server), never from
  // the table row's formatted strings.
  const buildPrintData = async (row: ServiceReportRow) => {
    try {
      const res = await getServiceInvoiceById(row.id);
      return await buildSavedServiceInvoicePrintSnapshot(res.data?.data as ServiceInvoiceOut, banks);
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not load the saved invoice for printing"));
      throw error;
    }
  };

  const config: ReportPageConfig = {
    breadcrumbType: "service_report",
    title: "Service Report",
    subtitle: "Saved service invoices",
    subtitleSingle: "Selected service invoice",
    columns: serviceReportColumns,
    data,
    loading,
    loadingMessage: "Loading service invoices...",
    errorMessage,
    emptyMessage: "No service invoices found for the selected dates.",
    dateKey: "invoiceDate",
    dateColumnKey: "invoiceDate",
    amountKeys: ["taxableValue", "taxAmount", "netAmount"],
    totalKeys: ["taxableValue", "taxAmount", "netAmount"],
    initialFilters,
    serverDateFilter: true,
    onFilterChange: loadServiceReport,
    createRoute: isLaundry ? undefined : "/billing/service",
    expandable: true,
    actions: { print: true },
    buildPrintData,
    onActionClick: (type) => {
      if (type === "create" && !isLaundry) navigate("/billing/service");
    },
  };

  return <ReportListPage config={config} />;
}
