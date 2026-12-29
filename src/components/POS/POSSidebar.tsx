import { useMemo, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Printer, RotateCw, Search, ShoppingCart, X } from "lucide-react";
import CartItemCard from "./CartItemCard";
import type { OfferPreview } from "../../services/billing/offerResolutionService";
import type { CartPromotionPreview } from "../../services/billing/offerResolutionService";
import { POSRewardCard, type RewardPreviewDisplay } from "../Billing/PromotionRewardPreview";
import { offerPreviewKey } from "../../services/billing/promotionSelection";
import { businessDay, formatDisplayDate } from "../../utils/localDate";
import { formatBalance, formatMoney } from "../../utils/currency";

interface Props {
  cart: any[];
  total: number;
  summary?: {
    subTotal: number;
    discount: number;
    tax: number;
  };
  updateQty: (lineKey: string, type: string) => void;
  onEditItem: (item: any) => void;
  offerPreviews?: Record<string, OfferPreview>;
  cartPromotionPreviews?: CartPromotionPreview[];
  rewardDisplayLines?: RewardPreviewDisplay[];
  declinedOfferCampaignIds?: number[];
  onToggleCartPromotion?: (campaignId: number, apply: boolean) => void;

  selectedCustomer?: any;
  selectedEmployee?: any;
  discount?: {
    percent: number;
    amount: number;
  };

  onCustomerClick: () => void;
  onEmployeeClick: () => void;
  onMoreInfoClick?: () => void;
  onHoldClick: () => void;
  onRecallClick: () => void;
  recallCount?: number;
  onPayClick: () => void;
  onReload: () => void;

  // Invoice browse mode (Previous/Next + search over saved POS invoices).
  // When browsingInvoiceNo is set, the cart shown is a read/copy view of
  // that saved invoice — Pay/Hold are disabled so re-paying it can never
  // silently create a duplicate invoice (POS has no update-invoice path).
  invoiceNo?: string;
  invoiceDate?: string;
  isBrowsing?: boolean;
  browseLoading?: boolean;
  onPrevInvoice?: () => void;
  onNextInvoice?: () => void;
  onExitBrowse?: () => void;
  onReprint?: () => void;
  invoiceSearch?: string;
  onInvoiceSearchChange?: (value: string) => void;
  onInvoiceSearchSubmit?: () => void;
  invoiceOptions?: { id: number; invoice_no: string | null; customer_name?: string }[];
  onSelectInvoice?: (invoiceId: number) => void;

  /** "panel" (default) = existing fixed-width (560px) desktop side panel.
   * "panel-narrow" = same always-visible side panel, narrower fixed max
   * width (used at tablet-landscape 1024-1199px). "sheet" = fills its
   * container (used inside the mobile/tablet-portrait bottom sheet) -- no
   * fixed width, no left border. Layout/behavior is otherwise identical. */
  variant?: "panel" | "panel-narrow" | "sheet";
  /** Tenant currency label for the Grand Total (no conversion; display only). */
  currency?: string;
  /** Only used when variant === "sheet" -- renders a close (X) button so
   * the sheet can be dismissed without affecting the cart. */
  onClose?: () => void;
}

