export type DesignerSection =
  "general" | "document" | "lineItems" | "payment" | "footer";

export type DesignerPreset =
  | "minimal"
  | "modern"
  | "minimalist"
  | "professional"
  | "squadraBusiness"
  | "dotMatrix";

export type DesignerLineItemColumn = {
  id: string;
  label: string;
  width: number;
  visible: boolean;
  align: "left" | "center" | "right";
};

export type DesignerDocumentFieldKey =
  | "invoiceNumber"
  | "invoiceDate"
  | "dueDate"
  | "lpoNumber"
  | "employeeName"
  | "employeeNumber"
  | "currency"
  | "contractNo";

export type DesignerDocumentFieldSetting = {
  enabled: boolean;
  label: string;
  showField: boolean;
  fontSize: number;
  color: string;
  alignment: "left" | "center" | "right";
  bold: boolean;
  italic: boolean;
};

export type DesignerPaymentFieldSetting = {
  enabled: boolean;
  label: string;
};

export type DesignerPaymentContainerStyle = {
  backgroundColor: string;
  padding: number;
  borderEnabled: boolean;
  borderWidth: number;
  borderStyle: "solid" | "dashed" | "dotted";
  borderColor: string;
  borderRadius: number;
  shadowIntensity: number;
};

export type DesignerPaymentTypographyStyle = {
  fontFamily: "Arial" | "Inter" | "Roboto";
  bold: boolean;
  italic: boolean;
  underline: boolean;
  labelSize: number;
  valueSize: number;
  labelColor: string;
  valueColor: string;
};

export type DesignerPaymentTableStyle = {
  enabled: boolean;
  borderStyle: "solid" | "dashed" | "dotted";
  borderWidth: number;
  cellPadding: number;
  borderColor: string;
  showHorizontalLines: boolean;
  showVerticalLines: boolean;
};

export type DesignerPaymentStyles = {
  totals: {
    layoutType: "table" | "stack";
    width: number;
    alignment: "left" | "center" | "right";
    table: DesignerPaymentTableStyle;
    rowHeight: number;
    rowSpacing: number;
    alternateRowColors: boolean;
    container: DesignerPaymentContainerStyle;
    typography: DesignerPaymentTypographyStyle;
  };
  terms: {
    container: DesignerPaymentContainerStyle;
    typography: DesignerPaymentTypographyStyle;
    title: {
      alignment: "left" | "center" | "right";
      bold: boolean;
      italic: boolean;
      underline: boolean;
      size: number;
      bottomSpacing: number;
      color: string;
    };
  };
  bank: {
    container: DesignerPaymentContainerStyle;
    typography: DesignerPaymentTypographyStyle;
    layout: {
      columns: "single" | "two";
      labelPosition: "left" | "top";
      fieldSpacing: number;
    };
    table: DesignerPaymentTableStyle & {
      rowHeight: number;
      rowSpacing: number;
      firstColumnWidth: number;
      secondColumnWidth: number;
      headerBackgroundColor: string;
      headerTextColor: string;
      headerFontSize: number;
      headerFontWeight: "normal" | "bold";
    };
  };
};

export type DesignerTotalFieldKey =
  | "subtotal"
  | "discount"
  | "totalBeforeVat"
  | "vatAmount"
  | "additionalCharges"
  | "roundOff"
  | "netAmount";

export type DesignerBankFieldKey =
  "accountName" | "bank" | "account" | "swiftCode" | "iban" | "branch";

