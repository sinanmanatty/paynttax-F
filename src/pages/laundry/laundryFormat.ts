// Display helpers for the Laundry pages.
export const money = (value: unknown) =>
  Number(value || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const shortDateTime = (value: string | null | undefined) =>
  value ? String(value).replace("T", " ").slice(0, 16) : "-";
