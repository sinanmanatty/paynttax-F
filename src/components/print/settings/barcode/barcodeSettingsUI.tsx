// Small shared UI primitives used by both the Fields tab and the Designer
// tab of the Barcode Label page — kept in one place so the two panels stay
// visually identical.

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h4 className="border-b border-gray-100 px-5 py-3 text-[13px] font-semibold uppercase tracking-wide text-slate-500">
      {children}
    </h4>
  );
}

export function NumberField({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[12px] font-medium text-slate-600">{label}</span>
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(event) => {
          const parsed = Number(event.target.value);
          if (Number.isNaN(parsed)) return;
          onChange(parsed);
        }}
        className="h-9 w-full rounded-lg border border-gray-300 px-3 text-[13px] outline-none focus:border-[#0146AD]"
      />
    </label>
  );
}

export function ToggleRow({
  label,
  checked,
  onToggle,
}: {
  label: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-gray-200 bg-[#fafafa] px-4 py-3">
      <span className="text-[13px] font-medium text-slate-700">{label}</span>
      <ToggleSwitch checked={checked} onChange={onToggle} />
    </div>
  );
}

export function ToggleCheckbox({
  checked,
  onToggle,
}: {
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={checked}
      className={`flex h-5 w-9 items-center rounded-full p-0.5 transition ${
        checked ? "bg-green-500" : "bg-gray-300"
      }`}
    >
      <span
        className={`h-4 w-4 rounded-full bg-white shadow transition ${
          checked ? "translate-x-4" : "translate-x-0"
        }`}
      />
    </button>
  );
}

type PositionValue = {
  x?: number;
  y?: number;
  align?: "left" | "center" | "right";
  rotation?: number;
};

const ALIGN_OPTIONS = [
  { key: "left", label: "L" },
  { key: "center", label: "C" },
  { key: "right", label: "R" },
] as const;

/** Position/alignment/rotation controls ("Align and Inclination") shown
 * inside a field's expanded row on the Designer tab's Contents to show
 * list. X/Y are mm from the label's top-left; setting either pulls the
 * field out of the automatic flow layout and pins it at that spot. */
export function PositionControls({
  value,
  onChange,
}: {
  value: PositionValue;
  onChange: (partial: PositionValue) => void;
}) {
  const isPositioned = value.x !== undefined || value.y !== undefined;

  return (
    <div className="flex flex-wrap items-end gap-4">
      <label className="flex flex-col gap-1 text-[12px] text-gray-500">
        X (mm)
        <input
          type="number"
          value={value.x ?? ""}
          placeholder="auto"
          onChange={(event) => {
            const parsed = event.target.value === "" ? undefined : Number(event.target.value);
            onChange({ x: Number.isNaN(parsed) ? undefined : parsed });
          }}
          className="h-8 w-20 rounded-lg border border-gray-300 px-2 text-[12px] outline-none focus:border-[#0146AD]"
        />
      </label>
      <label className="flex flex-col gap-1 text-[12px] text-gray-500">
        Y (mm)
        <input
          type="number"
          value={value.y ?? ""}
          placeholder="auto"
          onChange={(event) => {
            const parsed = event.target.value === "" ? undefined : Number(event.target.value);
            onChange({ y: Number.isNaN(parsed) ? undefined : parsed });
          }}
          className="h-8 w-20 rounded-lg border border-gray-300 px-2 text-[12px] outline-none focus:border-[#0146AD]"
        />
      </label>
      <div className="flex flex-col gap-1 text-[12px] text-gray-500">
        Align
        <div className="flex gap-1">
          {ALIGN_OPTIONS.map((option) => (
            <button
              key={option.key}
              type="button"
              onClick={() => onChange({ align: option.key })}
              className={`h-8 w-8 rounded-lg border text-[12px] font-semibold transition ${
                (value.align ?? "left") === option.key
                  ? "border-[#2f73d8] bg-[#2f73d8] text-white"
                  : "border-gray-300 bg-white text-gray-600 hover:border-[#2f73d8]"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
      <label className="flex flex-col gap-1 text-[12px] text-gray-500">
        Inclination (°)
        <input
          type="number"
          value={value.rotation ?? 0}
          min={-180}
          max={180}
          onChange={(event) => onChange({ rotation: Number(event.target.value) || 0 })}
          className="h-8 w-20 rounded-lg border border-gray-300 px-2 text-[12px] outline-none focus:border-[#0146AD]"
        />
      </label>
      {isPositioned ? (
        <button
          type="button"
          onClick={() => onChange({ x: undefined, y: undefined, rotation: 0 })}
          className="h-8 rounded-lg border border-gray-300 bg-white px-3 text-[12px] font-medium text-slate-600 hover:border-[#2f73d8] hover:text-[#2f73d8]"
        >
          Clear position
        </button>
      ) : null}
    </div>
  );
}

export function ToggleSwitch({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onChange}
      className={`flex h-8 w-[62px] items-center rounded-full px-1 text-[10px] font-bold shadow-inner transition ${
        checked ? "bg-green-500 text-white" : "bg-gray-200 text-gray-600"
      }`}
    >
      <span
        className={`h-6 w-6 rounded-full bg-white shadow transition ${
          checked ? "translate-x-7" : "translate-x-0"
        }`}
      />
      <span className={checked ? "-ml-5" : "ml-1"}>
        {checked ? "ON" : "OFF"}
      </span>
    </button>
  );
}
