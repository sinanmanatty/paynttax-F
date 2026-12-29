/** IMEI / serial and warranty of the exact devices on a bill line, as printed lines ([] for ordinary goods). */
type PrintUnit = {
  imei1?: string | null;
  imei2?: string | null;
  serial_number?: string | null;
  warranty_end?: string | null;
};

const day = (value?: string | null) => {
  const [year, month, date] = String(value || "").slice(0, 10).split("-");
  return date ? `${date}-${month}-${year}` : "";
};

export function unitPrintLines(units: PrintUnit[] | null | undefined): string[] {
  return (units || []).map((unit) => [
    unit.imei1 ? `IMEI: ${unit.imei1}` : "",
    unit.imei2 ? `IMEI 2: ${unit.imei2}` : "",
    unit.serial_number ? `S/N: ${unit.serial_number}` : "",
    day(unit.warranty_end) ? `Warranty till ${day(unit.warranty_end)}` : "",
  ].filter(Boolean).join(", ")).filter(Boolean);
}
