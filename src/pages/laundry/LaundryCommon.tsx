// Shared pieces for the Laundry pages: the standard ERP page shell (Layout,
// Breadcrumb, ModuleTabs, MineWhiteBody) and small display helpers that use
// the existing Tailwind tokens. No new design system.
import type { ReactNode } from "react";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import type { PageType } from "../../types/pageTypes";

export function LaundryShell({
  page = "laundry",
  tabs = "laundry",
  title,
  subtitle,
  actions,
  children,
}: {
  page?: PageType;
  tabs?: "laundry" | "laundryMasters" | null;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Layout>
      <div className="flex min-h-[calc(100vh-96px)] flex-col space-y-2">
        <Breadcrumb type={page} />
        {tabs ? <ModuleTabs type={tabs} /> : null}
        <MineWhiteBody>
          <div className="flex min-h-[calc(100vh-112px)] flex-col">
            <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="text-lg font-semibold text-[#102c57]">{title}</h1>
                {subtitle ? <p className="text-xs text-slate-500">{subtitle}</p> : null}
              </div>
              {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
            </div>
            <div className="flex-1 p-4">{children}</div>
          </div>
        </MineWhiteBody>
      </div>
    </Layout>
  );
}

const STATUS_TONE: Record<string, string> = {
  RECEIVED: "bg-blue-50 text-blue-700 border-blue-200",
  READY: "bg-green-50 text-green-700 border-green-200",
  PARTIALLY_DELIVERED: "bg-amber-50 text-amber-700 border-amber-200",
  DELIVERED: "bg-slate-100 text-slate-600 border-slate-200",
  CANCELLED: "bg-red-50 text-red-700 border-red-200",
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
    <span className={`inline-flex whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold ${STATUS_TONE[status] ?? STATUS_TONE.DELIVERED}`}>
      {STATUS_LABEL[status] ?? status.replace(/_/g, " ")}
    </span>
  );
}

const PAYMENT_TONE: Record<string, [string, string]> = {
  PAID: ["Paid", "bg-green-50 text-green-700 border-green-200"],
  PARTIAL: ["Part paid", "bg-amber-50 text-amber-700 border-amber-200"],
  UNPAID: ["Not paid", "bg-red-50 text-red-700 border-red-200"],
  CANCELLED: ["Cancelled", "bg-slate-100 text-slate-600 border-slate-200"],
};

export function PaymentBadge({ status }: { status?: string | null }) {
  const tone = status ? PAYMENT_TONE[status] : undefined;
  if (!tone) return <span className="text-xs text-slate-400">-</span>;
  return <span className={`inline-flex whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold ${tone[1]}`}>{tone[0]}</span>;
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
