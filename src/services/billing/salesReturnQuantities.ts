export function clampReturnQuantity(quantity: number, remaining: number): number {
  return Math.min(Math.max(Number(quantity) || 0, 0), Math.max(Number(remaining) || 0, 0));
}
