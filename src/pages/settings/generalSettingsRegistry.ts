import { getPosSettings, updatePosSettings } from "../../services/creations/posSettingsService";
import { KITCHEN_MODES, toKitchenMode } from "../../utils/kitchenMode";
import { KOT_DAY_STARTS, KOT_NUMBER_RESETS, KOT_YEAR_STARTS, toKotNumberReset } from "../../utils/kotNumbering";
import { EXPIRY_SALE_POLICIES, getExpirySalePolicy, saveExpirySalePolicy, type ExpirySalePolicy } from "../../services/inventory/expirySalePolicyService";
import { getChequePosting, saveChequePosting, type ChequePostingModel } from "../../services/accounting/chequePostingService";
import { getTaxSettings, saveTaxSettings } from "../../services/creations/taxSettingsService";
import { hasPermission } from "../../utils/permissionAliases";
import { getTenantTaxProfile } from "../../utils/taxLabels";
import { currencyDecimals } from "../../utils/money";

// Typed registry behind Settings > General Settings.
//
// Rules for adding an entry:
//   * a "toggle" needs a real backend endpoint AND an ERP consumer of the value -- never a switch that
//     only changes its own appearance;
//   * a "link" points at an existing, dedicated configuration page and must not duplicate its controls;
//   * categories with no visible entries are not rendered, so future Sales / Purchase / Accounting /
//     Reports entries can be added here without touching the page.
//
// `scope` documents who owns the value:
//   "tenant"       operational setting shared by the whole tenant (stored per admin in the backend);
//   "user"         display preference of one user (stored client-side or per user);
//   "admin-policy" restricted policy only the tenant administrator may change.

export type SettingScope = "tenant" | "user" | "admin-policy";

export type SettingCategoryId =
  | "general"
  | "inventory"
  | "accounting"
  | "pos"
  | "dashboard";

export const SETTING_CATEGORIES: { id: SettingCategoryId; label: string }[] = [
  { id: "general", label: "General" },
  { id: "inventory", label: "Inventory" },
  { id: "accounting", label: "Accounting" },
  { id: "pos", label: "POS" },
  { id: "dashboard", label: "Dashboard" },
];

export type ToggleAdapter = {
  load: () => Promise<boolean>;
  save: (value: boolean) => Promise<void>;
};

type SettingBase = {
  id: string;
  category: SettingCategoryId;
  group: string;
  label: string;
  description: string;
  scope: SettingScope;
  keywords?: string[];
  // Entry is hidden unless the user holds this permission (same gate as the linked page / endpoint).
  permission?: string;
  // Entry is hidden unless the tenant's business category is one of these.
  requiresCategory?: string[];
  // Entry is hidden for these business categories (Laundry: no stock, tracking,
  // costing or barcode designer). Absent on every pre-Laundry entry check.
  excludeCategories?: string[];
};

export type ToggleSetting = SettingBase & {
  kind: "toggle";
  adapter: ToggleAdapter;
  // Only the tenant administrator (role "admin") may change the value; everyone else sees it read-only.
  adminOnlyEdit: boolean;
};

export type SelectAdapter = {
  load: () => Promise<string>;
  // Resolves to the value the server stored.
  save: (value: string) => Promise<string>;
};

export type SelectSetting = SettingBase & {
  kind: "select";
  adapter: SelectAdapter;
  options: { value: string; label: string }[];
  // Option value -> permission needed to choose it. Without it the option is not offered, and a stored value
  // that is not offered shows as `fallbackValue`.
  optionPermissions?: Record<string, string>;
  fallbackValue?: string;
  adminOnlyEdit: boolean;
};

// ISO date (YYYY-MM-DD); empty string means "not set".
export type DateSetting = SettingBase & {
  kind: "date";
  adapter: SelectAdapter;
  adminOnlyEdit: boolean;
};

// Non-negative numeric amount (e.g. default POS fee); kept as string while editing and saved explicitly.
export type NumberSetting = SettingBase & {
  kind: "number";
  adapter: SelectAdapter;
  min?: number;
  step?: string;
  placeholder?: string;
  adminOnlyEdit: boolean;
};

export type LinkSetting = SettingBase & {
  kind: "link";
  to: string;
  linkLabel: string;
};

// Read-only fact derived from existing code or already-loaded tenant data. Never editable and never calls
// the backend; use it only for values that are accurate without a new endpoint.
export type InfoSetting = SettingBase & {
  kind: "info";
  value: () => string;
};