export type DesignerSettings = {
  templateName: string;
  paperSize: "A4" | "A5" | "Letter";

  preset: DesignerPreset;
  primaryColor: string;
  fontFamily: "Arial" | "Inter" | "Roboto";
  fontSize: number;
  borderRadius: number;

  companyName: string;
  companyLocalName: string;
  companyAddress: string;
  companyPhone: string;
  companyEmail: string;
  taxNumber: string;
  localTaxNumber: string;
  crNo: string;
  localCrNo: string;

  showCompanyFieldLabels: boolean;
  companyDetailsBackgroundColor: string;
  companyDetailsWidth: number;
  companyDetailsHeight: number;
  companyDetailsPadding: number;
  companyDetailsBorderRadius: number;
  companyDetailsBorderEnabled: boolean;
  companyDetailsTableLayoutEnabled: boolean;
  companyDetailsMargin: number;
  companyDetailsShadowEnabled: boolean;

  displayLogo: boolean;
  displayLogoInsideCompanyDetails: boolean;
  logoSize: number;
  logoPosition: "left" | "center" | "right";
  logoBorderEnabled: boolean;
  showCompanyQrCode: boolean;

  showCompanyName: boolean;
  companyNameFontSize: number;
  companyNameTextStyle: "normal" | "bold" | "italic";
  companyNameAlignment: "left" | "center" | "right";
  companyNameColor: string;
  companyNameOpacity: number;
  companyNameLetterSpacing: number;
  companyNameLineHeight: number;
  companyNameTextCase: "none" | "uppercase" | "lowercase" | "capitalize";
  companyNameMargin: number;
  companyNamePadding: number;

  showCompanyLocalName: boolean;
  companyLocalNameFontSize: number;
  companyLocalNameTextStyle: "normal" | "bold" | "italic";
  companyLocalNameAlignment: "left" | "center" | "right";
  companyLocalNameColor: string;
  companyLocalNameOpacity: number;
  companyLocalNameLetterSpacing: number;
  companyLocalNameLineHeight: number;

  showCompanyAddress: boolean;
  companyAddressFontSize: number;
  companyAddressColor: string;
  companyAddressAlignment: "left" | "center" | "right";

  showTaxId: boolean;
  showLocalTaxId: boolean;
  showCrNo: boolean;
  showLocalCrNo: boolean;
  showCompanyEmail: boolean;
  showCompanyPhone: boolean;

  customerName: string;
  customerAddress: string;
  customerPhone: string;
  customerEmail: string;

  documentTitle: string;
  documentNumber: string;
  documentDate: string;
  dueDate: string;
  titleText: string;
  titleAlign: "left" | "center" | "right";

  documentFieldSettings: Record<
    DesignerDocumentFieldKey,
    DesignerDocumentFieldSetting
  >;

  documentLayoutBackgroundColor: string;
  documentLayoutBorderEnabled: boolean;
  documentLayoutBorderRadius: number;
  documentLayoutPadding: number;
  documentLayoutMargin: number;
  documentLayoutBoxShadow: "none" | "sm" | "md" | "lg";
  documentLayoutType: "grid" | "stack";
  documentLayoutLabelPosition: "left" | "top" | "right";
  documentLayoutLabelWidth: number;
  documentLayoutFieldSpacing: number;
  documentLayoutRowSpacing: number;

  documentTableBackgroundColor: string;
  documentTableWidth: number;
  documentTableHeight: number;
  documentTablePadding: number;
  documentTableBorderRadius: number;
  documentTableBorderEnabled: boolean;
  documentTableLayoutEnabled: boolean;
  documentTableSpacingPadding: number;
  documentTableSpacingMargin: number;
  documentTableShadowEnabled: boolean;

  tableWidth: number;
  lineItemColumns: DesignerLineItemColumn[];
  tableLayout: "standard" | "compact" | "detailed";
  tableStyle: "bordered" | "minimal" | "striped";

  showTotals: boolean;
  showTerms: boolean;
  showBankDetails: boolean;
  totalStyle: "simple" | "boxed" | "highlight";
  termsStyle: "plain" | "boxed";
  bankStyle: "plain" | "boxed";

  totalSubtotal: boolean;
  totalDiscount: boolean;
  totalTax: boolean;
  totalGrandTotal: boolean;

  bankName: boolean;
  bankAccountNumber: boolean;
  bankIban: boolean;
  bankSwift: boolean;

  showFooter: boolean;
  footerText: string;
  showContactInfo: boolean;
  footerContact: string;

  showCustomerFieldLabels: boolean;
  customerNameLabel: string;
  customerAddressLabel: string;
  customerTaxIdLabel: string;
  customerPhoneLabel: string;
  customerEmailLabel: string;
  customerAccountNoLabel: string;

  customerDetailsPadding: number;
  customerDetailsMargin: number;
  customerDetailsGap: number;
  customerDetailsBackgroundColor: string;
  customerDetailsWidth: number;
  customerDetailsBorderRadius: number;
  customerDetailsBorderEnabled: boolean;
  customerDetailsShadowEnabled: boolean;
  customerDetailsHeight: number;
  customerDetailsTableLayoutEnabled: boolean;

  showCustomerName: boolean;
  customerNameAlignment: "left" | "center" | "right";
  customerNamePadding: number;
  customerNameMargin: number;
  customerNameColor: string;
  customerNameFontSize: number;
  customerNameTextStyle: "normal" | "bold" | "italic" | "underline";
  customerNameFontFamily: "arial" | "inter" | "roboto";
  customerNameLetterSpacing: number;
  customerNameLineHeight: number;
  customerNameOpacity: number;

  showCustomerAddress: boolean;
  customerAddressAlignment: "left" | "center" | "right";
  customerAddressPadding: number;
  customerAddressMargin: number;
  customerAddressColor: string;
  customerAddressFontSize: number;
  customerAddressTextStyle: "normal" | "bold" | "italic" | "underline";
  customerAddressFontFamily: "arial" | "inter" | "roboto";
  customerAddressLetterSpacing: number;
  customerAddressLineHeight: number;
  customerAddressOpacity: number;

  showCustomerTaxId: boolean;
  customerTaxIdAlignment: "left" | "center" | "right";
  customerTaxIdPadding: number;
  customerTaxIdMargin: number;
  customerTaxIdColor: string;
  customerTaxIdFontSize: number;
  customerTaxIdTextStyle: "normal" | "bold" | "italic" | "underline";
  customerTaxIdFontFamily: "arial" | "inter" | "roboto";
  customerTaxIdLetterSpacing: number;
  customerTaxIdLineHeight: number;
  customerTaxIdOpacity: number;

  showCustomerAccountNo: boolean;
  customerAccountNoAlignment: "left" | "center" | "right";
  customerAccountNoPadding: number;
  customerAccountNoMargin: number;
  customerAccountNoColor: string;
  customerAccountNoFontSize: number;
  customerAccountNoTextStyle: "normal" | "bold" | "italic" | "underline";
  customerAccountNoFontFamily: "arial" | "inter" | "roboto";
  customerAccountNoLetterSpacing: number;
  customerAccountNoLineHeight: number;
  customerAccountNoOpacity: number;

  showCustomerPhone: boolean;
  customerPhoneAlignment: "left" | "center" | "right";
  customerPhonePadding: number;
  customerPhoneMargin: number;
  customerPhoneColor: string;
  customerPhoneFontSize: number;
  customerPhoneTextStyle: "normal" | "bold" | "italic" | "underline";
  customerPhoneFontFamily: "arial" | "inter" | "roboto";
  customerPhoneLetterSpacing: number;
  customerPhoneLineHeight: number;
  customerPhoneOpacity: number;

  showCustomerEmail: boolean;
  customerEmailAlignment: "left" | "center" | "right";
  customerEmailPadding: number;
  customerEmailMargin: number;
  customerEmailColor: string;
  customerEmailFontSize: number;
  customerEmailTextStyle: "normal" | "bold" | "italic" | "underline";
  customerEmailFontFamily: "arial" | "inter" | "roboto";
  customerEmailLetterSpacing: number;
  customerEmailLineHeight: number;
  customerEmailOpacity: number;

  showPaymode: boolean;
  showNarration: boolean;
  showPreviousBalance: boolean;
  showGrandTotalInWords: boolean;

  totalFieldSettings: Record<
    DesignerTotalFieldKey,
    DesignerPaymentFieldSetting
  >;
  bankFieldSettings: Record<DesignerBankFieldKey, DesignerPaymentFieldSetting>;
  paymentStyles: DesignerPaymentStyles;
};

export type DesignerFieldType =
  "text" | "textarea" | "number" | "date" | "color" | "select" | "toggle";

export type DesignerField = {
  key: keyof DesignerSettings;
  label: string;
  type: DesignerFieldType;
  options?: string[];
  placeholder?: string;
  min?: number;
  max?: number;
};

export type DesignerGroup = {
  title: string;
  fields: DesignerField[];
};

export type DesignerSectionConfig = {
  key: DesignerSection;
  title: string;
  groups: DesignerGroup[];
};
