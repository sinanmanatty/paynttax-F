import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ChevronDown,
  PlusCircle,
  Printer,
  Settings,
  Upload,
  Paperclip,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import {
  ExchangeRateAction,
  LedgerSelect,
  PaymentModeSelect,
  VoucherNarrationModal,
} from "../../components/accounting/VoucherControls";
import {
  createLedger,
  getAllLedgers,
} from "../../services/creations/ledgerService";
import type { Ledger } from "../../types/creationTable";
import { getResponseList, getResponseObject } from "../../utils/apiResponse";

type VoucherRow = {
  id: number;
  type: "Debit" | "Credit";
  ledgerId: number | null;
  ledgerName: string;
  debitAmount: number;
  creditAmount: number;
  narration: string;
};

type MoreVoucherInfo = {
  date: string;
  series: string;
  user: string;
  employee: string;
  keepSameInfo: boolean;
};

type LedgerDraft = {
  ledgerName: string;
  ledgerCode: string;
  ledgerLocalName: string;
  accountGroup: string;
  taxable: boolean;
  openingType: "Debit" | "Credit";
  openingBalance: number;
  subLedger: boolean;
};

export default function ReceiptPage() {
  const navigate = useNavigate();

  const [voucherNo, setVoucherNo] = useState("1");
  const currency = "Indian Rupee";
  const [ledgers, setLedgers] = useState<Ledger[]>([]);
  const [refNo, setRefNo] = useState("");
  const [narration, setNarration] = useState("");
  const [paymentMode, setPaymentMode] = useState("CASH");
  const [activeNarrationRowId, setActiveNarrationRowId] = useState<
    number | null
  >(null);

  const [showMoreInfo, setShowMoreInfo] = useState(false);
  const [showLedgerDrawer, setShowLedgerDrawer] = useState(false);

  const [moreInfo, setMoreInfo] = useState<MoreVoucherInfo>({
    date: "2026-07-09",
    series: "RECEIPT",
    user: "1231231231",
    employee: "Default",
    keepSameInfo: false,
  });

  const [rows, setRows] = useState<VoucherRow[]>([
    {
      id: 1,
      type: "Credit",
      ledgerId: null,
      ledgerName: "",
      debitAmount: 0,
      creditAmount: 0,
      narration: "",
    },
  ]);

  const debitTotal = useMemo(
    () => rows.reduce((sum, row) => sum + Number(row.debitAmount || 0), 0),
    [rows],
  );

  const creditTotal = useMemo(
    () => rows.reduce((sum, row) => sum + Number(row.creditAmount || 0), 0),
    [rows],
  );

  const grandTotal = creditTotal;

  useEffect(() => {
    const loadLedgers = async () => {
      try {
        const response = await getAllLedgers();
        setLedgers(getResponseList<Ledger>(response));
      } catch (err) {
        console.log(err);
        setLedgers([]);
      }
    };

    loadLedgers();
  }, []);

  const updateMoreInfo = <K extends keyof MoreVoucherInfo>(
    key: K,
    value: MoreVoucherInfo[K],
  ) => {
    setMoreInfo((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const updateRow = <K extends keyof VoucherRow>(
    id: number,
    key: K,
    value: VoucherRow[K],
  ) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;

        if (key === "type") {
          return {
            ...row,
            type: value as "Debit" | "Credit",
            debitAmount: value === "Debit" ? row.debitAmount : 0,
            creditAmount: value === "Credit" ? row.creditAmount : 0,
          };
        }

        return {
          ...row,
          [key]: value,
        };
      }),
    );
  };

  const showVoucherWarning = (message: string) => {
    toast(message, {
      icon: "!",
      duration: 2500,
      style: {
        background: "#ff9800",
        color: "#ffffff",
        fontWeight: 700,
      },
    });
  };

  const isRowReady = (row: VoucherRow) => {
    const amount =
      row.type === "Debit" ? row.debitAmount : row.creditAmount;

    return row.ledgerName.trim().length > 0 && Number(amount || 0) > 0;
  };

  const handleExchangeRateClick = () => {
    showVoucherWarning(
      "You cannot change the exchange rate of your base currency.",
    );
  };

  const addRow = () => {
    const lastRow = rows[rows.length - 1];

    if (lastRow && !isRowReady(lastRow)) {
      showVoucherWarning("Please Choose Ledger & Enter Amount");
      return;
    }

    setRows((prev) => [
      ...prev,
      {
        id: Date.now(),
        type: "Debit",
        ledgerId: null,
        ledgerName: "",
        debitAmount: 0,
        creditAmount: 0,
        narration: "",
      },
    ]);
  };

  const handleCreateLedger = async (ledger: LedgerDraft) => {
    try {
      const payload = {
        ledger_name: ledger.ledgerName,
        ledger_code: ledger.ledgerCode || `LED-${Date.now()}`,
        ledger_local_name: ledger.ledgerLocalName,
        account_group: ledger.accountGroup,
        maintain_billwise: false,
        sub_ledger: ledger.subLedger,
        opening_type: ledger.openingType,
        opening_balance: ledger.openingBalance,
        is_general: true,
      };

      const response = await createLedger(payload);
      const createdLedger = getResponseObject<Ledger | null>(response, null);

      if (createdLedger) {
        setLedgers((prev) => [createdLedger, ...prev]);
        setRows((prev) =>
          prev.map((row, index) =>
            index === 0
              ? {
                  ...row,
                  ledgerId: createdLedger.id,
                  ledgerName: createdLedger.ledger_name,
                }
              : row,
          ),
        );
      }

      setShowLedgerDrawer(false);
      toast.success("Ledger created");
    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail || err?.message || "Failed to create ledger",
      );
    }
  };

  const handleSave = () => {
    const payload = {
      voucherNo,
      voucherType: "receipt",
      date: moreInfo.date,
      series: moreInfo.series,
      user: moreInfo.user,
      employee: moreInfo.employee,
      keepSameInfo: moreInfo.keepSameInfo,
      currency,
      refNo,
      narration,
      paymentMode,
      rows,
      debitTotal,
      creditTotal,
      grandTotal,
    };

    console.log("Receipt Voucher Saved:", payload);
  };

  const handleSaveAndPrint = () => {
    handleSave();
    window.print();
  };

  return (
    <Layout>
      <div className="space-y-3 pb-24">
        <Breadcrumb type="receipt" />

        <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
          {/* HEADER */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 px-4 py-4">
            <div className="flex items-start gap-4">
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#087ec4] text-white transition hover:bg-[#056ca9]"
              >
                <ArrowLeft size={22} />
              </button>

              <div>
                <h1 className="text-lg font-bold uppercase text-[#102c57]">
                  Receipt Voucher
                </h1>
                <p className="text-sm text-slate-500">
                  To manage all Receipt Vouchers
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="flex min-w-[260px] border border-slate-200">
                  <span className="flex w-28 items-center justify-center bg-slate-100 text-sm font-semibold text-[#102c57]">
                    Voucher No.
                  </span>
                  <input
                    value={voucherNo}
                    onChange={(event) => setVoucherNo(event.target.value)}
                    className="h-9 flex-1 px-3 text-sm outline-none"
                  />
                </div>

                <div className="flex min-w-[260px] border border-slate-200">
                  <span className="flex w-24 items-center justify-center bg-slate-100 text-sm font-semibold text-[#102c57]">
                    Date
                  </span>
                  <input
                    type="date"
                    value={moreInfo.date}
                    onChange={(event) =>
                      updateMoreInfo("date", event.target.value)
                    }
                    className="h-9 flex-1 px-3 text-sm outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowMoreInfo(true)}
                  className="rounded-md bg-[#087ec4] px-4 py-2 text-sm font-semibold text-white hover:bg-[#056ca9]"
                >
                  More Voucher Info
                </button>

                <button
                  type="button"
                  className="flex h-9 w-9 items-center justify-center rounded-md bg-[#087ec4] text-white hover:bg-[#056ca9]"
                >
                  <Printer size={17} />
                </button>

                <button
                  type="button"
                  className="flex h-9 w-9 items-center justify-center rounded-md bg-[#087ec4] text-white hover:bg-[#056ca9]"
                >
                  <Settings size={17} />
                </button>
              </div>
            </div>
          </div>

          {/* BODY */}
          <div className="space-y-4 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setShowLedgerDrawer(true)}
                className="flex items-center gap-2 rounded-md bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-200"
              >
                <PlusCircle size={17} />
                Create New Ledger
              </button>

              <div className="flex w-[180px] flex-col items-start">
                <div className="flex h-10 w-full items-center justify-between rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-400">
                  <span>{currency}</span>
                  <ChevronDown size={16} className="text-slate-400" />
                </div>

                <ExchangeRateAction onClick={handleExchangeRateClick} />
              </div>
            </div>

            {/* TABLE */}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] border-collapse border border-slate-200 text-xs">
                <thead>
                  <tr className="bg-slate-100 text-left text-[#314a6e]">
                    <th className="w-[170px] border border-slate-200 px-3 py-2">
                      Debit/Credit
                    </th>
                    <th className="border border-slate-200 px-3 py-2">
                      Ledger Name
                    </th>
                    <th className="w-[180px] border border-slate-200 px-3 py-2">
                      Debit Amount
                    </th>
                    <th className="w-[180px] border border-slate-200 px-3 py-2">
                      Credit Amount
                    </th>
                    <th className="w-[150px] border border-slate-200 px-3 py-2"></th>
                  </tr>
                </thead>

                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id}>
                      <td className="border border-slate-200 px-2 py-2">
                        <select
                          value={row.type}
                          onChange={(event) =>
                            updateRow(
                              row.id,
                              "type",
                              event.target.value as "Debit" | "Credit",
                            )
                          }
                          className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-xs outline-none"
                        >
                          <option>Debit</option>
                          <option>Credit</option>
                        </select>
                      </td>

                      <td className="border border-slate-200 px-2 py-2">
  <div className="flex items-center gap-2">
    <LedgerSelect
      value={row.ledgerName}
      ledgers={ledgers}
      onChange={(ledger) => {
        updateRow(row.id, "ledgerId", ledger.id);
        updateRow(row.id, "ledgerName", ledger.ledger_name);
      }}
    />

                          <div className="flex min-w-[130px] flex-col">
                            <button
                              type="button"
                              onClick={() => setActiveNarrationRowId(row.id)}
                              className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-slate-500 hover:text-[#087ec4]"
                            >
                              <PlusCircle size={15} />
                              {row.narration ? "Edit Narration" : "Add Narration"}
                            </button>

                            {row.narration && (
                              <span className="mt-1 max-w-[170px] truncate text-[11px] text-slate-400">
                                {row.narration}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="border border-slate-200 px-2 py-2">
                        <input
                          type="number"
                          value={row.debitAmount}
                          disabled={row.type === "Credit"}
                          onChange={(event) =>
                            updateRow(
                              row.id,
                              "debitAmount",
                              Number(event.target.value || 0),
                            )
                          }
                          className="h-9 w-full rounded-md border border-slate-200 px-3 text-right text-xs outline-none disabled:bg-slate-100"
                        />
                      </td>

                      <td className="border border-slate-200 px-2 py-2">
                        <input
                          type="number"
                          value={row.creditAmount}
                          disabled={row.type === "Debit"}
                          onChange={(event) =>
                            updateRow(
                              row.id,
                              "creditAmount",
                              Number(event.target.value || 0),
                            )
                          }
                          className="h-9 w-full rounded-md border border-slate-200 px-3 text-right text-xs outline-none disabled:bg-slate-100"
                        />
                      </td>

                      <td className="border border-slate-200 px-2 py-2 text-center">
                        <button
                          type="button"
                          onClick={addRow}
                          className="rounded-md bg-[#087ec4] px-4 py-2 text-xs font-semibold text-white hover:bg-[#056ca9]"
                        >
                          Add Row
                        </button>
                      </td>
                    </tr>
                  ))}

                  <tr>
                    <td
                      colSpan={2}
                      className="border border-slate-200 px-3 py-2 text-right font-bold text-[#102c57]"
                    >
                      TOTAL
                    </td>
                    <td className="border border-slate-200 px-3 py-2 text-right font-semibold text-green-600">
                      {debitTotal.toFixed(2)}
                    </td>
                    <td className="border border-slate-200 px-3 py-2 text-right font-semibold text-red-600">
                      {creditTotal.toFixed(2)}
                    </td>
                    <td className="border border-slate-200"></td>
                  </tr>
                </tbody>
              </table>

              <p className="mt-2 text-right text-xs font-medium text-slate-500">
                * Every credit has a corresponding debit.
              </p>
            </div>

            {/* FORM FIELDS */}
            <div className="max-w-[720px] space-y-4">
              <label className="block">
                <span className="mb-1 block text-sm font-semibold text-[#102c57]">
                  Ref / Inv No.
                </span>
                <input
                  value={refNo}
                  onChange={(event) => setRefNo(event.target.value)}
                  placeholder="Ref / Inv No."
                  className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-[#087ec4]"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-sm font-semibold text-[#102c57]">
                  Narration
                </span>
                <input
                  value={narration}
                  onChange={(event) => setNarration(event.target.value)}
                  placeholder="Narration"
                  className="h-11 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-[#087ec4]"
                />
              </label>

              <label className="block max-w-[360px]">
                <span className="mb-1 block text-sm font-semibold text-[#102c57]">
                  Payment Mode
                </span>
                <PaymentModeSelect
                  value={paymentMode}
                  onChange={setPaymentMode}
                />
              </label>

              <div>
                <p className="mb-2 text-sm font-semibold text-[#102c57]">
                  Attach File(s) to Invoice
                </p>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    className="flex h-10 min-w-[220px] items-center justify-center gap-2 rounded-md border border-[#087ec4] bg-white px-4 text-sm font-semibold text-[#087ec4] hover:bg-blue-50"
                  >
                    <Upload size={17} />
                    Upload Files
                  </button>

                  <button
                    type="button"
                    className="flex h-10 items-center gap-2 rounded-md bg-[#087ec4] px-4 text-sm font-semibold text-white"
                  >
                    <Paperclip size={17} />0
                  </button>
                </div>

                <p className="mt-2 text-xs text-slate-500">
                  You can upload multiple files with a total size limit of 2MB.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* STICKY FOOTER */}
        <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white px-6 py-3 shadow-[0_-4px_12px_rgba(0,0,0,0.05)]">
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold text-[#102c57]">
              Grand Total : {grandTotal.toFixed(2)} INR
            </p>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="min-w-[110px] rounded-md border border-[#087ec4] bg-white px-5 py-2 font-semibold text-[#087ec4] hover:bg-blue-50"
              >
                Back
              </button>

              <button
                type="button"
                onClick={handleSaveAndPrint}
                className="min-w-[140px] rounded-md bg-[#087ec4] px-5 py-2 font-semibold text-white hover:bg-[#056ca9]"
              >
                Save & Print
              </button>

              <button
                type="button"
                onClick={handleSave}
                className="min-w-[110px] rounded-md bg-[#087ec4] px-5 py-2 font-semibold text-white hover:bg-[#056ca9]"
              >
                Save
              </button>
            </div>
          </div>
        </div>

        <MoreVoucherInfoDrawer
          open={showMoreInfo}
          value={moreInfo}
          onChange={setMoreInfo}
          onClose={() => setShowMoreInfo(false)}
        />

        <CreateLedgerDrawer
          open={showLedgerDrawer}
          onClose={() => setShowLedgerDrawer(false)}
          onCreate={handleCreateLedger}
        />

        <VoucherNarrationModal
          open={activeNarrationRowId !== null}
          value={
            rows.find((row) => row.id === activeNarrationRowId)?.narration || ""
          }
          onChange={(value) => {
            if (activeNarrationRowId !== null) {
              updateRow(activeNarrationRowId, "narration", value);
            }
          }}
          onClose={() => setActiveNarrationRowId(null)}
        />
      </div>
    </Layout>
  );
}