export type SettingEntry = ToggleSetting | SelectSetting | DateSetting | NumberSetting | LinkSetting | InfoSetting;

export type SettingsContext = {
  role: string | null;
  permissions: string[];
  businessCategory: string | null;
};

// Existing persistence: GET/PUT /pos-settings (pos_settings row per admin, default TRUE). Backend keeps
// PUT of this key administrator-only (403 otherwise) -- the read-only UI for non-admins mirrors that.
const negativeStockAdapter: ToggleAdapter = {
  load: async () => {
    const res = await getPosSettings();
    return res.data?.data?.allow_negative_stock !== false;
  },
  save: async (value) => {
    await updatePosSettings({ allow_negative_stock: value });
  },
};

// Existing persistence: GET/PUT /pos-settings (pos_settings.kitchen_mode, default "screen"). PUT is
// administrator-only on the backend. Consumers: KOT creation (line status) and the POS Settle Bill check.
const kitchenModeAdapter: SelectAdapter = {
  load: async () => {
    const res = await getPosSettings();
    return toKitchenMode(res.data?.data?.kitchen_mode);
  },
  save: async (value) => {
    const res = await updatePosSettings({ kitchen_mode: toKitchenMode(value) });
    return toKitchenMode(res.data?.data?.kitchen_mode ?? value);
  },
};

// GET/PUT /pos-settings (kot_number_reset, kot_day_start_hour, kot_year_start_month). PUT is administrator-only on
// the backend. Consumer: the number a new KOT gets.
const kotNumberResetAdapter: SelectAdapter = {
  load: async () => toKotNumberReset((await getPosSettings()).data?.data?.kot_number_reset),
  save: async (value) => {
    const res = await updatePosSettings({ kot_number_reset: toKotNumberReset(value) });
    return toKotNumberReset(res.data?.data?.kot_number_reset ?? value);
  },
};

const kotStartAdapter = (field: "kot_day_start_hour" | "kot_year_start_month"): SelectAdapter => ({
  load: async () => String((await getPosSettings()).data?.data?.[field] ?? 4),
  save: async (value) => {
    const res = await updatePosSettings({ [field]: Number(value) });
    return String(res.data?.data?.[field] ?? value);
  },
});

// Existing persistence: GET/PUT /pos-settings (pos_settings.packaging_fee / delivery_fee).
// Consumers: RestaurantCafePOS (auto-adds Packaging on Takeaway/Delivery; prefills Delivery Fee).
// Legacy fees carry no tax and post to SALE; backend returns 409 while charges V2 is enabled.
const packagingFeeAdapter: SelectAdapter = {
  load: async () => {
    const res = await getPosSettings();
    return String(res.data?.data?.packaging_fee ?? 0);
  },
  save: async (value) => {
    const amount = Number(value);
    const res = await updatePosSettings({ packaging_fee: amount });
    return String(res.data?.data?.packaging_fee ?? amount);
  },
};

const deliveryFeeAdapter: SelectAdapter = {
  load: async () => {
    const res = await getPosSettings();
    return String(res.data?.data?.delivery_fee ?? 0);
  },
  save: async (value) => {
    const amount = Number(value);
    const res = await updatePosSettings({ delivery_fee: amount });
    return String(res.data?.data?.delivery_fee ?? amount);
  },
};

// Existing persistence: GET/PUT /inventory-settings/expiry-sale-policy (Admin.expiry_sale_policy, default
// "warn"). Backend validates the value, restricts PUT to the administrator and audits the change.
const expiryPolicyAdapter: SelectAdapter = {
  load: async () => {
    const res = await getExpirySalePolicy();
    return String(res.data?.data?.expiry_sale_policy ?? "warn");
  },
  save: async (value) => {
    const res = await saveExpirySalePolicy(value as ExpirySalePolicy);
    return String(res.data?.data?.expiry_sale_policy ?? value);
  },
};

// Existing persistence: GET/PUT /tax-settings (tax_settings row per admin). Backend restricts PUT to the
// administrator; the guard that enforces the lock lives in backend services/taxLock.py.
const taxLockAdapter: SelectAdapter = {
  load: async () => String(getLockValue(await getTaxSettings())),
  save: async (value) => String(getLockValue(await saveTaxSettings({ tax_locked_until: value || null }))),
};

