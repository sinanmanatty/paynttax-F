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
  warehouse: "مستودع",
  warehouses: "مستودعات",
  width: "عرض",
  wise: "حسب",
};

const autoTranslateLiteral = (value: string) => {
  const exactPhrase = phraseTranslations[value];
  if (exactPhrase) return exactPhrase;

  let translated = value;
  Object.entries(phraseTranslations)
    .sort(([left], [right]) => right.length - left.length)
    .forEach(([phrase, replacement]) => {
      translated = translated.replace(
        new RegExp(phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"),
        replacement,
      );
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
