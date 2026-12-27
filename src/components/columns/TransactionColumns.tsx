import type { Column } from "../Billing/NormalTable";
import { formatMoney } from "../../utils/currency";
export type TransactionRow = {
    id: string;
    invoice: string;
    date: string;
    customer: string;
    initials: string;
    method: string;
    user?: string;
    branch?: string;
    total: string;
    discount: string;
    tax: string;
    adjustment: string;
    net: string;
    status: string;

    info?: { label: string; value: string }[];
    details?: any[];
};

export const transactionColumns: Column<TransactionRow>[] = [
    {
        key: "invoice",
        label: "INVOICE NO",
        render: (row) => (
            <span className="text-blue-600 font-medium">
                {row.invoice}
            </span>
        ),
    },

    {
        key: "date",
        label: "DATE & TIME",
        render: (row) => (
            <span className="text-gray-500">
                {row.date}
            </span>
        ),
    },

    {
        key: "customer",
        label: "CUSTOMER",
        render: (row) => (
            <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-gray-200 flex items-center justify-center text-xs">
                    {row.initials}
                </div>
                <span>{row.customer}</span>
            </div>
        ),
    },

    {
        key: "method",
        label: "METHOD",
        render: (row) => (
            <span className="font-medium text-gray-700">
                {row.method || "—"}
            </span>
        ),
    },

    {
        key: "total",
        label: "TOTAL",
        renderTotal: (total) => formatMoney(total),
    },

    {
        key: "discount",
        label: "DISCOUNT",
        renderTotal: (total) => formatMoney(total),
    },

    {
        key: "tax",
        label: "TAX",
        renderTotal: (total) => formatMoney(total),
    },

    {
        key: "adjustment",
        label: "ADJUSTMENT",
        renderTotal: (total) => formatMoney(total),
    },

    {
        key: "net",
        label: "NET TOTAL",
        render: (row) => (
            <span className="font-semibold">
                {row.net}
            </span>
        ),
        renderTotal: (total) => formatMoney(total),
    },

    {
        key: "user",
        label: "USER",
        render: (row) => <span className="text-gray-700">{row.user || "-"}</span>,
    },

    {
        // Which branch billed it (2026-12-26): the admin sees every branch's invoices here.
        key: "branch",
        label: "BRANCH",
        render: (row) => <span className="text-gray-700">{row.branch || "-"}</span>,
    },

    {
        key: "status",
        label: "STATUS",
        render: (row) => (
            <span
                className={
                    row.status === "PAID"
                        ? "px-2 py-1 rounded text-xs bg-green-100 text-green-600"
                        : row.status === "PENDING"
                            ? "px-2 py-1 rounded text-xs bg-orange-100 text-orange-600"
                            : "px-2 py-1 rounded text-xs bg-red-100 text-red-600"
                }
            >
                {row.status}
            </span>
        ),
    },
];
