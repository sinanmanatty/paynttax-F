import type { GccTaxInvoice } from "../../../../utils/gccTaxInvoice";
import { qrSvg } from "../../../../utils/qrSvg";

/** The ZATCA code of a Saudi receipt, large enough for a phone to read off thermal paper. */
export function GccTaxQr({ gcc }: { gcc: GccTaxInvoice | null }) {
  if (!gcc?.qr) return null;
  return (
    <div
      data-thermal-part="zatca-qr"
      className="mt-2 [&>svg]:h-full [&>svg]:w-full"
      style={{ width: "3cm", height: "3cm", marginLeft: "auto", marginRight: "auto", breakInside: "avoid" }}
      dangerouslySetInnerHTML={{ __html: qrSvg(gcc.qr) }}
    />
  );
}

/** Dish name in the second language, under the first. */
export function LocalName({ name }: { name?: string }) {
  return name ? <div dir="auto" className="break-words">{name}</div> : null;
}
