import type { CSSProperties } from "react";
import type { DesignerLineItemColumn, DesignerSettings } from "./designerTypes";

type Props = {
  settings: DesignerSettings;
};

const rows: Record<string, string>[] = [
  {
    sl: "1",
    itemCode: "ITM-001",
    barcode: "1001001",
    description: "Premium Consulting Services",
    qty: "10",
    unit: "Nos",
    rate: "150",
    disc: "0",
    taxableAmount: "1,500",
    vatPercent: "15%",
    vatAmount: "225",
    totalAmount: "1,725",
  },
  {
    sl: "2",
    itemCode: "ITM-002",
    barcode: "1001002",
    description: "Software License",
    qty: "5",
    unit: "Nos",
    rate: "299",
    disc: "0",
    taxableAmount: "1,495",
    vatPercent: "15%",
    vatAmount: "224.25",
    totalAmount: "1,719.25",
  },
];

export default function DesignerCanvas({ settings }: Props) {
  const primaryColor = settings.primaryColor || "#0072bc";
  const radius = `${settings.borderRadius}px`;
  const visibleColumns = settings.lineItemColumns.filter(
    (column) => column.visible
  );

  return (
    <div
  className="mx-auto min-h-[1180px] w-full max-w-[1150px] bg-white px-12 py-10 shadow-sm"
  style={{
    borderRadius: "4px",
    fontSize: "14px",
  }}
>
      <div className="text-[#1f2d3d]">
        <header className="grid grid-cols-[1fr_420px] gap-14">
          <CompanyBlock settings={settings} />

          <div
            className={
              settings.titleAlign === "center"
                ? "text-center"
                : settings.titleAlign === "left"
                ? "text-left"
                : "text-right"
            }
          >
            <h1 className="text-[28px] font-bold tracking-wide text-slate-950">
              {settings.titleText || settings.documentTitle}
            </h1>

            <div className="mt-16 space-y-4 text-[16px]">
              <p>
                <span className="text-slate-500">Invoice Number:</span>{" "}
                <b>{settings.documentNumber}</b>
              </p>
              <p>
                <span className="text-slate-500">Invoice Date:</span>{" "}
                <b>{settings.documentDate}</b>
              </p>
              <p>
                <span className="text-slate-500">Due Date:</span>{" "}
                <b>{settings.dueDate}</b>
              </p>
            </div>
          </div>
        </header>

        <section className="relative mt-16 rounded-lg bg-slate-50 p-7">
          <span
            className="absolute -top-4 left-7 px-4 py-1 text-sm font-bold text-white"
            style={{ backgroundColor: primaryColor, borderRadius: radius }}
          >
            BILL TO
          </span>

          <div
            className="pl-6"
            style={{ borderLeft: `4px solid ${primaryColor}` }}
          >
            <h3 className="text-[20px] font-bold text-slate-900">
              Customer Name: {settings.customerName}
            </h3>

            <div className="mt-5 space-y-3 text-slate-700">
              <p className="whitespace-pre-line">
                Address: {settings.customerAddress}
              </p>
              <p>Tel: {settings.customerPhone}</p>
              <p>Email: {settings.customerEmail}</p>
            </div>
          </div>
        </section>

        <table
          className="mt-10 border-collapse text-[13px]"
          style={{ width: `${settings.tableWidth}%` }}
        >
          <thead>
            <tr>
              {visibleColumns.map((column) => (
                <th
                  key={column.id}
                  className="border px-2 py-2 font-bold"
                  style={{
                    width: column.width,
                    textAlign: column.align,
                    backgroundColor:
                      settings.tableStyle === "minimal"
                        ? "transparent"
                        : primaryColor,
                    color:
                      settings.tableStyle === "minimal" ? "#0f172a" : "#ffffff",
                  }}
                >
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {rows.map((row, index) => (
              <tr
                key={index}
                className={
                  settings.tableStyle === "striped" && index % 2 === 1
                    ? "bg-slate-50"
                    : ""
                }
              >
                {visibleColumns.map((column) => (
                  <td
                    key={column.id}
                    className="border px-2 py-2"
                    style={{ textAlign: column.align }}
                  >
                    {row[column.id] || ""}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>

        {settings.showTotals && (
          <div className="mt-10 flex justify-end">
            <div className="w-80 rounded-lg bg-slate-50 p-5">
              {settings.totalSubtotal && (
                <Line label="Subtotal" value="AED 2,995.00" />
              )}
              {settings.totalDiscount && (
                <Line label="Discount" value="AED 0.00" />
              )}
              {settings.totalTax && <Line label="Tax" value="AED 449.25" />}
              {settings.totalGrandTotal && (
                <div
                  className="mt-4 flex justify-between px-4 py-3 font-bold text-white"
                  style={{ backgroundColor: primaryColor, borderRadius: radius }}
                >
                  <span>Total</span>
                  <span>AED 3,444.25</span>
                </div>
              )}
            </div>
          </div>
        )}

        {settings.showFooter && (
          <footer className="mt-12 border-t pt-5 text-center text-slate-600">
            <p className="whitespace-pre-line">{settings.footerText}</p>
            {settings.showContactInfo && (
              <p className="mt-2">{settings.footerContact}</p>
            )}
          </footer>
        )}
      </div>
    </div>
  );
}

function CompanyBlock({ settings }: { settings: DesignerSettings }) {
  const companyNameStyle: CSSProperties = {
    fontSize: settings.companyNameFontSize,
    fontWeight: settings.companyNameTextStyle === "bold" ? 700 : 400,
    fontStyle: settings.companyNameTextStyle === "italic" ? "italic" : "normal",
    textAlign: settings.companyNameAlignment,
    color: settings.companyNameColor,
    opacity: settings.companyNameOpacity / 100,
    letterSpacing: settings.companyNameLetterSpacing,
    lineHeight: settings.companyNameLineHeight,
    textTransform:
      settings.companyNameTextCase === "none"
        ? "none"
        : settings.companyNameTextCase,
    margin: settings.companyNameMargin,
    padding: settings.companyNamePadding,
  };

  const localNameStyle: CSSProperties = {
    fontSize: settings.companyLocalNameFontSize,
    fontWeight: settings.companyLocalNameTextStyle === "bold" ? 700 : 400,
    fontStyle:
      settings.companyLocalNameTextStyle === "italic" ? "italic" : "normal",
    textAlign: settings.companyLocalNameAlignment,
    color: settings.companyLocalNameColor,
    opacity: settings.companyLocalNameOpacity / 100,
    letterSpacing: settings.companyLocalNameLetterSpacing,
    lineHeight: settings.companyLocalNameLineHeight,
  };

  const addressStyle: CSSProperties = {
    fontSize: settings.companyAddressFontSize,
    color: settings.companyAddressColor,
    textAlign: settings.companyAddressAlignment,
  };

  return (
    <div
      className="relative"
      style={{
        width: `${settings.companyDetailsWidth}px`,
        minHeight: `${settings.companyDetailsHeight}px`,
        padding: `${settings.companyDetailsPadding}px`,
        margin: `${settings.companyDetailsMargin}px`,
        backgroundColor: settings.companyDetailsBackgroundColor,
        borderRadius: `${settings.companyDetailsBorderRadius}px`,
        border: settings.companyDetailsBorderEnabled
          ? "1px solid #cbd5e1"
          : "none",
        boxShadow: settings.companyDetailsShadowEnabled
          ? "0 10px 24px rgba(15, 23, 42, 0.12)"
          : "none",
      }}
    >
      {settings.displayLogo && (
        <div
          className={`mb-10 flex ${
            settings.logoPosition === "center"
              ? "justify-center"
              : settings.logoPosition === "right"
              ? "justify-end"
              : "justify-start"
          }`}
        >
          <div
            className="flex items-center justify-center text-sm text-slate-500"
            style={{
              width: settings.logoSize,
              height: Math.max(36, settings.logoSize / 2),
              border: settings.logoBorderEnabled
                ? "1px solid #cbd5e1"
                : "none",
            }}
          >
            Company Logo
          </div>
        </div>
      )}

      {settings.showCompanyName && (
        <h2 style={companyNameStyle}>{settings.companyName}</h2>
      )}

      {settings.showCompanyLocalName && settings.companyLocalName && (
        <h3 className="mt-2" style={localNameStyle}>
          {settings.companyLocalName}
        </h3>
      )}

      <div className="mt-5 h-px w-full bg-slate-200" />

      <div className="mt-8 space-y-3">
        {settings.showCompanyAddress && (
          <p className="whitespace-pre-line" style={addressStyle}>
            {label(settings.showCompanyFieldLabels, "Address")}
            {settings.companyAddress}
          </p>
        )}

        {settings.showTaxId && (
          <p>
            {label(settings.showCompanyFieldLabels, "Tax ID")}
            {settings.taxNumber}
          </p>
        )}

        {settings.showLocalTaxId && settings.localTaxNumber && (
          <p>
            {label(settings.showCompanyFieldLabels, "Local Tax ID")}
            {settings.localTaxNumber}
          </p>
        )}

        {settings.showCrNo && settings.crNo && (
          <p>
            {label(settings.showCompanyFieldLabels, "CR No")}
            {settings.crNo}
          </p>
        )}

        {settings.showLocalCrNo && settings.localCrNo && (
          <p>
            {label(settings.showCompanyFieldLabels, "Local CR No")}
            {settings.localCrNo}
          </p>
        )}

        {settings.showCompanyPhone && (
          <p>
            {label(settings.showCompanyFieldLabels, "Tel")}
            {settings.companyPhone}
          </p>
        )}

        {settings.showCompanyEmail && (
          <p>
            {label(settings.showCompanyFieldLabels, "Email")}
            {settings.companyEmail}
          </p>
        )}
      </div>

      {settings.showCompanyQrCode && (
        <div className="mt-5 flex h-20 w-20 items-center justify-center border border-slate-300 text-xs text-slate-400">
          QR
        </div>
      )}
    </div>
  );
}

function label(show: boolean, text: string) {
  return show ? `${text}: ` : "";
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between border-b py-2">
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}