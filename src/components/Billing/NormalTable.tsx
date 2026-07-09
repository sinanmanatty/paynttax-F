import React, { useState } from "react";
import {
  Pencil,
  Trash2,
  ChevronDown,
  ChevronUp,
  Printer,
  FileText,
  Clock,
  BarChart3,
  Ticket,
  Banknote,
  Check,
  X,
  PauseCircle,
} from "lucide-react";

export type Column<T> = {
  key: keyof T | string;
  label: string;
  render?: (row: T) => React.ReactNode;
};

export type TableActions = {
  print?: boolean;
  edit?: boolean;
  delete?: boolean;
  receipt?: boolean;
  transaction?: boolean;
  report?: boolean;
  voucher?: boolean;
  payment?: boolean;
  accept?: boolean;
  reject?: boolean;
  suspend?: boolean;
};

type Props<T> = {
  columns: Column<T>[];
  data: T[];
  expandable?: boolean;
  actions?: TableActions;
  showActions?: boolean;
  showTotal?: boolean;
  totalKeys?: (keyof T)[];
  pagination?: boolean;
  fillHeight?: boolean;
  loading?: boolean;
  onActionClick?: (type: string, row: any) => void;
};

export default function NormalTable<T extends object>({
  columns,
  data,
  expandable = false,
  actions = { print: false, edit: true, delete: true },
  showActions = true,
  showTotal = false,
  totalKeys = [],
  pagination = false,
  loading = false,
  fillHeight = false,
  onActionClick,
}: Props<T>) {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [openRow, setOpenRow] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<"info" | "details">("info");

  const safeData = data ?? [];
  const start = (page - 1) * limit;
  const paginatedData = pagination
    ? safeData.slice(start, start + limit)
    : safeData;
  const totalPages = Math.ceil(safeData.length / limit);

  const parseAmount = (val: any) =>
    Number(String(val).replace(/[^0-9.]/g, "") || 0);

  const totals: Record<string, number> = {};
  if (showTotal && totalKeys) {
    totalKeys.forEach((key) => {
      totals[key as string] = safeData.reduce(
        (sum, row: any) => sum + parseAmount(row[key]),
        0,
      );
    });
  }

  return (
    <div
      className={`overflow-hidden rounded-lg border border-gray-300 ${fillHeight ? "flex min-h-[calc(100vh-330px)] flex-col" : ""
        }`}
    >
      {loading && (
        <div className="flex items-center justify-center py-12">
          <div className="text-center">
            <div className="inline-block animate-spin">
              <div className="w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full"></div>
            </div>
            <p className="mt-3 text-gray-600">Loading data...</p>
          </div>
        </div>
      )}

      {!loading && (
        <div className={fillHeight ? "flex-1 overflow-auto" : ""}>
          {/* YOUR EXISTING TABLE CODE HERE */}
        </div>
      )}
      <div className={fillHeight ? "flex-1 overflow-auto" : ""}>
        <table className="h-full w-full text-xs">
          <thead className="bg-[#0146AD] text-white">
            <tr>
              {columns.map((col) => (
                <th key={String(col.key)} className="th">
                  {col.label}
                </th>
              ))}
              {showActions && <th className="th text-center">ACTIONS</th>}
            </tr>
          </thead>

          <tbody>
            {paginatedData.length === 0 && (
              <tr>
                <td
                  colSpan={columns.length + (showActions ? 1 : 0)}
                  className={fillHeight ? "h-full py-10" : "py-10"}
                >
                  <div className="flex h-full min-h-[260px] flex-col items-center justify-center gap-2 py-10">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gray-100">
                      <FileText className="text-gray-400" size={22} />
                    </div>
                    <p className="text-sm font-medium text-gray-700">
                      No records found
                    </p>
                    <p className="text-center text-xs text-gray-400">
                      There is no data to display at the moment
                    </p>
                  </div>
                </td>
              </tr>
            )}

            {showTotal && totalKeys && (
              <tr className="border-b border-gray-300 bg-gray-300 font-semibold">
                {columns.map((col, i) => {
                  const key = col.key as string;
                  if (i === 0) return <td key={key} className="td">TOTAL</td>;
                  if (totalKeys.includes(key as any)) {
                    return (
                      <td key={key} className="td">
                        {totals[key]?.toLocaleString()}
                      </td>
                    );
                  }
                  return <td key={key} className="td" />;
                })}
                {showActions && <td className="td" />}
              </tr>
            )}

            {paginatedData.length > 0 &&
              paginatedData.map((row, i) => (
                <React.Fragment key={(row as any).id || i}>
                  <tr className="border-t border-gray-300 hover:bg-gray-50">
                    {columns.map((col) => (
                      <td key={String(col.key)} className="td">
                        {col.render
                          ? col.render(row)
                          : col.key in row
                            ? String(row[col.key as keyof T])
                            : ""}
                      </td>
                    ))}

                    {showActions && (
                      <td className="td">
                        <div className="flex items-center justify-center gap-2 text-[11px] text-gray-600">
                          {actions.receipt && (
                            <div onClick={() => onActionClick?.("receipt", row)} className="flex cursor-pointer flex-col items-center hover:text-blue-600">
                              <FileText size={16} /><span>Receipt</span>
                            </div>
                          )}

                          {actions.payment && (
                            <div onClick={() => onActionClick?.("payment", row)} className="flex cursor-pointer flex-col items-center hover:text-blue-600">
                              <Banknote size={16} /><span>Payment</span>
                            </div>
                          )}

                          {actions.transaction && (
                            <div onClick={() => onActionClick?.("transaction", row)} className="flex cursor-pointer flex-col items-center hover:text-blue-600">
                              <Clock size={16} /><span>Transaction</span>
                            </div>
                          )}

                          {actions.report && (
                            <div onClick={() => onActionClick?.("report", row)} className="flex cursor-pointer flex-col items-center hover:text-blue-600">
                              <BarChart3 size={16} /><span>Report</span>
                            </div>
                          )}

                          {actions.voucher && (
                            <div onClick={() => onActionClick?.("voucher", row)} className="flex cursor-pointer flex-col items-center hover:text-blue-600">
                              <Ticket size={16} /><span>Voucher</span>
                            </div>
                          )}

                          {actions.print && (
                            <Printer
                              onClick={() => onActionClick?.("print", row)}
                              className="icon cursor-pointer hover:text-blue-600"
                            />
                          )}

                          {actions.edit && (
                            <Pencil onClick={() => onActionClick?.("edit", row)} className="icon cursor-pointer hover:text-blue-600" />
                          )}

                          {actions.accept && (
                            <div onClick={() => onActionClick?.("accept", row)} className="flex cursor-pointer flex-col items-center text-green-600 hover:text-green-700">
                              <Check size={16} /><span>Accept</span>
                            </div>
                          )}

                          {actions.reject && (
                            <div onClick={() => onActionClick?.("reject", row)} className="flex cursor-pointer flex-col items-center text-red-600 hover:text-red-700">
                              <X size={16} /><span>Reject</span>
                            </div>
                          )}

                          {actions.suspend && (
                            <div onClick={() => onActionClick?.("suspend", row)} className="flex cursor-pointer flex-col items-center text-orange-600 hover:text-orange-700">
                              <PauseCircle size={16} /><span>Suspend</span>
                            </div>
                          )}

                          {actions.delete && (
                            <Trash2 onClick={() => onActionClick?.("delete", row)} className="icon cursor-pointer text-red-500 hover:text-red-700" />
                          )}

                          {expandable && (
                            <button
                              onClick={() => {
                                const isOpen = openRow === i;
                                setOpenRow(isOpen ? null : i);
                                if (!isOpen) setActiveTab("info");
                              }}
                            >
                              {openRow === i ? <ChevronUp className="icon" /> : <ChevronDown className="icon" />}
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>

                  {expandable && openRow === i && (
                    <tr className="border-t border-gray-300 bg-white">
                      <td colSpan={columns.length + (showActions ? 1 : 0)} className="p-4">
                        {"info" in row && "details" in row && (
                          <div className="mb-3 flex gap-6 border-b border-gray-300 text-sm">
                            <button onClick={() => setActiveTab("info")} className={activeTab === "info" ? "border-b-2 border-blue-600 text-blue-600" : "text-gray-500"}>
                              INFO
                            </button>
                            <button onClick={() => setActiveTab("details")} className={activeTab === "details" ? "border-b-2 border-blue-600 text-blue-600" : "text-gray-500"}>
                              DETAILS
                            </button>
                          </div>
                        )}

                        {"info" in row && activeTab === "info" && (
                          <div className="grid grid-cols-4 gap-4 rounded-md border border-gray-300 p-2 text-xs">
                            {(row as any).info?.map((item: any, index: number) => (
                              <div key={index}>
                                <p className="text-gray-400">{item.label}</p>
                                <p className="font-medium">{item.value}</p>
                              </div>
                            ))}
                          </div>
                        )}

                        {"details" in row && activeTab === "details" && (
                          <div className="bg-white">
                            <NormalTable
                              columns={Object.keys((row as any).details?.[0] || {}).map((key) => ({ key, label: key.toUpperCase() }))}
                              data={(row as any).details || []}
                              showActions={false}
                              showTotal
                              totalKeys={["grossAmount", "netValue", "taxAmount", "netAmount"]}
                              pagination
                            />
                          </div>
                        )}
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
          </tbody>
        </table>
      </div>

      {pagination && (
        <div className="flex items-center justify-end gap-2 border-t border-gray-300 px-3 py-2 text-[11px] text-gray-600">
          <span>Items</span>

          <select
            value={limit}
            onChange={(e) => {
              setLimit(Number(e.target.value));
              setPage(1);
            }}
            className="rounded border border-gray-300 px-2 py-1 text-[11px]"
          >
            <option value={5}>5</option>
            <option value={10}>10</option>
            <option value={50}>50</option>
          </select>

          <button
            onClick={() => setPage((p) => Math.max(p - 1, 1))}
            disabled={page === 1 || totalPages === 0}
            className="rounded px-2 py-1 hover:bg-gray-200 disabled:opacity-40 disabled:hover:bg-transparent"
          >
            {"<"}
          </button>

          {totalPages > 1 && page > 1 && (
            <button
              onClick={() => setPage(page - 1)}
              className="rounded px-2 py-1 hover:bg-gray-200"
            >
              {page - 1}
            </button>
          )}

          <span className="rounded bg-gray-200 px-2 py-1 font-medium">
            {totalPages === 0 ? 1 : page}
          </span>

          {totalPages > 1 && page < totalPages && (
            <button
              onClick={() => setPage(page + 1)}
              className="rounded px-2 py-1 hover:bg-gray-200"
            >
              {page + 1}
            </button>
          )}

          <button
            onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
            disabled={page === totalPages || totalPages === 0}
            className="rounded px-2 py-1 hover:bg-gray-200 disabled:opacity-40 disabled:hover:bg-transparent"
          >
            {">"}
          </button>
        </div>
      )}
    </div>
  );
}
