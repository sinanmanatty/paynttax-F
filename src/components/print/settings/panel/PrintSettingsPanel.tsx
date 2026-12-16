import { useEffect, useRef, useState } from "react";
import { Search, Printer, Receipt, Grid3x3, ChefHat, UtensilsCrossed } from "lucide-react";

import {
  usePrintSettings,
  type PrintMode,
} from "../../../../context/PrintSettingsContext";

import PrintModeCard from "../cards/PrintModeCard";
import PrintSettingsCard from "../cards/PrintSettingsCard";
import CompactSettingToggle from "../cards/CompactSettingToggle";
import RegularPrintSettings from "../regular/RegularPrintSettings";
import ThermalPrintSettings from "../thermal/ThermalPrintSettings";
import TokenPrintSettings from "../thermal/TokenPrintSettings";
import KotPrintSettings from "../thermal/KotPrintSettings";
import RestaurantBillSettings from "../thermal/RestaurantBillSettings";
import DotMatrixPrintSettings from "../dotMatrix/DotMatrixPrintSettings";
import { useAuthStore } from "../../../../store/authStore";

// The kitchen ticket is not a printer type of its own (it prints on the thermal printer); it is its own view
// so the kitchen slip and the customer bill are never mixed on one page. View-only: never the default mode.
const KOT_TAB = {
  value: "kot" as const,
  icon: ChefHat,
  title: "Kitchen Ticket",
  description: "KOT slip for the kitchen",
  sectionLabel: "KITCHEN TICKET (KOT)",
  sectionDescription: "The slip the kitchen cooks from. The customer bill is under Thermal Print.",
};
// Likewise the restaurant / cafe customer bill: its own view, with its own layouts, apart from the retail receipt.
const BILL_TAB = {
  value: "restaurant_bill" as const,
  icon: UtensilsCrossed,
  title: "Restaurant Bill",
  description: "Customer bill layouts",
  sectionLabel: "RESTAURANT BILL",
  sectionDescription: "The customer bill for dine-in, takeaway, delivery and online orders. The kitchen slip is under Kitchen Ticket.",
};
type ViewTab = PrintMode | "kot" | "restaurant_bill";

const MODES = [
  {
    value: "regular" as const,
    icon: Printer,
    title: "Regular Print",
    description: "Invoice / A4 output",
    sectionLabel: "REGULAR PRINT",
    sectionDescription: "Invoice template and default output for regular printers",
  },
  {
    value: "thermal" as const,
    icon: Receipt,
    title: "Thermal Print",
    description: "Receipt printers",
    sectionLabel: "THERMAL PRINT (SALES / POS BILLS)",
    sectionDescription: "Sales bill printer (POS / invoices). The laundry receipt, bag copy and kitchen ticket have their own sections.",
  },
  {
    value: "dot_matrix" as const,
    icon: Grid3x3,
    title: "Dot Matrix",
    description: "Form / impact print",
    sectionLabel: "DOT MATRIX",
    sectionDescription: "Impact-printer template, designer-driven content",
  },
];

