import { useEffect, useState } from "react";
import { useAuthStore } from "../../store/authStore";
import RightDrawer from "../common/RightDrawer";

import { getEmployees } from "../../services/creations/employeeService";
import { getStockLocations } from "../../services/creations/stockLocationService";
import Select from "../common/Select";

type Option = { id: number; name: string };

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  date: string;
  onDateChange: (date: string) => void;
  formState: Record<string, any>;
  onFormChange: (key: string, value: any) => void;
  variant?: "sale" | "sales_return" | "quotation" | "proforma_invoice" | "sales_order" | "delivery_note" | "purchase_return" | "purchase" | "purchase_order" | "stock_adjustment_create" | "service_invoice";
  disableEmployeeBranch?: boolean;
};

// Service Invoice API accepts 0-3650 days; the input never holds a value outside it.
const MAX_CREDIT_PERIOD_DAYS = 3650;
const clampCreditPeriod = (raw: string): string => {
  if (raw === "") return "";
  const days = Math.trunc(Number(raw));
  if (!Number.isFinite(days)) return "";
  return String(Math.min(MAX_CREDIT_PERIOD_DAYS, Math.max(0, days)));
};

const inputClass =
  "h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm outline-none placeholder:text-gray-400 focus:border-[#0146AD]";

function DrawerField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

