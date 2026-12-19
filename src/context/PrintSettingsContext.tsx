import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";

import {
  getPrintSettings,
  savePrintSettings,
} from "../services/printSettingsService";
import type { LineStyle, LineWeight } from "../utils/thermalLines";
import type { DesignerSettings } from "../components/print/templateDesigner/designerTypes";
import type { BarcodeDesignerSettings } from "../components/print/settings/barcode/barcodeDesignerTypes";
import {
  defaultBarcodeSettings,
  normalizeBarcodeSettings,
} from "../components/print/settings/barcode/barcodeDesignerTypes";
import { fetchCompanyProfile } from "../utils/printCompanyProfile";
import {
  deriveModeTemplates,
  type ModeTemplates,
} from "../utils/printTemplateResolution";
import { useAuthStore } from "../store/authStore";
import type { RestaurantBillTemplate } from "../utils/restaurantBillSlip";
import type { KotTemplate } from "../utils/kotSlip";
import type { DeliveryTemplate } from "../utils/deliverySlip";
import {
  clearPrintTenantCache,
  readCachedPrintSettings,
  removeLegacyPrintSettings,
  resolvePrintTenantKey,
  writeCachedPrintSettings,
} from "../utils/printSettingsCache";
import {
  DEFAULT_TOKEN_FOOTER,
  type LaundryTemplate,
  type ReceiptLayout,
  type TokenFontSize,
  type TokenLayout,
  type TokenPaperWidth,
  type TokenPrinterModel,
} from "../utils/tokenPrintProfiles";

export type PrintMode = "regular" | "thermal" | "dot_matrix";
export type PaperSize = "A4" | "A5" | "Letter" | "80mm" | "58mm";
export type InvoiceTemplate =
  | "classic"
  | "modern"
  | "compact"
  | "thermal"
  | "classic_bank_details"
  | "modern_bank_details"
  | "compact_bank_details";
export type SelectedPrintTemplate =
  | InvoiceTemplate
  | ThermalTemplate
  | DotMatrixTemplate
  | `custom:${number}`
  | `custom:thermal:${number}`
  | `custom:dot_matrix:${number}`
  | null;

export type ThermalTemplate =
  | "thermal_template_1"
  | "thermal_template_2"
  | "thermal_template_3"
  | "thermal_template_4"
  | "thermal_template_5"
  | "thermal_template_6"
  | "thermal_template_7"
  | "thermal_template_8"
  | "thermal_template_9"
  | "thermal_template_10"
  | "thermal_template_11";

export type DotMatrixTemplate =
  | "dot_matrix_1"
  | "dot_matrix_2"
  | "dot_matrix_3";

export type ThermalLogoPosition = "left" | "center" | "right";
export type ThermalFontSize = "small" | "normal" | "large";
export type ThermalItemLayout = "single_line" | "two_line";