// GET/PUT /accounting-settings/cheque-posting (Admin.cheque_lifecycle_model). Backend restricts PUT to the
// administrator, refuses "standard" unless released, and refuses switching off with cheques pending.
const chequePostingAdapter: SelectAdapter = {
  load: async () => String((await getChequePosting()).data?.data?.cheque_lifecycle_model ?? "legacy"),
  save: async (value) =>
    String((await saveChequePosting(value as ChequePostingModel)).data?.data?.cheque_lifecycle_model ?? value),
};

const totalRoundingAdapter: SelectAdapter = {
  load: async () => String((await getTaxSettings())?.data?.data?.total_rounding ?? "none"),
  save: async (value) =>
    String((await saveTaxSettings({ total_rounding: value as "none" | "0.005" | "0.05" | "1" }))?.data?.data?.total_rounding ?? value),
};

const roundingModeAdapter: SelectAdapter = {
  load: async () => String((await getTaxSettings())?.data?.data?.total_rounding_mode ?? "nearest"),
  save: async (value) =>
    String(
      (await saveTaxSettings({ total_rounding_mode: value as "nearest" | "up" | "down" }))?.data?.data
        ?.total_rounding_mode ?? value,
    ),
};

import {
  getAssistantUserPreference,
  setAssistantUserPreference,
} from "../../services/assistantService";

export { getAssistantUserPreference, setAssistantUserPreference };

function getLockValue(res: any): string {
  return res?.data?.data?.tax_locked_until ?? "";
}

const assistantPreferenceAdapter: ToggleAdapter = {
  load: async () => getAssistantUserPreference(),
  save: async (value: boolean) => {
    setAssistantUserPreference(value);
  },
};

