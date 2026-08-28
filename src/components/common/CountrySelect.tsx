import { useMemo } from "react";
import Select from "react-select";
import countryList from "react-select-country-list";
import { COUNTRY_ALIASES, resolveCountryLabel } from "../../utils/countryAliases";

type CountryOption = { value: string; label: string };

type CountrySelectProps = {
  value: string;
  onChange: (label: string) => void;
  isDisabled?: boolean;
  isClearable?: boolean;
  placeholder?: string;
  className?: string;
};

// Single shared country dropdown for every form (Customer/Supplier creation,
// Admin creation, Company profile, Tax setups). Backed by
// react-select-country-list (full ISO 3166-1 list, ~250 countries) instead
// of the old per-form hardcoded arrays that were missing UAE/Kuwait/Bahrain
// etc. Stores the full country name (e.g. "United Arab Emirates") to match
// existing usage across the app.
export default function CountrySelect({
  value,
  onChange,
  isDisabled,
  isClearable = false,
  placeholder = "Search country...",
  className,
}: CountrySelectProps) {
  const options: CountryOption[] = useMemo(() => countryList().getData(), []);

  const resolvedLabel = resolveCountryLabel(value);
  const selected = options.find((option) => option.label === resolvedLabel) || null;

  // Fuzzy alias matching on top of react-select's normal substring match —
  // lets "UAE" find "United Arab Emirates", "KSA" find "Saudi Arabia", etc.
  const filterOption = (option: { data: CountryOption }, rawInput: string) => {
    const input = rawInput.trim().toLowerCase();
    if (!input) return true;
    const { label, value: isoCode } = option.data;
    if (label.toLowerCase().includes(input)) return true;
    if (isoCode.toLowerCase().includes(input)) return true;
    const alias = COUNTRY_ALIASES[input];
    return !!alias && alias === label;
  };

  return (
    <Select
      className={className}
      options={options}
      isSearchable
      isClearable={isClearable}
      isDisabled={isDisabled}
      placeholder={placeholder}
      value={selected}
      filterOption={filterOption}
      onChange={(selected: CountryOption | null) => onChange(selected?.label || "")}
    />
  );
}
