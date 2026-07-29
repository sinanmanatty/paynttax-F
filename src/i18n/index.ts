import { useSyncExternalStore } from "react";
import en from "./locales/en";
import ar from "./locales/ar";

type Language = "en" | "ar";
type Params = Record<string, string | number>;

export const RTL_LANGUAGES: Language[] = ["ar"];

const resources: Record<Language, Record<string, string>> = {
  en: en.translation,
  ar: ar.translation,
};

const listeners = new Set<() => void>();
const originalText = new WeakMap<Text, string>();
const originalAttributes = new WeakMap<Element, Map<string, string>>();
let observer: MutationObserver | null = null;
let observerTimer: ReturnType<typeof setTimeout> | null = null;
let isTranslatingDom = false;

const normalizeLanguage = (language?: string | null): Language =>
  language?.startsWith("ar") ? "ar" : "en";

let currentLanguage = normalizeLanguage(
  localStorage.getItem("paynttax-language"),
);

export const applyDirection = (language: string) => {
  const normalized = normalizeLanguage(language);
  const isRTL = RTL_LANGUAGES.includes(normalized);
  document.documentElement.dir = isRTL ? "rtl" : "ltr";
  document.documentElement.lang = normalized;
  document.body?.classList.toggle("rtl", isRTL);
};

const interpolate = (value: string, params?: Params) => {
  if (!params) return value;

  return Object.entries(params).reduce(
    (text, [key, replacement]) =>
      text.replaceAll(`{{${key}}}`, String(replacement)),
    value,
  );
};

