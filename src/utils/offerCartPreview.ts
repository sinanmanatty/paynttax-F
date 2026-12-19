import type { CartLine } from "../store/posOrderStore";
import type { OfferPreview } from "../services/billing/offerResolutionService";
import {
  calcPreviewSalesInvoice,
  calcPreviewSalesLine,
  type PreviewSalesLine,
} from "./marginPreview";
import type { TaxTotalsResult } from "./taxCalculation";
import { currencySign, formatMoney } from "./currency";

export type OfferStatusFlags = {
  loading?: boolean;
  error?: boolean;
  isStale?: boolean;
};

export type LineOfferDisplay = {
  hasOffer: boolean;
  isPending: boolean;
  isCustomerRequired: boolean;
  isLimitExhausted: boolean;
  campaignName: string;
  originalUnitRate: number;
  expectedUnitRate: number;
  discountType?: "PERCENTAGE" | "RATE" | null;
  discountPct?: number;
  eligibleQty: number;
  normalQty: number;
  totalQty: number;
  lineOriginalTotal: number;
  lineEffectiveTotal: number;
  lineSavings: number;
  badgeText: string;
  tooltip: string;
};

export type CartTotalsWithOffers = {
  totals: TaxTotalsResult;
  undiscountedTotals: TaxTotalsResult;
  totalOfferSavings: number;
  lineDisplays: LineOfferDisplay[];
  isOfferPending: boolean;
  isOfferError: boolean;
  hasUnconfirmedOffer: boolean;
  effectivePreviewLines: PreviewSalesLine[];
};

/**
 * Computes display and pricing metadata for each cart line and whole-cart totals,
 * respecting Offer Campaign previews before items are sent to KOT.
 *
 * Rules:
 * - Authoritative backend pricing remains supreme: preview only reflects what the backend
 *   returned in resolveOffersBatch.
 * - Stored prices in posOrderStore are never mutated before KOT send.
 * - If preview data is loading, stale, errored, or invalid, normal catalog pricing is retained
 *   and isOfferPending / isOfferError flags inform the cashier.
 * - Handles partial quantity limits: splits eligible vs normal portions accurately.
 * - Lines already sent to KOT (sentToKot === true) retain their saved authoritative KOT rates.
 */