export type PrintSettings = {
  printMode: PrintMode;
  // true (default): report/history print buttons show the A4/Thermal/Dot
  // Matrix chooser. false: they print straight away with printMode.
  askPrinterType: boolean;
  posPaperType: string;
  paperSize: PaperSize;
  invoiceTemplate: InvoiceTemplate;
  selectedTemplate: SelectedPrintTemplate;
  // Independent thermal / dot-matrix picks. Before this existed they were
  // written into selectedTemplate, so picking one overwrote the others. A
  // legacy mode pick still in selectedTemplate is copied here on load.
  modeTemplates: ModeTemplates;
  designerSettings: Partial<DesignerSettings> | null;
  // Per-document-category template selection (keyed by category name from ChooseTemplatePage).
  // A value of `null` is an explicit tombstone — see handleClearCategoryTemplate
  // in chooseTemplatePage.tsx and _deep_merge in printSettingsRepository.py —
  // it means "deletion of this key", not "no selection made". Omitting the
  // key entirely (rather than sending null) does NOT delete it server-side.
  categoryTemplates: Record<string, SelectedPrintTemplate | null>;
  thermalTemplate: ThermalTemplate;

  // Barcode label designer (Settings > Print > BARCODE)
  barcodeSettings: BarcodeDesignerSettings;

  salesTerms: boolean;
  posTerms: boolean;
  serviceTerms: boolean;
  quotationTerms: boolean;
  deliveryNoteTerms: boolean;

  makeThermalDefault: boolean;
  hideThermalHeader: boolean;
  hideThermalFooter: boolean;
  thermalPreviousBalance: boolean;
  thermalOutstandingBalance: boolean;
  thermalSalesTerms: boolean;
  thermalNarration: boolean;
  thermalPosTerms: boolean;
  thermalFooterImage: boolean;

  thermalHeaderText: string;
  /** Shop logo as a data URL ("" = none). Resized before saving. */
  thermalLogo: string;
  /** Extra header lines, one per line (FSSAI no, state code, ...). */
  thermalHeaderLines: string;
  thermalFooterText: string;
  thermalReceiptWidth: "58mm" | "80mm";
  thermalShowLogo: boolean;
  thermalShowTax: boolean;
  // Legacy field name — actually gates the "Paymode" row in
  // ThermalReceiptPreview.tsx, not a barcode. Kept only so existing
  // tenant data keeps round-tripping; the renderer now reads
  // thermalShowPaymode below. See thermalShowPaymode hydration fallback
  // in PrintSettingsProvider for the compatibility path.
  thermalShowBarcode: boolean;
  /** Lines of the ready thermal presets ("default" keeps each preset's own). */
  thermalLineWeight?: LineWeight;
  thermalLineStyle?: LineStyle;
  thermalItemLines?: boolean;
  thermalShowCustomer: boolean;
  thermalShowItemDescription: boolean;

  thermalLogoText: string;
  thermalLogoPosition: ThermalLogoPosition;
  thermalBranchText: string;
  thermalTaxText: string;
  thermalFontSize: ThermalFontSize;
  thermalItemLayout: ThermalItemLayout;
  thermalShowCustomerPhone: boolean;
  thermalShowQty: boolean;
  thermalShowRate: boolean;
  thermalShowDiscount: boolean;
  thermalShowQrCode: boolean;
  // Canonical replacement for the misnamed thermalShowBarcode. Gates the
  // "Paymode" row in ThermalReceiptPreview.tsx.
  thermalShowPaymode: boolean;

  // Laundry token / payment-slip printer (Thermal Print > Token Print). Saved in
  // global_settings like the thermal fields; the backend normalises them
  // (laundryMasterService.token_print_config) and sends them with each print payload.
  tokenPrinterModel: TokenPrinterModel;
  tokenPaperWidth: TokenPaperWidth;
  tokenPrintableWidthMm: number | null;
  tokenCopies: "1" | "2";
  tokenFontSize: TokenFontSize;
  tokenShowItems: boolean;
  tokenShowMobile: boolean;
  tokenFooterText: string;
  // Layout presets: customer order receipt (standard / compact), store-bag copy (standard / mini).
  receiptLayout: ReceiptLayout;
  tokenLayout: TokenLayout;
  receiptShowBarcode: boolean;
  receiptShowTerms: boolean;
  // Laundry Print Studio: the shop's named layouts, the one used for each slip (layout "custom"),
  // and the time format of the laundry slips.
  laundryTemplates: LaundryTemplate[];
  receiptTemplateId: string | null;
  tokenTemplateId: string | null;
  timeFormat: "12h" | "24h";

  // Restaurant bill layout (Print Settings > Restaurant Bill). "classic" = the shared thermal receipt as
  // always; a preset id (dine_in / counter / delivery / compact) or "custom" (the shop's own layout, picked by
  // restaurantBillTemplateId) prints the block layout for restaurant and cafe bills.
  restaurantBillLayout: string;
  restaurantBillTemplateId: string | null;
  restaurantBillTemplates: RestaurantBillTemplate[];

  // Kitchen ticket (KOT) printer, see utils/kotPrintProfile.ts. Saved in global_settings like the thermal
  // fields; nothing saved prints the ticket as it always did (72 mm, normal font, one copy).
  kotPrinterModel: TokenPrinterModel;
  kotPaperWidth: TokenPaperWidth;
  kotPrintableWidthMm: number | null;
  kotCopies: "1" | "2" | "3";
  // Kitchen ticket layout: "standard" (default) | another preset id | "custom" (the own layout kotTemplateId).
  kotLayout: string;
  kotTemplateId: string | null;
  kotTemplates: KotTemplate[];
  // Delivery slip (rider copy) layout: "standard" (default) | another preset id | "custom" (the own layout deliveryTemplateId).
  deliveryLayout: string;
  deliveryTemplateId: string | null;
  deliveryTemplates: DeliveryTemplate[];
  kotFontSize: TokenFontSize;
  kotFooterText: string;
  kotTitle: string;
  kotShowOrderType: boolean;
  kotShowCustomer: boolean;
  kotShowWaiter: boolean;
  kotShowNotes: boolean;
  kotShowPrintedAt: boolean;
};

