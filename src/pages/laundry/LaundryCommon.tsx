// Shared pieces for the Laundry pages: the standard ERP page shell (Layout,
// Breadcrumb, ModuleTabs, MineWhiteBody) and small display helpers that use
// the existing Tailwind tokens. No new design system.
import { createContext, useContext, type ReactNode } from "react";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import type { PageType } from "../../types/pageTypes";

// Inside the POS workspace the pages render without the ERP shell (no Layout, breadcrumb or tabs).
export const LaundryEmbedContext = createContext(false);

export function LaundryShell({
  page = "laundry",
  tabs = "laundry",
  title,
  subtitle,
  actions,
  hideHeader = false,
  hideNav = false,
  bare = false,
  children,
}: {
  page?: PageType;
  tabs?: "laundry" | "laundryMasters" | null;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  hideHeader?: boolean;
  hideNav?: boolean;
  bare?: boolean;
  children: ReactNode;
}) {
  const embedded = useContext(LaundryEmbedContext);
  if (embedded) {
    return (
      <div className="flex h-full min-h-0 flex-col">
        {hideHeader ? null : (
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-base font-semibold text-[#102c57]">{title}</h1>
              {subtitle ? <p className="text-xs text-slate-500">{subtitle}</p> : null}
            </div>
            {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
          </div>
        )}
        <div className="min-h-0 flex-1">{children}</div>
      </div>
    );
  }
  return (
    <Layout>
      <div className="flex min-h-[calc(100vh-96px)] flex-col space-y-2">
        {hideNav ? null : <Breadcrumb type={page} />}
        {tabs && !hideNav ? <ModuleTabs type={tabs} /> : null}
        {bare ? children : (
        <MineWhiteBody>
          <div className="flex min-h-[calc(100vh-112px)] flex-col">
            {hideHeader ? null : (
            <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="text-lg font-semibold text-[#102c57]">{title}</h1>
                {subtitle ? <p className="text-xs text-slate-500">{subtitle}</p> : null}
              </div>
              {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
            </div>
            )}
            <div className="flex-1 p-4">{children}</div>
          </div>
        </MineWhiteBody>
        )}
      </div>
    </Layout>
  );
}

const STATUS_TONE: Record<string, string> = {
  RECEIVED: "bg-blue-600 text-white border-blue-600",
  READY: "bg-emerald-600 text-white border-emerald-600",
  PARTIALLY_DELIVERED: "bg-amber-500 text-white border-amber-500",
  DELIVERED: "bg-slate-600 text-white border-slate-600",
  CANCELLED: "bg-red-600 text-white border-red-600",
};

// Words shop staff use for each order status.
export const STATUS_LABEL: Record<string, string> = {
  RECEIVED: "In process",
  READY: "Ready for pickup",
  PARTIALLY_DELIVERED: "Partly delivered",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex whitespace-nowrap rounded-sm border px-1.5 py-0.5 text-[11px] font-semibold ${STATUS_TONE[status] ?? STATUS_TONE.DELIVERED}`}>
      {STATUS_LABEL[status] ?? status.replace(/_/g, " ")}
    </span>
  );
}

const PAYMENT_TONE: Record<string, [string, string]> = {
  PAID: ["Paid", "bg-white text-green-700 border-green-500"],
  PARTIAL: ["Part paid", "bg-white text-amber-700 border-amber-500"],
  UNPAID: ["Not paid", "bg-white text-red-700 border-red-500"],
  CANCELLED: ["Cancelled", "bg-slate-100 text-slate-600 border-slate-200"],
};

export function PaymentBadge({ status }: { status?: string | null }) {
  const tone = status ? PAYMENT_TONE[status] : undefined;
  if (!tone) return <span className="text-xs text-slate-400">-</span>;
  return <span className={`inline-flex whitespace-nowrap rounded-sm border px-1.5 py-0.5 text-[11px] font-semibold ${tone[1]}`}>{tone[0]}</span>;
}

export const btnPrimary =
  "inline-flex h-9 items-center justify-center gap-2 rounded-md bg-[#0146AD] px-4 text-sm font-semibold text-white hover:bg-[#013a8f] disabled:cursor-not-allowed disabled:opacity-50";
export const btnSecondary =
  "inline-flex h-9 items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-[#102c57] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";
export const btnDanger =
  "inline-flex h-9 items-center justify-center gap-2 rounded-md border border-red-300 bg-white px-3 text-sm font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50";
export const cardCls = "rounded-xl border border-slate-200 bg-white p-3 shadow-sm";
export const thCls = "border-b border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs font-semibold text-[#102c57]";
export const tdCls = "border-b border-slate-100 px-3 py-2 text-sm text-slate-700";

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">{children}</div>;
}
