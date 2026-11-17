import { BarChart3, Boxes, CheckCircle2, Receipt, ShieldCheck, UtensilsCrossed } from "lucide-react";
import { useLanguage } from "../../i18n";

const FEATURES = [
  { icon: Receipt, title: "Billing & tax invoices", text: "GST and VAT ready invoices, quotations and returns." },
  { icon: Boxes, title: "Inventory & warehouses", text: "Stock, batches, serial numbers and transfers." },
  { icon: UtensilsCrossed, title: "POS & restaurant KOT", text: "Fast counter billing, tables and kitchen orders." },
  { icon: BarChart3, title: "Accounts & reports", text: "Ledgers, bank, cash book and live reports." },
];

type Props = {
  /** signup shows the trial facts; login shows the secure-access note. */
  variant: "login" | "signup";
  trialDays?: number;
};

/** Left side of the Login and Signup screens: what PAYNTTAX is, in one look. */
export default function AuthBrandPanel({ variant, trialDays = 14 }: Props) {
  const { t } = useLanguage();

  return (
    <div className="relative hidden overflow-hidden bg-linear-to-br from-blue-700 via-blue-800 to-slate-900 p-8 text-white md:flex md:w-[44%] md:shrink-0 md:flex-col lg:p-10">
      {/* soft background shapes */}
      <div className="pointer-events-none absolute -end-24 -top-24 h-64 w-64 rounded-full bg-white/10" aria-hidden="true" />
      <div className="pointer-events-none absolute -bottom-32 -start-20 h-72 w-72 rounded-full bg-white/5" aria-hidden="true" />

      <div className="relative">
        <p className="text-2xl font-black tracking-tight">PAYNTTAX</p>
        <p className="mt-1 text-xs font-medium uppercase tracking-widest text-blue-200">{t("Business ERP")}</p>
      </div>

      <div className="relative mt-8">
        <h2 className="text-2xl font-bold leading-snug lg:text-[1.65rem]">
          {variant === "signup"
            ? t("Run your whole business from one place")
            : t("Welcome back to your business")}
        </h2>
        <p className="mt-2 text-sm text-blue-100">
          {variant === "signup"
            ? t("Sales, stock, POS and accounts in one system, built for India and the Gulf.")
            : t("One secure sign-in for owners, managers and staff.")}
        </p>
      </div>

      <ul className="relative mt-7 space-y-4">
        {FEATURES.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/15">
              <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-sm font-semibold">{t(title)}</span>
              <span className="block text-xs text-blue-100">{t(text)}</span>
            </span>
          </li>
        ))}
      </ul>

      <div className="relative mt-auto pt-8">
        {variant === "signup" ? (
          <div className="rounded-xl border border-white/15 bg-white/10 p-4">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="text-xl font-bold">{trialDays}</p>
                <p className="text-[11px] text-blue-100">{t("days free")}</p>
              </div>
              <div>
                <p className="text-xl font-bold">0</p>
                <p className="text-[11px] text-blue-100">{t("card needed")}</p>
              </div>
              <div>
                <p className="text-xl font-bold">2 {t("min")}</p>
                <p className="text-[11px] text-blue-100">{t("to set up")}</p>
              </div>
            </div>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-blue-100">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {t("India · UAE · Saudi Arabia")}
            </p>
          </div>
        ) : (
          <p className="flex items-center gap-2 text-xs text-blue-100">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            {t("Encrypted sign-in. Your data stays private to your company.")}
          </p>
        )}
      </div>
    </div>
  );
}
