/** Numeric value of anything from a form or the server; 0 when it is not a number. */
export const toNumber = (value: unknown) => Number(value ?? 0) || 0;
