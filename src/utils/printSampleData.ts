// Clearly-labelled SAMPLE document used ONLY by designer previews, so a
// designed template shows representative values instead of raw field keys.
// Never used on a real print path - real prints always bind the saved
// document. Company fields come from the tenant's real profile when
// available so the letterhead part of the preview is accurate.
import { useMemo } from "react";

import type { InvoiceTemplateProps } from "../components/print/templates/invoice/invoiceTemplateTypes";
import {
  usePrintCompanyProfile,
  type PrintCompanyProfile,
} from "./printCompanyProfile";

export function buildSamplePrintDocument(
  profile: Partial<PrintCompanyProfile> = {},
): InvoiceTemplateProps {
  return {
    companyName: profile.companyName || "Sample Company",
    companyLocalName: profile.companyLocalName || "",
    companyAddress: profile.companyAddress || "123 Sample Street, Sample City",
    companyPhone: profile.companyPhone || "+00 000 000 0000",
    trn: profile.trn || "SAMPLE-TAX-0001",
    currencySymbol: profile.currencySymbol,
    country: profile.country ?? null,
    customerName: "Sample Customer",
    customerAddress: "45 Sample Road, Sample Town",
    customerPhone: "+00 111 111 1111",
    invoiceNo: "SAMPLE-0001",
    invoiceDate: "2026-01-15",
    dueDate: "2026-01-15",
    paymentMode: "CASH",
    salesman: "Sample Salesman",
    items: [
      {
        name: "Sample Item A",
        description: "Sample description A",
        qty: 2,
        price: 100,
        tax: 18,
        total: 200,
      },
      {
        name: "Sample Item B",
        description: "Sample description B",
        qty: 1,
        price: 250,
        tax: 18,
        total: 250,
      },
    ],
    subtotal: 450,
    taxAmount: 81,
    discount: 0,
    total: 531,
    amountInWords: "Five Hundred Thirty One Only",
    terms: "Sample terms and conditions.",
  };
}

export function useSamplePrintDocument(): InvoiceTemplateProps {
  const profile = usePrintCompanyProfile();
  return useMemo(() => buildSamplePrintDocument(profile), [profile]);
}
