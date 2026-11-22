type Props = {
  docLabel: string;
  docNo: string;
  dateLabel: string;
  dateValue: string;
  onDateChange: (value: string) => void;
  formState: Record<string, any>;
  onFormChange: (key: string, value: any) => void;
  hideEmployee?: boolean;
  hideStockLocation?: boolean;
};

const cellClass =
  "grid min-w-0 grid-cols-[104px_minmax(0,1fr)] sm:grid-cols-[116px_minmax(0,1fr)] border border-slate-200 bg-white";
const labelClass =
  "flex min-h-8 items-center justify-center bg-slate-100 px-2 py-1 text-sm font-semibold leading-tight text-[#102c57]";
const inputClass =
  "h-8 w-full border-0 bg-transparent px-3 text-sm text-[#102c57] outline-none";
const readOnlyClass = `${inputClass} cursor-default text-slate-400`;

export default function BillingBasicInfoFields({
  docLabel,
  docNo,
  dateLabel,
  dateValue,
  onDateChange,
  formState,
  hideEmployee = false,
  hideStockLocation = false,
}: Props) {
  return (
    <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
      <div className={cellClass}>
        <div className={labelClass}>{docLabel}</div>
        <input readOnly value={docNo || "-"} className={inputClass} />
      </div>

      <div className={cellClass}>
        <div className={labelClass}>{dateLabel}</div>
        <input
          type="date"
          value={dateValue}
          onChange={(event) => onDateChange(event.target.value)}
          className={inputClass}
        />
      </div>

      {!hideEmployee && (
        <div className={cellClass}>
          <div className={labelClass}>Employee</div>
          <input
            readOnly
            value={formState.employee_name || "Default"}
            className={readOnlyClass}
          />
        </div>
      )}

      {!hideStockLocation && (
        <div className={cellClass}>
          <div className={labelClass}>Stock Location</div>
          <input
            readOnly
            value={formState.stock_location_name || "IN Store"}
            className={readOnlyClass}
          />
        </div>
      )}
    </div>
  );
}
