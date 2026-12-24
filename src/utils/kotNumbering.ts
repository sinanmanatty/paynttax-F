// When the KOT numbers of an outlet start again at KOT-0001 (pos_settings.kot_number_reset on the backend,
// services/billing/kotNumberService.py). Every outlet always has its own numbers.
export type KotNumberReset = "never" | "daily" | "yearly";

export const KOT_NUMBER_RESETS: { value: KotNumberReset; label: string }[] = [
  { value: "never", label: "Never" },
  { value: "daily", label: "Every business day" },
  { value: "yearly", label: "Every financial year" },
];

/** A value the server does not send (older version) reads as "never", which is what that version does. */
export const toKotNumberReset = (value: unknown): KotNumberReset =>
  KOT_NUMBER_RESETS.some((o) => o.value === value) ? (value as KotNumberReset) : "never";

/** 0..12: the hour a business day starts. */
export const KOT_DAY_STARTS = Array.from({ length: 13 }, (_, hour) => ({
  value: String(hour),
  label: hour === 0 ? "12:00 midnight" : hour === 12 ? "12:00 noon" : `${hour}:00 AM`,
}));

export const KOT_YEAR_STARTS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
].map((label, index) => ({ value: String(index + 1), label }));