type PrintSettingsContextType = {
  settings: PrintSettings;
  saveStatus: "idle" | "loading" | "saving" | "saved" | "error";
  updateSetting: <K extends keyof PrintSettings>(
    key: K,
    value: PrintSettings[K],
  ) => void;
  // True only once `settings` are the current tenant's backend settings
  // (plus local edits). Code that PUTs settings itself, outside the
  // provider's save path, must not do so while this is false.
  settingsReady: boolean;
  // Tenant the current `settings` belong to (null when logged out).
  tenantKey: string | null;
  // Retries a failed load; no-op while loading or once loaded.
  retrySettingsLoad: () => void;
};

const defaultSettings: PrintSettings = {
  printMode: "regular",
  askPrinterType: true,
  posPaperType: "Thermal",
  paperSize: "A4",
  invoiceTemplate: "classic",
  selectedTemplate: null,
  modeTemplates: {},
  designerSettings: null,
  categoryTemplates: {},
  thermalTemplate: "thermal_template_1",

  barcodeSettings: defaultBarcodeSettings,

  salesTerms: false,
  posTerms: false,
  serviceTerms: false,
  quotationTerms: true,
  deliveryNoteTerms: true,

  makeThermalDefault: false,
  hideThermalHeader: false,
  hideThermalFooter: false,
  thermalPreviousBalance: false,
  thermalOutstandingBalance: false,
  thermalSalesTerms: false,
  thermalNarration: false,
  thermalPosTerms: false,
  thermalFooterImage: false,

  thermalHeaderText: "PAYNTTAX ERP",
  thermalLogo: "",
  thermalHeaderLines: "",
  thermalFooterText: "Thank you, visit again",
  thermalReceiptWidth: "80mm",
  thermalShowLogo: true,
  thermalShowTax: true,
  thermalShowBarcode: false,
  thermalLineWeight: "default",
  thermalLineStyle: "default",
  thermalItemLines: true,
  thermalShowCustomer: true,
  thermalShowItemDescription: true,

  thermalLogoText: "LOGO",
  thermalLogoPosition: "center",
  thermalBranchText: "Dubai Main Branch, UAE",
  thermalTaxText: "TRN: 100000000000003",
  thermalFontSize: "normal",
  thermalItemLayout: "two_line",
  thermalShowCustomerPhone: true,
  thermalShowQty: true,
  thermalShowRate: true,
  thermalShowDiscount: true,
  thermalShowQrCode: false,
  thermalShowPaymode: false,

  tokenPrinterModel: "same",
  tokenPaperWidth: "80mm",
  tokenPrintableWidthMm: null,
  tokenCopies: "1",
  tokenFontSize: "normal",
  tokenShowItems: true,
  tokenShowMobile: true,
  tokenFooterText: DEFAULT_TOKEN_FOOTER,
  receiptLayout: "standard",
  tokenLayout: "standard",
  receiptShowBarcode: true,
  receiptShowTerms: true,
  laundryTemplates: [],
  receiptTemplateId: null,
  tokenTemplateId: null,
  timeFormat: "12h",

  restaurantBillLayout: "classic",
  restaurantBillTemplateId: null,
  restaurantBillTemplates: [],

  kotPrinterModel: "same",
  kotPaperWidth: "80mm",
  kotPrintableWidthMm: null,
  kotCopies: "1",
  kotLayout: "standard",
  kotTemplateId: null,
  kotTemplates: [],
  deliveryLayout: "standard",
  deliveryTemplateId: null,
  deliveryTemplates: [],
  kotFontSize: "normal",
  kotFooterText: "",
  kotTitle: "KITCHEN ORDER TICKET",
  kotShowOrderType: true,
  kotShowCustomer: true,
  kotShowWaiter: true,
  kotShowNotes: true,
  kotShowPrintedAt: true,
};

