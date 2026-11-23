import { useEffect, useState } from "react";
import Layout from "../../components/layout/Layout";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import { taxSummaryReportColumns } from "../../components/columns/taxSummaryReportColumns";
import { getTaxSummaryReport } from "../../services/reports/reportsService";
import { getAllTaxModels } from "../../services/creations/taxModelService";
import { getAllTaxes } from "../../services/creations/taxService";
import { getAllTaxComponents } from "../../services/creations/taxComponentService";
import { getResponseList } from "../../utils/apiResponse";
import Select from "../../components/common/Select";

export default function TaxSummaryReportPage() {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [taxModels, setTaxModels] = useState<any[]>([]);
  const [taxes, setTaxes] = useState<any[]>([]);
  const [components, setComponents] = useState<any[]>([]);

  const [taxModelId, setTaxModelId] = useState("");
  const [taxId, setTaxId] = useState("");
  const [componentId, setComponentId] = useState("");
  const [country, setCountry] = useState("");
  const [dateFilter, setDateFilter] = useState<{ fromDate?: string; toDate?: string } | null>(null);

  useEffect(() => {
    getAllTaxModels().then((res) => setTaxModels(getResponseList<any>(res))).catch(() => setTaxModels([]));
    getAllTaxes().then((res) => setTaxes(getResponseList<any>(res))).catch(() => setTaxes([]));
    getAllTaxComponents().then((res) => setComponents(getResponseList<any>(res))).catch(() => setComponents([]));
  }, []);

  const loadReport = (filters?: { fromDate?: string; toDate?: string } | null) => {
    setLoading(true);
    getTaxSummaryReport({
      from_date: filters?.fromDate || undefined,
      to_date: filters?.toDate || undefined,
      tax_model_id: taxModelId ? Number(taxModelId) : undefined,
      tax_id: taxId ? Number(taxId) : undefined,
      component_id: componentId ? Number(componentId) : undefined,
      country: country || undefined,
    })
      .then((rows) => setData(rows || []))
      .catch(() => setData([]))
      .finally(() => setLoading(false));
  };

  // Reload whenever a dropdown filter changes, reusing the last date range.
  useEffect(() => {
    loadReport(dateFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taxModelId, taxId, componentId, country]);

  const countryOptions = Array.from(
    new Set(taxes.map((t) => t.country).filter(Boolean)),
  ) as string[];

  const taxesForModel = taxModelId
    ? taxes.filter((t) => String(t.tax_model_id) === taxModelId)
    : taxes;
  const componentsForTax = taxId
    ? components.filter((c) => String(c.tax_id) === taxId)
    : components;

  if (loading && data.length === 0) return <Layout>Loading tax summary report...</Layout>;

  const filtersSlot = (
    <div className="mb-3 flex flex-wrap items-center gap-3 border-b border-gray-200 px-4 py-3 text-sm">
      <FilterSelect
        label="Tax Model"
        value={taxModelId}
        onChange={(v) => {
          setTaxModelId(v);
          setTaxId("");
          setComponentId("");
        }}
        options={taxModels.map((tm) => ({ value: String(tm.id), label: tm.name }))}
      />
      <FilterSelect
        label="Tax"
        value={taxId}
        onChange={(v) => {
          setTaxId(v);
          setComponentId("");
        }}
        options={taxesForModel.map((t) => ({ value: String(t.id), label: t.tax_name }))}
      />
      <FilterSelect
        label="Component"
        value={componentId}
        onChange={setComponentId}
        options={componentsForTax.map((c) => ({ value: String(c.id), label: c.component_name }))}
      />
      <FilterSelect
        label="Country"
        value={country}
        onChange={setCountry}
        options={countryOptions.map((c) => ({ value: c, label: c }))}
      />
    </div>
  );

  const config: ReportPageConfig = {
    breadcrumbType: "tax_summary_report",
    title: "Tax Summary Report",
    subtitle: "Purchase tax vs sales tax, by tax model / tax / component / country",
    subtitleSingle: "Selected tax summary entry",
    columns: taxSummaryReportColumns,
    data,
    // purchaseAmount/salesAmount are taxable BASE — each component row (CGST,
    // SGST, ...) of the same tax carries the full base by design (so a
    // per-row "taxable base" figure is always correct to read on its own),
    // but that means summing the column across rows in the footer Total
    // would double-count the same transaction's base once per component.
    // purchaseTax/salesTax/netTax are the actual tax AMOUNTS, which genuinely
    // are additive across components (CGST tax + SGST tax = total tax), so
    // those stay in totalKeys.
    amountKeys: ["purchaseAmount", "purchaseTax", "rcmTax", "salesAmount", "salesTax", "netTax"],
    totalKeys: ["purchaseTax", "rcmTax", "salesTax", "netTax"],
    actions: { print: true },
    serverDateFilter: true,
    filtersSlot,
    onFilterChange: (filters) => {
      setDateFilter(filters ?? null);
      loadReport(filters);
    },
  };

  return <ReportListPage config={config} />;
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <label className="flex items-center gap-2 text-xs text-gray-600">
      {label}
      <Select
        className="rounded border border-gray-300 px-2 py-1 text-xs"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">All</option>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </Select>
    </label>
  );
}
