import { createContext, useContext, useMemo, type CSSProperties } from "react";
import { NEUTRAL_FALLBACK_CURRENCY } from "../../../utils/currencyFromCountry";
import type {
  DesignerDocumentFieldKey,
  DesignerPaymentFieldSetting,
  DesignerSettings,
} from "./designerTypes";
import { normalizeDesignerSettings } from "./templateDesignerConfig";
import { translate, useLanguage } from "../../../i18n";
import {
  formatTaxCellLines,
  type InvoiceTemplateProps,
} from "../templates/invoice/invoiceTemplateTypes";
import { getTenantCountry } from "../../../utils/tenant";
import {
  printTaxAmountLabel,
  printTaxNumberLabel,
  printTaxPercentLabel,
  printTaxableAmountLabel,
} from "../../../utils/taxLabels";
import { currencyDecimals } from "../../../utils/money";

type Props = {
  settings: DesignerSettings;
  preview?: boolean;
  bankDetails?: {
    bankName?: string;
    accountName?: string;
    accountNumber?: string;
    iban?: string;
    swift?: string;
    branch?: string;
  } | null;
  /**
   * Real document data for the document actually being printed. When
   * supplied, every dynamic field (customer/company details, document
   * number/date, items, totals, payment mode, narration, terms) is bound to
   * this data instead of the Template Designer's sample/preview fixture.
   * When omitted (Template Designer preview with no real document), the
   * sample fixture is used so editing a template still shows useful values.
   */
  printData?: InvoiceTemplateProps | null;
};

// Template Designer sample/preview fixture — used ONLY when no real
// printData is supplied (design-time preview). Never used to override real
// document data.
const sampleRows: Record<string, string>[] = [
  {
    sl: "1",
    itemCode: "ITM-001",
    barcode: "1001001",
    description: "Premium Consulting Services",
    qty: "10",
    unit: "Nos",
    rate: "150",
    disc: "0",
    taxableAmount: "",
    vatPercent: "",
    vatAmount: "",
    totalAmount: "",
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
    taxableAmount: "",
    vatPercent: "",
    vatAmount: "",
    totalAmount: "",
  },
];

const sampleDocumentFieldValues: Record<DesignerDocumentFieldKey, string> = {
  invoiceNumber: "INV-2024-001",
  invoiceDate: "2024-03-20",
  dueDate: "2024-03-20",
  lpoNumber: "LPO-1001",
  employeeName: "John Smith",
  employeeNumber: "EMP-001",
  currency: "AED",
  contractNo: "CNT-4502",
};

const SAMPLE_CUSTOMER_TAX_ID = "TAX123456789";
const SAMPLE_CUSTOMER_ACCOUNT_NO = "1234567890";
const SAMPLE_PAY_MODE = "Cash";
const SAMPLE_NARRATION = "Test";
const SAMPLE_TERMS =
  "Payment is due within 30 days. Late payments are subject to a 2% monthly fee.";
const SAMPLE_TOTALS = {
  subtotal: "2995.00",
  discount: "299.50",
  totalBeforeVat: "2695.50",
  vatAmount: "539.10",
  additionalCharges: "0.00",
  roundOff: "0.00",
  netAmount: "3234.60",
};

type DesignerRuntimeBindings = {
  rows: Record<string, string>[];
  documentFieldValues: Record<DesignerDocumentFieldKey, string>;
  totals: typeof SAMPLE_TOTALS;
  terms: string;
  customerTaxId: string;
  customerAccountNo: string;
  payMode: string;
  narration: string;
};

const SAMPLE_RUNTIME: DesignerRuntimeBindings = {
  rows: sampleRows,
  documentFieldValues: sampleDocumentFieldValues,
  totals: SAMPLE_TOTALS,
  terms: SAMPLE_TERMS,
  customerTaxId: SAMPLE_CUSTOMER_TAX_ID,
  customerAccountNo: SAMPLE_CUSTOMER_ACCOUNT_NO,
  payMode: SAMPLE_PAY_MODE,
  narration: SAMPLE_NARRATION,
};

// Provides the resolved runtime bindings (real document data, or the
// Designer's sample fixture when there is none) to every nested
// preset/shared sub-component without threading new props through each of
// the 6 render paths. Defaults to the sample fixture so any component that
// somehow renders outside the provider still shows a safe preview value
// rather than crashing or leaking undefined.
const DesignerRuntimeContext =
  createContext<DesignerRuntimeBindings>(SAMPLE_RUNTIME);

/**
 * Build the real-document runtime bindings for a custom Designer template.
 *
 * Precedence: real printData value -> reasonable runtime fallback (e.g. the
 * platform's default currency symbol) -> the Designer's sample/preview
 * fixture, used ONLY when no real printData was supplied at all. Sample
 * values must never override real printData, and fields with no equivalent
 * on InvoiceTemplateProps are left blank for real prints rather than
 * fabricated.
 */
function buildRuntimeBindings(
  printData: InvoiceTemplateProps | null | undefined,
): DesignerRuntimeBindings {
  if (!printData) return SAMPLE_RUNTIME;

  const currency = printData.currencySymbol || NEUTRAL_FALLBACK_CURRENCY;

  const rows: Record<string, string>[] = (printData.items || []).map(
    (item, index) => {
      const qty = item.qty || 0;
      const price = item.price || 0;
      const total = item.total ?? 0;
      // Tax-on-Margin lines carry their frozen taxable base/tax explicitly;
      // normal lines keep the existing derivation unchanged.
      const taxableAmount = item.taxableAmount ?? qty * price;
      const vatAmount = item.taxAmount ?? Math.max(total - taxableAmount, 0);

      return {
        sl: String(index + 1),
        itemCode: item.name || "",
        barcode: "",
        description: item.description || item.name || "",
        qty: String(item.qty ?? ""),
        unit: "",
        rate: price.toFixed(currencyDecimals()),
        disc: (item.discountAmount ?? 0).toFixed(currencyDecimals()),
        taxableAmount: taxableAmount.toFixed(currencyDecimals()),
        vatPercent: formatTaxCellLines(item).join(", "),
        vatAmount: vatAmount.toFixed(currencyDecimals()),
        totalAmount: total.toFixed(currencyDecimals()),
      };
    },
  );

  const subtotal = printData.subtotal ?? 0;
  const discount = printData.discount ?? 0;
  const vatAmount = printData.taxAmount ?? 0;
  const netAmount = printData.total ?? 0;

  return {
    rows,
    documentFieldValues: {
      invoiceNumber: printData.invoiceNo || "",
      invoiceDate: printData.invoiceDate || "",
      dueDate: printData.dueDate || printData.invoiceDate || "",
      // No source field exists on InvoiceTemplateProps for these — leave
      // blank for real prints rather than showing the Designer's sample.
      lpoNumber: "",
      employeeName: "",
      employeeNumber: "",
      currency,
      contractNo: "",
    },
    totals: {
      subtotal: subtotal.toFixed(currencyDecimals()),
      discount: discount.toFixed(currencyDecimals()),
      totalBeforeVat: (subtotal - discount).toFixed(currencyDecimals()),
      vatAmount: vatAmount.toFixed(currencyDecimals()),
      additionalCharges: "0.00",
      roundOff: "0.00",
      netAmount: netAmount.toFixed(currencyDecimals()),
    },
    // Real terms if the document supplied any; blank (not the sample
    // paragraph) when it did not, rather than showing fabricated terms on a
    // real document.
    terms: printData.terms || "",
    // InvoiceTemplateProps has no customer tax-id / account-no fields — do
    // not fabricate; leave blank for real prints.
    customerTaxId: "",
    customerAccountNo: "",
    payMode: printData.paymentMode || "",
    narration: (printData as { narration?: string }).narration || "",
  };
}

