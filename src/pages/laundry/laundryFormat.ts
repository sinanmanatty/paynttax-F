// Display helpers for the Laundry pages.
export const money = (value: unknown) =>
  Number(value || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const shortDateTime = (value: string | null | undefined) =>
  value ? String(value).replace("T", " ").slice(0, 16) : "-";

// Shared billing input/select classes are full width; drop that where a fixed width (w-24 ...) is given.
export const narrow = (cls: string) => cls.replace("w-full", "");
