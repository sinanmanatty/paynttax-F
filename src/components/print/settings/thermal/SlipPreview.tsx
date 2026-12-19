// A laundry slip preview at true paper width (96 CSS px per inch), styled like the printed slip.
import { slipCss } from "../../../../utils/laundryPrint";
import { previewWidthPx } from "../../../../utils/laundryPrintSample";
import type { TokenPrintConfig } from "../../../../utils/tokenPrintProfiles";

export default function SlipPreview({ html, cfg, selected = false, className = "" }: { html: string; cfg: Pick<TokenPrintConfig, "printable_mm" | "font_size">; selected?: boolean; className?: string }) {
  return (
    <div
      className={`token-preview bg-white px-[1.5mm] font-bold text-black ${selected ? "border-2 border-green-500" : "border border-dashed border-slate-300"} ${className}`}
      style={{ width: previewWidthPx(cfg), fontFamily: "Arial, Helvetica, sans-serif", boxSizing: "border-box" }}
    >
      <style>{slipCss(cfg).replace(/\.slip/g, ".token-preview .slip")}</style>
      <div dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}
