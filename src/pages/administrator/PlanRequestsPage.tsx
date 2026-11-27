import { useCallback, useEffect, useState } from "react";
import { Inbox, Mail, Phone, RefreshCw } from "lucide-react";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import RightDrawer from "../../components/common/RightDrawer";
import CompanySubscriptionPanel from "../../components/subscription/CompanySubscriptionPanel";
import {
  apiErrorMessage,
  formatDate,
  formatMoney,
  getPlanRequests,
  type PlanRequest,
} from "../../services/subscriptionService";

/** Super Admin / Administrator: companies asking for a plan, oldest work first. */
export default function PlanRequestsPage() {
  const [rows, setRows] = useState<PlanRequest[] | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<PlanRequest | null>(null);

  const load = useCallback(() => {
    setError("");
    getPlanRequests()
      .then(setRows)
      .catch((err) => setError(apiErrorMessage(err, "Could not load plan requests.")));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="settings" label="Plan requests" />
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-gray-900">Plan requests</h1>
            <p className="text-xs text-gray-500">
              Companies waiting for a plan. Record the payment once received: the plan starts and the request closes.
            </p>
          </div>
          <button
            type="button"
            onClick={load}
            className="flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" /> Refresh
          </button>
        </div>

        {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">{error}</div>}

        <section className="rounded-xl border border-gray-200 bg-white">
          {rows === null && !error ? (
            <div className="space-y-2 p-4" aria-busy="true">
              {[0, 1, 2].map((i) => <div key={i} className="h-12 animate-pulse rounded-lg bg-gray-100" />)}
            </div>
          ) : rows && rows.length === 0 ? (
            <div className="flex flex-col items-center px-5 py-12 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gray-100 text-gray-400">
                <Inbox className="h-6 w-6" aria-hidden="true" />
              </span>
              <p className="mt-3 text-sm font-medium text-gray-700">No open requests</p>
              <p className="text-xs text-gray-500">New requests from your companies appear here and by email.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="rt-cards w-full text-sm">
                <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Requested</th>
                    <th className="px-4 py-2.5 font-semibold">Company</th>
                    <th className="px-4 py-2.5 font-semibold">Contact</th>
                    <th className="px-4 py-2.5 font-semibold">Plan</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Total incl. tax</th>
                    <th className="px-4 py-2.5 font-semibold">Note</th>
                    <th className="px-4 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {(rows ?? []).map((r) => (
                    <tr key={r.id} className="align-top hover:bg-gray-50">
                      <td className="whitespace-nowrap px-4 py-3 text-gray-600">{formatDate(r.updated_at)}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-gray-900">{r.company_name}</p>
                        <p className="text-xs text-gray-500">{r.company_country}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-gray-900">{r.contact_name}</p>
                        {r.contact_email && (
                          <a href={`mailto:${r.contact_email}`} className="flex items-center gap-1 text-xs text-blue-700 hover:underline">
                            <Mail className="h-3 w-3" aria-hidden="true" /> {r.contact_email}
                          </a>
                        )}
                        {r.contact_phone && (
                          <a href={`tel:${r.contact_phone.replace(/\s/g, "")}`} className="flex items-center gap-1 text-xs text-blue-700 hover:underline">
                            <Phone className="h-3 w-3" aria-hidden="true" /> {r.contact_phone}
                          </a>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span className="font-medium text-gray-900">{r.plan_name}</span>
                        <span className="ms-1 rounded bg-gray-100 px-1.5 py-0.5 text-xs capitalize text-gray-600">{r.billing_interval}</span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-gray-900">
                        {r.quote?.total_amount != null ? formatMoney(r.quote.total_amount, r.quote.currency) : "-"}
                        {r.quote?.discount_amount ? (
                          <p className="text-xs font-normal text-emerald-700">
                            {r.quote.offer_name || "Offer"} (-{formatMoney(r.quote.discount_amount, r.quote.currency)})
                          </p>
                        ) : null}
                        {r.quote?.tax_label && (
                          <p className="text-xs font-normal text-gray-500">incl. {r.quote.tax_label} {r.quote.tax_rate}%</p>
                        )}
                      </td>
                      <td className="max-w-[220px] px-4 py-3 text-xs text-gray-600">{r.note || "-"}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setOpen(r)}
                          className="rounded-lg bg-[#0146AD] px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                        >
                          Record payment
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <RightDrawer
        open={open !== null}
        onClose={() => {
          setOpen(null);
          load();
        }}
        title="Subscription"
        showFooter={false}
        widthClassName="w-full sm:w-[520px]"
      >
        {open && (
          <CompanySubscriptionPanel
            key={open.id}
            adminId={open.admin_id}
            companyName={open.company_name ?? ""}
            onChanged={load}
          />
        )}
      </RightDrawer>
    </Layout>
  );
}
