import { useCallback, useEffect, useRef, useState } from "react";
import { useAuthStore } from "../../store/authStore";
// @ts-expect-error Branch scope store is JavaScript, matching existing frontend runtime.
import { useBranchScopeStore } from "../../store/branchScopeStore.js";
import RightDrawer from "../common/RightDrawer";
import toast from "react-hot-toast";

import { getEmployeeById, getEmployeeSelection, saveEmployeeSelection } from "../../services/creations/employeeService";
import { getStockLocations, getStockLocationPreference, updateStockLocationPreference } from "../../services/creations/stockLocationService";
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
  const [employeeLoading, setEmployeeLoading] = useState(true);
  const [stockLocations, setStockLocations] = useState<Option[]>([]);
  const [savingLocation, setSavingLocation] = useState(false);
  const currentUserId = useAuthStore((s) => s.userId);
  const branchScope = useBranchScopeStore((state: { scope: number | string | null }) => state.scope);
  const onFormChangeRef = useRef(onFormChange);
  const formLocationRef = useRef(formState.stock_location_id);
  const formEmployeeRef = useRef(formState.employee_id);
  const lastFormEmployeeRef = useRef(formState.employee_id);
  const employeeRequestRef = useRef(0);
  const lastScopeRef = useRef<string | null>(null);
  const lastOpenRef = useRef(false);
  const lastFormLocationRef = useRef(formState.stock_location_id);
  const preferredLocationRef = useRef<Option | null>(null);
  const preferenceRequestRef = useRef(0);
  onFormChangeRef.current = onFormChange;
  formLocationRef.current = formState.stock_location_id;
  formEmployeeRef.current = formState.employee_id;

  const isService = variant === "service_invoice";

  const refreshEmployeeSelection = useCallback(() => {
    const request = ++employeeRequestRef.current;
    setEmployeeLoading(true);
    return getEmployeeSelection().then((response) => {
      if (request !== employeeRequestRef.current) return;
      const data = response?.data?.data ?? response?.data;
      const rows: Option[] = data?.employees ?? [];
      setEmployees(rows);
      const selected = Number(data?.employee_id);
      const preferred = rows.find((row) => row.id === selected);
      // A loaded document owns its employee attribution. Seed only an empty form.
      if (!formEmployeeRef.current && preferred) {
        formEmployeeRef.current = String(preferred.id);
        onFormChangeRef.current("employee_id", String(preferred.id));
        onFormChangeRef.current("employee_name", preferred.name);
      }
    }).catch(() => {
      if (request === employeeRequestRef.current) {
        setEmployees([]);
        toast.error("Unable to load assigned employees.");
      }
    }).finally(() => {
      if (request === employeeRequestRef.current) setEmployeeLoading(false);
    });
  }, []);

  useEffect(() => { void refreshEmployeeSelection(); }, [currentUserId, refreshEmployeeSelection]);
  useEffect(() => {
    const previous = lastFormEmployeeRef.current;
    lastFormEmployeeRef.current = formState.employee_id;
    if (previous && !formState.employee_id) void refreshEmployeeSelection();
  }, [formState.employee_id, refreshEmployeeSelection]);
  useEffect(() => {
    const id = Number(formState.employee_id);
    if (!Number.isInteger(id) || id <= 0) return;
    const known = employees.find((row) => row.id === id);
    if (known) {
      if (formState.employee_name !== known.name) onFormChangeRef.current("employee_name", known.name);
      return;
    }
    let cancelled = false;
    void getEmployeeById(id).then((response) => {
      if (cancelled || Number(formEmployeeRef.current) !== id) return;
      const employee = response?.data?.data ?? response?.data;
      onFormChangeRef.current("employee_name", employee?.name || `Employee #${id}`);
    }).catch(() => {
      if (!cancelled && Number(formEmployeeRef.current) === id)
        onFormChangeRef.current("employee_name", `Employee #${id}`);
    });
    return () => { cancelled = true; };
  }, [formState.employee_id, employees]);

  const refreshPreference = useCallback((force = false) => {
    const request = ++preferenceRequestRef.current;
    return getStockLocationPreference().then((response) => {
      if (request !== preferenceRequestRef.current) return;
      const data = response?.data?.data ?? response?.data;
      const id = Number(data?.stock_location_id);
      const previous = preferredLocationRef.current;
      if (!Number.isInteger(id) || id <= 0) {
        preferredLocationRef.current = null;
        if (previous && Number(formLocationRef.current) === previous.id) {
          onFormChangeRef.current("stock_location_id", "");
          onFormChangeRef.current("stock_location_name", "");
        }
        return;
      }
      const location = { id, name: String(data?.stock_location_name || "") };
      preferredLocationRef.current = location;
      // Preserve a loaded document's explicit location. Replace only a prior
      // preference or an empty new form when backend scope/default changes.
      if (force || !formLocationRef.current || Number(formLocationRef.current) === previous?.id) {
        formLocationRef.current = id;
        onFormChangeRef.current("stock_location_id", String(id));
        onFormChangeRef.current("stock_location_name", location.name);
      }
    }).catch(() => {
      if (request !== preferenceRequestRef.current) return;
      const previous = preferredLocationRef.current;
      preferredLocationRef.current = null;
      if (previous && Number(formLocationRef.current) === previous.id) {
        onFormChangeRef.current("stock_location_id", "");
        onFormChangeRef.current("stock_location_name", "");
      }
    });
  }, []);

  // The drawer remains mounted while closed; load preference at page mount.
  // Refresh when scope changes or More Info opens, so stale IDs fall back.
  useEffect(() => {
    if (isService) return;
    const scopeKey = `${currentUserId}:${branchScope}`;
    const scopeChanged = lastScopeRef.current !== null && lastScopeRef.current !== scopeKey;
    const firstLoad = lastScopeRef.current === null;
    const newlyOpened = open && !lastOpenRef.current;
    lastScopeRef.current = scopeKey;
    lastOpenRef.current = open;
    if (firstLoad || scopeChanged || newlyOpened) void refreshPreference(scopeChanged);
  }, [currentUserId, branchScope, isService, open, refreshPreference]);

  useEffect(() => {
    const previous = lastFormLocationRef.current;
    lastFormLocationRef.current = formState.stock_location_id;
    if (!isService && previous && !formState.stock_location_id) void refreshPreference();
  }, [formState.stock_location_id, isService, refreshPreference]);

  useEffect(() => {
    if (isService) return;
    getStockLocations()
      .then((response) => {
        const rows = response?.data?.data ?? response?.data ?? [];
        const mapped: Option[] = rows.map((location: any) => ({
          id: location.id,
          name: location.name ?? location.stock_location_name ?? `Stock Location #${location.id}`,
        }));
        setStockLocations(mapped);
        if (formLocationRef.current) {
          const matched = mapped.find((loc) => String(loc.id) === String(formLocationRef.current));
          if (matched && !formState.stock_location_name) {
            onFormChangeRef.current("stock_location_name", matched.name);
          }
        }
      })
      .catch(() => setStockLocations([]));
  }, [isService, open]);

  useEffect(() => {
    if (!open) return;

    void refreshEmployeeSelection();
  }, [open, refreshEmployeeSelection]);

  const isSalesReturn   = variant === "sales_return";
  const isQuotation     = variant === "quotation";
  const isProforma      = variant === "proforma_invoice";
  const isSalesOrder    = variant === "sales_order";
  const isDeliveryNote  = variant === "delivery_note";
  const isPurchaseReturn = variant === "purchase_return";
  const isPurchase      = variant === "purchase";
  const isPurchaseOrder = variant === "purchase_order";
  const isStockAdjustment = variant === "stock_adjustment_create";

  const dueDate = (() => {
    const value = new Date(`${date}T00:00:00`);
    const days = Number(formState.credit_period || 0);
    if (Number.isNaN(value.getTime())) return "";
    value.setDate(value.getDate() + (Number.isFinite(days) ? days : 0));
    return value.toLocaleDateString("en-GB");
  })();

  const handleStockLocationChange = async (locationId: string) => {
    const location = stockLocations.find((item) => String(item.id) === locationId);
    if (!location) return;
    setSavingLocation(true);
    try {
      const response = await updateStockLocationPreference(location.id);
      const data = response?.data?.data ?? response?.data;
      const returnedId = Number(data?.stock_location_id);
      if (returnedId !== location.id) throw new Error("Stock location preference response was invalid.");
      const preferred = { id: returnedId,
        name: String(data?.stock_location_name || location.name) };
      preferenceRequestRef.current += 1;
      preferredLocationRef.current = preferred;
      onFormChange("stock_location_id", String(preferred.id));
      onFormChange("stock_location_name", preferred.name);
    } catch (error: any) {
      toast.error(error?.response?.data?.detail || error?.message || "Unable to save stock location preference.");
    } finally { setSavingLocation(false); }
  };

  return (
    <RightDrawer
      open={open}
      onClose={onClose}
      title={title}
      showFooter={true}
      submitLabel="DONE"
      onSubmit={() => {
        if (variant !== "stock_adjustment_create" && !formState.employee_id) {
          toast.error("Select an employee before saving this transaction.");
          return;
        }
        onClose();
      }}
      cancelLabel="CANCEL"
    >
      <div className="space-y-3 text-sm">
        <DrawerField label="Date">
          <input type="date" value={date} onChange={(e) => onDateChange(e.target.value)} className={inputClass} />
        </DrawerField>

        {isQuotation && (
          <>
            <DrawerField label="Valid Until">
              <input type="date" value={formState.valid_until || ""} min={date || undefined}
                onChange={(e) => onFormChange("valid_until", e.target.value)} className={inputClass} />
            </DrawerField>
            <DrawerField label="Customer Reference">
              <input value={formState.reference_no || ""} maxLength={100} placeholder="Enquiry / RFQ number"
                onChange={(e) => onFormChange("reference_no", e.target.value)} className={inputClass} />
            </DrawerField>
            <DrawerField label="Terms & Conditions">
              <textarea value={formState.terms || ""} maxLength={5000} rows={3}
                placeholder="Payment, delivery and validity terms printed on the quotation"
                onChange={(e) => onFormChange("terms", e.target.value)} className={inputClass} />
            </DrawerField>
          </>
        )}

        {isSalesOrder && (
          <>
            <DrawerField label="Expected Delivery Date">
              <input type="date" value={formState.expected_delivery_date || ""} min={date || undefined}
                onChange={(e) => onFormChange("expected_delivery_date", e.target.value)} className={inputClass} />
            </DrawerField>
            <DrawerField label="Customer PO / Reference">
              <input value={formState.customer_reference || ""} maxLength={100} placeholder="Customer's order number"
                onChange={(e) => onFormChange("customer_reference", e.target.value)} className={inputClass} />
            </DrawerField>
          </>
        )}

        {isDeliveryNote && (
          <>
            <DrawerField label="Vehicle No">
              <input value={formState.vehicle_no || ""} maxLength={50} placeholder="e.g. KL-10-AB-1234"
                onChange={(e) => onFormChange("vehicle_no", e.target.value)} className={inputClass} />
            </DrawerField>
            <DrawerField label="Transporter">
              <input value={formState.transporter || ""} maxLength={150}
                onChange={(e) => onFormChange("transporter", e.target.value)} className={inputClass} />
            </DrawerField>
            <DrawerField label="LR / Docket No">
              <input value={formState.lr_no || ""} maxLength={100}
                onChange={(e) => onFormChange("lr_no", e.target.value)} className={inputClass} />
            </DrawerField>
            <DrawerField label="E-Way Bill No">
              <input value={formState.eway_bill_no || ""} maxLength={50}
                onChange={(e) => onFormChange("eway_bill_no", e.target.value)} className={inputClass} />
            </DrawerField>
            <DrawerField label="Delivery Address">
              <textarea value={formState.delivery_address || ""} maxLength={1000} rows={3}
                placeholder="Where the goods go, if not the customer's billing address"
                onChange={(e) => onFormChange("delivery_address", e.target.value)} className={inputClass} />
            </DrawerField>
          </>
        )}

        {(isQuotation || isProforma) && (
          <DrawerField label="Stock Location">
            <Select value={formState.stock_location_id || ""} onChange={(e) => void handleStockLocationChange(e.target.value)} disabled={savingLocation} className={inputClass}>
              <option value="">Select stock location</option>
              {stockLocations.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}
            </Select>
          </DrawerField>
        )}

        <DrawerField label={variant === "stock_adjustment_create" ? "Employee" : "Employee *"}>
          <Select
            value={formState.employee_id || ""}
            onChange={(e) => {
              const emp = employees.find((x) => String(x.id) === e.target.value);
              if (!emp) return;
              void saveEmployeeSelection(emp.id).then(() => {
                onFormChange("employee_id", String(emp.id));
                onFormChange("employee_name", emp.name);
              }).catch((error: any) => toast.error(error?.response?.data?.detail || "Unable to save employee selection."));
            }}
            disabled={employeeLoading || employees.length <= 1}
            className={inputClass}
          >
            <option value="">Select employee</option>
            {formState.employee_id && !employees.some((e) => String(e.id) === String(formState.employee_id)) && (
              <option value={formState.employee_id} disabled>
                {formState.employee_name || `Employee #${formState.employee_id}`} (historical)
              </option>
            )}
            {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </Select>
          {variant !== "stock_adjustment_create" && !formState.employee_id && !employeeLoading && (
            <p className="mt-1 text-xs text-red-700">Select an assigned employee before saving.</p>
          )}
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
              onChange={(e) => void handleStockLocationChange(e.target.value)}
              disabled={disableEmployeeBranch || savingLocation}
              className={`${inputClass} ${disableEmployeeBranch ? "cursor-not-allowed opacity-60" : ""}`}
            >
              <option value="">Select stock location</option>
              {stockLocations.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}
            </Select>
          </DrawerField>
        )}
      </div>
    </RightDrawer>
  );
}
