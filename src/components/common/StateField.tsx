import Select from "./Select";
import { getStatesForCountry } from "../../utils/countryStates";

type StateFieldProps = {
  country: string | undefined | null;
  value: string;
  onChange: (state: string) => void;
  name?: string;
  className?: string;
  disabled?: boolean;
  placeholder?: string;
};

// Shared State/Region control. Countries with a canonical list
// (utils/countryStates.ts -- India, UAE) get a dropdown limited to that
// country's own states/UTs; every other country keeps the free-text input so
// nothing is lost and no foreign regions are ever offered.
export default function StateField({
  country,
  value,
  onChange,
  name = "state",
  className = "input",
  disabled,
  placeholder = "State",
}: StateFieldProps) {
  const states = getStatesForCountry(country);

  if (!states) {
    return (
      <input
        type="text"
        name={name}
        value={value}
        placeholder={placeholder}
        className={className}
        autoComplete="off"
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  }

  return (
    <Select
      className={className}
      name={name}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">Select state</option>
      {states.map((s) => (
        <option key={s.name} value={s.name}>
          {s.name}
        </option>
      ))}
    </Select>
  );
}
