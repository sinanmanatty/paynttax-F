// Equal split of one bill across N guests. Each guest pays one share with the
// payment mode they choose; the last share absorbs any rounding remainder so
// the shares always add up to the bill exactly.

export type Rounder = (n: number) => number;

/** Size of one guest's share. */
export function equalShare(total: number, guests: number, round: Rounder): number {
  if (!(total > 0) || !Number.isFinite(guests) || guests < 2) return round(total > 0 ? total : 0);
  return round(total / Math.floor(guests));
}

/**
 * Amount of the next share to add given what is still unpaid. When less than
 * half a share would be left after this one, only rounding is left: this is the
 * last guest and takes the whole remainder. A share that rounds up leaves the
 * last guest slightly less than a share (200 / 3 = 66.67, 66.67, 66.66), so
 * comparing with a full share charged one guest for two.
 */
export function nextEqualShare(total: number, remaining: number, guests: number, round: Rounder): number {
  if (!(remaining > 0)) return 0;
  const share = equalShare(total, guests, round);
  if (share <= 0 || guests < 2) return round(remaining);
  return round(remaining - share) < share / 2 ? round(remaining) : share;
}