export function calcCartTotalsWithOffers(
  cart: CartLine[],
  offerPreviews?: Record<number, OfferPreview>,
  status?: OfferStatusFlags,
  discountAmount = 0,
  adjustmentAmount = 0,
): CartTotalsWithOffers {
  const isPending = Boolean(status?.loading || status?.isStale);
  const isError = Boolean(status?.error);

  // Track remaining eligible allowance per product to allocate correctly across
  // multiple cart lines of the same product.
  const remainingEligibleByProduct = new Map<number, number>();
  if (!isPending && !isError && offerPreviews) {
    for (const [pidStr, preview] of Object.entries(offerPreviews)) {
      const pid = Number(pidStr);
      if (preview && preview.applies && preview.eligible_qty > 0) {
        remainingEligibleByProduct.set(pid, preview.eligible_qty);
      }
    }
  }

  const lineDisplays: LineOfferDisplay[] = [];
  const effectivePreviewLines: PreviewSalesLine[] = [];

  for (const line of cart) {
    const qty = Number(line.qty || 0);
    const catalogRate = Number(line.rate || 0);
    const pid = line.product_id;

    // Already sent lines, fee lines, or combo lines retain their fixed rates without offer discounts
    if (line.sentToKot || pid == null || line.isFeeLine || line.bundle_id != null || line.isComboParent || line.isComboComponent) {
      const normalTotal = calcPreviewSalesLine(line, "exclusive").total;
      lineDisplays.push({
        hasOffer: false,
        isPending: false,
        isCustomerRequired: false,
        isLimitExhausted: false,
        campaignName: "",
        originalUnitRate: catalogRate,
        expectedUnitRate: catalogRate,
        eligibleQty: 0,
        normalQty: qty,
        totalQty: qty,
        lineOriginalTotal: normalTotal,
        lineEffectiveTotal: normalTotal,
        lineSavings: 0,
        badgeText: "",
        tooltip: "",
      });
      effectivePreviewLines.push({ ...line });
      continue;
    }

    const preview = offerPreviews?.[pid];

    // Check if preview is pending confirmation
    if (isPending) {
      const normalTotal = calcPreviewSalesLine(line, "exclusive").total;
      lineDisplays.push({
        hasOffer: false,
        isPending: true,
        isCustomerRequired: false,
        isLimitExhausted: false,
        campaignName: preview?.campaign_name || "",
        originalUnitRate: catalogRate,
        expectedUnitRate: catalogRate,
        eligibleQty: 0,
        normalQty: qty,
        totalQty: qty,
        lineOriginalTotal: normalTotal,
        lineEffectiveTotal: normalTotal,
        lineSavings: 0,
        badgeText: "",
        tooltip: "Offer pricing updating — pending confirmation",
      });
      effectivePreviewLines.push({ ...line });
      continue;
    }

    // Check if preview errored or missing
    if (isError || !preview) {
      const normalTotal = calcPreviewSalesLine(line, "exclusive").total;
      lineDisplays.push({
        hasOffer: false,
        isPending: false,
        isCustomerRequired: false,
        isLimitExhausted: false,
        campaignName: "",
        originalUnitRate: catalogRate,
        expectedUnitRate: catalogRate,
        eligibleQty: 0,
        normalQty: qty,
        totalQty: qty,
        lineOriginalTotal: normalTotal,
        lineEffectiveTotal: normalTotal,
        lineSavings: 0,
        badgeText: "",
        tooltip: isError ? "Offer preview unavailable — pricing confirmed at KOT" : "",
      });
      effectivePreviewLines.push({ ...line });
      continue;
    }

    // Check customer required / limit exhausted reasons
    if (!preview.applies) {
      const normalTotal = calcPreviewSalesLine(line, "exclusive").total;
      const isCustomerReq = preview.reason === "customer_required";
      const isLimitEx = preview.reason === "limit_exhausted";
      lineDisplays.push({
        hasOffer: false,
        isPending: false,
        isCustomerRequired: isCustomerReq,
        isLimitExhausted: isLimitEx,
        campaignName: preview.campaign_name || "",
        originalUnitRate: catalogRate,
        expectedUnitRate: catalogRate,
        eligibleQty: 0,
        normalQty: qty,
        totalQty: qty,
        lineOriginalTotal: normalTotal,
        lineEffectiveTotal: normalTotal,
        lineSavings: 0,
        badgeText: isCustomerReq
          ? "OFFER (Add Customer)"
          : isLimitEx
            ? "OFFER (Limit Reached)"
            : "",
        tooltip:
          preview.message ||
          (isCustomerReq
            ? `Add a customer to apply offer "${preview.campaign_name || "Offer"}"`
            : isLimitEx
              ? `Offer limit reached for "${preview.campaign_name || "Offer"}"`
              : ""),
      });
      effectivePreviewLines.push({ ...line });
      continue;
    }

    // Valid offer applicable
    const normalRate = Number(preview.normal_rate || catalogRate);
    const offerRate = Number(preview.offer_rate);

    // Defensive rate check
    if (isNaN(offerRate) || offerRate < 0 || offerRate > normalRate) {
      const normalTotal = calcPreviewSalesLine(line, "exclusive").total;
      lineDisplays.push({
        hasOffer: false,
        isPending: false,
        isCustomerRequired: false,
        isLimitExhausted: false,
        campaignName: preview.campaign_name || "",
        originalUnitRate: normalRate,
        expectedUnitRate: normalRate,
        eligibleQty: 0,
        normalQty: qty,
        totalQty: qty,
        lineOriginalTotal: normalTotal,
        lineEffectiveTotal: normalTotal,
        lineSavings: 0,
        badgeText: "",
        tooltip: "Offer rate invalid — normal pricing applied",
      });
      effectivePreviewLines.push({ ...line });
      continue;
    }

    // Allocate available eligible quantity to this line
    const currentRemaining = remainingEligibleByProduct.get(pid) || 0;
    const eligibleQty = Math.max(0, Math.min(qty, currentRemaining));
    remainingEligibleByProduct.set(pid, Math.max(0, currentRemaining - eligibleQty));
    const normalQty = Math.max(0, qty - eligibleQty);

    if (eligibleQty <= 0) {
      // All allowance consumed by earlier lines of this product
      const normalTotal = calcPreviewSalesLine(line, "exclusive").total;
      lineDisplays.push({
        hasOffer: false,
        isPending: false,
        isCustomerRequired: false,
        isLimitExhausted: true,
        campaignName: preview.campaign_name || "",
        originalUnitRate: normalRate,
        expectedUnitRate: normalRate,
        eligibleQty: 0,
        normalQty: qty,
        totalQty: qty,
        lineOriginalTotal: normalTotal,
        lineEffectiveTotal: normalTotal,
        lineSavings: 0,
        badgeText: "OFFER (Limit Reached)",
        tooltip: `Offer limit exhausted across earlier items for "${preview.campaign_name || "Offer"}"`,
      });
      effectivePreviewLines.push({ ...line });
      continue;
    }

    // Calculate line totals (with tax in exclusive mode)
    const normalLineResult = calcPreviewSalesLine({ ...line, rate: normalRate }, "exclusive");
    const lineOriginalTotal = normalLineResult.total;

    let lineEffectiveTotal: number;
    if (normalQty <= 0) {
      lineEffectiveTotal = calcPreviewSalesLine({ ...line, rate: offerRate }, "exclusive").total;
      effectivePreviewLines.push({ ...line, rate: offerRate });
    } else {
      const eligibleResult = calcPreviewSalesLine(
        { ...line, qty: eligibleQty, rate: offerRate },
        "exclusive",
      );
      const normalPortionResult = calcPreviewSalesLine(
        { ...line, qty: normalQty, rate: normalRate },
        "exclusive",
      );
      lineEffectiveTotal = eligibleResult.total + normalPortionResult.total;
      effectivePreviewLines.push({ ...line, qty: eligibleQty, rate: offerRate });
      effectivePreviewLines.push({ ...line, qty: normalQty, rate: normalRate });
    }

    const lineSavings = Math.max(0, lineOriginalTotal - lineEffectiveTotal);

    // Build badge text
    let badgeText = "OFFER";
    if (normalQty > 0) {
      badgeText = `OFFER ${eligibleQty}/${qty}`;
    } else if (preview.discount_type === "PERCENTAGE" && preview.offer_percent) {
      badgeText = `OFFER ${preview.offer_percent}% OFF`;
    }

    // Build tooltip
    const tooltipParts = [preview.campaign_name || "Offer Campaign"];
    tooltipParts.push(`Normal ${currencySign()}${formatMoney(normalRate)} → Offer ${currencySign()}${formatMoney(offerRate)}`);
    const unitSaving = normalRate - offerRate;
    if (unitSaving > 0) {
      tooltipParts.push(`Save ${currencySign()}${formatMoney(unitSaving)}/unit`);
    }
    if (normalQty > 0) {
      tooltipParts.push(`${eligibleQty} qty @ offer price, ${normalQty} qty @ normal price`);
    }
    if (preview.remaining_allowance != null) {
      tooltipParts.push(`Remaining limit: ${preview.remaining_allowance}`);
    }

    lineDisplays.push({
      hasOffer: true,
      isPending: false,
      isCustomerRequired: false,
      isLimitExhausted: false,
      campaignName: preview.campaign_name || "Offer",
      originalUnitRate: normalRate,
      expectedUnitRate: offerRate,
      discountType: preview.discount_type,
      discountPct: preview.offer_percent ?? undefined,
      eligibleQty,
      normalQty,
      totalQty: qty,
      lineOriginalTotal,
      lineEffectiveTotal,
      lineSavings,
      badgeText,
      tooltip: tooltipParts.join(" — "),
    });
  }

  // Calculate invoice totals
  const discountedInvoice = calcPreviewSalesInvoice(
    effectivePreviewLines,
    "exclusive",
    discountAmount,
    adjustmentAmount,
  );
  const undiscountedInvoice = calcPreviewSalesInvoice(
    cart,
    "exclusive",
    discountAmount,
    adjustmentAmount,
  );

  const totalOfferSavings = Math.max(
    0,
    undiscountedInvoice.totals.sub_total - discountedInvoice.totals.sub_total,
  );

  const hasUnconfirmedOffer = lineDisplays.some((d, i) => !cart[i]?.sentToKot && d.hasOffer);

  return {
    totals: discountedInvoice.totals,
    undiscountedTotals: undiscountedInvoice.totals,
    totalOfferSavings,
    lineDisplays,
    isOfferPending: isPending,
    isOfferError: isError,
    hasUnconfirmedOffer,
    effectivePreviewLines,
  };
}

