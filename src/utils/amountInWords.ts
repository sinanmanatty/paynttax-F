import { currencyDecimals } from "./money";
// "Amount in words" for printed documents, in the company's own currency units.
// INR counts in thousand / lakh / crore; every other currency in thousand / million / billion.

type Units = { major: [string, string]; minor: [string, string]; per: number };

const UNITS: Record<string, Units> = {
  INR: { major: ["Rupee", "Rupees"], minor: ["Paisa", "Paise"], per: 100 },
  AED: { major: ["Dirham", "Dirhams"], minor: ["Fils", "Fils"], per: 100 },
  SAR: { major: ["Riyal", "Riyals"], minor: ["Halala", "Halalas"], per: 100 },
  QAR: { major: ["Riyal", "Riyals"], minor: ["Dirham", "Dirhams"], per: 100 },
  OMR: { major: ["Rial", "Rials"], minor: ["Baisa", "Baisa"], per: 1000 },
  KWD: { major: ["Dinar", "Dinars"], minor: ["Fils", "Fils"], per: 1000 },
  BHD: { major: ["Dinar", "Dinars"], minor: ["Fils", "Fils"], per: 1000 },
  GBP: { major: ["Pound", "Pounds"], minor: ["Penny", "Pence"], per: 100 },
  USD: { major: ["Dollar", "Dollars"], minor: ["Cent", "Cents"], per: 100 },
  EUR: { major: ["Euro", "Euros"], minor: ["Cent", "Cents"], per: 100 },
};

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve",
  "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function belowThousand(n: number): string {
  const parts: string[] = [];
  if (n >= 100) parts.push(`${ONES[Math.floor(n / 100)]} Hundred`);
  const rest = n % 100;
  if (rest >= 20) parts.push([TENS[Math.floor(rest / 10)], ONES[rest % 10]].filter(Boolean).join(" "));
  else if (rest) parts.push(ONES[rest]);
  return parts.join(" ");
}

function numberWords(n: number, indian: boolean): string {
  if (n === 0) return "Zero";
  const scales: [number, string][] = indian
    ? [[1e7, "Crore"], [1e5, "Lakh"], [1e3, "Thousand"]]
    : [[1e12, "Trillion"], [1e9, "Billion"], [1e6, "Million"], [1e3, "Thousand"]];
  const parts: string[] = [];
  let rest = n;
  for (const [size, name] of scales) {
    if (rest >= size) {
      parts.push(`${numberWords(Math.floor(rest / size), indian)} ${name}`);
      rest %= size;
    }
  }
  if (rest) parts.push(belowThousand(rest));
  return parts.join(" ");
}

/** e.g. (1250.5, "INR") -> "Rupees One Thousand Two Hundred Fifty and Fifty Paise Only". "" when not printable. */
export function amountInWords(amount: unknown, currency: unknown): string {
  const value = Number(amount);
  const code = String(currency ?? "").trim().toUpperCase();
  if (!Number.isFinite(value) || value <= 0 || !/^[A-Z]{3}$/.test(code)) return "";
  const units = UNITS[code];
  const per = units?.per ?? 10 ** currencyDecimals(code);
  const total = Math.round(Number((value * per).toFixed(4)));
  if (!total || !Number.isSafeInteger(total)) return "";
  const whole = Math.floor(total / per);
  const fraction = total % per;
  const indian = code === "INR";
  const major = units ? units.major[whole === 1 ? 0 : 1] : code;
  let text = `${major} ${numberWords(whole, indian)}`;
  if (fraction) {
    text += units
      ? ` and ${numberWords(fraction, indian)} ${units.minor[fraction === 1 ? 0 : 1]}`
      : ` and ${fraction}/${per}`;
  }
  return `${text} Only`;
}

/** Fills a print snapshot's blank `amountInWords` from its total and currency. */
export function withAmountInWords<T>(data: T): T {
  const doc = data as { amountInWords?: unknown; total?: unknown; currencySymbol?: unknown; currency?: unknown } | null;
  if (!doc || typeof doc !== "object" || doc.amountInWords) return data;
  const words = amountInWords(doc.total, doc.currencySymbol || doc.currency);
  return words ? ({ ...(data as object), amountInWords: words } as T) : data;
}
