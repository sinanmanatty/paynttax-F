import { useUIStore } from "../../store/uiStore";
import { NEUTRAL_FALLBACK_CURRENCY } from "../../utils/currencyFromCountry";

type ActionFooterProps = {
  grandTotal: number;
  taxAmount?: number;
  totalLabel?: string;
  currency?: string;
  currencyPosition?: "before" | "after";
  primaryLabel?: string;
  secondaryLabel?: string;
  tertiaryLabel?: string;
  tertiaryVariant?: "dark" | "outline";
  saveDraftLabel?: string;
  primaryLoading?: boolean;
  // Disables Save and Save & Print without the "Saving..." label (e.g. a
  // document type whose save path is switched off). Reset stays usable.
  actionsDisabled?: boolean;
  saveDraftLoading?: boolean;
  sticky?: boolean;
  onPrimary: () => void;
  onSecondary?: () => void;
  onTertiary?: () => void;
  onSaveDraft?: () => void;
};

export default function ActionFooter({
  grandTotal,
  taxAmount,
  totalLabel = "Grand Total",
  // Display-only prop default -- callers pass the tenant/document
  currency = NEUTRAL_FALLBACK_CURRENCY,
  currencyPosition = "before",
  primaryLabel = "Save",
  secondaryLabel = "Save & Print",
  tertiaryLabel = "Reset",
  tertiaryVariant = "dark",
  saveDraftLabel = "Save Draft",
  primaryLoading = false,
  actionsDisabled = false,
  saveDraftLoading = false,
  sticky = false,
  onPrimary,
  onSecondary,
  onTertiary,
  onSaveDraft,
}: ActionFooterProps) {
  // Fixed to the viewport bottom (not just the card) so it stays visible
  // the whole time the form scrolls, like the reference screenshot — a
  // plain "sticky" position would only pin within its own card and do
  // nothing once that card is taller than the viewport. left offset tracks
  // Sidebar's collapsed state (Layout.tsx: ms-24/ms-64) so the bar lines up
  // with the main content column instead of running under the sidebar.
  const { collapsed } = useUIStore();
  // Below md the desktop sidebar is off-canvas (see Sidebar.tsx / Layout.tsx
  // -- content takes the full width there), so the fixed footer's left
  // offset only applies from md up; below that it uses the same small
  // gutter as its right edge instead of leaving a huge blank strip (or
  // pushing content off-screen) on phones/tablet-portrait.
  const wrapperClass = sticky
    ? `fixed inset-x-2 bottom-0 z-20 bg-white border-t border-gray-200 py-2 px-4 shadow-md transition-all duration-300 ${
        collapsed ? "md:left-[6.5rem]" : "md:left-[16.5rem]"
      }`
    : "border-t border-gray-200 px-4 py-1.5 bg-gray-50 rounded-b-xl";

  const grandTotalText =
    currencyPosition === "after"
      ? `${grandTotal.toFixed(2)} ${currency}`
      : `${currency} ${grandTotal.toFixed(2)}`;
  const taxAmountText =
    typeof taxAmount === "number"
      ? currencyPosition === "after"
        ? `${taxAmount.toFixed(2)} ${currency}`
        : `${currency} ${taxAmount.toFixed(2)}`
      : "";
  const tertiaryClass =
    tertiaryVariant === "outline"
      ? "h-9 min-w-[92px] rounded-lg border border-blue-600 bg-white px-4 text-sm font-medium text-blue-600 transition-colors hover:bg-blue-50"
      : "h-9 min-w-[92px] rounded-lg bg-gray-700 px-4 text-sm font-medium text-white transition-colors hover:bg-gray-800";

  return (
    <div className={wrapperClass}>
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-0 leading-tight">
          <p className="text-sm font-semibold leading-5 text-[#102c57]">
            {totalLabel} : {grandTotalText}
          </p>
          {typeof taxAmount === "number" && (
            <p className="text-xs leading-4 text-slate-400">
              Tax Amount : {taxAmountText}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          {onTertiary && (
            <button
              type="button"
              onClick={onTertiary}
              className={tertiaryClass}
            >
              {tertiaryLabel}
            </button>
          )}

          {onSaveDraft && (
            <button
              type="button"
              onClick={onSaveDraft}
              disabled={saveDraftLoading}
              className="h-9 min-w-[112px] rounded-lg border border-gray-400 bg-white px-4 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-50 disabled:opacity-60"
            >
              {saveDraftLoading ? "Saving..." : saveDraftLabel}
            </button>
          )}

          {onSecondary && (
            <button
              type="button"
              onClick={onSecondary}
              // Every current onSecondary usage (Save & Print / equivalent)
              // triggers the same save flow as onPrimary and shares its
              // loading state — reusing primaryLoading here closes a real
              // double-click gap: this button previously had no disabled
              // guard at all, unlike primary/draft, so a rapid double-click
              // (or click Save & Print then Save) could fire two save
              // requests before either completed.
              disabled={primaryLoading || actionsDisabled}
              className="h-9 min-w-[132px] rounded-lg border border-blue-600 bg-white px-4 text-sm font-medium text-blue-600 transition-colors hover:bg-blue-50 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {secondaryLabel}
            </button>
          )}

          <button
            type="button"
            onClick={onPrimary}
            disabled={primaryLoading || actionsDisabled}
            className="h-9 min-w-[96px] rounded-lg bg-blue-600 px-5 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
          >
            {primaryLoading ? "Saving..." : primaryLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