const phraseTranslations: Record<string, string> = {
  "Profit & Loss Account": "حساب الأرباح والخسائر",
  "Keep track of Profit and Loss Account.": "تابع حساب الأرباح والخسائر.",
  "Keep track of all Assets and Liabilities.": "تابع جميع الأصول والخصوم.",
  "Unable to load Profit & Loss data.": "تعذر تحميل بيانات الأرباح والخسائر.",
  "Unable to load Balance Sheet data.": "تعذر تحميل بيانات الميزانية العمومية.",
  "Open ledger report for {{ledger}}": "فتح تقرير دفتر الأستاذ لـ {{ledger}}",
  "Particulars": "البيان",
  "DIRECT EXPENSE": "مصروفات مباشرة",
  "INDIRECT EXPENSE": "مصروفات غير مباشرة",
  "DIRECT INCOME": "إيرادات مباشرة",
  "INDIRECT INCOME": "إيرادات غير مباشرة",
  "Opening Stock": "مخزون افتتاحي",
  "PURCHASE": "المشتريات",
  "(-) PURCHASE RETURN": "(-) مرتجع المشتريات",
  "Net Purchase": "صافي المشتريات",
  "Gross Profit c/d": "إجمالي الربح مرحل",
  "Gross Loss c/d": "إجمالي الخسارة مرحل",
  "Operating Expenses": "مصروفات تشغيلية",
  "Net Profit": "صافي الربح",
  "Net Loss": "صافي الخسارة",
  "SALE": "المبيعات",
  "(-) SALE RETURN": "(-) مرتجع المبيعات",
  "Net Sale": "صافي المبيعات",
  "Closing Stock": "مخزون ختامي",
  "Gross Profit b/d": "إجمالي الربح منقول",
  "Gross Loss b/d": "إجمالي الخسارة منقول",
  "Liabilities": "الخصوم",
  "Assets": "الأصول",
  "CAPITAL ACCOUNT": "حساب رأس المال",
  "RESERVES & SURPLUS": "الاحتياطيات والفائض",
  "PAID-IN CAPITAL": "رأس المال المدفوع",
  "LOANS (LIABILITIES)": "القروض (خصوم)",
  "SECURED LOANS": "قروض مضمونة",
  "BANK OD A/C": "حساب سحب على المكشوف",
  "UNSECURED LOANS": "قروض غير مضمونة",
  "CURRENT LIABILITIES": "الخصوم المتداولة",
  "DUTIES & TAXES": "الرسوم والضرائب",
  "PROVISIONS": "المخصصات",
  "SUNDRY CREDITORS": "دائنون متنوعون",
  "SUSPENSE A/C": "حساب معلق",
  "Opening": "افتتاحي",
  "Transferred": "مرحل",
  "Current Period": "الفترة الحالية",
  "FIXED ASSET": "أصول ثابتة",
  "INVESTMENT": "استثمار",
  "CURRENT ASSET": "أصول متداولة",
  "CASH-IN-HAND": "نقد في اليد",
  "CASH": "نقد",
  "STOCK IN HAND": "مخزون في اليد",
  "SUNDRY DEBTORS": "مدينون متنوعون",
  "BANK ACCOUNTS": "حسابات بنكية",
  "DEPOSITS(ASSETS)": "ودائع (أصول)",
  "LOANS & ADVANCES(ASSET)": "قروض وسلف (أصول)",
  "BRANCH/DIVISONS": "الفروع/الأقسام",
  "ACTIONS": "الإجراءات",
  "TOTAL": "الإجمالي",
  "INFO": "معلومات",
  "DETAILS": "تفاصيل",
  "No details found": "لا توجد تفاصيل",
  "Previous details page": "صفحة التفاصيل السابقة",
  "Next details page": "صفحة التفاصيل التالية",
  "Hide details": "إخفاء التفاصيل",
  "Show details": "إظهار التفاصيل",
  "INVOICE NO": "رقم الفاتورة",
  "INVOICE DATE": "تاريخ الفاتورة",
  "CREATED TIME": "وقت الإنشاء",
  "CUSTOMER NAME": "اسم العميل",
  "STOCK LOCATION": "موقع المخزون",
  "AREA NAME": "اسم المنطقة",
  "PAY MODE": "طريقة الدفع",
  "PAYMENT STATUS": "حالة الدفع",
  "NET VALUE": "صافي القيمة",
  "TAX AMOUNT": "مبلغ الضريبة",
  "NET AMOUNT": "صافي المبلغ",
  "PURCHASE NO": "رقم الشراء",
  "PURCHASE DATE": "تاريخ الشراء",
  "SUPPLIER NAME": "اسم المورد",
  "VOUCHER NO": "رقم السند",
  "VOUCHER TYPE": "نوع السند",
  "LEDGER NAME": "اسم دفتر الأستاذ",
  "DEBIT": "مدين",
  "CREDIT": "دائن",
  "BALANCE": "الرصيد",
  "DATE": "التاريخ",
  "TIME": "الوقت",
  "USER": "المستخدم",
  "ROLE": "الدور",
  "ACTION": "الإجراء",
  "MODULE": "الوحدة",
  "ENTITY NO": "رقم المستند",
  "DESCRIPTION": "الوصف",
  "IP ADDRESS": "عنوان IP",
  "Loading branch report...": "جارٍ تحميل تقرير الفروع...",
  "Loading audit report...": "جارٍ تحميل تقرير التدقيق...",
  "Loading KOT report...": "جارٍ تحميل تقرير طلبات المطبخ...",
  "Loading sales report...": "جارٍ تحميل تقرير المبيعات...",
  "Loading ledger report...": "جارٍ تحميل تقرير دفتر الأستاذ...",
  "Loading purchase report...": "جارٍ تحميل تقرير المشتريات...",
  "Loading sales return report...": "جارٍ تحميل تقرير مرتجع المبيعات...",
  "Loading purchase return report...": "جارٍ تحميل تقرير مرتجع المشتريات...",
  "Loading stock report...": "جارٍ تحميل تقرير المخزون...",
  "Loading tax report...": "جارٍ تحميل تقرير الضريبة...",
  "Loading user activity report...": "جارٍ تحميل تقرير نشاط المستخدم...",
  "Loading bank book...": "جارٍ تحميل دفتر البنك...",
  "Loading cash book...": "جارٍ تحميل دفتر النقدية...",
  "Loading day book...": "جارٍ تحميل دفتر اليومية...",
  "Branch activity report": "تقرير نشاط الفروع",
  "Selected branch report entry": "إدخال تقرير فرع محدد",
  "Bank in / bank out with running balance": "حركة البنك وارد وصادر مع الرصيد الجاري",
  "Selected bank entry": "إدخال بنكي محدد",
  "Audit activity report": "تقرير نشاط التدقيق",
  "Selected audit activity": "نشاط تدقيق محدد",
  "Cash in / cash out with running balance": "حركة النقد وارد وصادر مع الرصيد الجاري",
  "Selected cash entry": "إدخال نقدي محدد",
  "All vouchers for the selected period": "جميع السندات للفترة المحددة",
  "Selected voucher": "سند محدد",
  "Sales transaction summary": "ملخص معاملات المبيعات",
  "Selected sales transaction": "معاملة مبيعات محددة",
  "Ledger debit and credit summary": "ملخص مدين ودائن دفتر الأستاذ",
  "Selected ledger entry": "إدخال دفتر أستاذ محدد",
  "Purchase transaction summary": "ملخص معاملات المشتريات",
  "Selected purchase transaction": "معاملة شراء محددة",
  "Sales return transaction summary": "ملخص معاملات مرتجع المبيعات",
  "Selected sales return transaction": "معاملة مرتجع مبيعات محددة",
  "Purchase return transaction summary": "ملخص معاملات مرتجع المشتريات",
  "Selected purchase return transaction": "معاملة مرتجع مشتريات محددة",
  "Keep track of the Item Stock.": "تابع مخزون الأصناف.",
  "Selected stock item": "صنف مخزون محدد",
  "Tax calculation summary": "ملخص احتساب الضريبة",
  "Selected tax report entry": "إدخال تقرير ضريبي محدد",
  "User login and activity history": "سجل دخول المستخدمين ونشاطهم",
  "Selected user activity": "نشاط مستخدم محدد",
  "Failed to load stock report": "فشل تحميل تقرير المخزون",
  "Stock report ready to send": "تقرير المخزون جاهز للإرسال",
  "Search...": "بحث...",
  "All": "الكل",
  "Item Name": "اسم الصنف",
  "Item Code": "رمز الصنف",
  "Bar Code": "الباركود",
  "Selling Price": "سعر البيع",
  "Stock Value": "قيمة المخزون",
  "Filter By": "التصفية حسب",
  "Sort By": "الترتيب حسب",
  "Sort Order": "اتجاه الترتيب",
  "Ascending": "تصاعدي",
  "Descending": "تنازلي",
  "Display Negative Stock Items": "عرض أصناف المخزون السالب",
  "Display Zero Stock Items": "عرض أصناف المخزون الصفري",
  "Display Available Items": "عرض الأصناف المتوفرة",
  "ITEM NAME": "اسم الصنف",
  "ITEM CODE": "رمز الصنف",
  "BAR CODE": "الباركود",
  "CATEGORY": "الفئة",
  "SELLING PRICE": "سعر البيع",
  "COST": "التكلفة",
  "STOCK": "المخزون",
  "STOCK VALUE": "قيمة المخزون",
  "STOCK INFO": "معلومات المخزون",
  "STOCK SPECIFICATIONS": "مواصفات المخزون",
  "STOCK IMAGE": "صورة المخزون",
  "Current Stock": "المخزون الحالي",
  "Minimum Stock": "الحد الأدنى للمخزون",
  "Maximum Stock": "الحد الأقصى للمخزون",
  "Reorder Level": "حد إعادة الطلب",
  "Reorder Status": "حالة إعادة الطلب",
  "Within reorder level": "ضمن حد إعادة الطلب",
  "No Specifications": "لا توجد مواصفات",
  "No Image": "لا توجد صورة",
  "BRANCH NAME": "اسم الفرع",
  "INVOICES": "الفواتير",
  "SALES RETURNS": "مرتجعات المبيعات",
  "TOTAL SALES": "إجمالي المبيعات",
  "TOTAL RETURNS": "إجمالي المرتجعات",
  "NET SALES": "صافي المبيعات",
  "DOCUMENT NO": "رقم المستند",
  "PARTY NAME": "اسم الطرف",
  "TAXABLE VALUE": "القيمة الخاضعة للضريبة",
  "TAX %": "نسبة الضريبة",
  "KOT No": "رقم طلب المطبخ",
  "KOT Date": "تاريخ طلب المطبخ",
  "Table Name": "اسم الطاولة",
  "Order Type": "نوع الطلب",
  "KOT Status": "حالة طلب المطبخ",
  "SALES RETURN NUMBER": "رقم مرتجع المبيعات",
  "SALES RETURN DATE": "تاريخ مرتجع المبيعات",
  "PURCHASE RETURN NO": "رقم مرتجع المشتريات",
  "PURCHASE RETURN DATE": "تاريخ مرتجع المشتريات",
  "Ledger": "دفتر الأستاذ",
  "Debit": "مدين",
  "Credit": "دائن",
  "Balance": "الرصيد",
  "Voucher No": "رقم السند",
  "Voucher Type": "نوع السند",
  "Ledger Name": "اسم دفتر الأستاذ",
  "Narration": "البيان",
  "Preparing": "قيد التحضير",
  "Ready": "جاهز",
  "Served": "تم التقديم",
  "Completed": "مكتمل",
  "Cancelled": "ملغى",
  "Paid": "مدفوع",
  "Pending": "معلق",
  "Active": "نشط",
  "Billed": "مفوتر",
  "New": "جديد",
  "Date & Time": "التاريخ والوقت",
  "Date/Time": "التاريخ/الوقت",
  "Sub Total": "المجموع الفرعي",
  "Net Total": "الصافي الإجمالي",
  "Grand Total": "الإجمالي النهائي",
  "Discount Amount": "مبلغ الخصم",
  "Opening Balance": "الرصيد الافتتاحي",
  "Closing Balance": "الرصيد الختامي",
  "Payment Type": "نوع الدفع",
  "Payment Mode": "طريقة الدفع",
  "Bank Details": "تفاصيل البنك",
  "Company Details": "تفاصيل الشركة",
  "Customer Details": "تفاصيل العميل",
  "Supplier Details": "تفاصيل المورد",
  "Document Details": "تفاصيل المستند",
  "Document Info": "معلومات المستند",
  "Print Settings": "إعدادات الطباعة",
  "Dot Matrix": "طباعة نقطية",
  "Thermal Receipt": "إيصال حراري",
  "Sales Print": "طباعة المبيعات",
  "Purchase Order": "أمر الشراء",
  "Sales Order": "أمر البيع",
  "Delivery Note": "إشعار التسليم",
  "Credit Note": "إشعار دائن",
  "Debit Note": "إشعار مدين",
  "Account Group": "مجموعة الحساب",
  "Ledger Name": "اسم دفتر الأستاذ",
  "Phone Number": "رقم الهاتف",
  "Email Address": "عنوان البريد الإلكتروني",
  "Local Name": "الاسم المحلي",
  "Display Order": "ترتيب العرض",
  "Create Invoice": "إنشاء فاتورة",
  "Create Product": "إنشاء منتج",
  "Create Customer": "إنشاء عميل",
  "Create Supplier": "إنشاء مورد",
  "Edit Product": "تعديل منتج",
  "Edit Customer": "تعديل عميل",
  "Edit Supplier": "تعديل مورد",
  "Delete Product": "حذف منتج",
  "No records found": "لا توجد سجلات",
  "Search By": "البحث حسب",
};

