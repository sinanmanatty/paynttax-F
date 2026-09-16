type Props = {
  checked: boolean;
  onChange?: () => void;
};

// Small pill toggle, no ON/OFF text — the field label beside it already
// says what it controls. Replaces the old settings/rows/ToggleSwitch
// (80x36 track with baked-in ON/OFF label) inside the new card layout.
export default function CompactSettingToggle({ checked, onChange }: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
        checked ? "bg-emerald-500" : "bg-gray-300"
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
          checked ? "translate-x-[18px]" : "translate-x-0.5"
        }`}
      />
    </button>
  );
}
