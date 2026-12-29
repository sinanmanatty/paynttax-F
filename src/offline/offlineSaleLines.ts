// The lines of a POS bill saved without internet (2026-12-25). Offline the server keeps every price it is sent
// (offlineSyncService), so the bill carries the lines the receipt prints, exactly as the server would have saved them
// online:
//   * a row an offer splits (2 of 5 pieces at the offer price) is its parts, each at its own price and with the
//     offers on it, so each offer's limit, report and return rule follow it;
//   * a selected free item (Buy X Get Y) is a line of its own, with its offer;
//   * a combo line keeps its combo; a line whose combo the cashier removed is an ordinary line.

type Row = Record<string, any>;
type Segment = { qty: number; rate: number; discount_pct: number; is_free?: boolean; campaigns?: Record<string, unknown>[] };

const less = (a: number, b: number) => Number((a - b).toFixed(6));

const COMBO_FIELDS = ["bundle_id", "bundle_instance_id", "bundle_name", "bundle_price"];

function without(row: Row, fields: string[]): Row {
  const out = { ...row };
  fields.forEach((field) => delete out[field]);
  return out;
}

/** The cart rows on screen (offer prices applied, free items of selected offers after them) as the bill's lines. */
export function offlineSaleLines(rows: Row[], declinedCampaignIds: number[] = []): Row[] {
  const declined = new Set(declinedCampaignIds);
  const left = new Map<unknown, Segment[]>();
  return (rows || []).flatMap((source): Row[] => {
    const row = source.bundle_id && declined.has(-Number(source.bundle_id)) ? without(source, COMBO_FIELDS) : source;
    const line = without(row, ["offer_segments"]);
    if (row.is_reward) return [{ ...line, promotion_snapshot: row.promotion_snapshot ?? undefined }];
    const shared = row.offer_segments as Segment[] | undefined;
    if (!Array.isArray(shared) || !shared.length) return [line];
    if (!left.has(shared)) left.set(shared, shared.map((segment) => ({ ...segment, qty: Number(segment.qty) || 0 })));
    const parts: Row[] = [];
    let need = Number(row.qty) || 0;
    for (const segment of left.get(shared) ?? []) {
      const qty = Math.min(need, segment.qty);
      if (qty <= 0) continue;
      segment.qty = less(segment.qty, qty);
      need = less(need, qty);
      const campaigns = segment.campaigns ?? [];
      parts.push({ ...line, qty, rate: Number(segment.rate), price: Number(segment.rate),
        discount_pct: Number(segment.discount_pct) || 0,
        promotion_snapshot: campaigns.length ? { promotions: campaigns } : undefined });
    }
    // A split that does not cover the row (its preview is behind the cart) is not used: the row as shown.
    return need > 0 || !parts.length ? [line] : parts;
  });
}
