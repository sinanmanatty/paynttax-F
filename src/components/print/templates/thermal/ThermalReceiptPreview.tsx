import { usePrintSettings } from "../../../../context/PrintSettingsContext";

export default function ThermalReceiptPreview() {
  const { settings } = usePrintSettings();

  const widthClass =
    settings.thermalReceiptWidth === "58mm" ? "w-[220px]" : "w-[280px]";

  const fontClass =
    settings.thermalFontSize === "small"
      ? "text-[8px]"
      : settings.thermalFontSize === "large"
        ? "text-[10px]"
        : "text-[9px]";

  return (
    <div className="flex justify-center bg-[#f4f7fb] p-5">
      <div
        className={`${widthClass} ${fontClass} min-h-[760px] bg-white px-3 py-4 text-[#0f172a] shadow-sm`}
      >
        {!settings.hideThermalHeader && (
          <div className="text-center">
            {settings.thermalShowLogo && (
              <div className="mx-auto mb-2 flex h-12 w-16 flex-col items-center justify-center border border-slate-200 bg-slate-50 text-[7px] text-slate-400">
                <div className="mb-1 h-3 w-4 rounded-sm bg-slate-400" />
                LOGO
              </div>
            )}

            <h1 className="text-[12px] font-bold leading-tight">
              COMPANYDETAILS.COMPANYNAME
            </h1>

            <h2 className="mt-1 text-[10px] font-bold leading-tight">
              COMPANYDETAILS.COMPANYLOCALNAME
            </h2>

            <p className="mt-4 text-[7px] font-semibold text-slate-500">
              COMPANYDETAILS.ADDRESS
            </p>

            <p className="mt-1 text-[7px] font-semibold text-slate-500">
              COMPANYDETAILS.PHONENO
            </p>

            {settings.thermalShowTax && (
              <p className="mt-3 text-[8px] font-bold">COMPANYDETAILS.TAXNO</p>
            )}
          </div>
        )}

        <div className="my-4 border-t-2 border-slate-700" />

        <div className="text-center">
          <h3 className="text-[8px] font-bold">SIMPLIFIED TAX INVOICE</h3>
        </div>

        <div className="mt-6 space-y-4">
          <div className="grid grid-cols-[80px_1fr] gap-2">
            <span className="text-[7px]">INVOICE NO:</span>
            <span className="font-bold">DETAILS.INVOICENO</span>
          </div>

          <div className="grid grid-cols-[80px_1fr] gap-2">
            <span className="text-[7px]">DATE:</span>
            <span>DETAILS.SALEDATE</span>
          </div>

          {settings.thermalShowCustomer && (
            <div className="grid grid-cols-[80px_1fr] gap-2">
              <span className="text-[7px]">CUSTOMER:</span>
              <span>DETAILS.CUSTOMERNAME</span>
            </div>
          )}

          {settings.thermalShowCustomerPhone && (
            <div className="grid grid-cols-[80px_1fr] gap-2">
              <span className="text-[7px]">PHONE:</span>
              <span>DETAILS.CUSTOMERPHONE</span>
            </div>
          )}
        </div>

        <div className="my-4 border-t border-dashed border-slate-900" />

        <div>
          <div className="flex items-center gap-2 bg-emerald-50 px-2 py-2 text-emerald-600">
            <span className="text-[10px] font-black">|||</span>
            <span className="font-bold">ITEMS TABLE.TABLE</span>
          </div>

          <div className="h-[190px]" />
        </div>

        <div className="border-t-2 border-slate-700 pt-3">
          <div className="space-y-3">
            <div className="grid grid-cols-[1fr_1fr] gap-2">
              <span className="font-semibold">GROSS TOTAL:</span>
              <span className="text-right font-bold">DETAILS.GROSSAMOUNT</span>
            </div>

            {settings.thermalShowTax && (
              <div className="grid grid-cols-[1fr_1fr] gap-2">
                <span>VAT (15%):</span>
                <span className="text-right">DETAILS.TAXAMOUNT</span>
              </div>
            )}

            <div className="grid grid-cols-[1fr_1fr] gap-2 pt-2">
              <span className="font-bold">NET AMOUNT:</span>
              <span className="text-right font-bold">DETAILS.NETAMOUNT</span>
            </div>
          </div>
        </div>

        {settings.thermalShowQrCode && (
          <div className="mt-8 flex justify-center">
            <div className="flex h-20 w-20 flex-col items-center justify-center border border-slate-200 bg-slate-50 text-[7px] text-slate-400">
              <div className="mb-2 grid grid-cols-2 gap-1">
                <span className="h-2 w-2 bg-slate-400" />
                <span className="h-2 w-2 bg-slate-300" />
                <span className="h-2 w-2 bg-slate-300" />
                <span className="h-2 w-2 bg-slate-400" />
              </div>
              ZATCA QR
            </div>
          </div>
        )}

        {!settings.hideThermalFooter && (
          <div className="mt-8 text-center text-[6px] font-semibold text-slate-500">
            {settings.thermalFooterText.toUpperCase()}
          </div>
        )}
      </div>
    </div>
  );
}