const wordTranslations: Record<string, string> = {
  accept: "قبول",
  account: "حساب",
  accounts: "حسابات",
  action: "إجراء",
  actions: "إجراءات",
  activate: "تفعيل",
  active: "نشط",
  add: "إضافة",
  address: "عنوان",
  adjustment: "تسوية",
  adjustments: "تسويات",
  admin: "مشرف",
  admins: "مشرفون",
  advanced: "متقدم",
  alias: "اسم مستعار",
  all: "كل",
  allowed: "مسموح",
  alternate: "بديل",
  alternative: "بديل",
  amount: "مبلغ",
  area: "منطقة",
  attach: "إرفاق",
  audit: "تدقيق",
  available: "متاح",
  balance: "رصيد",
  bank: "بنك",
  barcode: "باركود",
  bill: "فاتورة",
  billed: "مفوتر",
  billing: "فوترة",
  blocked: "محظور",
  border: "حدود",
  branch: "فرع",
  branches: "فروع",
  cash: "نقد",
  cashier: "أمين الصندوق",
  category: "فئة",
  chair: "كرسي",
  change: "تغيير",
  cheque: "شيك",
  choose: "اختيار",
  city: "مدينة",
  clear: "مسح",
  client: "عميل",
  close: "إغلاق",
  code: "رمز",
  collected: "محصل",
  collection: "تحصيل",
  color: "لون",
  column: "عمود",
  company: "شركة",
  confirm: "تأكيد",
  contact: "تواصل",
  container: "حاوية",
  content: "محتوى",
  contract: "عقد",
  conversion: "تحويل",
  copies: "نسخ",
  cost: "تكلفة",
  counter: "عداد",
  country: "دولة",
  create: "إنشاء",
  created: "تم الإنشاء",
  credit: "دائن",
  current: "حالي",
  custom: "مخصص",
  customer: "عميل",
  customers: "عملاء",
  daily: "يومي",
  data: "بيانات",
  date: "تاريخ",
  debit: "مدين",
  default: "افتراضي",
  delete: "حذف",
  delivery: "تسليم",
  department: "قسم",
  departments: "أقسام",
  description: "وصف",
  details: "تفاصيل",
  discount: "خصم",
  display: "عرض",
  document: "مستند",
  draft: "مسودة",
  drafts: "مسودات",
  edit: "تعديل",
  element: "عنصر",
  email: "بريد إلكتروني",
  employee: "موظف",
  enable: "تفعيل",
  enter: "أدخل",
  error: "خطأ",
  exchange: "صرف",
  expense: "مصروف",
  expired: "منتهي",
  export: "تصدير",
  failed: "فشل",
  field: "حقل",
  fields: "حقول",
  file: "ملف",
  filter: "تصفية",
  floor: "طابق",
  form: "نموذج",
  free: "مجاني",
  from: "من",
  generated: "تم إنشاؤه",
  global: "عام",
  group: "مجموعة",
  health: "الصحة",
  hide: "إخفاء",
  history: "السجل",
  invoice: "فاتورة",
  item: "صنف",
  items: "أصناف",
  kitchen: "مطبخ",
  label: "تسمية",
  language: "لغة",
  latest: "الأحدث",
  ledger: "دفتر الأستاذ",
  left: "يسار",
  limit: "حد",
  list: "قائمة",
  local: "محلي",
  location: "موقع",
  logo: "شعار",
  low: "منخفض",
  management: "إدارة",
  margin: "هامش",
  message: "رسالة",
  method: "طريقة",
  mobile: "جوال",
  mode: "وضع",
  monthly: "شهري",
  name: "اسم",
  narration: "وصف",
  net: "صافي",
  new: "جديد",
  note: "إشعار",
  number: "رقم",
  opacity: "شفافية",
  optional: "اختياري",
  order: "طلب",
  outstanding: "مستحق",
  packing: "تعبئة",
  password: "كلمة المرور",
  payment: "دفع",
  payments: "مدفوعات",
  pending: "معلق",
  person: "شخص",
  phone: "هاتف",
  placement: "موضع",
  plan: "خطة",
  plans: "خطط",
  pos: "نقطة البيع",
  previous: "سابق",
  price: "سعر",
  primary: "رئيسي",
  print: "طباعة",
  product: "منتج",
  products: "منتجات",
  purchase: "شراء",
  qty: "كمية",
  quantity: "كمية",
  quotation: "عرض سعر",
  rate: "سعر",
  receipt: "إيصال",
  receiver: "المستلم",
  records: "سجلات",
  ref: "مرجع",
  refresh: "تحديث",
  remarks: "ملاحظات",
  report: "تقرير",
  reports: "تقارير",
  request: "طلب",
  requests: "طلبات",
  return: "مرتجع",
  revenue: "إيراد",
  right: "يمين",
  roles: "أدوار",
  sale: "بيع",
  sales: "مبيعات",
  save: "حفظ",
  search: "بحث",
  section: "قسم",
  select: "اختيار",
  selected: "محدد",
  send: "إرسال",
  serial: "تسلسلي",
  series: "سلسلة",
  settings: "إعدادات",
  shadow: "ظل",
  signature: "توقيع",
  size: "حجم",
  stock: "مخزون",
  style: "نمط",
  styling: "تنسيق",
  submit: "إرسال",
  supplier: "مورد",
  suppliers: "موردون",
  table: "طاولة",
  tagline: "شعار فرعي",
  tax: "ضريبة",
  template: "قالب",
  thermal: "حراري",
  time: "وقت",
  to: "إلى",
  total: "إجمالي",
  transaction: "معاملة",
  transactions: "معاملات",
  transfer: "تحويل",
  type: "نوع",
  unit: "وحدة",
  update: "تحديث",
  user: "مستخدم",
  users: "مستخدمون",
  vat: "ضريبة القيمة المضافة",
  vehicle: "مركبة",
  voucher: "سند",
  stockLocation: "موقع المخزون",
  stockLocations: "مواقع المخزون",
  width: "عرض",
  wise: "حسب",
};

