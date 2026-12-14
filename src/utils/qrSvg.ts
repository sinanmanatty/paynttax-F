import qrcode from "qrcode-generator";

/** QR code as inline SVG ("" when there is no text or it cannot be encoded). */
export function qrSvg(text: string): string {
  if (!text) return "";
  try {
    qrcode.stringToBytes = (value) => Array.from(new TextEncoder().encode(value));
    const qr = qrcode(0, "M");
    qr.addData(text);
    qr.make();
    return qr.createSvgTag({ cellSize: 2, margin: 0, scalable: true });
  } catch {
    return "";
  }
}