export default function MoreSalesInfoDrawer({
  open,
  onClose,
  title,
  date,
  onDateChange,
  formState,
  onFormChange,
  variant = "sale",
  disableEmployeeBranch = false,
}: Props) {
  const [employees, setEmployees] = useState<Option[]>([]);
  const [stockLocations, setStockLocations] = useState<Option[]>([]);
  const currentUserId = useAuthStore((s) => s.userId);

  const isService = variant === "service_invoice";

  useEffect(() => {
    if (!open) return;

    getEmployees()
      .then((response) => {
        const rows = response?.data?.data ?? response?.data ?? [];
        setEmployees(
          rows.map((e: any) => ({
            id: e.id,
            name: e.name ?? e.employee_name ?? `Employee #${e.id}`,
          })),
        );
      })
      .catch(() => setEmployees([]));

    // A Service Invoice has no stock location (no stock moves).
    if (isService) return;

    getStockLocations()
      .then((response) => {
        const rows = response?.data?.data ?? response?.data ?? [];
        setStockLocations(
          rows.map((location: any) => ({
            id: location.id,
            name: location.name ?? location.stock_location_name ?? `Stock Location #${location.id}`,
          })),
        );
      })
      .catch(() => setStockLocations([]));
  }, [open, isService]);

  const isSalesReturn   = variant === "sales_return";
  const isQuotation     = variant === "quotation";
  const isProforma      = variant === "proforma_invoice";
  const isSalesOrder    = variant === "sales_order";
  const isDeliveryNote  = variant === "delivery_note";
  const isPurchaseReturn = variant === "purchase_return";
  const isPurchase      = variant === "purchase";
  const isPurchaseOrder = variant === "purchase_order";
  const isStockAdjustment = variant === "stock_adjustment_create";

  const defaultSeries = isService
    ? "BL-SERVICE"
    : isSalesReturn
    ? "BL SALE RETURN"
    : isQuotation
      ? "QT-Series"
      : isProforma
        ? "PRO-Series"
        : isSalesOrder
          ? "SO-Series"
          : isDeliveryNote
            ? "DN-Series"
            : isPurchaseReturn
              ? "PR-Series"
              : isPurchaseOrder
                ? "PO-Series"
                : isPurchase
                ? "PUR-Series"
                : isStockAdjustment
                  ? "STK-ADJ-Series"
                  : "BL-SALE";

  const dueDate = (() => {
    const value = new Date(`${date}T00:00:00`);
    const days = Number(formState.credit_period || 0);
    if (Number.isNaN(value.getTime())) return "";
    value.setDate(value.getDate() + (Number.isFinite(days) ? days : 0));
    return value.toLocaleDateString("en-GB");
  })();

  const handleStockLocationChange = (locationId: string) => {
    const location = stockLocations.find((item) => String(item.id) === locationId);
    onFormChange("stock_location_id", locationId);
    onFormChange("stock_location_name", location?.name || "");
  };

  return (
    <RightDrawer
      open={open}
      onClose={onClose}
      title={title}
      showFooter={true}
      submitLabel="DONE"
      onSubmit={onClose}
      cancelLabel="CANCEL"
    >
      <div className="space-y-3 text-sm">
        <DrawerField label="Date">
          <input type="date" value={date} onChange={(e) => onDateChange(e.target.value)} className={inputClass} />
        </DrawerField>

        <DrawerField label="Series">
          {defaultSeries === "BL-SALE" || isService ? (
            // Sales / Service Invoice series is assigned by the backend
            // numbering service when the invoice is posted -- display only.
            <input value={formState.series || defaultSeries} readOnly disabled className={inputClass} />
          ) : (
            <Select value={formState.series || defaultSeries} onChange={(e) => onFormChange("series", e.target.value)} className={inputClass}>
              <option value={defaultSeries}>{defaultSeries}</option>
            </Select>
          )}
        </DrawerField>

        {(isQuotation || isProforma) && (
          <DrawerField label="Stock Location">
            <Select value={formState.stock_location_id || ""} onChange={(e) => handleStockLocationChange(e.target.value)} className={inputClass}>
              <option value="">IN Store</option>
              {stockLocations.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}
            </Select>
          </DrawerField>
        )}

        <DrawerField label="User ID">
          <input readOnly value={currentUserId ?? ""} className="h-9 w-full rounded-md border border-slate-300 bg-gray-50 px-3 text-sm text-gray-400 cursor-not-allowed outline-none" />
        </DrawerField>

        <DrawerField label="Employee">
          <Select
            value={formState.employee_id || ""}
            onChange={(e) => { const emp = employees.find((x) => String(x.id) === e.target.value); onFormChange("employee_id", e.target.value); onFormChange("employee_name", emp?.name || "Default"); }}
            disabled={disableEmployeeBranch}
            className={`${inputClass} ${disableEmployeeBranch ? "cursor-not-allowed opacity-60" : ""}`}
          >
            <option value="">Default</option>
            {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </Select>
        </DrawerField>

        {(isService || (!isSalesReturn && !isQuotation && !isProforma && !isSalesOrder && !isDeliveryNote && !isPurchaseReturn && !isPurchase && !isPurchaseOrder && !isStockAdjustment)) && (
          <DrawerField label="Credit Period (Days)">
            <div className="grid grid-cols-[1fr_100px] items-center gap-3">
              <input
                type="number"
                min="0"
                max={isService ? MAX_CREDIT_PERIOD_DAYS : undefined}
                value={formState.credit_period || ""}
                onChange={(e) => onFormChange("credit_period", isService ? clampCreditPeriod(e.target.value) : e.target.value)}
                placeholder="Credit Period (Days)"
                className={inputClass}
              />
              <span className="font-semibold text-[#24395d]">{dueDate}</span>
            </div>
          </DrawerField>
        )}

        {isService && (
          // A Service Invoice moves no stock: shown for parity with Sales, never editable.
          <DrawerField label="Stock Location">
            <input value="IN Store" readOnly disabled className={inputClass} />
          </DrawerField>
        )}

        {!isService && !isQuotation && !isProforma && (
          <DrawerField label="Stock Location">
            <Select
              value={formState.stock_location_id || ""}
              onChange={(e) => handleStockLocationChange(e.target.value)}
              disabled={disableEmployeeBranch}
              className={`${inputClass} ${disableEmployeeBranch ? "cursor-not-allowed opacity-60" : ""}`}
            >
              <option value="">IN Store</option>
              {stockLocations.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}
            </Select>
          </DrawerField>
        )}

        {!isService && !isQuotation && !isProforma && !isSalesOrder && !isDeliveryNote && !isPurchaseReturn && !isPurchase && !isPurchaseOrder && !isStockAdjustment && (
          <DrawerField label={isSalesReturn ? "Sale Return Ledger" : "Sales Ledger"}>
            <Select value={formState.sales_ledger || (isSalesReturn ? "SALE RETURN" : "SALE")} onChange={(e) => onFormChange("sales_ledger", e.target.value)} className={inputClass}>
              <option value={isSalesReturn ? "SALE RETURN" : "SALE"}>
                {isSalesReturn ? "SALE RETURN" : "SALE"}
              </option>
            </Select>
          </DrawerField>
        )}

        {(isPurchaseReturn || isPurchase || isPurchaseOrder) && (
          <DrawerField label="Purchase Ledger">
            <Select value={formState.purchase_ledger || "PURCHASE RETURN"} onChange={(e) => onFormChange("purchase_ledger", e.target.value)} className={inputClass}>
              <option value="PURCHASE RETURN">PURCHASE RETURN</option>
            </Select>
          </DrawerField>
        )}

        {isService && (
          <DrawerField label="Pricelist">
            <input value="Default" readOnly disabled className={inputClass} />
          </DrawerField>
        )}

        {!isService && !isSalesReturn && !isPurchaseReturn && !isPurchase && !isPurchaseOrder && !isStockAdjustment && (
          <DrawerField label="Pricelist">
            <Select value={formState.pricelist || "Default"} onChange={(e) => onFormChange("pricelist", e.target.value)} className={inputClass}>
              <option value="Default">Default</option>
            </Select>
          </DrawerField>
        )}
      </div>
    </RightDrawer>
  );
}