export default function PrintSettingsPanel() {
  const { settings, updateSetting } = usePrintSettings();
  const [search, setSearch] = useState("");
  // Laundry shops print the laundry receipt and bag copy, not the sales / POS thermal bill: their thermal
  // section shows only the laundry printer and templates. Other businesses do not see the laundry section.
  const businessCategory = useAuthStore((state) => state.businessCategory);
  const isLaundry = businessCategory === "LAUNDRY";
  const hasKitchen = businessCategory === "RESTAURANT" || businessCategory === "CAFE";

  // Which mode's settings are being VIEWED — local, transient UI state.
  // Deliberately decoupled from settings.printMode (the persisted
  // default print mode used for real printing elsewhere in the app):
  // merely looking at a mode's panel must never change or save the
  // default. Only handleSetDefault below does that.
  const [activeTab, setActiveTab] = useState<ViewTab>(settings.printMode);
  const userPickedTab = useRef(false);

  // Follow the persisted default until the user explicitly views a
  // different tab. This keeps the panel showing the real default if it
  // loads from the backend slightly after the localStorage-seeded
  // initial value (hydration), without overriding a tab the user
  // deliberately switched to.
  useEffect(() => {
    if (!userPickedTab.current) {
      setActiveTab(settings.printMode);
    }
  }, [settings.printMode]);

  const shownTab: ViewTab = (activeTab === "kot" || activeTab === "restaurant_bill") && !hasKitchen ? settings.printMode : activeTab;
  const foundMode = shownTab === "kot" ? KOT_TAB : shownTab === "restaurant_bill" ? BILL_TAB : MODES.find((mode) => mode.value === shownTab) ?? MODES[1];
  const activeMode = isLaundry && foundMode.value === "thermal"
    ? { ...foundMode, sectionLabel: "LAUNDRY RECEIPT AND BAG COPY", sectionDescription: "Customer receipt, bag copy and payment receipt for laundry orders" }
    : foundMode;

  const handleSelectTab = (mode: ViewTab) => {
    userPickedTab.current = true;
    setActiveTab(mode);
  };

  const handleSetDefault = (mode: PrintMode) => {
    userPickedTab.current = true;
    setActiveTab(mode);
    updateSetting("printMode", mode);
  };

  return (
    <div className="mx-auto w-full max-w-[1250px] space-y-6">
      {/* 1. Page header — left-aligned title/subtitle, search on the right
          on desktop, wrapping below on narrow screens. */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-[20px] font-bold text-slate-800">
            Print Settings
          </h1>
          <p className="mt-0.5 text-[13px] text-slate-500">
            Configure invoice templates, receipt output and printer defaults
          </p>
        </div>

        <div className="relative w-full sm:w-[280px]">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
          />
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search print settings..."
            className="h-9 w-full rounded-lg border border-gray-300 bg-white pl-9 pr-3 text-[13px] outline-none focus:border-[#0073c8] focus:ring-1 focus:ring-[#0073c8]"
          />
        </div>
      </div>

      {/* 2. Printer-type selector cards — replaces the centered tab
          buttons. Clicking the card body only switches which section is
          shown (view-only); only "Set as default" persists
          settings.printMode. See PrintModeCard for the split. */}
      <div className="flex flex-col gap-3 sm:flex-row">
        {MODES.map((mode) => (
          <PrintModeCard
            key={mode.value}
            icon={mode.icon}
            title={mode.title}
            description={mode.description}
            selected={activeTab === mode.value}
            isDefault={settings.printMode === mode.value}
            onSelect={() => handleSelectTab(mode.value)}
            onSetDefault={() => handleSetDefault(mode.value)}
          />
        ))}
        {hasKitchen && (
          <PrintModeCard
            icon={BILL_TAB.icon}
            title={BILL_TAB.title}
            description={BILL_TAB.description}
            selected={activeTab === "restaurant_bill"}
            isDefault={false}
            hideDefault
            onSelect={() => handleSelectTab("restaurant_bill")}
          />
        )}
        {hasKitchen && (
          <PrintModeCard
            icon={KOT_TAB.icon}
            title={KOT_TAB.title}
            description={KOT_TAB.description}
            selected={activeTab === "kot"}
            isDefault={false}
            hideDefault
            onSelect={() => handleSelectTab("kot")}
          />
        )}
      </div>

      {shownTab !== "kot" && shownTab !== "restaurant_bill" && (
      <PrintSettingsCard
        title="Printer Selection"
        description="Applies to Print buttons on report and history rows"
      >
        <div className="flex items-center justify-between gap-4 py-1.5">
          <div>
            <div className="text-[13px] font-medium text-slate-700">
              Ask printer type before printing
            </div>
            <div className="text-[12px] text-slate-400">
              Off: print directly with the default mode above
            </div>
          </div>
          <CompactSettingToggle
            checked={settings.askPrinterType !== false}
            onChange={() =>
              updateSetting("askPrinterType", settings.askPrinterType === false)
            }
          />
        </div>
      </PrintSettingsCard>
      )}

      {/* 3. Active-type section heading + 4/5. grouped configuration
          cards for the selected mode. */}
      <div>
        <h2 className="text-[12px] font-bold uppercase tracking-wide text-slate-500">
          {activeMode.sectionLabel}
        </h2>
        <p className="mb-3 mt-0.5 text-[12px] text-slate-400">
          {activeMode.sectionDescription}
        </p>

        {shownTab === "regular" && <RegularPrintSettings search={search} />}
        {shownTab === "thermal" && !isLaundry && <ThermalPrintSettings search={search} />}
        {shownTab === "thermal" && isLaundry && <TokenPrintSettings search={search} />}
        {shownTab === "kot" && <KotPrintSettings search={search} />}
        {shownTab === "restaurant_bill" && <RestaurantBillSettings search={search} />}
        {shownTab === "dot_matrix" && (
          <DotMatrixPrintSettings search={search} />
        )}
      </div>
    </div>
  );
}
