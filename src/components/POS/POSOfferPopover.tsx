import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Tag } from "lucide-react";
import type { CartPromotionPreview } from "../../services/billing/offerResolutionService";
import { OfferDetails, OfferTitle } from "../Billing/CartPromotionPanel";
import CommonModal from "./CommonModal";

type OfferListProps = {
  previews: CartPromotionPreview[];
  declinedCampaignIds: number[];
  onToggle: (campaignId: number, apply: boolean) => void;
  onDetails: (campaignId: number) => void;
  disabled?: boolean;
};

export function POSOfferList({ previews, declinedCampaignIds, onToggle, onDetails, disabled = false }: OfferListProps) {
  return (
    <div className="min-w-0 divide-y divide-slate-100">
      {previews.map((offer) => {
        const applied = offer.selected && !declinedCampaignIds.includes(offer.campaign_id);
        return (
          <div key={offer.campaign_id} className="flex min-w-0 items-center gap-2 px-3 py-2 text-xs">
            <input
              type="checkbox"
              aria-label={`Apply ${offer.campaign_name}`}
              title={offer.eligible ? (applied ? "Applied" : "Available") : "Not eligible"}
              checked={applied}
              disabled={disabled || !offer.eligible}
              onChange={(event) => onToggle(offer.campaign_id, event.target.checked)}
              className="h-4 w-4 shrink-0 accent-[#0146AD]"
            />
            <span className="min-w-0 flex-1 break-words text-[#081b3f]">
              <OfferTitle offer={offer} />
            </span>
            <button
              type="button"
              onClick={() => onDetails(offer.campaign_id)}
              className="shrink-0 rounded px-1 py-1 font-semibold text-[#0146AD] hover:bg-blue-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0146AD]"
              aria-label={`Details for ${offer.campaign_name}`}
            >
              Details
            </button>
          </div>
        );
      })}
    </div>
  );
}

type Props = Omit<OfferListProps, "onDetails"> & {
  className?: string;
  iconOnly?: boolean;
  triggerAriaLabel?: string;
  currency?: string;
};

type PopupPosition = { left: number; top?: number; bottom?: number; width: number; maxHeight: number };

export default function POSOfferPopover({ previews, declinedCampaignIds, onToggle, disabled = false,
  className = "", iconOnly = false, triggerAriaLabel, currency }: Props) {
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [position, setPosition] = useState<PopupPosition | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const skipFocusOpen = useRef(false);
  const listId = useId();
  const detailOffer = previews.find((offer) => offer.campaign_id === detailId);

  const clearCloseTimer = useCallback(() => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = null;
  }, []);

  const closeList = useCallback(() => {
    clearCloseTimer();
    setOpen(false);
    setPinned(false);
  }, [clearCloseTimer]);

  const updatePosition = useCallback(() => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    if (rect.bottom < 0 || rect.top > window.innerHeight) {
      setOpen(false);
      return;
    }
    const width = Math.min(360, Math.max(0, window.innerWidth - 24));
    const below = Math.max(0, window.innerHeight - rect.bottom - 18);
    const above = Math.max(0, rect.top - 18);
    const openAbove = below < 180 && above > below;
    const available = openAbove ? above : below;
    setPosition({
      left: Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)),
      ...(openAbove ? { bottom: window.innerHeight - rect.top + 6 } : { top: rect.bottom + 6 }),
      width,
      maxHeight: Math.min(320, available),
    });
  }, []);

  const openList = () => {
    clearCloseTimer();
    updatePosition();
    setOpen(true);
  };

  const scheduleClose = () => {
    clearCloseTimer();
    if (!pinned) closeTimer.current = setTimeout(closeList, 180);
  };

  const closeDetails = () => {
    setDetailId(null);
    skipFocusOpen.current = true;
    triggerRef.current?.focus({ preventScroll: true });
    queueMicrotask(() => { skipFocusOpen.current = false; });
  };

  const showDetails = (campaignId: number) => {
    closeList();
    setDetailId(campaignId);
    requestAnimationFrame(() => detailRef.current?.focus({ preventScroll: true }));
  };

  useEffect(() => {
    if (!open) return;
    const onOutside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!triggerRef.current?.contains(target) && !popupRef.current?.contains(target)) closeList();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeList();
        skipFocusOpen.current = true;
        triggerRef.current?.focus({ preventScroll: true });
        queueMicrotask(() => { skipFocusOpen.current = false; });
      }
    };
    document.addEventListener("pointerdown", onOutside);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", updatePosition);
    document.addEventListener("scroll", updatePosition, true);
    return () => {
      document.removeEventListener("pointerdown", onOutside);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", updatePosition);
      document.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, closeList, updatePosition]);

  useEffect(() => () => clearCloseTimer(), [clearCloseTimer]);

  if (!previews.length) return null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-label={triggerAriaLabel}
        aria-controls={open ? listId : undefined}
        aria-expanded={open}
        onPointerEnter={(event) => { if (event.pointerType !== "touch") openList(); }}
        onPointerLeave={scheduleClose}
        onFocus={(event) => {
          if (!skipFocusOpen.current && event.currentTarget.matches(":focus-visible")) {
            openList();
            requestAnimationFrame(() => popupRef.current?.querySelector<HTMLElement>("input:not(:disabled), button")?.focus());
          }
        }}
        onBlur={(event) => {
          if (!popupRef.current?.contains(event.relatedTarget as Node | null)) scheduleClose();
        }}
        onClick={() => {
          if (pinned) closeList();
          else { openList(); setPinned(true); }
        }}
        className={`inline-flex shrink-0 items-center justify-center gap-1 rounded text-[11px] font-semibold text-[#0146AD] hover:bg-blue-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0146AD] ${iconOnly ? "h-5 w-5" : "px-1.5 py-0.5"} ${className}`}
      >
        <Tag size={iconOnly ? 13 : 12} aria-hidden="true" />
        {!iconOnly && <>Offers <ChevronDown size={12} aria-hidden="true" /></>}
      </button>

      {open && position && typeof document !== "undefined" && createPortal(
        <div
          id={listId}
          ref={popupRef}
          role="dialog"
          aria-label="Offers"
          style={position}
          onPointerEnter={clearCloseTimer}
          onPointerLeave={scheduleClose}
          onFocus={clearCloseTimer}
          onBlur={(event) => {
            const next = event.relatedTarget as Node | null;
            if (!popupRef.current?.contains(next) && !triggerRef.current?.contains(next)) scheduleClose();
          }}
          className="fixed z-[80] overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-xl"
        >
          <div className="sticky top-0 border-b border-slate-100 bg-white px-3 py-2 text-xs font-bold text-[#081b3f]">Offers</div>
          <POSOfferList
            previews={previews}
            declinedCampaignIds={declinedCampaignIds}
            onToggle={onToggle}
            onDetails={showDetails}
            disabled={disabled}
          />
        </div>,
        document.body,
      )}

      {detailOffer && <CommonModal open onClose={closeDetails} title={detailOffer.campaign_name} width="max-w-md">
          <div ref={detailRef} role="dialog" aria-label={`${detailOffer.campaign_name} details`}
            tabIndex={-1} className="max-h-[70vh] overflow-y-auto text-sm outline-none">
            <OfferDetails
              offer={detailOffer}
              declinedCampaignIds={declinedCampaignIds}
              onToggle={onToggle}
              disabled={disabled}
              currency={currency}
            />
          </div>
      </CommonModal>}
    </>
  );
}