export default function POSSidebar({
  cart,
  total,
  summary,
  currency = "",
  updateQty,
  onEditItem,
  offerPreviews,
  cartPromotionPreviews = [],
  rewardDisplayLines = [],
  declinedOfferCampaignIds = [],
  onToggleCartPromotion,
  selectedCustomer,
  selectedEmployee,
  onCustomerClick,
  onEmployeeClick,
  onMoreInfoClick,
  onHoldClick,
  onRecallClick,
  recallCount = 0,
  onPayClick,
  onReload,

  invoiceNo,
  invoiceDate: invoiceDateProp,
  isBrowsing = false,
  browseLoading = false,
  onPrevInvoice,
  onNextInvoice,
  onExitBrowse,
  onReprint,
  invoiceSearch = "",
  onInvoiceSearchChange,
  onInvoiceSearchSubmit,
  invoiceOptions = [],
  onSelectInvoice,
  variant = "panel",
  onClose,
}: Props) {
  // Dropdown for the merged invoice-no/search field -- open while the
  // cashier is actively typing a filter; closed on blur (with a short
  // delay so a click on a suggestion registers before the list vanishes)
  // or once a pick/Enter resolves.
  const [invoiceDropdownOpen, setInvoiceDropdownOpen] = useState(false);
  const invoiceMatches = useMemo(() => {
    const q = invoiceSearch.trim().toLowerCase();
    if (!q) return [];
    return invoiceOptions
      .filter((inv) => (inv.invoice_no || "").toLowerCase().includes(q))
      .slice(0, 8);
  }, [invoiceSearch, invoiceOptions]);
  const customerName = selectedCustomer?.name || "Cash Sale";
  const invoiceDate =
    (invoiceDateProp ? formatDisplayDate(businessDay(invoiceDateProp)) : "") ||
    new Date().toLocaleDateString("en-GB").replace(/\//g, "-");

  return (
    <aside
      className={
        variant === "sheet"
          ? "flex h-full w-full flex-col bg-white"
          : variant === "panel-narrow"
            ? "h-full w-full max-w-[340px] shrink-0 border-l border-slate-300 bg-white p-2"
            : "h-full w-[560px] shrink-0 border-l border-slate-300 bg-white p-2"
      }
    >
      <div className="flex h-full flex-col rounded-md bg-white">
        <div className="px-1 pb-3 pt-1 text-base text-[#081b3f]">
          {variant === "sheet" && (
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-bold text-[#081b3f]">Cart</span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close cart"
                className="flex h-9 w-9 items-center justify-center rounded-md text-slate-500 transition hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>
          )}
          <div className={`flex flex-wrap items-center justify-between gap-2 ${variant !== "sheet" ? "pr-14" : ""}`}>
            <span className="flex items-center gap-1">
              <button
                type="button"
                onClick={onPrevInvoice}
                disabled={browseLoading}
                title="Previous invoice"
                className="flex h-8 w-6 shrink-0 items-center justify-center rounded border border-slate-300 text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ChevronLeft size={14} />
              </button>

              {/* Merged invoice-no display + live search -- shows the
                  current/browsed invoice number as a placeholder when
                  empty, becomes a filter as soon as the cashier types.
                  Dropdown lists matching today's invoices; Enter or a
                  click both load and clear back to the placeholder view. */}
              {!isBrowsing && (
                <span className="whitespace-nowrap text-[10px] font-semibold leading-tight text-slate-500">
                  Invoice No
                </span>
              )}
              <div className="relative">
                <Search
                  size={12}
                  className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  value={invoiceSearch}
                  onChange={(e) => {
                    onInvoiceSearchChange?.(e.target.value);
                    setInvoiceDropdownOpen(true);
                  }}
                  onFocus={() => setInvoiceDropdownOpen(true)}
                  onBlur={() => setTimeout(() => setInvoiceDropdownOpen(false), 150)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      onInvoiceSearchSubmit?.();
                      setInvoiceDropdownOpen(false);
                    } else if (e.key === "Escape") {
                      setInvoiceDropdownOpen(false);
                    }
                  }}
                  placeholder={invoiceNo ?? "—"}
                  title="Type to search today's invoices"
                  className="h-8 w-[132px] rounded border border-slate-300 bg-white pl-6 pr-6 text-sm font-bold text-[#081b3f] outline-none placeholder:font-bold placeholder:text-[#081b3f] focus:border-[#0146AD]"
                />
                <ChevronDown
                  size={12}
                  className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-400"
                />

                {invoiceDropdownOpen && invoiceMatches.length > 0 && (
                  <div className="absolute left-0 top-[calc(100%+4px)] z-20 w-56 overflow-hidden rounded-md border border-slate-200 bg-white shadow-lg">
                    {invoiceMatches.map((inv) => (
                      <button
                        key={inv.id}
                        type="button"
                        // onMouseDown (not onClick) fires before the input's
                        // onBlur closes the dropdown -- onClick alone would
                        // never register.
                        onMouseDown={(e) => {
                          e.preventDefault();
                          onSelectInvoice?.(inv.id);
                          setInvoiceDropdownOpen(false);
                        }}
                        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50"
                      >
                        <span className="font-semibold text-[#081b3f]">{inv.invoice_no || "Draft"}</span>
                        {inv.customer_name && (
                          <span className="truncate text-xs text-slate-500">{inv.customer_name}</span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={onNextInvoice}
                disabled={browseLoading}
                title="Next invoice"
                className="flex h-8 w-6 shrink-0 items-center justify-center rounded border border-slate-300 text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ChevronRight size={14} />
              </button>
            </span>
            <span>
              Date :<b>{invoiceDate}</b>
            </span>
          </div>

          {isBrowsing && (
            <div className="mt-2 flex items-center justify-between rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-sm text-amber-800">
              <span>Viewing saved invoice — Pay/Hold disabled</span>
              <button
                type="button"
                onClick={onExitBrowse}
                className="font-semibold text-amber-900 underline underline-offset-2 hover:text-amber-950"
              >
                New Sale
              </button>
            </div>
          )}

          <p className="mt-2">
            Customer Name :<b>{customerName}</b>
          </p>
          {selectedCustomer?.id && (selectedCustomer.current_ledger_balance != null || Number(selectedCustomer.credit_limit || 0) > 0) && (
            <div className="mt-1 flex flex-wrap gap-3 text-xs text-slate-600">
              {selectedCustomer.current_ledger_balance != null && (
                <span>
                  Balance: <b>{currency ? `${currency} ` : ""}{formatBalance(selectedCustomer.current_ledger_balance).text}</b>
                </span>
              )}
              {Number(selectedCustomer.credit_limit || 0) > 0 && (
                <span>
                  Credit Limit: <b>{currency ? `${currency} ` : ""}{formatMoney(selectedCustomer.credit_limit)}</b>
                </span>
              )}
            </div>
          )}

          {selectedEmployee?.name && (
            <p className="mt-1">
              Employee Name :<b>{selectedEmployee.name}</b>
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onCustomerClick}
              disabled={isBrowsing}
              className="h-9 rounded-md bg-[#0146AD] px-5 text-sm font-bold text-white transition hover:bg-[#003f98] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Customer
            </button>

            <button
              type="button"
              onClick={onEmployeeClick}
              disabled={isBrowsing}
              className="h-9 rounded-md bg-[#0146AD] px-5 text-sm font-bold text-white transition hover:bg-[#003f98] disabled:cursor-not-allowed disabled:opacity-50"
              title={selectedEmployee?.name || "Employee"}
            >
              Employee
            </button>

            <button
              type="button"
              onClick={onMoreInfoClick}
              disabled={isBrowsing}
              className="ml-auto h-9 rounded-md bg-[#0146AD] px-5 text-sm font-bold text-white transition hover:bg-[#003f98] disabled:cursor-not-allowed disabled:opacity-50"
            >
              More Info
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-1 py-2">
          {cart.length === 0 ? (
            <div className="flex h-full items-start justify-center pt-10 text-center">
              <div className="relative text-cyan-400">
                <ShoppingCart size={112} strokeWidth={2.8} />
                <X
                  size={22}
                  strokeWidth={3.5}
                  className="absolute left-[58px] top-[33px]"
                />
              </div>
            </div>
          ) : (
            cart.map((item, index) => (
              <CartItemCard
                key={item.line_key ?? `${item.id}::none`}
                item={item}
                index={index}
                updateQty={updateQty}
                onEdit={onEditItem}
                offerPreview={offerPreviews?.[offerPreviewKey(item.id, item.bundle_id, item.bundle_instance_id)]}
                cartPromotionPreviews={isBrowsing ? [] : cartPromotionPreviews}
                declinedOfferCampaignIds={declinedOfferCampaignIds}
                onToggleCartPromotion={isBrowsing ? undefined : onToggleCartPromotion}
                readOnly={isBrowsing}
              />
            ))
          )}
          {!isBrowsing && rewardDisplayLines.map((display) => (
            <POSRewardCard key={display.line.preview_key} {...display} />
          ))}
        </div>

        <div className="mx-1 mb-4 space-y-1.5 rounded-md border border-slate-300 bg-white px-3 py-2.5">
          {summary && (summary.subTotal > 0 || summary.discount > 0 || summary.tax > 0) && (
            <div className="space-y-0.5 border-b border-slate-200 pb-1.5 text-xs text-slate-600">
              <div className="flex justify-between">
                <span>Sub Total</span>
                <span>{currency ? `${currency} ` : ""}{formatMoney(summary.subTotal)}</span>
              </div>
              {summary.discount > 0 && (
                <div className="flex justify-between text-amber-700">
                  <span>Discount</span>
                  <span>-{currency ? `${currency} ` : ""}{formatMoney(summary.discount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Tax</span>
                <span>{currency ? `${currency} ` : ""}{formatMoney(summary.tax)}</span>
              </div>
            </div>
          )}
          <div className="flex items-center justify-between text-base">
            <span className="font-bold text-[#081b3f]">Grand Total:</span>
            <span className="font-bold text-[#081b3f]">
              {currency ? `${currency} ` : ""}{formatMoney(total)}
            </span>
          </div>
        </div>

        <div className={`grid ${variant === "sheet" ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-[1.5fr_1fr_.85fr_1fr]"} gap-2 sm:gap-3 px-1 ${variant === "sheet" ? "pb-[max(0.75rem,env(safe-area-inset-bottom))]" : "pb-1"}`}>
          <div className="relative">
            {isBrowsing ? (
              <button
                type="button"
                onClick={onReprint}
                className="h-11 w-full rounded-md bg-[#0146AD] text-sm font-bold text-white transition hover:bg-[#003f98] inline-flex items-center justify-center gap-1.5"
              >
                <Printer size={16} />
                Reprint
              </button>
            ) : (
              <button
                type="button"
                onClick={onPayClick}
                disabled={isBrowsing}
                title={isBrowsing ? "Exit invoice view (New Sale) to pay" : undefined}
                className="h-11 w-full rounded-md bg-emerald-600 text-sm font-bold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Pay
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onHoldClick}
            disabled={isBrowsing}
            title={isBrowsing ? "Exit invoice view (New Sale) to hold" : undefined}
            className="h-11 rounded-md bg-[#ffa31a] text-sm font-bold text-white transition hover:bg-[#ee9410] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Hold
          </button>

          <div className="relative">
            {recallCount > 0 && (
              <span className="absolute -right-2 -top-3 z-10 flex h-6 min-w-6 items-center justify-center rounded-full bg-red-500 px-1 text-xs font-bold text-white">
                {recallCount}
              </span>
            )}
            <button
              type="button"
              onClick={onRecallClick}
              className="h-11 w-full rounded-md bg-slate-500 text-sm font-bold text-white transition hover:bg-slate-600"
            >
              Recall
            </button>
          </div>

          <button
            type="button"
            onClick={onReload}
            title="Reload the page to clear a screen glitch. The current bill is cleared: hold it first to keep it."
            className="h-11 rounded-md bg-slate-600 text-sm font-bold text-white transition hover:bg-slate-700"
          >
            <span className="inline-flex items-center justify-center gap-1.5">
              <RotateCw size={15} />
              Reload
            </span>
          </button>
        </div>
      </div>
    </aside>
  );
}