export const SETTINGS_REGISTRY: SettingEntry[] = [
  // -------------------------------------------------------------- Accounting
  {
    id: "total-rounding",
    kind: "select",
    category: "accounting",
    group: "Tax",
    label: "Round off totals",
    description:
      "Rounds Sales Invoice and Purchase totals to this step. A difference under 1 posts to the Round Off ledgers. Existing documents are not changed; you can still edit Round Off by hand.",
    scope: "admin-policy",
    keywords: ["round", "rounding", "round off", "total", "nearest"],
    permission: "TAX_MASTER",
    adapter: totalRoundingAdapter,
    // Read at render time: the company currency is not known when this file loads.
    get options() {
      return [
        { value: "none", label: "No rounding" },
        ...(currencyDecimals() === 3 ? [{ value: "0.005", label: "To 0.005" }] : []),
        { value: "0.05", label: "To 0.05" },
        { value: "1", label: "To 1" },
      ];
    },
    adminOnlyEdit: true,
  },
  {
    id: "total-rounding-mode",
    kind: "select",
    category: "accounting",
    group: "Tax",
    label: "Round off direction (sales)",
    description:
      "Which way sales bill totals are rounded when Round off totals is on. Purchases always use Nearest, to match the supplier's bill.",
    scope: "admin-policy",
    keywords: ["round", "rounding", "round off", "up", "down", "nearest"],
    permission: "TAX_MASTER",
    adapter: roundingModeAdapter,
    options: [
      { value: "nearest", label: "Nearest" },
      { value: "up", label: "Always up" },
      { value: "down", label: "Always down" },
    ],
    adminOnlyEdit: true,
  },
  {
    id: "tax-lock-date",
    kind: "date",
    category: "accounting",
    group: "Tax",
    label: "Tax lock date",
    description:
      "Invoices, purchases, returns and credit/debit notes dated on or before this date cannot be posted, edited or cancelled. Clear the date to unlock.",
    scope: "admin-policy",
    keywords: ["tax", "lock", "period", "close", "filing", "return"],
    permission: "TAX_MASTER",
    adapter: taxLockAdapter,
    adminOnlyEdit: true,
  },
  {
    id: "cheque-posting",
    kind: "select",
    category: "accounting",
    group: "Banking",
    label: "Cheque / PDC posting",
    description:
      "With clearing, a cheque sits in Cheques in Hand or Cheques Issued and reaches the bank only when marked cleared, never before its date. Applies to new entries.",
    scope: "admin-policy",
    keywords: ["cheque", "pdc", "post dated", "clearing", "bank"],
    permission: "TAX_MASTER",
    adapter: chequePostingAdapter,
    options: [
      { value: "legacy", label: "Post to bank immediately" },
      { value: "standard", label: "Post to bank on clearance" },
    ],
    adminOnlyEdit: true,
  },
  // ---------------------------------------------------------------- General
  {
    id: "chatbot-assistant",
    kind: "toggle",
    category: "general",
    group: "Assistant",
    label: "AI Chatbot Assistant",
    description:
      "Show floating AI assistant across the ERP for querying sales, stock, reports, and screen navigation.",
    scope: "user",
    keywords: ["chatbot", "assistant", "ai", "bot", "chat", "floating", "help"],
    adapter: assistantPreferenceAdapter,
    adminOnlyEdit: false,
  },
  {
    id: "print",
    kind: "link",
    category: "general",
    group: "Printing",
    label: "Print settings",
    description: "Invoice print mode, templates and the template designers.",
    scope: "tenant",
    keywords: ["print", "template", "thermal", "dot matrix", "invoice"],
    permission: "SETTINGS",
    to: "/settings/print",
    linkLabel: "Open",
  },
  {
    id: "barcode-designer",
    excludeCategories: ["LAUNDRY"],
    kind: "link",
    category: "general",
    group: "Printing",
    label: "Barcode designer",
    description: "Design and configure barcode label printing.",
    scope: "tenant",
    keywords: ["barcode", "label", "sticker"],
    permission: "BARCODE",
    to: "/settings/barcode",
    linkLabel: "Open",
  },

  // -------------------------------------------------------------- Inventory
  {
    id: "allow-negative-stock",
    excludeCategories: ["LAUNDRY"],
    kind: "toggle",
    category: "inventory",
    group: "Stock policy",
    label: "Allow negative stock (KOT and stock adjustments)",
    description:
      "Applies only to restaurant KOT stock deduction and Stock Adjustments, not to every workflow. When off, a KOT " +
      "or an out-type adjustment that would take the source location below zero is refused. Sales, POS invoicing " +
      "and other stock-out documents are not controlled by this setting.",
    scope: "admin-policy",
    keywords: ["negative", "stock", "kot", "adjustment", "shortfall", "inventory"],
    adapter: negativeStockAdapter,
    adminOnlyEdit: true,
  },

  {
    id: "expiry-sale-policy",
    excludeCategories: ["LAUNDRY"],
    kind: "select",
    category: "inventory",
    group: "Stock policy",
    label: "Expiry sale policy",
    description:
      "What happens when a sale line uses an expired batch. Applies to sales saved after the change; posted documents are untouched.",
    scope: "admin-policy",
    keywords: ["expiry", "expired", "batch", "sale", "block", "warn", "allow"],
    adapter: expiryPolicyAdapter,
    options: EXPIRY_SALE_POLICIES,
    adminOnlyEdit: true,
  },

  // Tracking is a per-product property (Item > Pricing/Stock options); there is deliberately no company-wide switch.
  {
    id: "tracking-batch",
    excludeCategories: ["LAUNDRY"],
    kind: "link",
    category: "inventory",
    group: "Tracking configuration",
    label: "Batch tracking",
    description:
      "Configured per product with the Requires batch option. Stock-outs of such a product must then name a valid batch.",
    scope: "tenant",
    keywords: ["batch", "lot", "tracking", "expiry", "product"],
    permission: "ITEM",
    to: "/inventory/add-product",
    linkLabel: "Open Items",
  },
  {
    id: "tracking-serial",
    excludeCategories: ["LAUNDRY"],
    kind: "link",
    category: "inventory",
    group: "Tracking configuration",
    label: "Serial / IMEI tracking",
    description:
      "Configured per product with its tracking mode (Quantity, Serial or IMEI). Tracked products are sold and returned by unit.",
    scope: "tenant",
    keywords: ["serial", "imei", "tracking", "unit", "product", "warranty"],
    permission: "ITEM",
    to: "/inventory/add-product",
    linkLabel: "Open Items",
  },

  // ------------------------------------------------------------- Accounting
  {
    id: "inventory-costing",
    excludeCategories: ["LAUNDRY"],
    kind: "info",
    category: "accounting",
    group: "Inventory costing",
    label: "Costing method",
    description:
      "Stock is costed by moving weighted average: per product for normal items, per batch for batch-tracked items. " +
      "Historical documents keep the cost they were posted with. This is fixed and cannot be changed here.",
    scope: "tenant",
    keywords: ["costing", "valuation", "mwa", "weighted average", "inventory", "cost"],
    permission: "STOCK",
    value: () => "Moving weighted average",
  },
  {
    id: "tax-profile",
    kind: "info",
    category: "accounting",
    group: "Tax",
    label: "Tax terminology",
    description: "Follows the company country: GST for India, VAT for the UAE, otherwise generic Tax. Rates are kept in Tax Masters.",
    scope: "tenant",
    keywords: ["tax", "gst", "vat", "country", "terminology"],
    permission: "TAX_MASTER",
    value: () => getTenantTaxProfile().taxLabel,
  },
  {
    id: "tax-masters",
    kind: "link",
    category: "accounting",
    group: "Tax",
    label: "Manage Tax Masters",
    description: "Tax rates and tax models. Opens the existing Tax & Tax Models page.",
    scope: "tenant",
    keywords: ["tax", "gst", "vat", "tax model", "rate"],
    permission: "TAX_MASTER",
    to: "/creation/tax-tax-models",
    linkLabel: "Manage",
  },

  // -------------------------------------------------------------------- POS
  {
    id: "restaurant-menu",
    kind: "link",
    category: "pos",
    group: "Restaurant POS",
    label: "Restaurant menu configuration",
    description:
      "Choose which items appear in the Restaurant POS menu and switch the curated menu on or off. It is saved together " +
      "with the item list on that page, which also refuses to activate it with no items, so it is not duplicated here.",
    scope: "tenant",
    keywords: ["menu", "restaurant", "curated", "items"],
    permission: "KOT_MASTERS",
    requiresCategory: ["RESTAURANT", "CAFE"],
    to: "/kot-masters/menu",
    linkLabel: "Configure",
  },
  {
    id: "packaging-fee",
    kind: "number",
    category: "pos",
    group: "Restaurant POS",
    label: "Default packaging fee",
    description:
      "Added automatically on Takeaway and Delivery orders. Set 0 for no packaging fee. Carries no tax in legacy mode (managed under Additional Charges when charges V2 is enabled).",
    scope: "admin-policy",
    keywords: ["packaging", "fee", "charge", "takeaway", "delivery", "parcel", "container"],
    permission: "KOT_MASTERS",
    requiresCategory: ["RESTAURANT", "CAFE"],
    adapter: packagingFeeAdapter,
    min: 0,
    step: "any",
    placeholder: "0",
    adminOnlyEdit: true,
  },
  {
    id: "delivery-fee",
    kind: "number",
    category: "pos",
    group: "Restaurant POS",
    label: "Default delivery fee",
    description:
      "Pre-filled in the Delivery order modal; cashiers can edit it per order or set 0 to waive. Carries no tax in legacy mode (managed under Additional Charges when charges V2 is enabled).",
    scope: "admin-policy",
    keywords: ["delivery", "fee", "charge", "rider", "shipping"],
    permission: "KOT_MASTERS",
    requiresCategory: ["RESTAURANT", "CAFE"],
    adapter: deliveryFeeAdapter,
    min: 0,
    step: "any",
    placeholder: "0",
    adminOnlyEdit: true,
  },
  {
    id: "kitchen-mode",
    kind: "select",
    category: "pos",
    group: "Restaurant POS",
    label: "Kitchen mode",
    description:
      "How the kitchen works. With a kitchen screen, the kitchen taps Ready and the cashier is warned before billing " +
      "lines not yet ready. With a KOT printer only, or counter only, there is nothing to tap, so billing never waits " +
      "on the kitchen (counter only also needs no kitchen stations on items). Applies to KOTs created after the change.",
    scope: "admin-policy",
    keywords: ["kitchen", "kds", "kot", "screen", "printer", "counter", "waiter", "ready", "settle"],
    permission: "KOT_MASTERS",
    requiresCategory: ["RESTAURANT", "CAFE"],
    adapter: kitchenModeAdapter,
    options: KITCHEN_MODES,
    // "Kitchen screen" is a licence the super admin gives a company (KDS_SCREEN).
    optionPermissions: { screen: "KDS_SCREEN" },
    fallbackValue: "printer",
    adminOnlyEdit: true,
  },
  {
    id: "kot-number-reset",
    kind: "select",
    category: "pos",
    group: "Restaurant POS",
    label: "Start KOT numbers again",
    description:
      "When the KOT numbers start again at KOT-0001. Each outlet has its own numbers. With \"Never\" they go on counting.",
    scope: "admin-policy",
    keywords: ["kot", "number", "token", "reset", "restart", "daily", "series", "outlet", "branch"],
    permission: "KOT_MASTERS",
    requiresCategory: ["RESTAURANT", "CAFE"],
    adapter: kotNumberResetAdapter,
    options: KOT_NUMBER_RESETS,
    adminOnlyEdit: true,
  },
  {
    id: "kot-day-start",
    kind: "select",
    category: "pos",
    group: "Restaurant POS",
    label: "Business day starts at",
    description:
      "Used when KOT numbers start again every business day or year. An order after midnight, before this time, still " +
      "belongs to the evening before.",
    scope: "admin-policy",
    keywords: ["kot", "number", "business", "day", "start", "midnight", "closing"],
    permission: "KOT_MASTERS",
    requiresCategory: ["RESTAURANT", "CAFE"],
    adapter: kotStartAdapter("kot_day_start_hour"),
    options: KOT_DAY_STARTS,
    adminOnlyEdit: true,
  },
  {
    id: "kot-year-start",
    kind: "select",
    category: "pos",
    group: "Restaurant POS",
    label: "Financial year starts in",
    description: "Used only when KOT numbers start again every financial year.",
    scope: "admin-policy",
    keywords: ["kot", "number", "financial", "fiscal", "year", "april"],
    permission: "KOT_MASTERS",
    requiresCategory: ["RESTAURANT", "CAFE"],
    adapter: kotStartAdapter("kot_year_start_month"),
    options: KOT_YEAR_STARTS,
    adminOnlyEdit: true,
  },
  {
    id: "kds-settings",
    kind: "link",
    category: "pos",
    group: "Restaurant POS",
    label: "Kitchen display (KDS) settings",
    description: "Order timer thresholds are set on the Kitchen Display screen.",
    scope: "tenant",
    keywords: ["kds", "kitchen", "display", "timer", "caution", "critical"],
    permission: "KDS_SCREEN",
    requiresCategory: ["RESTAURANT", "CAFE"],
    to: "/kds",
    linkLabel: "Open KDS",
  },

  // -------------------------------------------------------------- Dashboard
  {
    id: "laundry-settings",
    category: "general",
    group: "Laundry",
    label: "Laundry Settings",
    description: "Turnaround, tokens, receipt terms and garment-tag output for Laundry orders.",
    scope: "tenant",
    keywords: ["laundry", "dry cleaning", "token", "tags", "terms"],
    permission: "LAUNDRY_SETTINGS",
    requiresCategory: ["LAUNDRY"],
    kind: "link",
    to: "/laundry/settings",
    linkLabel: "Open",
  },
  {
    id: "dashboard-shortcuts",
    kind: "link",
    category: "dashboard",
    group: "Shortcuts",
    label: "Dashboard shortcuts",
    description: "Add, remove and reorder the quick-action buttons on your dashboard (saved in this browser).",
    scope: "user",
    keywords: ["shortcut", "quick action", "dashboard"],
    permission: "DASHBOARD",
    to: "/settings/dashboard-shortcuts",
    linkLabel: "Manage",
  },
];