const autoTranslateLiteral = (value: string) => {
  const exactPhrase = phraseTranslations[value];
  if (exactPhrase) return exactPhrase;

  let translated = value;
  const escapeRegExp = (text: string) =>
    text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const phrasePattern = (phrase: string) => {
    const escaped = escapeRegExp(phrase);
    const startBoundary = /^[A-Za-z0-9]/.test(phrase) ? "(?<![A-Za-z0-9])" : "";
    const endBoundary = /[A-Za-z0-9]$/.test(phrase) ? "(?![A-Za-z0-9])" : "";
    return new RegExp(`${startBoundary}${escaped}${endBoundary}`, "gi");
  };

  Object.entries(phraseTranslations)
    .sort(([left], [right]) => right.length - left.length)
    .forEach(([phrase, replacement]) => {
      translated = translated.replace(phrasePattern(phrase), replacement);
    });

  translated = translated.replace(/[A-Za-z]+/g, (word) => {
    const replacement = wordTranslations[word.toLowerCase()];
    return replacement ?? word;
  });

  return translated === value ? value : translated;
};

export const translate = (
  key: string,
  params?: Params,
  language = currentLanguage,
) => {
  const normalized = normalizeLanguage(language);
  const value =
    resources[normalized][key] ?? resources.en[key] ?? key;

  const translated =
    normalized === "ar" && value === key ? autoTranslateLiteral(value) : value;

  return interpolate(translated, params);
};