function MoreVoucherInfoDrawer({
  open,
  value,
  onChange,
  onClose,
}: {
  open: boolean;
  value: MoreVoucherInfo;
  onChange: (value: MoreVoucherInfo) => void;
  onClose: () => void;
}) {
  if (!open) return null;

  const update = <K extends keyof MoreVoucherInfo>(
    key: K,
    nextValue: MoreVoucherInfo[K],
  ) => {
    onChange({
      ...value,
      [key]: nextValue,
    });
  };

  return (
    <div className="fixed inset-0 z-[1000] flex justify-end bg-black/30 backdrop-blur-[2px]">
      <aside className="flex h-full w-full max-w-[570px] flex-col bg-white shadow-2xl">
        <header className="flex items-center justify-between bg-[#24395d] px-11 py-4 text-white">
          <h2 className="text-lg font-bold">More Info</h2>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-md transition hover:bg-white/10"
          >
            <X size={22} />
          </button>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto px-11 py-5">
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-[#263955]">
              Date
            </span>

            <input
              type="date"
              value={value.date}
              onChange={(event) => update("date", event.target.value)}
              className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm text-[#263955] outline-none focus:border-[#087ec4]"
            />
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-[#263955]">
              Series
            </span>

            <select
              value={value.series}
              onChange={(event) => update("series", event.target.value)}
              className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-[#263955] outline-none focus:border-[#087ec4]"
            >
              <option value="RECEIPT">RECEIPT</option>
              <option value="PAYMENT">PAYMENT</option>
              <option value="JOURNAL">JOURNAL</option>
              <option value="CONTRA">CONTRA</option>
            </select>
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-[#263955]">
              User
            </span>

            <div className="relative">
              <input
                value={value.user}
                onChange={(event) => update("user", event.target.value)}
                placeholder="User"
                className="h-10 w-full rounded-md border border-slate-300 px-3 pr-20 text-sm text-[#263955] outline-none focus:border-[#087ec4]"
              />

              {value.user && (
                <button
                  type="button"
                  onClick={() => update("user", "")}
                  className="absolute right-9 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md bg-rose-100 text-rose-500 hover:bg-rose-200"
                >
                  <X size={16} />
                </button>
              )}

              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
                ▾
              </span>
            </div>
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-[#263955]">
              Employee
            </span>

            <select
              value={value.employee}
              onChange={(event) => update("employee", event.target.value)}
              className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-[#263955] outline-none focus:border-[#087ec4]"
            >
              <option value="Default">Default</option>
              <option value="Admin">Admin</option>
              <option value="Employee">Employee</option>
            </select>
          </label>
        </div>

        <footer className="bg-[#24395d] px-11 py-4">
          <div className="flex items-center justify-between gap-5">
            <button
              type="button"
              onClick={onClose}
              className="h-11 min-w-[170px] rounded-md bg-[#087ec4] text-sm font-bold text-white transition hover:bg-[#056ca9]"
            >
              Done
            </button>

            <label className="flex cursor-pointer items-center gap-3 text-sm font-semibold text-white">
              <input
                type="checkbox"
                checked={value.keepSameInfo}
                onChange={(event) =>
                  update("keepSameInfo", event.target.checked)
                }
                className="h-5 w-5 rounded border-white/70"
              />
              Keep the same info for next voucher
            </label>
          </div>
        </footer>
      </aside>
    </div>
  );
}

function CreateLedgerDrawer({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (ledger: LedgerDraft) => void;
}) {
  const [ledger, setLedger] = useState<LedgerDraft>({
    ledgerName: "",
    ledgerCode: "",
    ledgerLocalName: "",
    accountGroup: "",
    taxable: false,
    openingType: "Debit",
    openingBalance: 0,
    subLedger: false,
  });

  if (!open) return null;

  const updateLedger = <K extends keyof LedgerDraft>(
    key: K,
    value: LedgerDraft[K],
  ) => {
    setLedger((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleCreate = () => {
    if (!ledger.ledgerName.trim()) {
      alert("Ledger Name is required");
      return;
    }

    onCreate(ledger);
  };

  return (
    <div className="fixed inset-0 z-[1100] flex justify-end bg-black/40">
      <aside className="flex h-full w-full max-w-[430px] flex-col bg-white shadow-2xl">
        {/* HEADER */}
        <header className="flex items-center justify-between bg-[#24395d] px-5 py-4 text-white">
          <h2 className="text-base font-semibold">Create Ledger</h2>

          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-md transition hover:bg-white/10"
          >
            <X size={20} />
          </button>
        </header>

        {/* BODY */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          <div className="space-y-4">
            <label className="block">
              <span className="mb-1 block text-sm font-semibold text-slate-700">
                Ledger Name
              </span>

              <input
                value={ledger.ledgerName}
                onChange={(event) =>
                  updateLedger("ledgerName", event.target.value)
                }
                placeholder="Ledger Name"
                className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-[#087ec4]"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-sm font-semibold text-slate-700">
                Ledger Code
              </span>

              <input
                value={ledger.ledgerCode}
                onChange={(event) =>
                  updateLedger("ledgerCode", event.target.value)
                }
                placeholder="Ledger Code"
                className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-[#087ec4]"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-sm font-semibold text-slate-700">
                Ledger Local Name
              </span>

              <input
                value={ledger.ledgerLocalName}
                onChange={(event) =>
                  updateLedger("ledgerLocalName", event.target.value)
                }
                placeholder="Ledger Local Name"
                className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-[#087ec4]"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-sm font-semibold text-slate-700">
                Account Group
              </span>

              <select
                value={ledger.accountGroup}
                onChange={(event) =>
                  updateLedger("accountGroup", event.target.value)
                }
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm outline-none focus:border-[#087ec4]"
              >
                <option value="">Select Account Group</option>
                <option value="Cash-in-Hand">Cash-in-Hand</option>
                <option value="Bank Accounts">Bank Accounts</option>
                <option value="Sundry Debtors">Sundry Debtors</option>
                <option value="Sundry Creditors">Sundry Creditors</option>
                <option value="Direct Expenses">Direct Expenses</option>
                <option value="Indirect Expenses">Indirect Expenses</option>
              </select>
            </label>

            <label className="flex items-center gap-3 pt-1">
              <input
                type="checkbox"
                checked={ledger.taxable}
                onChange={(event) =>
                  updateLedger("taxable", event.target.checked)
                }
                className="h-4 w-4 rounded border-slate-300"
              />

              <span className="text-sm font-medium text-slate-700">
                Taxable
              </span>
            </label>

            <div>
              <span className="mb-1 block text-sm font-semibold text-slate-700">
                Opening Balance
              </span>

              <div className="grid grid-cols-[120px_1fr] gap-2">
                <select
                  value={ledger.openingType}
                  onChange={(event) =>
                    updateLedger(
                      "openingType",
                      event.target.value as "Debit" | "Credit",
                    )
                  }
                  className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm outline-none focus:border-[#087ec4]"
                >
                  <option value="Debit">Debit</option>
                  <option value="Credit">Credit</option>
                </select>

                <input
                  type="number"
                  value={ledger.openingBalance}
                  onChange={(event) =>
                    updateLedger(
                      "openingBalance",
                      Number(event.target.value || 0),
                    )
                  }
                  className="h-10 rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-[#087ec4]"
                />
              </div>
            </div>

            <label className="flex items-center gap-3 pt-1">
              <input
                type="checkbox"
                checked={ledger.subLedger}
                onChange={(event) =>
                  updateLedger("subLedger", event.target.checked)
                }
                className="h-4 w-4 rounded border-slate-300"
              />

              <span className="text-sm font-medium text-slate-700">
                Sub Ledger
              </span>
            </label>
          </div>
        </div>

        {/* FOOTER */}
        <footer className="border-t border-slate-200 bg-[#24395d] px-5 py-4">
          <div className="flex gap-3">
            <button
              type="button"
              onClick={handleCreate}
              className="flex-1 rounded-md bg-[#087ec4] py-2 text-sm font-semibold text-white transition hover:bg-[#056ca9]"
            >
              Create
            </button>

            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-md border border-white/60 bg-slate-600 py-2 text-sm font-semibold text-white transition hover:bg-slate-700"
            >
              Cancel
            </button>
          </div>
        </footer>
      </aside>
    </div>
  );
}