export function isEntryVisible(entry: SettingEntry, ctx: SettingsContext): boolean {
  if (entry.permission && !hasPermission(ctx.permissions, entry.permission)) return false;
  if (entry.requiresCategory) {
    const category = (ctx.businessCategory ?? "").toUpperCase();
    if (!entry.requiresCategory.includes(category)) return false;
  }
  if (entry.excludeCategories?.includes((ctx.businessCategory ?? "").toUpperCase())) return false;
  return true;
}

export function matchesQuery(entry: SettingEntry, query: string): boolean {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;
  const categoryLabel = SETTING_CATEGORIES.find((c) => c.id === entry.category)?.label ?? "";
  const haystack = [entry.label, entry.description, entry.group, categoryLabel, ...(entry.keywords ?? [])]
    .join(" ")
    .toLowerCase();
  return tokens.every((t) => haystack.includes(t));
}

export function canEditToggle(entry: ToggleSetting | SelectSetting | DateSetting | NumberSetting, ctx: SettingsContext): boolean {
  return !entry.adminOnlyEdit || (ctx.role ?? "").toLowerCase() === "admin";
}

export function visibleEntries(ctx: SettingsContext, query = "", registry: SettingEntry[] = SETTINGS_REGISTRY) {
  return registry.filter((e) => isEntryVisible(e, ctx) && matchesQuery(e, query));
}

// Categories that currently hold at least one visible entry (empty ones are never shown).
export function visibleCategories(ctx: SettingsContext, query = "", registry: SettingEntry[] = SETTINGS_REGISTRY) {
  const entries = visibleEntries(ctx, query, registry);
  return SETTING_CATEGORIES.map((c) => ({ ...c, count: entries.filter((e) => e.category === c.id).length })).filter(
    (c) => c.count > 0,
  );
}
