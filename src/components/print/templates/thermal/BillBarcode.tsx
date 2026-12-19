import { useEffect, useRef } from "react";
import JsBarcode from "jsbarcode";

/** Code128 of the bill number, so the bill can be scanned back at the counter.
 *  The number is printed as text underneath even if the bars cannot be drawn. */
export default function BillBarcode({ value }: { value: string }) {
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    try {
      JsBarcode(ref.current, value, { format: "CODE128", width: 1.6, height: 40, margin: 8, displayValue: false });
    } catch {
      ref.current.replaceChildren();
    }
  }, [value]);

  return (
    <div data-thermal-part="barcode" className="mt-2 text-center">
      <svg ref={ref} className="mx-auto max-w-full" />
      <div>{value}</div>
    </div>
  );
}
