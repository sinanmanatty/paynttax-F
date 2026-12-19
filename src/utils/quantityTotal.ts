// Quantities in different units do not add up: 2000 g plus 524 PKT is not 2524 of anything.
export const quantityTotal = (total: number, rows?: { unit?: string }[]) => {
  const units = new Set((rows ?? []).map((row) => row.unit));
  return units.size > 1 ? "Mixed units" : total.toLocaleString();
};