// Edits made before the tenant's settings have been loaded from the
// backend (GET in flight, or failed and awaiting retry). They are held back
// from saving -- the local state is only cache/defaults, so a PUT would
// overwrite the tenant's real settings -- and replayed on top of the
// loaded settings once a GET succeeds.
//
// Plain-object settings are recorded as leaf-level patches, not whole
// values: callers build them from the pre-load value (e.g. the barcode
// panel's `{ ...designer, fields: { ...designer.fields, [key]: ... } }`,
// with `designer` re-normalized every render), so replaying the whole
// object would overwrite sibling keys the backend has. Leaves are compared
// by value, so re-created but unchanged nested objects are not edits.
// designerSettings is the exception: it only ever receives a whole
// template (pick, designer save, or null), so it is replaced as a unit.
type PatchOp =
  | { path: string[]; op: "set"; value: unknown }
  | { path: string[]; op: "unset" };
type PendingEdit =
  | { kind: "replace"; value: unknown }
  | { kind: "patch"; ops: PatchOp[] };
type PendingEdits = {
  tenant: string;
  edits: Partial<Record<keyof PrintSettings, PendingEdit>>;
};

const REPLACE_AS_UNIT: ReadonlySet<keyof PrintSettings> = new Set([
  "designerSettings",
]);

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function deepEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((v, i) => deepEqual(v, b[i]));
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const ka = Object.keys(a);
    const kb = Object.keys(b);
    return ka.length === kb.length && ka.every((k) => k in b && deepEqual(a[k], b[k]));
  }
  return false;
}

function diffOps(before: unknown, after: unknown, path: string[], out: PatchOp[]) {
  if (isPlainObject(before) && isPlainObject(after)) {
    for (const k of new Set([...Object.keys(before), ...Object.keys(after)])) {
      if (!(k in after)) out.push({ path: [...path, k], op: "unset" });
      else if (!(k in before)) out.push({ path: [...path, k], op: "set", value: after[k] });
      else diffOps(before[k], after[k], [...path, k], out);
    }
  } else if (!deepEqual(before, after)) {
    // Leaf, array, or type change: the new value is the edit.
    out.push({ path, op: "set", value: after });
  }
}

const isPrefix = (prefix: string[], path: string[]) =>
  prefix.length <= path.length && prefix.every((p, i) => p === path[i]);

function recordPendingEdit(
  key: keyof PrintSettings,
  previous: PendingEdit | undefined,
  before: unknown,
  after: unknown,
): PendingEdit {
  if (
    REPLACE_AS_UNIT.has(key) ||
    previous?.kind === "replace" ||
    !isPlainObject(before) ||
    !isPlainObject(after)
  ) {
    return { kind: "replace", value: after };
  }
  const fresh: PatchOp[] = [];
  diffOps(before, after, [], fresh);
  // A newer op on a path supersedes older ops on that path or below it.
  // Recomputing from the same prev yields the same ops, so StrictMode's
  // double-invoked updater records the edit idempotently.
  let ops = previous?.kind === "patch" ? previous.ops : [];
  for (const op of fresh) {
    ops = [...ops.filter((o) => !isPrefix(op.path, o.path)), op];
  }
  return { kind: "patch", ops };
}

