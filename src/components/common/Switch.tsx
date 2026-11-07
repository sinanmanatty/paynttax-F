type SwitchProps = {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
  id?: string;
};

// Compact accessible ON/OFF switch (role="switch"). Controlled: the parent decides the displayed value.
export default function Switch({ checked, onChange, label, disabled = false, id }: SwitchProps) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-[52px] shrink-0 items-center rounded-full border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0146AD] focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 ${
        checked ? "border-[#0146AD] bg-[#0146AD]" : "border-gray-300 bg-gray-200"
      }`}
    >
      <span
        aria-hidden="true"
        className={`absolute text-[10px] font-bold ${checked ? "left-2 text-white" : "right-2 text-gray-500"}`}
      >
        {checked ? "ON" : "OFF"}
      </span>
      <span
        aria-hidden="true"
        className={`inline-block h-[18px] w-[18px] rounded-full bg-white shadow-xs transition-transform ${
          checked ? "translate-x-[30px]" : "translate-x-[3px]"
        }`}
      />
    </button>
  );
}
