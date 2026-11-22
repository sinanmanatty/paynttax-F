import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Download } from "lucide-react";
import type { AssistantView } from "../../services/assistantService";
import { exportTableToExcel } from "../../utils/exportToExcel";

const COLORS = ["#0146AD", "#16a34a", "#d97706"];

const label = (key: string) => key.replace(/[._]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

export default function AssistantViews({ views }: { views: AssistantView[] }) {
  return (
    <div className="mt-2 space-y-2">
      {views.map((v, i) =>
        v.type === "table" ? (
          <div key={i} className="rounded-md border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-100 px-2 py-1">
              <span className="text-[11px] font-semibold text-slate-600">
                {v.title} ({v.totalRows})
              </span>
              <button
                type="button"
                title="Download Excel"
                aria-label="Download Excel"
                className="text-slate-500 hover:text-[#0146AD]"
                onClick={() =>
                  exportTableToExcel(
                    v.columns.map((c) => ({ key: c, label: label(c) })),
                    v.rows,
                    `Assistant_${v.title.replace(/\W+/g, "_")}`,
                  )
                }
              >
                <Download size={14} />
              </button>
            </div>
            <div className="max-h-48 overflow-auto">
              <table className="w-full text-left text-[11px]">
                <thead className="sticky top-0 bg-slate-50 text-slate-500">
                  <tr>
                    {v.columns.map((c) => (
                      <th key={c} className="whitespace-nowrap px-2 py-1 font-semibold">
                        {label(c)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {v.rows.slice(0, 50).map((r, ri) => (
                    <tr key={ri} className="border-t border-slate-100">
                      {v.columns.map((c) => (
                        <td key={c} className="whitespace-nowrap px-2 py-1">
                          {r[c] === null || r[c] === undefined ? "" : String(r[c])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {v.rows.length > 50 && (
              <div className="px-2 py-1 text-[10px] text-slate-400">First 50 shown; download for all {v.rows.length}.</div>
            )}
          </div>
        ) : (
          <div key={i} className="rounded-md border border-slate-200 bg-white p-2">
            <div className="mb-1 text-[11px] font-semibold text-slate-600">{v.title}</div>
            <div className="h-40">
              <ResponsiveContainer width="100%" height="100%">
                {v.kind === "line" ? (
                  <LineChart data={v.labels.map((l, li) => ({ name: l, ...Object.fromEntries(v.series.map((s) => [s.name, s.values[li]])) }))}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} width={40} />
                    <Tooltip />
                    {v.series.length > 1 && <Legend wrapperStyle={{ fontSize: 10 }} />}
                    {v.series.map((s, si) => (
                      <Line key={s.name} type="monotone" dataKey={s.name} stroke={COLORS[si % 3]} dot={false} />
                    ))}
                  </LineChart>
                ) : (
                  <BarChart data={v.labels.map((l, li) => ({ name: l, ...Object.fromEntries(v.series.map((s) => [s.name, s.values[li]])) }))}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} width={40} />
                    <Tooltip />
                    {v.series.length > 1 && <Legend wrapperStyle={{ fontSize: 10 }} />}
                    {v.series.map((s, si) => (
                      <Bar key={s.name} dataKey={s.name} fill={COLORS[si % 3]} />
                    ))}
                  </BarChart>
                )}
              </ResponsiveContainer>
            </div>
          </div>
        ),
      )}
    </div>
  );
}
