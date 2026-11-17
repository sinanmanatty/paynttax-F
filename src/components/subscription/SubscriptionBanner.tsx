import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Clock, Lock } from "lucide-react";
import { useAuthStore } from "../../store/authStore";
import {
  SUBSCRIPTION_READ_ONLY_EVENT,
  formatDate,
  getMySubscription,
  type SubscriptionState,
} from "../../services/subscriptionService";

// Show the trial / renewal reminder only in the last days, not for a whole year.
const REMINDER_DAYS = 7;

type Tone = "info" | "warning" | "danger";

const TONE_CLASSES: Record<Tone, string> = {
  info: "border-blue-200 bg-blue-50 text-blue-800",
  warning: "border-amber-200 bg-amber-50 text-amber-800",
  danger: "border-red-200 bg-red-50 text-red-800",
};

function bannerFor(sub: SubscriptionState): { tone: Tone; text: string } | null {
  const days = sub.days_left ?? 0;
  const dayWord = days === 1 ? "day" : "days";
  switch (sub.state) {
    case "trial":
      return {
        tone: days <= 3 ? "warning" : "info",
        text: `Free trial: ${days} ${dayWord} left (ends ${formatDate(sub.ends_at)}). Contact us to choose a plan and keep working without interruption.`,
      };
    case "active":
      if (days > REMINDER_DAYS) return null;
      return {
        tone: "info",
        text: `Your ${sub.plan?.name ?? ""} plan renews on ${formatDate(sub.ends_at)} (${days} ${dayWord} left).`,
      };
    case "grace":
      return {
        tone: "warning",
        text: `Your plan ended on ${formatDate(sub.ends_at)}. The account becomes read-only on ${formatDate(sub.grace_ends_at)} (${days} ${dayWord} left). Renew to avoid interruption.`,
      };
    case "expired":
      return {
        tone: "danger",
        text: "Your subscription has ended. The account is read-only: you can view, print and export your data, but cannot add or change anything. Renew your plan to continue.",
      };
    default:
      return null;
  }
}

/** Trial / renewal / read-only notice for company admins and staff. */
export default function SubscriptionBanner() {
  const role = useAuthStore((state) => state.role);
  const isTenant = role === "admin" || role === "user";
  const [sub, setSub] = useState<SubscriptionState | null>(null);

  const load = useCallback(() => {
    if (!isTenant) return;
    getMySubscription()
      .then(setSub)
      // A failed status check never blocks the app; the server still enforces.
      .catch(() => setSub(null));
  }, [isTenant]);

  useEffect(() => {
    if (!isTenant) {
      setSub(null);
      return;
    }
    load();
    window.addEventListener(SUBSCRIPTION_READ_ONLY_EVENT, load);
    return () => window.removeEventListener(SUBSCRIPTION_READ_ONLY_EVENT, load);
  }, [isTenant, load]);

  if (!isTenant || !sub) return null;
  const banner = bannerFor(sub);
  if (!banner) return null;
  const Icon = sub.state === "expired" ? Lock : sub.state === "grace" ? AlertTriangle : Clock;

  return (
    <div
      role={sub.state === "expired" ? "alert" : "status"}
      className={`mb-2 flex items-start gap-2 rounded-md border px-3 py-2 text-sm print:hidden ${TONE_CLASSES[banner.tone]}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{banner.text}</span>
    </div>
  );
}
