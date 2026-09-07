import { useEffect, useRef, useState } from "react";
import { renderBarcodeIntoSvg } from "../utils/barcodeRender";

/**
 * Renders `value` via jsbarcode into a <svg> this hook owns (attach the
 * returned ref to your <svg ref={ref} />, no children needed -- jsbarcode
 * injects its own). Re-renders whenever value/type/size actually change.
 * `dims` is the rendered pixel size (or null while unrendered / no
 * encodable value) -- pair it with a viewBox-based responsive wrapper the
 * same way BarcodeDesignLabel.tsx and BarcodePrintForm.tsx do.
 */
export function useBarcodeSvg(
  value: string,
  barcodeType: string | null | undefined,
  moduleWidth: number,
  barHeight: number,
) {
  const ref = useRef<SVGSVGElement>(null);
  const [dims, setDims] = useState<{ width: number; height: number } | null>(null);

  useEffect(() => {
    if (!ref.current) return;
    setDims(renderBarcodeIntoSvg(ref.current, value, barcodeType, { moduleWidth, barHeight }));
  }, [value, barcodeType, moduleWidth, barHeight]);

  return { ref, dims };
}
