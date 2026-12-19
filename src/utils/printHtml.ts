// Prints an HTML slip through the browser print dialog, on paper of the given width.
export function printHtmlDocument(bodyHtml: string, widthMm: number, extraCss = ""): Promise<boolean> {
  return new Promise((resolve) => {
    const frame = document.createElement("iframe");
    frame.setAttribute("aria-hidden", "true");
    frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
    document.body.appendChild(frame);
    const doc = frame.contentDocument;
    if (!doc || !frame.contentWindow) {
      frame.remove();
      resolve(false);
      return;
    }
    doc.open();
    doc.write(`<!doctype html><html><head><meta charset="utf-8"><title>Print</title><style>
      @page { margin: 0; size: auto; }
      *, *::before, *::after { box-sizing: border-box; }
      html, body { margin: 0; padding: 0; background: #fff; min-width: 0; }
      body { width: ${widthMm}mm; max-width: 100%; padding: 0 1.5mm; overflow: hidden; font-family: Arial, Helvetica, sans-serif; font-size: 12px; font-weight: 700; color: #000; }
      * { color: #000; }
      hr { border: 0; border-top: 2px solid #000; margin: 2mm 0; }
      table { width: 100%; border-collapse: collapse; } th, td { text-align: left; padding: 0.3mm 0; vertical-align: top; }
      .n { text-align: right; white-space: nowrap; } .c { text-align: center; } .b { font-weight: 800; }
      .token { font-size: 40px; line-height: 1.05; } .big { font-size: 18px; } .terms { font-size: 11px; margin-top: 2mm; }
      .tag { border-bottom: 2px dashed #000; padding: 2mm 0; page-break-after: always; break-after: page; }
      .tag .row { display: flex; justify-content: space-between; align-items: center; } .tag .token { font-size: 24px; }
      .code { font-family: "Courier New", monospace; } svg { display: block; margin: 1mm auto 0; shape-rendering: crispEdges; }
      ${extraCss}
    </style></head><body>${bodyHtml}</body></html>`);
    doc.close();
    window.setTimeout(() => {
      try {
        frame.contentWindow!.focus();
        frame.contentWindow!.print();
        resolve(true);
      } catch {
        resolve(false);
      } finally {
        window.setTimeout(() => frame.remove(), 1000);
      }
    }, 250);
  });
}
