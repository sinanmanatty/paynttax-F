import { useMemo } from "react";
import Select from "react-select";
import { getAllTimezones } from "countries-and-timezones";

type TzOption = { value: string; label: string };

type TimezoneSelectProps = {
  value: string;
  onChange: (iana: string) => void;
  isDisabled?: boolean;
  placeholder?: string;
  className?: string;
};

// Full IANA list (countries-and-timezones' getAllTimezones(), ~440 zones) --
// always searchable/overridable even after the country-based auto-fill in
// timezoneFromCountry.ts, since multi-timezone countries (US, Australia,
// Russia...) can't be reduced to one default.
export default function TimezoneSelect({
  value,
  onChange,
  isDisabled,
  placeholder = "Search timezone...",
  className,
}: TimezoneSelectProps) {
  const options: TzOption[] = useMemo(() => {
    const all = getAllTimezones();
    return Object.keys(all)
      .sort()
      .map((name) => ({ value: name, label: name }));
  }, []);

  const selected = options.find((o) => o.value === value) || null;

  return (
    <Select
      className={className}
      options={options}
      isSearchable
      isDisabled={isDisabled}
      placeholder={placeholder}
      value={selected}
      onChange={(sel: TzOption | null) => onChange(sel?.value || "")}
    />
  );
}