const normalizeText = (value: string) => value.replace(/\s+/g, " ").trim();
const hasArabicText = (value: string) => /[\u0600-\u06ff]/.test(value);

const getTranslatedLiteral = (value: string) => {
  const trimmed = normalizeText(value);
  if (!trimmed) return value;

  const dictionary = resources.ar;
  const direct = dictionary[trimmed];
  const lowerMatch = Object.entries(dictionary).find(
    ([key]) => normalizeText(key).toLowerCase() === trimmed.toLowerCase(),
  );
  const translated = direct ?? lowerMatch?.[1];

  const prefix = value.match(/^\s*/)?.[0] ?? "";
  const suffix = value.match(/\s*$/)?.[0] ?? "";
  if (!translated) {
    const autoTranslated = autoTranslateLiteral(trimmed);
    return autoTranslated === trimmed
      ? value
      : `${prefix}${autoTranslated}${suffix}`;
  }

  return `${prefix}${translated}${suffix}`;
};

const shouldSkipElement = (element: Element | null) => {
  if (!element) return false;
  return Boolean(
    element.closest(
      "script, style, noscript, code, pre, [contenteditable='true'], [data-no-translate], .notranslate",
    ),
  );
};

export const translateDom = (root: ParentNode = document.body) => {
  if (!root || isTranslatingDom) return;

  isTranslatingDom = true;
  const shouldTranslate = currentLanguage === "ar";
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);

  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    if (shouldSkipElement(node.parentElement)) continue;

    if (!originalText.has(node)) {
      if (hasArabicText(node.nodeValue ?? "")) continue;
      originalText.set(node, node.nodeValue ?? "");
    }

    const original = originalText.get(node) ?? "";
    if (hasArabicText(original)) continue;
    node.nodeValue = shouldTranslate ? getTranslatedLiteral(original) : original;
  }

  const elements =
    root instanceof Element
      ? [root, ...Array.from(root.querySelectorAll("*"))]
      : Array.from(root.querySelectorAll("*"));
  const attributes = ["placeholder", "title", "aria-label"];

  elements.forEach((element) => {
    if (shouldSkipElement(element)) return;

    attributes.forEach((attribute) => {
      const value = element.getAttribute(attribute);
      if (!value) return;

      const saved = originalAttributes.get(element) ?? new Map<string, string>();
      if (!saved.has(attribute)) {
        if (hasArabicText(value)) return;
        saved.set(attribute, value);
      }
      originalAttributes.set(element, saved);

      const original = saved.get(attribute) ?? value;
      if (hasArabicText(original)) return;
      element.setAttribute(
        attribute,
        shouldTranslate ? getTranslatedLiteral(original) : original,
      );
    });
  });

  isTranslatingDom = false;
};