export default function DesignerCanvas({
  settings: rawSettings,
  preview = false,
  bankDetails,
  printData,
}: Props) {
  useLanguage();
  const settings = normalizeDesignerSettings(rawSettings);

  // Country-aware tax terminology (getTaxProfile() in utils/taxLabels.ts
  // is the single resolver -- India/UAE/generic; no per-component country
  // checks). Print output represents the ISSUING company's own tax
  // regime, not the customer's, so resolution order is:
  //   1. printData.country -- captured into the print snapshot from the
  //      backend company profile at print time (utils/printCompanyProfile
  //      .ts), the authoritative source for a REAL document being printed.
  //   2. getTenantCountry() -- localStorage login payload, used only when
  //      there is no printData at all (a Template Designer preview) or the
  //      profile fetch that would have populated printData.country failed.
  //   3. getTaxProfile(null) falls through to the generic "Tax" profile
  //      when neither source resolves a country.
  // Note: for a real (non-preview) invoice print, printData.country is
  // no longer simply "the company's current country" -- billingPage.tsx's
  // buildPrintSnapshot() now resolves it as the invoice's own immutable
  // tax_country snapshot first (captured once at posting time), falling
  // back to the live company profile only for drafts/legacy invoices that
  // never got one stamped -- see utils/taxLabels.ts::resolvePrintTaxProfile
  // and models/billing/invoiceModel.py's tax_country column. This
  // Designer Canvas preview itself has no single invoice behind it, so it
  // always reflects the CURRENT company/tenant country, same as before.
  //
  // Only labels still at their shipped default are overridden below -- a
  // label a tenant already customized in the Template Designer is left
  // exactly as they set it.
  const country = printData?.country ?? getTenantCountry();
  settings.taxNumber = `${printTaxNumberLabel(country)}: ${settings.taxNumber.replace(
    /^(VAT|GSTIN|TRN)\s*:?\s*/i,
    "",
  )}`;
  if (settings.totalFieldSettings.totalBeforeVat.label === "Total Before VAT") {
    settings.totalFieldSettings = {
      ...settings.totalFieldSettings,
      totalBeforeVat: {
        ...settings.totalFieldSettings.totalBeforeVat,
        label: printTaxableAmountLabel(country),
      },
    };
  }
  if (settings.totalFieldSettings.vatAmount.label === "VAT Amount") {
    settings.totalFieldSettings = {
      ...settings.totalFieldSettings,
      vatAmount: {
        ...settings.totalFieldSettings.vatAmount,
        label: printTaxAmountLabel(country),
      },
    };
  }
  settings.lineItemColumns = settings.lineItemColumns.map((column) => {
    if (column.id === "vatPercent" && column.label === "VAT %") {
      return { ...column, label: printTaxPercentLabel(country) };
    }
    if (column.id === "vatAmount" && column.label === "Vat Amount") {
      return { ...column, label: printTaxAmountLabel(country) };
    }
    return column;
  });

  const theme = getPresetTheme(settings);
  const primaryColor = theme.primaryColor;
  const radius = `${theme.borderRadius}px`;
  const visibleColumns = settings.lineItemColumns.filter(
    (column) => column.visible,
  );
  // Real document data (when printing) takes over every dynamic field;
  // otherwise every nested component below falls back to the Designer's
  // sample/preview fixture via DesignerRuntimeContext's default value.
  const runtime = useMemo(
    () => buildRuntimeBindings(printData),
    [printData],
  );

  if (settings.preset === "modern") {
    return (
      <DesignerRuntimeContext.Provider value={runtime}>
        <ModernCanvas
          primaryColor={primaryColor}
          radius={radius}
          settings={settings}
          theme={theme}
          visibleColumns={visibleColumns}
          preview={preview}
          bankDetails={bankDetails}
        />
      </DesignerRuntimeContext.Provider>
    );
  }

  if (settings.preset === "minimalist") {
    return (
      <DesignerRuntimeContext.Provider value={runtime}>
        <MinimalistCanvas
          primaryColor={primaryColor}
          radius={radius}
          settings={settings}
          theme={theme}
          visibleColumns={visibleColumns}
          preview={preview}
          bankDetails={bankDetails}
        />
      </DesignerRuntimeContext.Provider>
    );
  }

  if (settings.preset === "professional") {
    return (
      <DesignerRuntimeContext.Provider value={runtime}>
        <ProfessionalCanvas
          primaryColor={primaryColor}
          radius={radius}
          settings={settings}
          theme={theme}
          visibleColumns={visibleColumns}
          preview={preview}
          bankDetails={bankDetails}
        />
      </DesignerRuntimeContext.Provider>
    );
  }

  if (settings.preset === "squadraBusiness") {
    return (
      <DesignerRuntimeContext.Provider value={runtime}>
        <SquadraBusinessCanvas
          primaryColor={primaryColor}
          radius={radius}
          settings={settings}
          visibleColumns={visibleColumns}
          preview={preview}
          bankDetails={bankDetails}
        />
      </DesignerRuntimeContext.Provider>
    );
  }

  if (settings.preset === "dotMatrix") {
    return (
      <DesignerRuntimeContext.Provider value={runtime}>
        <DotMatrixCanvas
          primaryColor={primaryColor}
          radius={radius}
          settings={settings}
          visibleColumns={visibleColumns}
          preview={preview}
          bankDetails={bankDetails}
        />
      </DesignerRuntimeContext.Provider>
    );
  }

  return (
    <DesignerRuntimeContext.Provider value={runtime}>
    <div
      className="mx-auto min-h-[1280px] w-full max-w-[1040px] rounded-lg px-10 py-9"
      style={{
        backgroundColor: theme.pageBackground,
        border: theme.pageBorder,
        borderRadius: Math.max(theme.pageRadius, 8),
        boxShadow: theme.pageShadow,
        fontFamily: `${settings.fontFamily}, ${theme.fontFamily}`,
        fontSize: settings.fontSize,
      }}
    >
      <div style={{ color: theme.textColor }}>
        <header
          className={
            theme.headerLayout === "stack"
              ? "space-y-10"
              : "grid grid-cols-[1fr_400px] gap-12"
          }
        >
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
            <h1
              className="text-[24px] font-bold tracking-wide"
              style={{ color: theme.headingColor }}
            >
              {translate(settings.titleText || settings.documentTitle)}
            </h1>

            <DocumentDetails settings={settings} theme={theme} />
          </div>
        </header>

        <CustomerDetails settings={settings} theme={theme} />

        <table
          className="mt-9 border-collapse"
          style={{
            width: `${settings.tableWidth}%`,
            fontSize:
              settings.tableLayout === "compact"
                ? 12
                : settings.tableLayout === "detailed"
                  ? 14
                  : 13,
          }}
        >
          <thead>
            <tr>
              {visibleColumns.map((column) => (
                <th
                  key={column.id}
                  className="border font-bold"
                  style={{
                    width: column.width,
                    textAlign: column.align,
                    backgroundColor:
                      theme.tableHeaderBackground === "transparent"
                        ? "#f7f7f7"
                        : theme.tableHeaderBackground,
                    borderColor: theme.tableBorderColor,
                    color: theme.tableHeaderColor,
                    padding:
                      settings.tableLayout === "compact"
                        ? "6px 8px"
                        : settings.tableLayout === "detailed"
                          ? "12px 10px"
                          : "11px 10px",
                  }}
                >
                  {translate(column.label)}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {runtime.rows.map((row, index) => (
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
                    className="border"
                    style={{
                      borderColor: theme.tableBorderColor,
                      padding:
                        settings.tableLayout === "compact"
                          ? "6px 8px"
                          : settings.tableLayout === "detailed"
                            ? "12px 10px"
                            : "12px 10px",
                      textAlign: column.align,
                    }}
                  >
                    {row[column.id] || ""}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-10 grid grid-cols-[1fr_300px] gap-14">
          <div>
            {settings.showBankDetails && (
              <BankDetails
                settings={settings}
                theme={theme}
                preview={preview}
                bankDetails={bankDetails}
              />
            )}

            {settings.showPaymode && (
              <div className="mt-12 text-[14px] leading-7 text-slate-700">
                <p className="text-slate-500">{translate("PayMode")} :</p>
                <p className="text-slate-950">{translate(runtime.payMode)}</p>
              </div>
            )}

            {settings.showNarration && (
              <div className="mt-7 text-[14px] leading-7 text-slate-700">
                <p className="text-slate-500">{translate("Narration")} :</p>
                <p className="text-slate-950">{translate(runtime.narration)}</p>
              </div>
            )}
          </div>

          {settings.showTotals && (
            <PaymentTotals
              primaryColor={primaryColor}
              radius={radius}
              settings={settings}
            />
          )}
        </div>

        {settings.showTerms && <TermsAndConditions settings={settings} />}

        {settings.showFooter && (
          <footer
            className="mt-12 border-t pt-5 text-center"
            style={{
              borderColor: theme.tableBorderColor,
              color: theme.mutedTextColor,
            }}
          >
            <p className="whitespace-pre-line">{settings.footerText}</p>
            {settings.showContactInfo && (
              <p className="mt-2">{settings.footerContact}</p>
            )}
          </footer>
        )}
      </div>
    </div>
    </DesignerRuntimeContext.Provider>
  );
}

function ModernCanvas({
  primaryColor,
  radius,
  settings,
  theme,
  visibleColumns,
  preview,
  bankDetails,
}: {
  primaryColor: string;
  radius: string;
  settings: DesignerSettings;
  theme: PresetTheme;
  visibleColumns: DesignerSettings["lineItemColumns"];
  preview: boolean;
  bankDetails?: Props["bankDetails"];
}) {
  const runtime = useContext(DesignerRuntimeContext);
  return (
    <div
      className="mx-auto min-h-[1280px] w-full max-w-[1040px] rounded-md bg-white px-6 py-10"
      style={{
        border: "1px solid #dbe3ef",
        boxShadow: "none",
        color: "#0f172a",
        fontFamily: "Inter, Arial, sans-serif",
        fontSize: settings.fontSize,
      }}
    >
      <header className="grid grid-cols-[1fr_150px] gap-8 px-6">
        <div>
          <h2 className="text-[23px] font-bold text-slate-950">
            {settings.companyName}
          </h2>
          <div className="mt-6 space-y-3 text-[14px] leading-5 text-slate-600">
            {settings.showCompanyAddress && (
              <p>
                {companyLabel(settings, "Address")}
                {settings.companyAddress}
              </p>
            )}
            {settings.showTaxId && (
              <p>
                {settings.taxNumber}
              </p>
            )}
            {settings.showCompanyPhone && (
              <p>
                {companyLabel(settings, "Ph No")}
                {settings.companyPhone}
              </p>
            )}
            {settings.showCompanyEmail && (
              <p>
                {companyLabel(settings, "Email")}
                {settings.companyEmail}
              </p>
            )}
          </div>
        </div>

        {settings.displayLogo && (
          <div className="pt-16 text-left text-[14px] leading-5 text-slate-950">
            Company
            <br />
            Logo
          </div>
        )}
      </header>

      <h1 className="mt-12 text-center text-[24px] font-bold text-[#116dff]">
        Tax Invoice
      </h1>

      <div className="mt-9 h-px bg-slate-200" />

      <div className="mt-7 grid grid-cols-2 gap-7">
        <section className="min-h-[230px] rounded border border-slate-300 bg-[#fbfbfb] p-4">
          <h3 className="text-[14px] font-bold uppercase text-[#116dff]">
            - Bill To
          </h3>

          <div className="mt-4 w-[82%] bg-white p-3 text-[14px] leading-6">
            {settings.showCustomerName && (
              <p className="font-bold text-[#116dff]">
                {translate(settings.customerNameLabel)}: {settings.customerName}
              </p>
            )}
            {settings.showCustomerAddress && (
              <p className="mt-3 max-w-[240px]">{settings.customerAddress}</p>
            )}
            {settings.showCustomerPhone && (
              <p className="mt-3">
                {translate(settings.customerPhoneLabel)}: {settings.customerPhone}
              </p>
            )}
            <div className="mt-3 flex gap-8">
              {settings.showCustomerTaxId && (
                <p>{translate(settings.customerTaxIdLabel)}: {runtime.customerTaxId}</p>
              )}
              {settings.showCustomerEmail && (
                <p>
                  {translate(settings.customerEmailLabel)}: {settings.customerEmail}
                </p>
              )}
            </div>
          </div>
        </section>

        <section className="min-h-[230px] rounded border border-slate-300 bg-[#fbfbfb] p-4">
          <h3 className="text-[14px] font-bold uppercase text-[#116dff]">
            - Invoice Details
          </h3>

          <div className="mt-4 inline-block bg-white px-4 py-3 text-[14px] leading-7">
            {settings.documentFieldSettings.invoiceNumber.enabled &&
              settings.documentFieldSettings.invoiceNumber.showField && (
                <p className="grid grid-cols-[130px_1fr] gap-4">
                  <span className="text-slate-600">
                    {translate(settings.documentFieldSettings.invoiceNumber.label)}:
                  </span>
                  <b>{runtime.documentFieldValues.invoiceNumber}</b>
                </p>
              )}
            {settings.documentFieldSettings.invoiceDate.enabled &&
              settings.documentFieldSettings.invoiceDate.showField && (
                <p className="grid grid-cols-[130px_1fr] gap-4">
                  <span className="text-slate-600">
                    {translate(settings.documentFieldSettings.invoiceDate.label)}:
                  </span>
                  <b>{runtime.documentFieldValues.invoiceDate}</b>
                </p>
              )}
          </div>
        </section>
      </div>

      <ModernItemsTable
        settings={settings}
        theme={theme}
        visibleColumns={visibleColumns}
      />

      <div className="mt-7 grid grid-cols-[1fr_300px] gap-14">
        <div>
          {settings.showBankDetails && (
            <ModernPaymentInformation
              preview={preview}
              bankDetails={bankDetails}
            />
          )}

          {settings.showNarration && (
            <div className="mt-10 text-[14px] leading-6">
              <p className="text-[14px] text-slate-600">{translate("Narration")} :</p>
              <p>{translate(runtime.narration)}</p>
            </div>
          )}

          {settings.showPaymode && (
            <div className="mt-6 text-[14px] leading-6">
              <p className="text-[14px] text-slate-600">{translate("PayMode")} :</p>
              <p>{translate(runtime.payMode)}</p>
            </div>
          )}
        </div>

        {settings.showTotals && (
          <PaymentTotals
            primaryColor={primaryColor}
            radius={radius}
            settings={settings}
          />
        )}
      </div>

      <div className="mt-16 border-t border-slate-200 px-5 pt-7">
        <div className="grid grid-cols-[1fr_220px] gap-10">
          {settings.showTerms && (
            <section>
              <h3 className="font-serif text-[18px] font-bold text-slate-950">
                {translate("Terms & Conditions")}
              </h3>
              <p className="mt-4 font-serif text-[15px] leading-6">
                {translate(runtime.terms)}
              </p>
            </section>
          )}

          <div className="text-[14px] leading-6 text-slate-950">
            <p>{translate("Authorized Signature")}</p>
            <p>{translate("Director")}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function ModernItemsTable({
  settings,
  visibleColumns,
}: {
  settings: DesignerSettings;
  theme: PresetTheme;
  visibleColumns: DesignerSettings["lineItemColumns"];
}) {
  const runtime = useContext(DesignerRuntimeContext);
  return (
    <table
      className="mt-7 w-full border-collapse text-[13px]"
      style={{ width: `${settings.tableWidth}%` }}
    >
      <thead>
        <tr>
          {visibleColumns.map((column) => (
            <th
              key={column.id}
              className="border border-slate-300 px-3 py-3 font-bold uppercase"
              style={{
                width: column.width,
                textAlign: column.align,
                color: "#0f172a",
              }}
            >
              {translate(column.label)}
            </th>
          ))}
        </tr>
      </thead>

      <tbody>
        {runtime.rows.map((row, index) => (
          <tr key={index} className={index % 2 === 1 ? "bg-slate-50" : ""}>
            {visibleColumns.map((column) => (
              <td
                key={column.id}
                className="border border-slate-200 px-3 py-3"
                style={{ textAlign: column.align }}
              >
                {row[column.id] || ""}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function getBankRows(
  preview: boolean,
  bankDetails?: Props["bankDetails"],
): Array<[string, string]> {
  const previewBankDetails = preview
    ? {
        accountName: "ACME Corporation",
        bankName: "International Bank",
        accountNumber: "1234567890",
        swift: "IB123456",
        iban: "GB29 NWBK 6016 1331 9268 19",
        branch: "789 Bank Street, Financial District, Metro City",
      }
    : null;
  const sourceBankDetails = bankDetails ?? previewBankDetails;

  if (!sourceBankDetails) return [];

  return [
    ["Bank Name", sourceBankDetails.bankName || "-"],
    ["Account Name", sourceBankDetails.accountName || "-"],
    ["Account Number", sourceBankDetails.accountNumber || "-"],
    ["SWIFT Code", sourceBankDetails.swift || "-"],
    ["IBAN", sourceBankDetails.iban || "-"],
    ["Branch Address", sourceBankDetails.branch || "-"],
  ];
}

function ModernPaymentInformation({
  preview,
  bankDetails,
}: {
  preview: boolean;
  bankDetails?: Props["bankDetails"];
}) {
  const fields = getBankRows(preview, bankDetails);

  if (!fields.length) return null;

  return (
    <section>
      <h3 className="text-[16px] font-bold uppercase text-[#116dff]">
        - Payment Information
      </h3>

      <div className="mt-12 space-y-4 text-[14px] leading-6">
        {fields.map(([labelText, value]) => (
          <p key={labelText}>
            <span className="inline-block min-w-[130px] text-slate-700">
              {translate(labelText)}:
            </span>
            <span>{value}</span>
          </p>
        ))}
      </div>
    </section>
  );
}

function MinimalistCanvas({
  primaryColor,
  radius,
  settings,
  theme: _theme,
  visibleColumns,
  preview,
  bankDetails,
}: {
  primaryColor: string;
  radius: string;
  settings: DesignerSettings;
  theme: PresetTheme;
  visibleColumns: DesignerSettings["lineItemColumns"];
  preview: boolean;
  bankDetails?: Props["bankDetails"];
}) {
  const runtime = useContext(DesignerRuntimeContext);
  return (
    <div
      className="mx-auto min-h-[1060px] w-full max-w-[1040px] bg-white px-7 py-10"
      style={{
        border: "none",
        boxShadow: "none",
        color: "#18324f",
        fontFamily: "Arial, sans-serif",
        fontSize: settings.fontSize,
      }}
    >
      <header className="grid grid-cols-[1fr_310px] gap-8">
        <div>
          <h2 className="text-[24px] font-bold text-slate-950">
            {settings.companyName}
          </h2>

          <div className="mt-6 space-y-3 text-[14px] leading-5 text-slate-600">
            {settings.showCompanyAddress && (
              <p>
                {companyLabel(settings, "Address")}
                {settings.companyAddress}
              </p>
            )}
            {settings.showTaxId && (
              <p>
                {settings.taxNumber}
              </p>
            )}
            {settings.showCompanyPhone && (
              <p>
                {companyLabel(settings, "Ph No")}
                {settings.companyPhone}
              </p>
            )}
            {settings.showCompanyEmail && (
              <p>
                {companyLabel(settings, "Email")}
                {settings.companyEmail}
              </p>
            )}
          </div>
        </div>

        <div className="relative text-right">
          <div className="absolute right-0 top-0 text-[26px] font-bold uppercase tracking-wide text-slate-100">
            Invoice
          </div>

          <h1 className="relative text-[16px] font-bold text-slate-950">
            Tax Invoice
          </h1>

          <div className="relative mt-9 space-y-4 text-[14px]">
            {settings.documentFieldSettings.invoiceNumber.enabled &&
              settings.documentFieldSettings.invoiceNumber.showField && (
                <p>
                  <span className="text-slate-600">
                    {translate(settings.documentFieldSettings.invoiceNumber.label)}:{" "}
                  </span>
                  <b>{runtime.documentFieldValues.invoiceNumber}</b>
                </p>
              )}
            {settings.documentFieldSettings.invoiceDate.enabled &&
              settings.documentFieldSettings.invoiceDate.showField && (
                <p>
                  <span className="text-slate-600">
                    {translate(settings.documentFieldSettings.invoiceDate.label)}:{" "}
                  </span>
                  <b>{runtime.documentFieldValues.invoiceDate}</b>
                </p>
              )}
          </div>

          {settings.displayLogo && (
            <div className="relative mt-8 text-center text-[14px] text-slate-950">
              {translate("Company Logo")}
            </div>
          )}
        </div>
      </header>

      <section className="mt-11">
        <p className="text-[12px] font-bold uppercase tracking-wide text-slate-400">
          Bill To
        </p>
        {settings.showCustomerName && (
          <p className="mt-3 text-[14px]">
            {translate(settings.customerNameLabel)}: {settings.customerName}
          </p>
        )}

        <div className="mt-16 grid max-w-[700px] grid-cols-2 gap-x-20 gap-y-12 text-[14px] leading-6">
          {settings.showCustomerAddress && (
            <div>
              <p className="mb-4 text-[14px] font-bold uppercase text-slate-600">
                Address
              </p>
              <p className="max-w-[250px]">{settings.customerAddress}</p>
            </div>
          )}

          {settings.showCustomerTaxId && (
            <div>
              <p className="mb-4 text-[14px] font-bold uppercase text-slate-600">
                Tax ID
              </p>
              <p>{runtime.customerTaxId}</p>
            </div>
          )}

          {settings.showCustomerPhone && (
            <div>
              <p className="mb-4 text-[14px] font-bold uppercase text-slate-600">
                Phone
              </p>
              <p>{settings.customerPhone}</p>
            </div>
          )}

          {settings.showCustomerEmail && (
            <div>
              <p className="mb-4 text-[14px] font-bold uppercase text-slate-600">
                Email
              </p>
              <p>{settings.customerEmail}</p>
            </div>
          )}
        </div>
      </section>

      <MinimalistItemsTable visibleColumns={visibleColumns} />

      <div className="mt-4 grid grid-cols-[1fr_300px] gap-14">
        <div>
          {settings.showBankDetails && getBankRows(preview, bankDetails).length > 0 && (
            <section>
              <h3 className="text-[12px] font-bold uppercase text-slate-400">
                {translate("Payment Details")}
              </h3>
              <div className="mt-16 space-y-4 text-[14px] leading-6">
                {getBankRows(preview, bankDetails).map(([labelText, value]) => (
                  <p key={labelText}>
                    <span className="inline-block min-w-[130px] text-slate-700">
                      {translate(labelText)}:
                    </span>
                    <span>{value}</span>
                  </p>
                ))}
              </div>
            </section>
          )}
        </div>

        {settings.showTotals && (
          <PaymentTotals
            primaryColor={primaryColor}
            radius={radius}
            settings={settings}
          />
        )}
      </div>

      <div className="mt-12">
        {settings.showPaymode && (
          <div className="text-[14px] leading-6">
            <p className="text-[14px] text-slate-600">{translate("PayMode")} :</p>
            <p className="text-slate-950">{translate(runtime.payMode)}</p>
          </div>
        )}

        {settings.showNarration && (
          <div className="mt-8 text-[14px] leading-6">
            <p className="text-[14px] text-slate-600">{translate("Narration")} :</p>
            <p className="text-slate-950">{translate(runtime.narration)}</p>
          </div>
        )}
      </div>

      {settings.showTerms && (
        <section className="mt-16 border-t border-slate-200 pt-7">
          <h3 className="font-serif text-[18px] font-bold text-slate-950">
            {translate("Terms & Conditions")}
          </h3>
          <p className="mt-4 font-serif text-[15px] leading-6">
            {translate(runtime.terms)}
          </p>
        </section>
      )}
    </div>
  );
}

function MinimalistItemsTable({
  visibleColumns,
}: {
  visibleColumns: DesignerSettings["lineItemColumns"];
}) {
  const runtime = useContext(DesignerRuntimeContext);
  return (
    <table className="mt-10 w-full border-collapse text-[13px]">
      <thead>
        <tr>
          {visibleColumns.map((column) => (
            <th
              key={column.id}
              className="border-b border-slate-100 px-4 py-4 font-normal uppercase text-slate-600"
              style={{
                width: column.width,
                textAlign: column.align,
              }}
            >
              {translate(column.label)}
            </th>
          ))}
        </tr>
      </thead>

      <tbody>
        {runtime.rows.map((row) => (
          <tr key={row.sl}>
            {visibleColumns.map((column) => (
              <td
                key={column.id}
                className="border border-slate-200 px-4 py-5"
                style={{ textAlign: column.align }}
              >
                {row[column.id] || ""}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ProfessionalCanvas({
  primaryColor,
  radius,
  settings,
  theme: _theme,
  visibleColumns,
  preview,
  bankDetails,
}: {
  primaryColor: string;
  radius: string;
  settings: DesignerSettings;
  theme: PresetTheme;
  visibleColumns: DesignerSettings["lineItemColumns"];
  preview: boolean;
  bankDetails?: Props["bankDetails"];
}) {
  const runtime = useContext(DesignerRuntimeContext);
  return (
    <div
      className="mx-auto min-h-[1220px] w-full max-w-[1040px] bg-white px-12 py-12"
      style={{
        border: "1px solid #dbe3ef",
        boxShadow: "none",
        color: "#0f2743",
        fontFamily: "Inter, Arial, sans-serif",
        fontSize: settings.fontSize,
      }}
    >
      <header className="grid grid-cols-[1fr_360px] gap-10">
        <div>
          <h2 className="text-[24px] font-bold text-slate-950">
            {settings.companyName}
          </h2>
          <div className="mt-6 space-y-3 text-[14px] leading-5 text-slate-600">
            {settings.showCompanyAddress && (
              <p>
                {companyLabel(settings, "Address")}
                {settings.companyAddress}
              </p>
            )}
            {settings.showTaxId && (
              <p>
                {settings.taxNumber}
              </p>
            )}
            {settings.showCompanyPhone && (
              <p>
                {companyLabel(settings, "Ph No")}
                {settings.companyPhone}
              </p>
            )}
            {settings.showCompanyEmail && (
              <p>
                {companyLabel(settings, "Email")}
                {settings.companyEmail}
              </p>
            )}
          </div>
        </div>

        <div className="text-right">
          <h1 className="text-[26px] font-bold uppercase tracking-wide text-[#2563eb]">
            TAX INVOICE
          </h1>

          <div className="mt-12 space-y-4 text-[14px]">
            {settings.documentFieldSettings.invoiceNumber.enabled &&
              settings.documentFieldSettings.invoiceNumber.showField && (
                <p>
                  <span className="text-slate-600">
                    {translate(settings.documentFieldSettings.invoiceNumber.label)}:{" "}
                  </span>
                  <b>{runtime.documentFieldValues.invoiceNumber}</b>
                </p>
              )}
            {settings.documentFieldSettings.invoiceDate.enabled &&
              settings.documentFieldSettings.invoiceDate.showField && (
                <p>
                  <span className="text-slate-600">
                    {translate(settings.documentFieldSettings.invoiceDate.label)}:{" "}
                  </span>
                  <b>{runtime.documentFieldValues.invoiceDate}</b>
                </p>
              )}
          </div>

          {settings.displayLogo && (
            <div className="mt-8 text-center text-[14px] text-slate-950">
              {translate("Company Logo")}
            </div>
          )}
        </div>
      </header>

      <div className="mt-8 h-px bg-slate-200" />

      <section className="mt-4 rounded-md border border-slate-100 bg-white p-4 shadow-sm">
        <p className="text-[14px] font-bold uppercase text-[#2563eb]">
          Bill To
        </p>

        {settings.showCustomerName && (
          <p className="mt-4 text-[16px] font-bold text-slate-950">
            {translate(settings.customerNameLabel)}: {settings.customerName}
          </p>
        )}

        <div className="mt-10 grid max-w-[680px] grid-cols-[1fr_1fr_1fr] gap-x-10 gap-y-4 text-[14px] leading-6">
          {settings.showCustomerAddress && (
            <p className="col-span-3">
              <span className="text-slate-600">
                {translate(settings.customerAddressLabel)}:{" "}
              </span>
              {settings.customerAddress}
            </p>
          )}
          {settings.showCustomerTaxId && (
            <p>
              <span className="text-slate-600">
                {translate(settings.customerTaxIdLabel)}:{" "}
              </span>
              {runtime.customerTaxId}
            </p>
          )}
          {settings.showCustomerPhone && (
            <p>
              <span className="text-slate-600">Tel: </span>
              {settings.customerPhone}
            </p>
          )}
          {settings.showCustomerEmail && (
            <p>
              <span className="text-slate-600">
                {translate(settings.customerEmailLabel)}:{" "}
              </span>
              <br />
              {settings.customerEmail}
            </p>
          )}
        </div>
      </section>

      <ProfessionalItemsTable visibleColumns={visibleColumns} />

      <div className="mt-12 grid grid-cols-[1fr_160px_300px] gap-12">
        {settings.showBankDetails && (
          <ProfessionalBankDetails
            preview={preview}
            bankDetails={bankDetails}
          />
        )}

        {settings.showNarration && (
          <div className="text-[14px] leading-6">
            <p className="text-[14px] text-slate-600">{translate("Narration")} :</p>
            <p className="text-slate-950">{translate(runtime.narration)}</p>
          </div>
        )}

        {settings.showTotals && (
          <PaymentTotals
            primaryColor={primaryColor}
            radius={radius}
            settings={settings}
          />
        )}
      </div>

      <div className="mt-14 border-t border-slate-200 pt-7">
        {settings.showTerms && (
          <section>
            <p className="text-[14px] font-bold text-[#2563eb]">
              {translate("Terms & Conditions")}
            </p>

            <div className="mt-10 pl-5">
              <h3 className="font-serif text-[18px] font-bold text-slate-950">
                {translate("Terms & Conditions")}
              </h3>
              <p className="mt-4 font-serif text-[15px] leading-6">
                {translate(runtime.terms)}
              </p>
            </div>
          </section>
        )}

        {settings.showPaymode && (
          <div className="mt-12 text-[14px] leading-6">
            <p className="text-[14px] text-slate-600">{translate("PayMode")} :</p>
            <p className="text-slate-950">{translate(runtime.payMode)}</p>
          </div>
        )}

        {settings.showNarration && (
          <div className="mt-8 text-[14px] leading-6">
            <p className="text-[14px] text-slate-600">{translate("Narration")} :</p>
            <p className="text-slate-950">{translate(runtime.narration)}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function ProfessionalItemsTable({
  visibleColumns,
}: {
  visibleColumns: DesignerSettings["lineItemColumns"];
}) {
  const runtime = useContext(DesignerRuntimeContext);
  return (
    <table className="mt-3 w-full border-collapse overflow-hidden rounded-md border-l-4 border-l-[#2563eb] text-[13px]">
      <thead>
        <tr>
          {visibleColumns.map((column) => (
            <th
              key={column.id}
              className="border border-slate-200 px-4 py-4 font-bold uppercase text-slate-950"
              style={{
                width: column.width,
                textAlign: column.align,
              }}
            >
              {translate(column.label)}
            </th>
          ))}
        </tr>
      </thead>

      <tbody>
        {runtime.rows.map((row) => (
          <tr key={row.sl}>
            {visibleColumns.map((column) => (
              <td
                key={column.id}
                className="border border-slate-200 px-4 py-4"
                style={{ textAlign: column.align }}
              >
                {row[column.id] || ""}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ProfessionalBankDetails({
  preview,
  bankDetails,
}: {
  preview: boolean;
  bankDetails?: Props["bankDetails"];
}) {
  const fields = getBankRows(preview, bankDetails);

  if (!fields.length) return null;

  return (
    <section className="space-y-4 text-[14px] leading-6">
      {fields.map(([labelText, value]) => (
        <p key={labelText}>
          <span className="inline-block min-w-[125px] text-slate-700">
            {translate(labelText)}:
          </span>
          <span>{value}</span>
        </p>
      ))}
    </section>
  );
}

function SquadraBusinessCanvas({
  primaryColor: _primaryColor,
  radius: _radius,
  settings,
  visibleColumns,
  preview,
  bankDetails,
}: {
  primaryColor: string;
  radius: string;
  settings: DesignerSettings;
  visibleColumns: DesignerSettings["lineItemColumns"];
  preview: boolean;
  bankDetails?: Props["bankDetails"];
}) {
  const runtime = useContext(DesignerRuntimeContext);
  return (
    <div
      className="mx-auto min-h-[1120px] w-full max-w-[1040px] rounded-lg bg-white px-7 py-5"
      style={{
        border: "1px solid #dbe3ef",
        boxShadow: "none",
        color: "#102a43",
        fontFamily: "Inter, Arial, sans-serif",
        fontSize: settings.fontSize,
      }}
    >
      <header>
        {settings.displayLogo && (
          <div className="text-[14px] leading-5 text-slate-950">
            {translate("Company Logo")}
          </div>
        )}

        <div className="mt-14 space-y-3 text-[14px] leading-5">
          {settings.documentFieldSettings.invoiceNumber.enabled &&
            settings.documentFieldSettings.invoiceNumber.showField && (
              <p className="grid w-[270px] grid-cols-[135px_1fr] gap-3">
                <span className="text-slate-600">
                  {translate(settings.documentFieldSettings.invoiceNumber.label)}:
                </span>
                <b>{runtime.documentFieldValues.invoiceNumber}</b>
              </p>
            )}
          {settings.documentFieldSettings.invoiceDate.enabled &&
            settings.documentFieldSettings.invoiceDate.showField && (
              <p className="grid w-[270px] grid-cols-[135px_1fr] gap-3">
                <span className="text-slate-600">
                  {translate(settings.documentFieldSettings.invoiceDate.label)}:
                </span>
                <b>{runtime.documentFieldValues.invoiceDate}</b>
              </p>
            )}
        </div>
      </header>

      <div className="mt-24 grid grid-cols-2 gap-24">
        <section>
          <h2 className="text-[24px] font-bold text-slate-950">
            {settings.companyName}
          </h2>

          <div className="mt-7 space-y-4 text-[14px] leading-5 text-slate-600">
            {settings.showCompanyAddress && (
              <p>
                {companyLabel(settings, "Address")}
                {settings.companyAddress}
              </p>
            )}
            {settings.showTaxId && (
              <p>
                {settings.taxNumber}
              </p>
            )}
            {settings.showCompanyPhone && (
              <p>
                {companyLabel(settings, "Ph No")}
                {settings.companyPhone}
              </p>
            )}
            {settings.showCompanyEmail && (
              <p>
                {companyLabel(settings, "Email")}
                {settings.companyEmail}
              </p>
            )}
          </div>
        </section>

        <section className="pt-2 text-[14px] leading-6">
          {settings.showCustomerName && (
            <p className="text-[16px] font-bold text-slate-950">
              {translate(settings.customerNameLabel)}: {settings.customerName}
            </p>
          )}
          {settings.showCustomerAccountNo && (
            <p className="mt-3">
              {translate(settings.customerAccountNoLabel)}: {runtime.customerAccountNo}
            </p>
          )}
          {settings.showCustomerAddress && (
            <p>
              {translate(settings.customerAddressLabel)}: {settings.customerAddress}
            </p>
          )}
          {settings.showCustomerTaxId && (
            <p>{translate(settings.customerTaxIdLabel)}: {runtime.customerTaxId}</p>
          )}
          {settings.showCustomerPhone && (
            <p>
              {translate(settings.customerPhoneLabel)}: {settings.customerPhone}
            </p>
          )}
          {settings.showCustomerEmail && (
            <p>
              {translate(settings.customerEmailLabel)}: {settings.customerEmail}
            </p>
          )}
        </section>
      </div>

      <SquadraItemsTable visibleColumns={visibleColumns} />

      <div className="mt-12 grid grid-cols-[1fr_160px_330px] gap-10">
        <div>
          {settings.showTerms && (
            <section>
              <h3 className="font-serif text-[16px] font-bold text-slate-950">
                {translate("Terms & Conditions")}
              </h3>
              <p className="mt-4 font-serif text-[13px] leading-6">
                {translate(runtime.terms)}
              </p>
            </section>
          )}

          {settings.showBankDetails && getBankRows(preview, bankDetails).length > 0 && (
            <section className="mt-52 space-y-4 text-[14px] leading-6">
              {getBankRows(preview, bankDetails).map(([labelText, value]) => (
                <p key={labelText}>
                  <span className="inline-block min-w-[120px] text-slate-700">
                    {translate(labelText)}:
                  </span>
                  <span>{value}</span>
                </p>
              ))}
            </section>
          )}
        </div>

        <div className="pt-[330px] text-[14px] leading-6">
          {settings.showPaymode && (
            <div>
              <p className="text-slate-600">{translate("PayMode")} :</p>
              <p>{translate(runtime.payMode)}</p>
            </div>
          )}

          {settings.showNarration && (
            <div className="mt-4">
              <p className="text-slate-600">{translate("Narration")} :</p>
              <p>{translate(runtime.narration)}</p>
            </div>
          )}
        </div>

        <div>
          {settings.showTotals && <SquadraTotals settings={settings} />}

          <div className="mt-3 grid h-[240px] border border-slate-950 text-center text-[14px]">
            <div className="border-b border-slate-950 py-3 font-bold">
              Authorized Signatory
            </div>
            <div className="flex flex-col items-center justify-end pb-8">
              <p>{translate("Signature With Stamp")}</p>
              <p className="mt-4 text-xs text-slate-500">{translate("Signature")}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SquadraTotals({ settings }: { settings: DesignerSettings }) {
  const runtime = useContext(DesignerRuntimeContext);
  const totals: { field: DesignerPaymentFieldSetting; value: string }[] = [
    { field: settings.totalFieldSettings.subtotal, value: runtime.totals.subtotal },
    { field: settings.totalFieldSettings.discount, value: runtime.totals.discount },
    {
      field: settings.totalFieldSettings.totalBeforeVat,
      value: runtime.totals.totalBeforeVat,
    },
    { field: settings.totalFieldSettings.vatAmount, value: runtime.totals.vatAmount },
    {
      field: settings.totalFieldSettings.additionalCharges,
      value: runtime.totals.additionalCharges,
    },
    { field: settings.totalFieldSettings.roundOff, value: runtime.totals.roundOff },
    { field: settings.totalFieldSettings.netAmount, value: runtime.totals.netAmount },
  ];

  return (
    <div className="rounded-none bg-white px-4 py-3 text-[14px] shadow-md">
      {totals.map(({ field, value }) => {
        if (!field.enabled) return null;

        const isNetAmount = field === settings.totalFieldSettings.netAmount;

        return (
          <div
            key={field.label}
            className="flex min-h-[38px] items-center justify-between gap-8"
          >
            <span className={isNetAmount ? "font-bold text-slate-950" : ""}>
              {translate(field.label)}
            </span>
            <span className="font-bold text-slate-700">{value}</span>
          </div>
        );
      })}
    </div>
  );
}

function SquadraItemsTable({
  visibleColumns,
}: {
  visibleColumns: DesignerSettings["lineItemColumns"];
}) {
  const runtime = useContext(DesignerRuntimeContext);
  return (
    <table className="mt-8 w-full border-collapse text-[13px]">
      <thead>
        <tr className="bg-[#f7f7f7]">
          {visibleColumns.map((column) => (
            <th
              key={column.id}
              className="border-b border-slate-200 px-4 py-4 font-bold text-slate-950"
              style={{
                width: column.width,
                textAlign: column.align,
              }}
            >
              {translate(column.label)}
            </th>
          ))}
        </tr>
      </thead>

      <tbody>
        {runtime.rows.map((row, index) => (
          <tr key={row.sl} className={index % 2 === 1 ? "bg-slate-50" : ""}>
            {visibleColumns.map((column) => (
              <td
                key={column.id}
                className="border border-slate-200 px-4 py-4"
                style={{ textAlign: column.align }}
              >
                {row[column.id] || ""}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function DotMatrixCanvas({
  primaryColor: _primaryColor,
  radius: _radius,
  settings,
  visibleColumns,
  preview,
  bankDetails,
}: {
  primaryColor: string;
  radius: string;
  settings: DesignerSettings;
  visibleColumns: DesignerSettings["lineItemColumns"];
  preview: boolean;
  bankDetails?: Props["bankDetails"];
}) {
  const runtime = useContext(DesignerRuntimeContext);
  return (
    <div
      className="mx-auto min-h-[1320px] w-full max-w-[1040px] bg-white px-8 py-14"
      style={{
        borderLeft: "3px dotted #d1d5db",
        borderRight: "3px dotted #d1d5db",
        boxShadow: "none",
        color: "#102a43",
        fontFamily: "Arial, sans-serif",
        fontSize: settings.fontSize,
      }}
    >
      <section className="ml-10">
        <h2 className="text-[24px] font-bold text-slate-950">
          {settings.companyName}
        </h2>

        <div className="mt-7 space-y-4 text-[14px] leading-5 text-slate-600">
          {settings.showCompanyAddress && (
            <p>
              {companyLabel(settings, "Address")}
              {settings.companyAddress}
            </p>
          )}
          {settings.showTaxId && (
            <p>
              {settings.taxNumber}
            </p>
          )}
          {settings.showCompanyPhone && (
            <p>
              {companyLabel(settings, "Ph No")}
              {settings.companyPhone}
            </p>
          )}
          {settings.showCompanyEmail && (
            <p>
              {companyLabel(settings, "Email")}
              {settings.companyEmail}
            </p>
          )}
        </div>
      </section>

      <h1 className="mt-20 text-center text-[14px] font-bold uppercase text-slate-600">
        Credit Invoice
      </h1>

      <section className="mx-6 mt-8 grid min-h-[170px] grid-cols-[1fr_360px] border border-slate-300 text-[14px] leading-6">
        <div className="p-0">
          {settings.showCustomerName && (
            <p className="text-[16px] font-bold text-slate-950">
              {translate(settings.customerNameLabel)}: {settings.customerName}
            </p>
          )}
          {settings.showCustomerAccountNo && (
            <p className="mt-3">
              {translate(settings.customerAccountNoLabel)}: {runtime.customerAccountNo}
            </p>
          )}
          {settings.showCustomerAddress && (
            <p>
              {translate(settings.customerAddressLabel)}: {settings.customerAddress}
            </p>
          )}
          {settings.showCustomerTaxId && (
            <p>{translate(settings.customerTaxIdLabel)}: {runtime.customerTaxId}</p>
          )}
          {settings.showCustomerPhone && (
            <p>
              {translate(settings.customerPhoneLabel)}: {settings.customerPhone}
            </p>
          )}
          {settings.showCustomerEmail && (
            <p>
              {translate(settings.customerEmailLabel)}: {settings.customerEmail}
            </p>
          )}
        </div>

        <div className="flex flex-col items-start justify-center gap-4 pr-16 text-right">
          {settings.documentFieldSettings.invoiceNumber.enabled &&
            settings.documentFieldSettings.invoiceNumber.showField && (
              <p className="grid w-full grid-cols-[140px_1fr] gap-3">
                <span className="text-slate-600">
                  {translate(settings.documentFieldSettings.invoiceNumber.label)}:
                </span>
                <b>{runtime.documentFieldValues.invoiceNumber}</b>
              </p>
            )}
          {settings.documentFieldSettings.invoiceDate.enabled &&
            settings.documentFieldSettings.invoiceDate.showField && (
              <p className="grid w-full grid-cols-[140px_1fr] gap-3">
                <span className="text-slate-600">
                  {translate(settings.documentFieldSettings.invoiceDate.label)}:
                </span>
                <b>{runtime.documentFieldValues.invoiceDate}</b>
              </p>
            )}
        </div>
      </section>

      <DotMatrixItemsTable visibleColumns={visibleColumns} />

      <div className="mx-10 mt-12 grid grid-cols-[1fr_320px] gap-16">
        <div>
          {settings.showBankDetails && getBankRows(preview, bankDetails).length > 0 && (
            <section className="space-y-5 text-[14px] leading-6">
              {getBankRows(preview, bankDetails).map(([labelText, value]) => (
                <p key={labelText}>
                  <span className="inline-block min-w-[120px] text-slate-700">
                  {translate(labelText)}:
                  </span>
                  <span>{value}</span>
                </p>
              ))}
            </section>
          )}

          {settings.showPaymode && (
            <div className="mt-10 text-[14px] leading-6">
              <p className="text-slate-600">{translate("PayMode")} :</p>
              <p>{translate(runtime.payMode)}</p>
            </div>
          )}

          {settings.showNarration && (
            <div className="mt-7 text-[14px] leading-6">
              <p className="text-slate-600">{translate("Narration")} :</p>
              <p>{translate(runtime.narration)}</p>
            </div>
          )}

          {settings.showTerms && (
            <section className="mt-10 pl-4">
              <h3 className="font-serif text-[16px] font-bold text-slate-950">
                {translate("Terms & Conditions")}
              </h3>
              <p className="mt-4 font-serif text-[13px] leading-6">
                {translate(runtime.terms)}
              </p>
            </section>
          )}
        </div>

        {settings.showTotals && <SquadraTotals settings={settings} />}
      </div>

      <footer className="mx-5 mt-20 border-t border-slate-300 pt-4 text-[12px] leading-6 text-slate-950">
        <div className="grid grid-cols-2 gap-10">
          <div>
            <p className="font-bold">{translate("Thank You")}</p>
            <p className="font-bold">{translate("Visit Again")}</p>
            <p className="mt-5">{translate("Received By")}:</p>
            <div className="mt-4 h-px w-52 bg-slate-950" />
          </div>

          <div className="text-right">
            <p>{translate("For")}:</p>
            <p>{settings.companyName}</p>
            <div className="ml-auto mt-5 h-px w-52 bg-slate-950" />
            <p>{translate("Authorised Signatory")}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

function DotMatrixItemsTable({
  visibleColumns,
}: {
  visibleColumns: DesignerSettings["lineItemColumns"];
}) {
  const runtime = useContext(DesignerRuntimeContext);
  return (
    <table className="mx-6 mt-4 w-[calc(100%-3rem)] border-collapse text-[13px]">
      <thead>
        <tr className="bg-[#f7f7f7]">
          {visibleColumns.map((column) => (
            <th
              key={column.id}
              className="border border-slate-300 px-3 py-4 font-bold text-slate-950"
              style={{
                width: column.width,
                textAlign: column.align,
              }}
            >
              {translate(column.label)}
            </th>
          ))}
        </tr>
      </thead>

      <tbody>
        {runtime.rows.map((row, index) => (
          <tr key={row.sl} className={index % 2 === 1 ? "bg-slate-50" : ""}>
            {visibleColumns.map((column) => (
              <td
                key={column.id}
                className="border border-slate-200 px-3 py-4"
                style={{ textAlign: column.align }}
              >
                {row[column.id] || ""}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

type PresetTheme = {
  borderRadius: number;
  fontFamily: CSSProperties["fontFamily"];
  headerLayout: "grid" | "stack";
  headingColor: string;
  mutedTextColor: string;
  pageBackground: string;
  pageBorder: string;
  pageRadius: number;
  pageShadow: string;
  primaryColor: string;
  sectionBackground: string;
  sectionBorder: string;
  tableBorderColor: string;
  tableHeaderBackground: string;
  tableHeaderColor: string;
  textColor: string;
};

function getPresetTheme(settings: DesignerSettings): PresetTheme {
  const themes: Record<DesignerSettings["preset"], PresetTheme> = {
    minimal: {
      borderRadius: 2,
      fontFamily: "Arial, sans-serif",
      headerLayout: "grid",
      headingColor: "#0f172a",
      mutedTextColor: "#64748b",
      pageBackground: "#ffffff",
      pageBorder: "1px solid #e2e8f0",
      pageRadius: 4,
      pageShadow: "none",
      primaryColor: "#0f172a",
      sectionBackground: "#ffffff",
      sectionBorder: "1px solid #e2e8f0",
      tableBorderColor: "#cbd5e1",
      tableHeaderBackground: "transparent",
      tableHeaderColor: "#0f172a",
      textColor: "#1f2937",
    },
    modern: {
      borderRadius: settings.borderRadius,
      fontFamily: "Inter, Arial, sans-serif",
      headerLayout: "grid",
      headingColor: "#061b3a",
      mutedTextColor: "#64748b",
      pageBackground: "#ffffff",
      pageBorder: "none",
      pageRadius: 8,
      pageShadow: "0 18px 45px rgba(15, 23, 42, 0.12)",
      primaryColor: "#0072bc",
      sectionBackground: "#f1f7ff",
      sectionBorder: "1px solid #bfdbfe",
      tableBorderColor: "#bfdbfe",
      tableHeaderBackground: "#0072bc",
      tableHeaderColor: "#ffffff",
      textColor: "#1f2d3d",
    },
    minimalist: {
      borderRadius: 0,
      fontFamily: "Arial, sans-serif",
      headerLayout: "stack",
      headingColor: "#111827",
      mutedTextColor: "#6b7280",
      pageBackground: "#ffffff",
      pageBorder: "none",
      pageRadius: 0,
      pageShadow: "none",
      primaryColor: "#111827",
      sectionBackground: "#ffffff",
      sectionBorder: "0",
      tableBorderColor: "#e5e7eb",
      tableHeaderBackground: "#ffffff",
      tableHeaderColor: "#111827",
      textColor: "#111827",
    },
    professional: {
      borderRadius: 6,
      fontFamily: "Inter, Arial, sans-serif",
      headerLayout: "grid",
      headingColor: "#172554",
      mutedTextColor: "#475569",
      pageBackground: "#ffffff",
      pageBorder: "1px solid #dbeafe",
      pageRadius: 6,
      pageShadow: "0 12px 28px rgba(30, 64, 175, 0.12)",
      primaryColor: "#1d4ed8",
      sectionBackground: "#f8fafc",
      sectionBorder: "1px solid #dbeafe",
      tableBorderColor: "#cbd5e1",
      tableHeaderBackground: "#1d4ed8",
      tableHeaderColor: "#ffffff",
      textColor: "#1e293b",
    },
    squadraBusiness: {
      borderRadius: 10,
      fontFamily: "Inter, Arial, sans-serif",
      headerLayout: "grid",
      headingColor: "#312e81",
      mutedTextColor: "#64748b",
      pageBackground: "#fdfcff",
      pageBorder: "1px solid #ddd6fe",
      pageRadius: 10,
      pageShadow: "0 16px 38px rgba(76, 29, 149, 0.14)",
      primaryColor: "#6d28d9",
      sectionBackground: "#f5f3ff",
      sectionBorder: "1px solid #ddd6fe",
      tableBorderColor: "#ddd6fe",
      tableHeaderBackground: "#6d28d9",
      tableHeaderColor: "#ffffff",
      textColor: "#312e81",
    },
    dotMatrix: {
      borderRadius: 0,
      fontFamily: "'Courier New', monospace",
      headerLayout: "stack",
      headingColor: "#111827",
      mutedTextColor: "#374151",
      pageBackground: "#fffef7",
      pageBorder: "1px dashed #111827",
      pageRadius: 0,
      pageShadow: "none",
      primaryColor: "#111827",
      sectionBackground: "#fffef7",
      sectionBorder: "1px dashed #111827",
      tableBorderColor: "#111827",
      tableHeaderBackground: "#fffef7",
      tableHeaderColor: "#111827",
      textColor: "#111827",
    },
  };

  return themes[settings.preset] || themes.minimal;
}

function companyLabel(settings: DesignerSettings, text: string) {
  return settings.showCompanyFieldLabels ? `${text}: ` : "";
}

function DocumentDetails({
  settings,
  theme,
}: {
  settings: DesignerSettings;
  theme: PresetTheme;
}) {
  const runtime = useContext(DesignerRuntimeContext);
  const fields = Object.entries(settings.documentFieldSettings) as [
    DesignerDocumentFieldKey,
    DesignerSettings["documentFieldSettings"][DesignerDocumentFieldKey],
  ][];

  const visibleFields = fields.filter(
    ([, field]) => field.enabled && field.showField,
  );

  if (!visibleFields.length) return null;

  return (
    <div
      className="mt-20"
      style={{
        backgroundColor: settings.documentLayoutBackgroundColor,
        border: settings.documentLayoutBorderEnabled
          ? `1px solid ${theme.tableBorderColor}`
          : "none",
        borderRadius: settings.documentLayoutBorderRadius,
        boxShadow: resolveShadow(settings.documentLayoutBoxShadow),
        margin: settings.documentLayoutMargin,
        padding: settings.documentLayoutPadding,
      }}
    >
      <div
        className={
          settings.documentLayoutType === "grid" ? "grid grid-cols-2" : "grid"
        }
        style={{
          columnGap: settings.documentLayoutFieldSpacing,
          rowGap: settings.documentLayoutRowSpacing,
        }}
      >
        {visibleFields.map(([key, field]) => (
          <p
            key={key}
            className="grid grid-cols-[120px_1fr] gap-3"
            style={{
              color: field.color,
              fontSize: field.fontSize,
              fontStyle: field.italic ? "italic" : "normal",
              fontWeight: field.bold ? 700 : 400,
              textAlign: field.alignment,
            }}
          >
            <span style={{ color: theme.mutedTextColor }}>{translate(field.label)}:</span>
            <b>{runtime.documentFieldValues[key]}</b>
          </p>
        ))}
      </div>
    </div>
  );
}

function CustomerDetails({
  settings,
  theme,
}: {
  settings: DesignerSettings;
  theme: PresetTheme;
}) {
  const runtime = useContext(DesignerRuntimeContext);
  return (
    <section
      className="relative mt-16"
      style={{
        backgroundColor: settings.customerDetailsBackgroundColor,
        border: settings.customerDetailsBorderEnabled
          ? `1px solid ${theme.tableBorderColor}`
          : theme.sectionBorder,
        borderRadius: settings.customerDetailsBorderRadius,
        boxShadow: settings.customerDetailsShadowEnabled
          ? "0 10px 24px rgba(15, 23, 42, 0.12)"
          : "none",
        margin: settings.customerDetailsMargin,
        padding: settings.customerDetailsPadding,
        width: `${settings.customerDetailsWidth}%`,
      }}
    >
      <span
        className="absolute -top-3 left-7 px-3 py-1 text-xs font-bold uppercase text-white"
        style={{
          backgroundColor: theme.primaryColor,
          borderRadius: theme.borderRadius,
        }}
      >
        BILL TO
      </span>

      <div
        className="pl-5"
        style={{ borderLeft: `4px solid ${theme.primaryColor}` }}
      >
        {settings.showCustomerName && (
          <p style={customerFieldStyle(settings, "customerName")}>
            {label(
              settings.showCustomerFieldLabels,
              settings.customerNameLabel,
            )}
            {settings.customerName}
          </p>
        )}

        <div className="mt-3 space-y-3">
          {settings.showCustomerAccountNo && (
            <p style={customerFieldStyle(settings, "customerAccountNo")}>
              {label(
                settings.showCustomerFieldLabels,
                settings.customerAccountNoLabel,
              )}
              {runtime.customerAccountNo}
            </p>
          )}

          {settings.showCustomerAddress && (
            <p
              className="whitespace-pre-line"
              style={customerFieldStyle(settings, "customerAddress")}
            >
              {label(
                settings.showCustomerFieldLabels,
                settings.customerAddressLabel,
              )}
              {settings.customerAddress}
            </p>
          )}

          {settings.showCustomerTaxId && (
            <p style={customerFieldStyle(settings, "customerTaxId")}>
              {label(
                settings.showCustomerFieldLabels,
                settings.customerTaxIdLabel,
              )}
              {runtime.customerTaxId}
            </p>
          )}

          {settings.showCustomerPhone && (
            <p style={customerFieldStyle(settings, "customerPhone")}>
              {label(
                settings.showCustomerFieldLabels,
                settings.customerPhoneLabel,
              )}
              {settings.customerPhone}
            </p>
          )}

          {settings.showCustomerEmail && (
            <p style={customerFieldStyle(settings, "customerEmail")}>
              {label(
                settings.showCustomerFieldLabels,
                settings.customerEmailLabel,
              )}
              {settings.customerEmail}
            </p>
          )}
        </div>
      </div>
    </section>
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
          className={`mb-28 flex ${
            settings.logoPosition === "center"
              ? "justify-center"
              : settings.logoPosition === "right"
                ? "justify-end"
                : "justify-start"
          }`}
        >
          <div className="text-[16px] text-slate-900">
            {translate("Company Logo")}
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

      <div className="mt-7 h-px w-full bg-slate-200" />

      <div className="mt-12">
        {settings.showCompanyAddress && (
          <p className="whitespace-pre-line" style={addressStyle}>
            {companyLabel(settings, "Address")}
            {settings.companyAddress}
          </p>
        )}

        <div className="mt-7 grid grid-cols-3 gap-10 text-[14px] leading-6 text-slate-700">
          {settings.showTaxId && (
            <p>
              <span>{settings.taxNumber}</span>
            </p>
          )}

          {settings.showCompanyPhone && (
            <p>
              {settings.showCompanyFieldLabels && (
                <>
                  <span>Tel:</span>
                  <br />
                </>
              )}
              <span>{settings.companyPhone}</span>
            </p>
          )}

          {settings.showCompanyEmail && (
            <p>
              {settings.showCompanyFieldLabels && (
                <>
                  <span>{translate("Email")}:</span>
                  <br />
                </>
              )}
              <span>{settings.companyEmail}</span>
            </p>
          )}
        </div>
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

function customerFieldStyle(
  settings: DesignerSettings,
  key:
    | "customerName"
    | "customerAddress"
    | "customerTaxId"
    | "customerAccountNo"
    | "customerPhone"
    | "customerEmail",
): CSSProperties {
  const prefix = key as keyof DesignerSettings;
  const alignment = settings[`${prefix}Alignment` as keyof DesignerSettings];
  const padding = settings[`${prefix}Padding` as keyof DesignerSettings];
  const margin = settings[`${prefix}Margin` as keyof DesignerSettings];
  const color = settings[`${prefix}Color` as keyof DesignerSettings];
  const fontSize = settings[`${prefix}FontSize` as keyof DesignerSettings];
  const textStyle = settings[`${prefix}TextStyle` as keyof DesignerSettings];
  const fontFamily = settings[`${prefix}FontFamily` as keyof DesignerSettings];
  const letterSpacing =
    settings[`${prefix}LetterSpacing` as keyof DesignerSettings];
  const lineHeight = settings[`${prefix}LineHeight` as keyof DesignerSettings];
  const opacity = settings[`${prefix}Opacity` as keyof DesignerSettings];

  return {
    color: color as string,
    fontFamily: fontFamily as string,
    fontSize: fontSize as number,
    fontStyle: textStyle === "italic" ? "italic" : "normal",
    fontWeight: textStyle === "bold" ? 700 : 400,
    letterSpacing: letterSpacing as number,
    lineHeight: lineHeight as number,
    margin: margin as number,
    opacity: (opacity as number) / 100,
    padding: padding as number,
    textAlign: alignment as CSSProperties["textAlign"],
    textDecoration: textStyle === "underline" ? "underline" : "none",
  };
}

function resolveShadow(value: DesignerSettings["documentLayoutBoxShadow"]) {
  if (value === "sm") return "0 4px 12px rgba(15, 23, 42, 0.08)";
  if (value === "md") return "0 10px 24px rgba(15, 23, 42, 0.12)";
  if (value === "lg") return "0 18px 40px rgba(15, 23, 42, 0.16)";
  return "none";
}

function paymentShadow(intensity: number) {
  if (intensity <= 0) return "none";
  return `0 ${Math.max(4, intensity)}px ${Math.max(
    10,
    intensity * 2,
  )}px rgba(15, 23, 42, ${Math.min(0.24, intensity / 100)})`;
}

function containerStyle(
  container: DesignerSettings["paymentStyles"]["totals"]["container"],
): CSSProperties {
  return {
    backgroundColor: container.backgroundColor,
    border: container.borderEnabled
      ? `${container.borderWidth}px ${container.borderStyle} ${container.borderColor}`
      : "none",
    borderRadius: container.borderRadius,
    boxShadow: paymentShadow(container.shadowIntensity),
    padding: container.padding,
  };
}

function typographyStyle(
  typography: DesignerSettings["paymentStyles"]["totals"]["typography"],
  type: "label" | "value",
): CSSProperties {
  return {
    color: type === "label" ? typography.labelColor : typography.valueColor,
    fontFamily: typography.fontFamily,
    fontSize: type === "label" ? typography.labelSize : typography.valueSize,
    fontStyle: typography.italic ? "italic" : "normal",
    fontWeight: typography.bold ? 700 : 400,
    textDecoration: typography.underline ? "underline" : "none",
  };
}

function PaymentTotals({
  primaryColor: _primaryColor,
  radius: _radius,
  settings,
}: {
  primaryColor: string;
  radius: string;
  settings: DesignerSettings;
}) {
  const runtime = useContext(DesignerRuntimeContext);
  const totalsStyle = settings.paymentStyles.totals;
  const table = totalsStyle.table;
  const justifyClass =
    totalsStyle.alignment === "left"
      ? "justify-start"
      : totalsStyle.alignment === "center"
        ? "justify-center"
        : "justify-end";

  const lineBorder: CSSProperties = table.enabled
    ? {
        borderBottom: table.showHorizontalLines
          ? `${table.borderWidth}px ${table.borderStyle} ${table.borderColor}`
          : "none",
        borderLeft: table.showVerticalLines
          ? `${table.borderWidth}px ${table.borderStyle} ${table.borderColor}`
          : "none",
        borderRight: table.showVerticalLines
          ? `${table.borderWidth}px ${table.borderStyle} ${table.borderColor}`
          : "none",
        marginBottom: totalsStyle.rowSpacing,
        minHeight: totalsStyle.rowHeight,
        padding: table.cellPadding,
      }
    : {
        marginBottom: totalsStyle.rowSpacing,
        minHeight: totalsStyle.rowHeight,
        padding: table.cellPadding,
      };

  return (
    <div className={`flex ${justifyClass}`}>
      <div
        style={{
          ...containerStyle(totalsStyle.container),
          width: totalsStyle.width,
        }}
      >
        <div
          style={
            table.enabled
              ? {
                  borderTop: table.showHorizontalLines
                    ? `${table.borderWidth}px ${table.borderStyle} ${table.borderColor}`
                    : "none",
                }
              : undefined
          }
        >
          <PaymentLine
            setting={settings.totalFieldSettings.subtotal}
            style={lineBorder}
            typography={totalsStyle.typography}
            value={runtime.totals.subtotal}
          />
          <PaymentLine
            setting={settings.totalFieldSettings.discount}
            style={lineBorder}
            typography={totalsStyle.typography}
            value={runtime.totals.discount}
          />
          <PaymentLine
            setting={settings.totalFieldSettings.totalBeforeVat}
            style={lineBorder}
            typography={totalsStyle.typography}
            value={runtime.totals.totalBeforeVat}
          />
          <PaymentLine
            setting={settings.totalFieldSettings.vatAmount}
            style={lineBorder}
            typography={totalsStyle.typography}
            value={runtime.totals.vatAmount}
          />
          <PaymentLine
            setting={settings.totalFieldSettings.additionalCharges}
            style={lineBorder}
            typography={totalsStyle.typography}
            value={runtime.totals.additionalCharges}
          />
          <PaymentLine
            setting={settings.totalFieldSettings.roundOff}
            style={lineBorder}
            typography={totalsStyle.typography}
            value={runtime.totals.roundOff}
          />
        </div>

        {settings.totalFieldSettings.netAmount.enabled && (
          <div
            className="flex justify-between"
            style={{
              minHeight: totalsStyle.rowHeight,
              padding: table.cellPadding,
            }}
          >
            <span
              style={{
                ...typographyStyle(totalsStyle.typography, "label"),
                fontWeight: 700,
              }}
            >
              {settings.totalFieldSettings.netAmount.label}
            </span>
            <span
              style={{
                ...typographyStyle(totalsStyle.typography, "value"),
                fontWeight: 700,
              }}
            >
              {runtime.totals.netAmount}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

function PaymentLine({
  setting,
  style,
  typography,
  value,
}: {
  setting: DesignerPaymentFieldSetting;
  style: CSSProperties;
  typography: DesignerSettings["paymentStyles"]["totals"]["typography"];
  value: string;
}) {
  if (!setting.enabled) return null;

  return (
    <div className="flex justify-between" style={style}>
      <span style={typographyStyle(typography, "label")}>
        {translate(setting.label)}
      </span>
      <span style={typographyStyle(typography, "value")}>{value}</span>
    </div>
  );
}

function TermsAndConditions({ settings }: { settings: DesignerSettings }) {
  const runtime = useContext(DesignerRuntimeContext);
  const terms = settings.paymentStyles.terms;
  const titleStyle = terms.title;

  return (
    <section
      className="mt-16 border-t pt-7"
      style={{
        ...containerStyle(terms.container),
        borderTop: "1px solid #e2e8f0",
      }}
    >
      <p className="mb-10 text-center text-[12px] text-slate-600">
        {translate("Terms & Conditions")}
      </p>

      <h3
        style={{
          color: titleStyle.color,
          fontSize: titleStyle.size,
          fontStyle: titleStyle.italic ? "italic" : "normal",
          fontWeight: titleStyle.bold ? 700 : 400,
          marginBottom: titleStyle.bottomSpacing,
          textAlign: titleStyle.alignment,
          textDecoration: titleStyle.underline ? "underline" : "none",
        }}
      >
        {translate("Terms and Conditions")}
      </h3>

      <p
        style={{
          ...typographyStyle(terms.typography, "value"),
          lineHeight: 1.5,
        }}
      >
        {translate(runtime.terms)}
      </p>
    </section>
  );
}

function BankDetails({
  settings,
  preview,
  bankDetails,
}: {
  settings: DesignerSettings;
  theme: PresetTheme;
  preview: boolean;
  bankDetails?: Props["bankDetails"];
}) {
  const bankStyle = settings.paymentStyles.bank;
  const table = bankStyle.table;
  const previewBankDetails = preview
    ? {
        accountName: "ACME Corporation",
        bankName: "International Bank",
        accountNumber: "1234567890",
        swift: "IB123456",
        iban: "GB29 NWBK 6016 1331 9268 19",
        branch: "789 Bank Street, Financial District, Metro City",
      }
    : null;
  const sourceBankDetails = bankDetails ?? previewBankDetails;

  if (!sourceBankDetails) return null;

  const values: Record<string, string> = {
    accountName: sourceBankDetails.accountName || "-",
    bank: sourceBankDetails.bankName || "-",
    account: sourceBankDetails.accountNumber || "-",
    swiftCode: sourceBankDetails.swift || "-",
    iban: sourceBankDetails.iban || "-",
    branch: sourceBankDetails.branch || "-",
  };
  const labels: Record<string, string> = {
    accountName: "Account Name",
    bank: "Bank Name",
    account: "Account Number",
    swiftCode: "SWIFT Code",
    iban: "IBAN",
    branch: "Branch Address",
  };

  const visibleFields = Object.entries(settings.bankFieldSettings).filter(
    ([, field]) => field.enabled,
  );

  if (!visibleFields.length) return null;

  return (
    <section
      className="text-[14px]"
      style={containerStyle(bankStyle.container)}
    >
      <h3
        className="mb-4 border-b pb-4 font-bold"
        style={{
          color: table.headerTextColor,
          fontSize: 14,
        }}
      >
        {translate("Payment Information")}
      </h3>

      <div
        className={
          bankStyle.layout.columns === "two"
            ? "grid grid-cols-2"
            : "grid max-w-[650px]"
        }
        style={{ gap: Math.max(bankStyle.layout.fieldSpacing, 18) }}
      >
        {visibleFields.map(([key, field]) => (
          <p
            key={key}
            className={
              bankStyle.layout.labelPosition === "top"
                ? "grid"
                : "grid grid-cols-[118px_1fr]"
            }
            style={{
              minHeight: 26,
              rowGap: table.rowSpacing,
            }}
          >
            <span style={typographyStyle(bankStyle.typography, "label")}>
              {translate(labels[key] || field.label)}:
            </span>{" "}
            <b style={typographyStyle(bankStyle.typography, "value")}>
              {values[key]}
            </b>
          </p>
        ))}
      </div>
    </section>
  );
}