function applyPatch(base: unknown, ops: PatchOp[]): Record<string, unknown> {
  const root: Record<string, unknown> = isPlainObject(base) ? { ...base } : {};
  for (const op of ops) {
    let node = root;
    for (const seg of op.path.slice(0, -1)) {
      node[seg] = isPlainObject(node[seg]) ? { ...(node[seg] as Record<string, unknown>) } : {};
      node = node[seg] as Record<string, unknown>;
    }
    const leaf = op.path[op.path.length - 1];
    if (op.op === "unset") delete node[leaf];
    else node[leaf] = op.value;
  }
  return root;
}

function applyPendingEdits(
  loaded: PrintSettings,
  edits: PendingEdits["edits"],
): PrintSettings {
  const next: Record<string, unknown> = { ...loaded };
  for (const [key, edit] of Object.entries(edits) as [string, PendingEdit][]) {
    next[key] = edit.kind === "replace" ? edit.value : applyPatch(next[key], edit.ops);
  }
  return next as PrintSettings;
}

const PrintSettingsContext = createContext<
  PrintSettingsContextType | undefined
>(undefined);

export function PrintSettingsProvider({ children }: { children: ReactNode }) {
  // Old `hydrated` gate blocked EVERY save until the initial getPrintSettings()
  // fetch resolved — including real user edits made while that fetch was
  // still in flight (picking a category template right after page load,
  // fast typers on the Designer tab). Those edits updated local state and
  // showed "Selected" in the UI, but the save effect below silently
  // no-op'd for them and never retried — the pick was gone the moment the
  // in-flight fetch's own setSettings() call ran (or on next reload), with
  // no error surfaced. This is the root cause behind category template
  // picks silently reverting to a stale value (see PrintRenderer.tsx
  // categoryTemplates lookup).
  //
  // Replaced with two one-shot refs so we skip saving ONLY the two
  // load-driven setSettings() calls (initial mount from localStorage, and
  // the fetch resolving) — every other settings change, including ones
  // that land before the fetch resolves, now saves immediately like any
  // other edit.
  // Identity of the settings object the provider mounted with. A boolean
  // "first run" flag is NOT safe here: React StrictMode (dev) runs the mount
  // effect twice with the same state, so the flag was already false on the
  // second run and a PUT of default/localStorage settings fired ~600ms after
  // every app load -- and could overwrite saved backend settings when the
  // GET was slower than the debounce. Comparing identity is idempotent.
  const seededSettings = useRef<PrintSettings | null>(null);
  const justHydrated = useRef(false);
  // Debounces the actual network PUT — every keystroke/slider-drag in the
  // Designer (font size, X/Y position, module width, margins, etc.) calls
  // updateSetting, which previously fired an immediate PUT of the entire
  // print-settings payload on every single change with no throttling.
  const saveDebounceTimer = useRef<number | undefined>(undefined);
  // Separate timer: just resets the "saved" status pill back to "idle" a
  // couple seconds after a successful save.
  const saveStatusTimer = useRef<number | undefined>(undefined);
  // "done" only once the current tenant's settings came from the backend
  // (or the backend confirmed it has none). No PUT may fire before that:
  // until then the state is only cache/defaults. "failed" means the last
  // GET failed; the next edit retries it.
  const loadState = useRef<"loading" | "failed" | "done">("loading");
  // Bumped on every load start and tenant change; a GET answer whose
  // generation is no longer current is ignored.
  const loadGeneration = useRef(0);
  // Render-visible mirror of loadState === "done", for consumers.
  const [settingsReady, setSettingsReady] = useState(false);
  const pendingEdits = useRef<PendingEdits | null>(null);

  // Print settings belong to one tenant. The provider sits above the
  // router and outlives login/logout, so it follows the authenticated
  // tenant: a change (logout, or a different tenant logging in) resets the
  // state, drops the departing tenant's browser cache and fetches again.
  const authRole = useAuthStore((state) => state.role);
  const authUserId = useAuthStore((state) => state.userId);
  const authUser = useAuthStore((state) => state.user);
  const tenantKey = useMemo(
    () => resolvePrintTenantKey(authRole),
    // userId / user are listed so a re-login re-reads the login payload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [authRole, authUserId, authUser],
  );
  const activeTenant = useRef<string | null>(tenantKey);
  const initialSettingsFor = (key: string | null): PrintSettings => {
    const cached = readCachedPrintSettings<PrintSettings>(key);
    return cached ? { ...defaultSettings, ...cached } : defaultSettings;
  };

  const [settings, setSettings] = useState<PrintSettings>(() => {
    // The old unscoped cache cannot be attributed to a tenant: discard it.
    removeLegacyPrintSettings();
    return initialSettingsFor(tenantKey);
  });
  const [saveStatus, setSaveStatus] =
    useState<PrintSettingsContextType["saveStatus"]>("loading");

  // Loads `tenant`'s settings from the backend. Used for the initial load
  // and for retries after a failed one. Only one load runs at a time; an
  // answer for a superseded generation or another tenant is ignored, so it
  // can never touch the current tenant's state, status or cache.
  // Only refs and stable state setters are used, so it is stable.
  const loadTenantSettings = useCallback((tenant: string) => {
    const generation = ++loadGeneration.current;
    loadState.current = "loading";
    setSettingsReady(false);
    setSaveStatus("loading");
    const isCurrent = () =>
      generation === loadGeneration.current && activeTenant.current === tenant;
    const heldEdits = () =>
      pendingEdits.current?.tenant === tenant ? pendingEdits.current.edits : null;

    // Marks the load finished and replays edits held while the settings
    // were not yet loaded on top of them. Replayed edits are a user change,
    // so they are saved; a load with no held edits is not.
    const finishLoad = (
      hydrate: ((prev: PrintSettings) => PrintSettings) | null,
    ) => {
      loadState.current = "done";
      setSettingsReady(true);
      const held = heldEdits();
      pendingEdits.current = null;
      setSaveStatus("idle");
      if (held && Object.keys(held).length > 0) {
        justHydrated.current = false;
        setSettings((prev) =>
          applyPendingEdits(hydrate ? hydrate(prev) : prev, held),
        );
      } else if (hydrate) {
        // The fetch mirroring backend data into state -- not a user edit.
        // Marked so the save effect skips echoing it to the backend.
        justHydrated.current = true;
        setSettings(hydrate);
      }
    };

    Promise.all([getPrintSettings(), fetchCompanyProfile()])
      .then(([response, companyProfile]) => {
        const settingsRecord = response.data.data;
        const savedSettings = settingsRecord?.regular_settings?.global_settings as
          | Record<string, unknown>
          | undefined;

        if (!isCurrent()) return;
        if (!settingsRecord) {
          // No row yet for this tenant: defaults are its real settings.
          finishLoad(null);
          return;
        }

        finishLoad((prev) => ({
          ...prev,
          ...(savedSettings || {}),
          // thermalShowBarcode -> thermalShowPaymode compatibility: older
          // saved data only has thermalShowBarcode. If the new field was
          // never saved for this tenant yet, fall back to the old one so
          // existing tenants don't silently lose their setting. Once this
          // tenant saves again, thermalShowPaymode is written directly and
          // this fallback stops mattering for them.
          thermalShowPaymode:
            (savedSettings?.thermalShowPaymode as boolean | undefined) ??
            (savedSettings?.thermalShowBarcode as boolean | undefined) ??
            prev.thermalShowPaymode,
          // Canonical source for print mode is the backend's top-level
          // print_mode column, matching selectedTemplate/designerSettings
          // below. Previously this field was only ever set via the
          // `...savedSettings` spread above (i.e. the nested
          // global_settings.printMode duplicate) and never consulted
          // settingsRecord.print_mode at all — harmless while every save
          // wrote both in lockstep, but wrong if they ever diverge (a
          // migration, a direct DB edit, another integration writing only
          // the top-level column). Nested value kept as a fallback for
          // pre-existing rows saved before this fix.
          printMode:
            (settingsRecord.print_mode as PrintMode | undefined) ??
            (savedSettings?.printMode as PrintMode | undefined) ??
            prev.printMode,
          selectedTemplate:
            (settingsRecord.selected_template as SelectedPrintTemplate) ??
            (savedSettings?.selectedTemplate as SelectedPrintTemplate | undefined) ??
            prev.selectedTemplate,
          // Legacy interpretation only (in memory): a thermal / dot-matrix
          // pick that still lives in the shared selectedTemplate column is
          // mirrored into its own slot. Nothing is written back on load.
          modeTemplates: deriveModeTemplates(
            savedSettings?.modeTemplates ?? prev.modeTemplates,
            (settingsRecord.selected_template as SelectedPrintTemplate) ??
              (savedSettings?.selectedTemplate as SelectedPrintTemplate | undefined) ??
              prev.selectedTemplate,
          ),
          designerSettings:
            (settingsRecord.designer_settings as Partial<DesignerSettings> | null) ??
            (savedSettings?.designerSettings as Partial<DesignerSettings> | undefined) ??
            prev.designerSettings,
          barcodeSettings: normalizeBarcodeSettings(
            ((settingsRecord.barcode_settings as Record<string, unknown> | null)
              ?.barcode_panel as Partial<BarcodeDesignerSettings> | undefined) ??
              (savedSettings?.barcodeSettings as
                | Partial<BarcodeDesignerSettings>
                | undefined),
            companyProfile.currencyResolved === false
              ? undefined
              : companyProfile.currencySymbol,
          ),
        }));
      })
      .catch(() => {
        // The tenant's real settings are unknown. Saving stays blocked
        // (local storage remains only a display fallback); edits are kept in
        // local state and in pendingEdits, and the next edit retries the
        // GET. Unsaved edits are surfaced as "error".
        if (!isCurrent()) return;
        loadState.current = "failed";
        const held = heldEdits();
        setSaveStatus(held && Object.keys(held).length > 0 ? "error" : "idle");
      });
  }, []);

  useEffect(() => {
    if (activeTenant.current !== tenantKey) {
      // Logout or tenant switch. Drop any pending save (it would land under
      // the new session), forget the departing tenant's cache, and restart
      // from this tenant's own cache or the defaults. Seeded, so the reset
      // itself is never saved.
      window.clearTimeout(saveDebounceTimer.current);
      window.clearTimeout(saveStatusTimer.current);
      clearPrintTenantCache(activeTenant.current);
      activeTenant.current = tenantKey;
      const reset = initialSettingsFor(tenantKey);
      seededSettings.current = reset;
      justHydrated.current = false;
      setSettings(reset);
    }
    // Edits held for another tenant's load never carry over.
    if (pendingEdits.current?.tenant !== tenantKey) pendingEdits.current = null;

    if (!tenantKey) {
      // Logged out (or a platform role): nothing to load for a tenant.
      loadGeneration.current += 1;
      loadState.current = "done";
      setSettingsReady(false);
      setSaveStatus("idle");
      return;
    }

    loadTenantSettings(tenantKey);

    return () => {
      // Superseded (tenant change / unmount): ignore this load's answer.
      loadGeneration.current += 1;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantKey]);

  useEffect(() => {
    writeCachedPrintSettings(activeTenant.current, settings);

    // Skip the save that fires purely from this component mounting (settings
    // state seeded from localStorage/defaults — nothing changed yet).
    if (seededSettings.current === null) {
      seededSettings.current = settings;
    }
    if (settings === seededSettings.current) {
      return;
    }

    // Skip the save that fires from the getPrintSettings() fetch resolving
    // — that's backend data flowing INTO state, not a user edit; saving it
    // right back is at best a no-op network round trip, and at worst races
    // the PUT below and clobbers it with slightly-stale data.
    if (justHydrated.current) {
      justHydrated.current = false;
      return;
    }

    // Everything else — template picks, toggles, designer drags — is a
    // real user edit and saves regardless of whether the initial fetch has
    // resolved yet. Previously these were dropped if made before hydration
    // finished; see the comment on the refs above.
    // No authenticated tenant: there is no print_settings row to write to.
    if (!activeTenant.current) return;
    // Settings not loaded (GET in flight or failed): local state is only
    // cache/defaults, so a PUT now would overwrite the tenant's saved
    // settings. The edit is held in pendingEdits and saved once a
    // successful load has merged it (see finishLoad).
    if (loadState.current !== "done") return;
    const savingTenant = activeTenant.current;

    setSaveStatus("saving");
    window.clearTimeout(saveDebounceTimer.current);
    window.clearTimeout(saveStatusTimer.current);

    saveDebounceTimer.current = window.setTimeout(() => {
      // printMode is now canonically the top-level print_mode field above —
      // strip it out of the global_settings blob instead of dumping the
      // whole settings object in as-is, so there's exactly one persisted
      // copy going forward (see the hydration comment above for why the
      // duplicate was a problem). Every other field (thermal display
      // settings, categoryTemplates, etc.) still goes into global_settings
      // unchanged.
      const { printMode: _printModeCanonicalOnly, ...globalSettingsPayload } =
        settings;

      savePrintSettings({
        print_mode: settings.printMode,
        selected_template: settings.selectedTemplate,
        designer_settings: settings.designerSettings as Record<string, unknown> | null,
        barcode_settings: {
          barcode_panel: settings.barcodeSettings as unknown as Record<
            string,
            unknown
          >,
        },
        regular_settings: {
          global_settings: globalSettingsPayload as unknown as Record<
            string,
            unknown
          >,
        },
      })
        // The PUT already carries the session that made the edit; once the
        // tenant has changed, its outcome must not touch the new tenant's
        // status (e.g. flip a "loading" provider to "saved").
        .then(() => {
          if (activeTenant.current !== savingTenant) return;
          setSaveStatus("saved");
          saveStatusTimer.current = window.setTimeout(() => {
            setSaveStatus("idle");
          }, 2000);
        })
        .catch(() => {
          if (activeTenant.current !== savingTenant) return;
          setSaveStatus("error");
        });
    }, 600);

    return () => {
      window.clearTimeout(saveDebounceTimer.current);
    };
  }, [settings]);

  const updateSetting = useCallback(<K extends keyof PrintSettings>(
    key: K,
    value: PrintSettings[K],
  ) => {
    setSettings((prev) => {
      const tenant = activeTenant.current;
      if (tenant && loadState.current !== "done") {
        // Pure for a given prev, so StrictMode's double invocation records
        // the same edit twice harmlessly.
        const held =
          pendingEdits.current?.tenant === tenant
            ? pendingEdits.current
            : { tenant, edits: {} };
        held.edits[key] = recordPendingEdit(key, held.edits[key], prev[key], value);
        pendingEdits.current = held;
      }
      return { ...prev, [key]: value };
    });
    // The last load failed: retry it before anything can be saved. While a
    // load is in flight no second one starts, so repeated failures cannot
    // pile up requests.
    const tenant = activeTenant.current;
    if (tenant && loadState.current === "failed") loadTenantSettings(tenant);
  }, [loadTenantSettings]);

  const retrySettingsLoad = useCallback(() => {
    const tenant = activeTenant.current;
    if (tenant && loadState.current === "failed") loadTenantSettings(tenant);
  }, [loadTenantSettings]);

  const value = useMemo(
    () => ({
      settings,
      saveStatus,
      updateSetting,
      // Ready only for the tenant whose load finished: during the render
      // that switches tenants, settingsReady may still be true from the
      // previous tenant, so it is also tied to the tenant being rendered.
      settingsReady: settingsReady && activeTenant.current === tenantKey,
      tenantKey,
      retrySettingsLoad,
    }),
    [settings, saveStatus, updateSetting, settingsReady, tenantKey, retrySettingsLoad],
  );

  return (
    <PrintSettingsContext.Provider value={value}>
      {children}
    </PrintSettingsContext.Provider>
  );
}

export function usePrintSettings() {
  const context = useContext(PrintSettingsContext);

  if (!context) {
    throw new Error(
      "usePrintSettings must be used inside PrintSettingsProvider",
    );
  }

  return context;
}
