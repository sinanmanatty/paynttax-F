import { useState } from "react";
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
import React from "react";

// ─── COLUMN ─────────────────────────────────────────────
export type Column<T> = {
  key: keyof T | string;
  label: string;
  render?: (row: T) => React.ReactNode;
};

// ─── ACTION CONFIG ──────────────────────────────────────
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

// ─── PROPS ──────────────────────────────────────────────
type Props<T> = {
  columns: Column<T>[];
  data: T[];

  expandable?: boolean;
  actions?: TableActions;
  showActions?: boolean;

  showTotal?: boolean;
  totalKeys?: (keyof T)[];

  pagination?: boolean;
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
  onActionClick,
}: Props<T>) {

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  // ✅ CORRECT ORDER
  const start = (page - 1) * limit;
  const paginatedData = pagination ? data.slice(start, start + limit) : data;
  const totalPages = Math.ceil(data.length / limit);


  const [openRow, setOpenRow] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<"info" | "details">("info");
  // 🔥 HELPER
  const parseAmount = (val: any) =>
    Number(String(val).replace(/[^0-9.]/g, "") || 0);

  // 🔥 TOTAL CALCULATION
  const totals: Record<string, number> = {};

  if (showTotal && totalKeys) {
    totalKeys.forEach((key) => {
      totals[key as string] = data.reduce(
        (sum, row: any) => sum + parseAmount(row[key]),
        0
      );
    });
  }


  return (
    <div className="border border-gray-300 rounded-lg overflow-hidden">
      <table className="w-full text-xs">

        {/* ── HEADER ── */}
        <thead className="bg-[#0146AD] text-white">
          <tr>
            {columns.map((col) => (
              <th key={String(col.key)} className="th">
                {col.label}
              </th>
            ))}

            {showActions && (
              <th className="th text-center">ACTIONS</th>
            )}
          </tr>
        </thead>

        {/* ── BODY ── */}
        <tbody>

              {paginatedData.length === 0 && (
    <tr>
      <td
        colSpan={columns.length + (showActions ? 1 : 0)}
        className="py-10"
      >
      <div className="flex flex-col items-center justify-center gap-2 py-10">

  {/* subtle icon */}
  <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center">
    <FileText className="text-gray-400" size={22} />
  </div>

  {/* main text */}
  <p className="text-gray-700 text-sm font-medium">
    No records found
  </p>

  {/* helper text */}
  <p className="text-gray-400 text-xs text-center">
    There is no data to display at the moment
  </p>

</div>
      </td>
    </tr>
  )}

          {showTotal && totalKeys && (
            <tr className="bg-gray-300 font-semibold border-b border-gray-300">
              {columns.map((col, i) => {
                const key = col.key as string;

                if (i === 0) {
                  return (
                    <td key={key} className="td">
                      TOTAL
                    </td>
                  );
                }

                if (totalKeys.includes(key as any)) {
                  return (
                    <td key={key} className="td">
                      {totals[key]?.toLocaleString()}
                    </td>
                  );
                }

                return <td key={key} className="td"></td>;
              })}

              {showActions && <td className="td"></td>}
            </tr>
          )}
          {paginatedData.length > 0 &&
  paginatedData.map((row, i) => (
            <React.Fragment
              key={(row as any).id || i}
            >
              {/* MAIN ROW */}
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

                {/* ✅ ACTIONS FIXED */}
                {showActions && (
                  <td className="td">
                    <div className="flex justify-center items-center gap-2 text-[11px] text-gray-600">

                      {/* 🔹 NEW ERP ACTIONS */}
                      {actions.receipt && (
                        <div onClick={() => onActionClick?.("receipt", row)}
                          className="flex flex-col items-center cursor-pointer hover:text-blue-600">
                          <FileText size={16} />
                          <span>Receipt</span>
                        </div>
                      )}

                      {actions.payment && (
                        <div
                          onClick={() => onActionClick?.("payment", row)} // ✅ IMPORTANT
                          className="flex flex-col items-center cursor-pointer hover:text-blue-600"
                        >
                          <Banknote size={16} />
                          <span>Payment</span>
                        </div>
                      )}

                      {actions.transaction && (
                        <div
                          onClick={() => onActionClick?.("transaction", row)} // ✅ IMPORTANT
                          className="flex flex-col items-center cursor-pointer hover:text-blue-600"
                        >
                          <Clock size={16} />
                          <span>Transaction</span>
                        </div>
                      )}

                      {actions.report && (
                        <div
                          onClick={() => onActionClick?.("report", row)}
                          className="flex flex-col items-center cursor-pointer hover:text-blue-600">
                          <BarChart3 size={16} />
                          <span>Report</span>
                        </div>
                      )}

                      {actions.voucher && (
                        <div
                          onClick={() => onActionClick?.("voucher", row)}
                          className="flex flex-col items-center cursor-pointer hover:text-blue-600">
                          <Ticket size={16} />
                          <span>Voucher</span>
                        </div>
                      )}



                      {/* 🔹 OLD ACTIONS (OPTIONAL) */}
                      {actions.print && (
  <Printer
    onClick={() => onActionClick?.("print", row)}
    className="icon cursor-pointer hover:text-blue-600"
  />
)}


                      {actions.edit && (
                        <Pencil
                          onClick={() =>
                            onActionClick?.(
                              "edit",
                              row
                            )
                          }
                          className="
                                icon
                                cursor-pointer
                                hover:text-blue-600
                              "
                        />
                      )}

                      {/* ACCEPT */}
                      {actions.accept && (

                        <div
                          onClick={() =>
                            onActionClick?.(
                              "accept",
                              row
                            )
                          }
                          className="
                                  flex
                                  flex-col
                                  items-center
                                  cursor-pointer
                                  text-green-600
                                  hover:text-green-700
                                "
                        >

                          <Check size={16} />

                          <span>
                            Accept
                          </span>

                        </div>

                      )}

                      {/* REJECT */}
                      {actions.reject && (

                        <div
                          onClick={() =>
                            onActionClick?.(
                              "reject",
                              row
                            )
                          }
                          className="
                                    flex
                                    flex-col
                                    items-center
                                    cursor-pointer
                                    text-red-600
                                    hover:text-red-700
                                  "
                        >

                          <X size={16} />

                          <span>
                            Reject
                          </span>

                        </div>

                      )}

                      {/* SUSPEND */}
                      {actions.suspend && (

                        <div
                          onClick={() =>
                            onActionClick?.(
                              "suspend",
                              row
                            )
                          }
                          className="
                          flex
                          flex-col
                          items-center
                          cursor-pointer
                          text-orange-600
                          hover:text-orange-700
                          "
                        >

                          <PauseCircle size={16} />

                          <span>
                            Suspend
                          </span>

                        </div>

                      )}

                      {/* DELETE */}
                      {actions.delete && (

                        <Trash2

                          onClick={() =>
                            onActionClick?.(
                              "delete",
                              row
                            )
                          }

                          className="
                            icon
                            text-red-500
                            cursor-pointer
                            hover:text-red-700
                          "
                        />
                      )}
                      {/* 🔹 EXPAND */}
                      {expandable && (
                        <button
                          onClick={() => {
                            const isOpen = openRow === i;
                            setOpenRow(isOpen ? null : i);
                            if (!isOpen) setActiveTab("info");
                          }}
                        >
                          {openRow === i ? (
                            <ChevronUp className="icon" />
                          ) : (
                            <ChevronDown className="icon" />
                          )}
                        </button>
                      )}

                    </div>
                  </td>
                )}

              </tr>

              {/* ── EXPAND ROW ── */}
              {expandable && openRow === i && (
                <tr className="bg-white border-t border-gray-300">

                  {/* ✅ COLSPAN FIX */}
                  <td colSpan={columns.length + (showActions ? 1 : 0)} className="p-4">

                    {/* TABS */}
                    {"info" in row && "details" in row && (
                      <div className="flex gap-6 border-b border-gray-300 mb-3 text-sm">

                        <button
                          onClick={() => setActiveTab("info")}
                          className={
                            activeTab === "info"
                              ? "border-b-2 border-blue-600 text-blue-600"
                              : "text-gray-500"
                          }
                        >
                          INFO
                        </button>

                        <button
                          onClick={() => setActiveTab("details")}
                          className={
                            activeTab === "details"
                              ? "border-b-2 border-blue-600 text-blue-600"
                              : "text-gray-500"
                          }
                        >
                          DETAILS
                        </button>

                      </div>
                    )}

                    {/* CONTENT */}
                    <div>

                      {/* INFO */}
                      {"info" in row && activeTab === "info" && (
                        <div className="border rounded-md border-gray-300 p-2 grid grid-cols-4 gap-4 text-xs">
                          {(row as any).info?.map((item: any, i: number) => (
                            <div key={i}>
                              <p className="text-gray-400">{item.label}</p>
                              <p className="font-medium">{item.value}</p>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* DETAILS */}
                      {"details" in row && activeTab === "details" && (
                        <div className="bg-white">
                          <NormalTable
                            columns={Object.keys((row as any).details?.[0] || {}).map((key) => ({
                              key,
                              label: key.toUpperCase(),
                            }))}
                            data={(row as any).details || []}
                            showActions={false}

                            showTotal
                            totalKeys={["grossAmount", "netValue", "taxAmount", "netAmount"]}

                            pagination   // ✅ MUST ADD
                          />
                        </div>
                      )}

                    </div>

                  </td>
                </tr>
              )}

            </React.Fragment>
          ))}
        </tbody>

      </table>
     {pagination && (
  <div className="flex border-t border-gray-300 justify-end items-center gap-2 px-3 py-2 text-[11px] text-gray-600">

    <span>Items</span>

    <select
      value={limit}
      onChange={(e) => {
        setLimit(Number(e.target.value));
        setPage(1);
      }}
      className="border border-gray-300 rounded px-2 py-1 text-[11px]"
    >
      <option value={5}>5</option>
      <option value={10}>10</option>
      <option value={50}>50</option>
    </select>

    {/* PREV */}
    <button
      onClick={() => setPage(p => Math.max(p - 1, 1))}
      disabled={page === 1 || totalPages === 0}
      className="px-2 py-1 rounded hover:bg-gray-200 disabled:opacity-40 disabled:hover:bg-transparent"
    >
      {"<"}
    </button>

    {/* PREVIOUS PAGE */}
    {totalPages > 1 && page > 1 && (
      <button
        onClick={() => setPage(page - 1)}
        className="px-2 py-1 rounded hover:bg-gray-200"
      >
        {page - 1}
      </button>
    )}

    {/* CURRENT PAGE */}
    <span className="bg-gray-200 px-2 py-1 rounded font-medium">
      {totalPages === 0 ? 1 : page}
    </span>

    {/* NEXT PAGE */}
    {totalPages > 1 && page < totalPages && (
      <button
        onClick={() => setPage(page + 1)}
        className="px-2 py-1 rounded hover:bg-gray-200"
      >
        {page + 1}
      </button>
    )}

    {/* NEXT */}
    <button
      onClick={() => setPage(p => Math.min(p + 1, totalPages))}
      disabled={page === totalPages || totalPages === 0}
      className="px-2 py-1 rounded hover:bg-gray-200 disabled:opacity-40 disabled:hover:bg-transparent"
    >
      {">"}
    </button>

  </div>
)}
    </div>
  );
}