export const startDomTranslation = () => {
  if (observer || typeof MutationObserver === "undefined") return;

  observer = new MutationObserver(() => {
    if (isTranslatingDom || currentLanguage !== "ar") return;
    if (observerTimer) clearTimeout(observerTimer);
    observerTimer = setTimeout(() => translateDom(), 20);
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
  });

  translateDom();
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const getLanguage = () => currentLanguage;

export const setLanguage = (language: string) => {
  currentLanguage = normalizeLanguage(language);
  localStorage.setItem("paynttax-language", currentLanguage);
  applyDirection(currentLanguage);
  requestAnimationFrame(() => translateDom());
  listeners.forEach((listener) => listener());
};

export const useLanguage = () => {
  const language = useSyncExternalStore(subscribe, getLanguage, getLanguage);
  const isRTL = RTL_LANGUAGES.includes(language);

  return {
    language,
    isRTL,
    setLanguage,
    toggleLanguage: () => setLanguage(isRTL ? "en" : "ar"),
    t: (key: string, params?: Params) => translate(key, params, language),
  };
};

applyDirection(currentLanguage);
requestAnimationFrame(() => {
  startDomTranslation();
});

export default {
  get language() {
    return currentLanguage;
  },
  t: translate,
  changeLanguage: setLanguage,
};
