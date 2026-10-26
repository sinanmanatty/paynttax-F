import { usePrintSettings } from "../../../../context/PrintSettingsContext";
import type { InvoiceTemplateProps } from "../invoice/invoiceTemplateTypes";
import { formatMoney } from "../invoice/invoiceTemplateTypes";
import { translate, useLanguage } from "../../../../i18n";
import { getTaxProfile, printTaxNumberLabel } from "../../../../utils/taxLabels";

type Props = {
  printData?: Partial<InvoiceTemplateProps> | null;
  customTemplate?: ThermalTemplateState | null;
};

type ThermalElement = {
  id: string;
  type: "text" | "image" | "line" | "table" | "qr";
  label: string;
  binding?: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  fontSize?: number;
  bold?: boolean;
  align?: "left" | "center" | "right";
  columns?: Array<{
    id: string;
    header: string;
    binding: string;
    offsetX: number;
    width: number;
  }>;
};

type ThermalTemplateState = {
  name: string;
  widthCm: number;
  heightCm: number;
  elements: ThermalElement[];
};

export default function ThermalReceiptPreview({
  printData,
  customTemplate,
}: Props) {
  useLanguage();
  const { settings } = usePrintSettings();
  const isPreview = !printData;
  const items = printData?.items || [];
  const currency = printData?.currencySymbol;
  const taxProfile = getTaxProfile(printData?.country);

  if (customTemplate && printData) {
    return (
      <CustomThermalReceipt
        template={customTemplate}
        printData={printData}
      />
    );
  }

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
                {translate("LOGO")}
              </div>
            )}

            <h1 className="text-[12px] font-bold leading-tight">
              {printData?.companyName || "COMPANYDETAILS.COMPANYNAME"}
            </h1>

            <h2 className="mt-1 text-[10px] font-bold leading-tight">
              {settings.thermalHeaderText ||
                printData?.companyName ||
                (isPreview ? "COMPANYDETAILS.COMPANYLOCALNAME" : "")}
            </h2>

            <p className="mt-4 text-[7px] font-semibold text-slate-500">
              {printData?.companyAddress || "COMPANYDETAILS.ADDRESS"}
            </p>

            <p className="mt-1 text-[7px] font-semibold text-slate-500">
              {printData?.companyPhone || "COMPANYDETAILS.PHONENO"}
            </p>

            {settings.thermalShowTax && (
              <p className="mt-3 text-[8px] font-bold">
                {printData?.trn ? `${printTaxNumberLabel(printData.country)}: ${printData.trn}` : "COMPANYDETAILS.TAXNO"}
              </p>
            )}
          </div>
        )}

        <div className="my-4 border-t-2 border-slate-700" />

        <div className="text-center">
          <h3 className="text-[8px] font-bold">
            {printData?.documentTitle || "SIMPLIFIED TAX INVOICE"}
          </h3>
        </div>

        <div className="mt-6 space-y-4">
          <div className="grid grid-cols-[80px_1fr] gap-2">
            <span className="text-[7px]">{translate("INVOICE NO")}:</span>
            <span className="font-bold">
              {printData?.invoiceNo || "DETAILS.INVOICENO"}
            </span>
          </div>

          <div className="grid grid-cols-[80px_1fr] gap-2">
            <span className="text-[7px]">{translate("DATE")}:</span>
            <span>{printData?.invoiceDate || "DETAILS.SALEDATE"}</span>
          </div>

          {settings.thermalShowCustomer && (
            <div className="grid grid-cols-[80px_1fr] gap-2">
              <span className="text-[7px]">
                {translate(printData?.partyLabel === "Supplier" ? "SUPPLIER" : "CUSTOMER")}:
              </span>
              <span>{printData?.customerName || "DETAILS.CUSTOMERNAME"}</span>
            </div>
          )}

          {settings.thermalShowCustomerPhone && (
            <div className="grid grid-cols-[80px_1fr] gap-2">
              <span className="text-[7px]">{translate("PHONE")}:</span>
              <span>{printData?.customerPhone || "DETAILS.CUSTOMERPHONE"}</span>
            </div>
          )}

          {settings.thermalShowPaymode && (
            <div className="grid grid-cols-[80px_1fr] gap-2">
              <span className="text-[7px]">{translate("PAYMODE")}:</span>
              <span>{printData?.paymentMode || "DETAILS.PAYMODE"}</span>
            </div>
          )}
        </div>

        <div className="my-4 border-t border-dashed border-slate-900" />

        <div>
          {isPreview ? (
            <>
              <div className="flex items-center gap-2 bg-emerald-50 px-2 py-2 text-emerald-600">
                <span className="text-[10px] font-black">|||</span>
                <span className="font-bold">{translate("ITEMS TABLE.TABLE")}</span>
              </div>

              <div className="h-[190px]" />
            </>
          ) : (
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-dashed border-slate-900">
                  <th className="py-1 text-left">{translate("Item")}</th>
                  {settings.thermalShowQty && (
                    <th className="py-1 text-right">{translate("Qty")}</th>
                  )}
                  {settings.thermalShowRate && (
                    <th className="py-1 text-right">{translate("Rate")}</th>
                  )}
                  <th className="py-1 text-right">{translate("Total")}</th>
                </tr>
              </thead>

              <tbody>
                {items.map((item, index) => (
                  <tr key={`${item.name}-${index}`} className="border-b border-dotted border-slate-300">
                    <td className="py-1 text-left">
                      <span>{item.name || "-"}</span>
                      {settings.thermalShowItemDescription && item.description && (
                        <div className="text-[7px] text-slate-500">
                          {item.description}
                        </div>
                      )}
                    </td>
                    {settings.thermalShowQty && (
                      <td className="py-1 text-right">{item.qty ?? 0}</td>
                    )}
                    {settings.thermalShowRate && (
                      <td className="py-1 text-right">
                        {formatMoney(item.price, currency)}
                      </td>
                    )}
                    <td className="py-1 text-right">
                      {formatMoney(item.total, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="border-t-2 border-slate-700 pt-3">
          <div className="space-y-3">
            <div className="grid grid-cols-[1fr_1fr] gap-2">
              <span className="font-semibold">{translate("GROSS TOTAL")}:</span>
              <span className="text-right font-bold">
                {printData ? formatMoney(printData.subtotal, currency) : "DETAILS.GROSSAMOUNT"}
              </span>
            </div>

            {settings.thermalShowTax &&
              // Was hardcoding "(15%)" in the label regardless of the actual
              // applied rate — wrong for anything but a flat single-rate 15%
              // sale (UAE VAT is 5%, plus zero-rated/mixed-rate lines are
              // routine). Also was showing "AED 0.00" on every receipt when
              // the setting was on, even for a genuinely zero-tax sale — now
              // only renders for a real, non-preview print with actual tax.
              (isPreview || Number(printData?.taxAmount) > 0) && (
                <div className="grid grid-cols-[1fr_1fr] gap-2">
                  <span>{translate(taxProfile.taxLabel)}:</span>
                  <span className="text-right">
                    {printData ? formatMoney(printData.taxAmount, currency) : "DETAILS.TAXAMOUNT"}
                  </span>
                </div>
              )}

            {settings.thermalShowDiscount &&
              (isPreview || Number(printData?.discount) > 0) && (
                <div className="grid grid-cols-[1fr_1fr] gap-2">
                  <span>{translate("DISCOUNT")}:</span>
                  <span className="text-right">
                    {printData ? formatMoney(printData.discount, currency) : "DETAILS.DISCOUNT"}
                  </span>
                </div>
              )}

            <div className="grid grid-cols-[1fr_1fr] gap-2 pt-2">
              <span className="font-bold">{translate("NET AMOUNT")}:</span>
              <span className="text-right font-bold">
                {printData ? formatMoney(printData.total, currency) : "DETAILS.NETAMOUNT"}
              </span>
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
              {translate("ZATCA QR")}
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

function CustomThermalReceipt({
  template,
  printData,
}: {
  template: ThermalTemplateState;
  printData: Partial<InvoiceTemplateProps>;
}) {
  const scale = 34;
  const safeElements = Array.isArray(template.elements) ? template.elements : [];

  return (
    <div className="flex justify-center bg-[#f4f7fb] p-5">
      <div
        className="relative bg-white text-black shadow-sm"
        style={{
          width: `${(template.widthCm || 8) * scale}px`,
          minHeight: `${(template.heightCm || 28) * scale}px`,
        }}
      >
        {safeElements.map((element) => {
          if (element.type === "line") {
            return (
              <div
                key={element.id}
                className="absolute border-t border-black"
                style={{
                  left: `${element.x * scale}px`,
                  top: `${element.y * scale}px`,
                  width: `${(element.width || 1) * scale}px`,
                }}
              />
            );
          }

          if (element.type === "table") {
            return (
              <CustomThermalTable
                key={element.id}
                element={element}
                items={printData.items || []}
                scale={scale}
                currency={printData.currencySymbol}
              />
            );
          }

          if (element.type === "image" || element.type === "qr") {
            return (
              <div
                key={element.id}
                className="absolute flex items-center justify-center border border-slate-300 text-[8px]"
                style={{
                  left: `${element.x * scale}px`,
                  top: `${element.y * scale}px`,
                  width: `${(element.width || 2) * scale}px`,
                  height: `${(element.height || 1) * scale}px`,
                }}
              >
                {element.type === "qr" ? translate("QR") : translate(element.label)}
              </div>
            );
          }

          return (
            <div
              key={element.id}
              className="absolute whitespace-pre-wrap"
              style={{
                left: `${element.x * scale}px`,
                top: `${element.y * scale}px`,
                width: element.width ? `${element.width * scale}px` : undefined,
                fontSize: `${element.fontSize || 8}px`,
                fontWeight: element.bold ? 800 : 500,
                textAlign: element.align || "left",
              }}
            >
              {translate(resolveThermalBinding(element, printData, printData.currencySymbol))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CustomThermalTable({
  element,
  items,
  scale,
  currency,
}: {
  element: ThermalElement;
  items: NonNullable<InvoiceTemplateProps["items"]>;
  scale: number;
  currency?: string;
}) {
  const columns = element.columns || [];

  return (
    <table
      className="absolute border-collapse text-left"
      style={{
        left: `${element.x * scale}px`,
        top: `${element.y * scale}px`,
        width: `${(element.width || 8) * scale}px`,
        fontSize: `${element.fontSize || 8}px`,
      }}
    >
      <thead>
        <tr>
          {columns.map((column) => (
            <th
              key={column.id}
              className="border-b border-black py-1"
              style={{
                paddingLeft: `${column.offsetX * scale}px`,
                width: `${column.width * scale}px`,
              }}
            >
              {translate(column.header)}
            </th>
          ))}
        </tr>
      </thead>

      <tbody>
        {items.map((item, index) => (
          <tr key={`${item.name}-${index}`}>
            {columns.map((column) => (
              <td
                key={column.id}
                className="py-1"
                style={{
                  paddingLeft: `${column.offsetX * scale}px`,
                  width: `${column.width * scale}px`,
                }}
              >
                {resolveItemBinding(column.binding, item, index, currency)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function resolveThermalBinding(
  element: ThermalElement,
  printData: Partial<InvoiceTemplateProps>,
  currency?: string,
) {
  switch (element.binding) {
    case "companyDetails.companyName":
      return printData.companyName || "-";
    case "companyDetails.companyLocalName":
      return printData.companyName || "-";
    case "companyDetails.address":
      return printData.companyAddress || "-";
    case "companyDetails.phoneNo":
      return printData.companyPhone || "-";
    case "companyDetails.taxNo":
      return printData.trn ? `${printTaxNumberLabel(printData.country)}: ${printData.trn}` : "-";
    case "details.invoiceNo":
      return printData.invoiceNo || "-";
    case "details.saleDate":
      return printData.invoiceDate || "-";
    case "details.customerName":
      return printData.customerName || "-";
    case "details.customerPhone":
      return printData.customerPhone || "-";
    case "details.grossAmount":
      return formatMoney(printData.subtotal, currency);
    case "details.taxAmount":
      return formatMoney(printData.taxAmount, currency);
    case "details.netAmount":
      return formatMoney(printData.total, currency);
    case "details.paymentMode":
      return printData.paymentMode || "-";
    default:
      return element.label;
  }
}

function resolveItemBinding(
  binding: string,
  item: InvoiceTemplateProps["items"][number],
  index: number,
  currency?: string,
) {
  switch (binding) {
    case "sl":
      return String(index + 1);
    case "description":
      return item.name || item.description || "-";
    case "qty":
      return String(item.qty ?? 0);
    case "rate":
      return formatMoney(item.price, currency);
    case "netAmount":
      return formatMoney(item.total, currency);
    default:
      return String(item[binding as keyof typeof item] ?? "-");
  }
}
