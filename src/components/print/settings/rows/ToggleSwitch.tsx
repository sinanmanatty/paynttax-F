type Props = {
  checked: boolean;
  onChange?: () => void;
};

export default function ToggleSwitch({ checked, onChange }: Props) {
  return (
    <button
      type="button"
      onClick={onChange}
      className={`flex h-9 w-20 items-center rounded-full p-1 transition ${
        checked ? "bg-green-500" : "bg-gray-300"
      }`}
    >
      <span
        className={`h-7 w-7 rounded-full bg-white shadow transition ${
          checked ? "translate-x-10" : "translate-x-0"
        }`}
      />

      <span className="ml-auto mr-2 text-[10px] font-bold text-white">
        {checked ? "ON" : "OFF"}
      </span>
    </button>
  );
}
