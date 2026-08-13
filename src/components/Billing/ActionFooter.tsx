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
  currency = "INR",
  currencyPosition = "before",
  primaryLabel = "Save",
  secondaryLabel = "Save & Print",
  tertiaryLabel = "Reset",
  tertiaryVariant = "dark",
  saveDraftLabel = "Save Draft",
  primaryLoading = false,
  saveDraftLoading = false,
  sticky = false,
  onPrimary,
  onSecondary,
  onTertiary,
  onSaveDraft,
}: ActionFooterProps) {
  const wrapperClass = sticky
    ? "fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white px-6 py-1.5 shadow-[0_-4px_12px_rgba(0,0,0,0.05)]"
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
              disabled={primaryLoading}
              className="h-9 min-w-[132px] rounded-lg border border-blue-600 bg-white px-4 text-sm font-medium text-blue-600 transition-colors hover:bg-blue-50 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {secondaryLabel}
            </button>
          )}

          <button
            type="button"
            onClick={onPrimary}
            disabled={primaryLoading}
            className="h-9 min-w-[96px] rounded-lg bg-blue-600 px-5 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
          >
            {primaryLoading ? "Saving..." : primaryLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
