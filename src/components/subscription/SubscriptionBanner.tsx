import { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { AlertTriangle, Clock, Lock, Sparkles, X } from "lucide-react";
import { useAuthStore } from "../../store/authStore";
import {
  SUBSCRIPTION_READ_ONLY_EVENT,
  formatDate,
  isMySubscriptionFresh,
  peekMySubscription,
  refreshMySubscription,
  type SubscriptionState,
} from "../../services/subscriptionService";

// Show the renewal reminder only in the last days, not for a whole year.
const REMINDER_DAYS = 7;
// Fallback trial length for the progress bar when the server does not say.
const DEFAULT_TRIAL_DAYS = 14;
// Hidden for the rest of the browser session once closed (never when urgent).
const DISMISS_KEY = "paynttax:subscription-banner-dismissed";

type Tone = "trial" | "info" | "warning" | "danger";

type Banner = {
  tone: Tone;
  title: string;
  text: string;
  cta: string;
  /** Urgent notices can't be closed. */
  dismissible: boolean;
};

const TONES: Record<Tone, { wrap: string; icon: string; bar: string; button: string }> = {
  trial: {
    wrap: "border-blue-200 bg-linear-to-r from-blue-50 to-indigo-50",
    icon: "bg-blue-600 text-white",
    bar: "bg-blue-600",
    button: "bg-blue-700 hover:bg-blue-800 text-white",
  },
  info: {
    wrap: "border-slate-200 bg-white",
    icon: "bg-slate-100 text-slate-700",
    bar: "bg-slate-500",
    button: "bg-blue-700 hover:bg-blue-800 text-white",
  },
  warning: {
    wrap: "border-amber-200 bg-amber-50",
    icon: "bg-amber-500 text-white",
    bar: "bg-amber-500",
    button: "bg-amber-600 hover:bg-amber-700 text-white",
  },
  danger: {
    wrap: "border-red-200 bg-red-50",
    icon: "bg-red-600 text-white",
    bar: "bg-red-600",
    button: "bg-red-600 hover:bg-red-700 text-white",
  },
};

const dayText = (days: number) => `${days} ${days === 1 ? "day" : "days"}`;

function bannerFor(sub: SubscriptionState): Banner | null {
  const days = sub.days_left ?? 0;
  switch (sub.state) {
    case "trial":
      return {
        tone: days <= 3 ? "warning" : "trial",
        title: days <= 0 ? "Your free trial ends today" : `${dayText(days)} left in your free trial`,
        text: `Every module is open until ${formatDate(sub.ends_at)}. Choose a plan to keep your data and continue without interruption.`,
        cta: "Choose a plan",
        dismissible: days > 3,
      };
    case "active":
      if (days > REMINDER_DAYS) return null;
      return {
        tone: "info",
        title: `${sub.plan?.name ?? "Your"} plan renews in ${dayText(days)}`,
        text: `Renewal date ${formatDate(sub.ends_at)}. Renew early to avoid any break.`,
        cta: "Renew",
        dismissible: true,
      };
    case "grace":
      return {
        tone: "warning",
        title: "Your plan has ended",
        text: `The account becomes read-only on ${formatDate(sub.grace_ends_at)} (${dayText(days)} left). Renew now to keep working.`,
        cta: "Renew now",
        dismissible: false,
      };
    case "expired":
      return {
        tone: "danger",
        title: "Read-only: subscription ended",
        text: "You can view, print and export your data, but cannot add or change anything until you renew.",
        cta: "Renew plan",
        dismissible: false,
      };
    default:
      return null;
  }
}

const readDismissed = () => {
  try {
    return sessionStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
};

/** Trial / renewal / read-only notice for company admins and staff. */
export default function SubscriptionBanner() {
  const role = useAuthStore((state) => state.role);
  const { pathname } = useLocation();
  const isTenant = role === "admin" || role === "user";
  const isOwner = role === "admin";
  // Start from the cached answer so a page switch never blanks the banner.
  const [sub, setSub] = useState<SubscriptionState | null>(() => peekMySubscription());
  const [dismissed, setDismissed] = useState(readDismissed);

  const load = useCallback(
    (force = false) => {
      if (!isTenant) return;
      refreshMySubscription(force)
        .then(setSub)
        // A failed status check never blocks the app; the server still enforces.
        // Keep whatever is already shown rather than hiding it.
        .catch(() => undefined);
    },
    [isTenant],
  );

  useEffect(() => {
    if (!isTenant) {
      setSub(null);
      return;
    }
    // Skip the request entirely while the cached answer is fresh.
    if (!isMySubscriptionFresh()) load();
    const onReadOnly = () => load(true);
    window.addEventListener(SUBSCRIPTION_READ_ONLY_EVENT, onReadOnly);
    return () => window.removeEventListener(SUBSCRIPTION_READ_ONLY_EVENT, onReadOnly);
  }, [isTenant, load]);

  // The Plan & Billing page already shows all of this.
  if (!isTenant || !sub || pathname === "/settings/billing") return null;
  const banner = bannerFor(sub);
  if (!banner || (banner.dismissible && dismissed)) return null;

  const tone = TONES[banner.tone];
  const Icon =
    sub.state === "expired" ? Lock : sub.state === "grace" ? AlertTriangle : sub.state === "trial" ? Sparkles : Clock;
  const daysLeft = Math.max(0, sub.days_left ?? 0);
  const trialLength = Math.max(1, sub.trial_days ?? DEFAULT_TRIAL_DAYS);
  const trialUsedPct =
    sub.state === "trial" ? Math.min(100, Math.max(4, ((trialLength - daysLeft) / trialLength) * 100)) : null;

  const dismiss = () => {
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* private mode: just hide for now */
    }
    setDismissed(true);
  };

  return (
    <div
      role={sub.state === "expired" ? "alert" : "status"}
      className={`mb-3 flex flex-col gap-3 rounded-xl border px-4 py-3 shadow-sm sm:flex-row sm:items-center print:hidden ${tone.wrap}`}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tone.icon}`}>
          <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-900">{banner.title}</p>
          <p className="text-xs text-slate-600 sm:text-sm">
            {banner.text}
            {!isOwner && " Ask your company admin to renew."}
          </p>
          {trialUsedPct !== null && (
            <div className="mt-2 flex max-w-xs items-center gap-2">
              <div className="h-1.5 flex-1 rounded-full bg-white/80 ring-1 ring-blue-100">
                <div className={`h-1.5 rounded-full ${tone.bar}`} style={{ width: `${trialUsedPct}%` }} />
              </div>
              <span className="shrink-0 text-[11px] font-medium text-slate-500">
                Day {Math.min(trialLength, Math.max(1, trialLength - daysLeft + 1))} of {trialLength}
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 ps-12 sm:ps-0">
        {isOwner && (
          <Link
            to="/settings/billing"
            className={`rounded-lg px-4 py-2 text-sm font-semibold shadow-sm ${tone.button}`}
          >
            {banner.cta}
          </Link>
        )}
        {banner.dismissible && (
          <button
            type="button"
            onClick={dismiss}
            aria-label="Hide this notice"
            className="rounded-md p-1.5 text-slate-500 hover:bg-black/5 hover:text-slate-700"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
