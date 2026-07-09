import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import PaymentSection from "../../components/Billing/PaymentSection";
import SummaryCard from "../../components/Billing/SummaryCard";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import CreditNoteLedgerTable from "../../components/Accounting/CreditNoteLedgerTable";

// ── NEW: drawer + ledger creation imports (same pattern as CreditNoteLedgerTable) ──
import RightDrawer from "../../components/common/RightDrawer";
import LedgerForm from "../../components/creation/LedgerForm";
import { createLedger } from "../../services/creations/ledgerService";

import {
  createCreditNote,
  getNextVoucherNo,
  type CreditNoteCreate,
  type CreditNoteLineCreate,
} from "../../services/billing/creditNoteService";

// ─── Labelled field wrapper (same as QuotationForm's) ─────────────────────────

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-medium text-gray-500">{label}</label>
      {children}
    </div>
  );
}

const inputCls =
  "w-full h-9 px-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-blue-500 bg-white placeholder:text-gray-400";

// ─── Credit Note Form (mirrors QuotationForm's row layout) ────────────────────

interface CreditNoteFormProps {
  formState: Record<string, any>;
  onFormChange: (key: string, value: any) => void;
  voucherNo: number | string;
  voucherDate: string;
  onDateChange: (d: string) => void;
}

function CreditNoteForm({
  formState, onFormChange, voucherNo, voucherDate, onDateChange,
}: CreditNoteFormProps) {

  const h = (key: string, val: any) => onFormChange(key, val);

  return (
    <div className="grid grid-cols-4 gap-4">

      {/* Row 1 */}
      <Field label="Voucher No">
        <input
          readOnly
          value={voucherNo || "—"}
          className={`${inputCls} bg-gray-50 text-gray-500 cursor-not-allowed`}
        />
      </Field>

      <Field label="Voucher Date">
        <input
          type="date"
          value={voucherDate}
          onChange={(e) => onDateChange(e.target.value)}
          className={inputCls}
        />
      </Field>

      <Field label="Ref / Inv No">
        <input
          value={formState.ref_inv_no || ""}
          onChange={(e) => h("ref_inv_no", e.target.value)}
          placeholder="Ref /Inv No."
          className={inputCls}
        />
      </Field>

    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function CreditNotePage() {

  const navigate = useNavigate();
  const type = "credit_note";

  const [voucherNo, setVoucherNo] = useState<number | string>("");
  const [voucherDate, setVoucherDate] = useState(new Date().toISOString().split("T")[0]);
  const [formState, setFormState] = useState<Record<string, any>>({
    currency: "JOD",
    exchange_rate: 1,
    payment_mode: "CASH",
  });
  const [saving, setSaving] = useState(false);

  // ── Totals ────────────────────────────────────────────────────────────────
  const [totalDebit, setTotalDebit] = useState(0);
  const [totalCredit, setTotalCredit] = useState(0);
  const getLinesRef = useRef<(() => CreditNoteLineCreate[]) | null>(null);

  // ── Popups ────────────────────────────────────────────────────────────────
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const [savedVoucherNo, setSavedVoucherNo] = useState("");

  // ── NEW: Create Ledger drawer state (same flow as CreditNoteLedgerTable / LedgerPage) ──
  const [ledgerDrawerOpen, setLedgerDrawerOpen] = useState(false);
  const [newLedgerFormData, setNewLedgerFormData] = useState<any>(null);
  const [savingLedger, setSavingLedger] = useState(false);

  // ── Load next voucher number ────────────────────────────────────────────
  const loadNextNo = () => {
    getNextVoucherNo()
      .then((res) => setVoucherNo(res.data?.data?.voucher_no ?? 1))
      .catch(() => { });
  };
  useEffect(() => { loadNextNo(); }, []);

  const handleFormChange = (key: string, value: any) =>
    setFormState((prev) => ({ ...prev, [key]: value }));

  const grandTotal = totalCredit;

  // ── NEW: Create Ledger handlers ───────────────────────────────────────────
  const handleCreateLedger = () => {
    setNewLedgerFormData(null);
    setLedgerDrawerOpen(true);
  };

  const handleSubmitLedger = async () => {
    if (!newLedgerFormData) return;
    setSavingLedger(true);
    try {
      await createLedger(newLedgerFormData);
      toast.success("Ledger created successfully");
      setLedgerDrawerOpen(false);
      setNewLedgerFormData(null);
      // NOTE: CreditNoteLedgerTable loads its own ledger list on mount via
      // getAllLedgers(). If you want the new ledger to show up there
      // immediately without a page refresh, expose a refresh callback from
      // CreditNoteLedgerTable (e.g. onLedgerCreated) and call it here.
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to create ledger");
    } finally {
      setSavingLedger(false);
    }
  };

  // ── Save button → validate → confirm ─────────────────────────────────────
  const handleSaveClick = () => {
    const lines = getLinesRef.current ? getLinesRef.current() : [];
    if (lines.length === 0) {
      toast.error("Please add at least one ledger line");
      return;
    }
    if (Math.abs(totalDebit - totalCredit) > 0.001) {
      toast.error("Debit total must equal Credit total");
      return;
    }
    setConfirmOpen(true);
  };

  // ── Confirmed → API save ──────────────────────────────────────────────────
  const handleConfirmedSave = async () => {
    setConfirmOpen(false);
    setSaving(true);

    const lines = getLinesRef.current ? getLinesRef.current() : [];

    try {
      const payload: CreditNoteCreate = {
        voucher_date: voucherDate,
        currency: formState.currency || "JOD",
        exchange_rate: Number(formState.exchange_rate) || 1,
        ref_inv_no: formState.ref_inv_no || undefined,
        narration: formState.narration || undefined,
        payment_mode: formState.payment_mode || "CASH",
        lines,
      };

      await createCreditNote(payload);

      setSavedVoucherNo(String(voucherNo));
      setSuccessOpen(true);

      setFormState({ currency: "JOD", exchange_rate: 1, payment_mode: "CASH" });
      setVoucherDate(new Date().toISOString().split("T")[0]);
      setTotalDebit(0);
      setTotalCredit(0);
      loadNextNo();

    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to create Credit Note");
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setFormState({ currency: "JOD", exchange_rate: 1, payment_mode: "CASH" });
    setTotalDebit(0);
    setTotalCredit(0);
  };

  return (
    <Layout>
      <div className="space-y-2">

        <Breadcrumb type={type} />
        <ModuleTabs type="billing" />

        <div className="bg-white rounded-xl shadow">

          <BillingHeaderCard type={type} />

          <div className="p-4 space-y-4">
            
            <CreditNoteForm
              formState={formState}
              onFormChange={handleFormChange}
              voucherNo={voucherNo}
              voucherDate={voucherDate}
              onDateChange={setVoucherDate}
            />

            {/* NEW: Create Ledger action row, same style as CreditNoteLedgerTable's */}
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={handleCreateLedger}
                className="flex items-center gap-1.5 text-[#0146AD] text-sm font-medium hover:opacity-80 transition-opacity"
              >
                <span className="w-5 h-5 rounded-full border-2 border-[#0146AD] flex items-center justify-center text-sm leading-none">
                  +
                </span>
                Create Ledger
              </button>
            </div>



            {/* Debit/Credit ledger grid (equivalent of ProductTable) */}
            <CreditNoteLedgerTable
              onGetLines={(fn) => { getLinesRef.current = fn; }}
              onTotalsChange={(d, c) => { setTotalDebit(d); setTotalCredit(c); }}
            />

            <div className="grid grid-cols-12 gap-4 border border-gray-200 rounded-xl p-2 bg-[#ebf2fe]">
              <div className="col-span-7 space-y-3">
                <PaymentSection type="credit_note" />
              </div>
              <div className="col-span-5 flex flex-col justify-end">
                <SummaryCard
                  type="quotation"
                  grandTotal={grandTotal}
                />
              </div>
            </div>

          </div>

          {/* Footer */}
          <div className="border-t border-gray-200 px-4 py-3 flex items-center justify-between bg-gray-50 rounded-b-xl">
            <div className="space-y-0.5">
              <p className="text-sm font-medium text-gray-700">
                Grand Total : {grandTotal.toFixed(3)} {formState.currency || "JOD"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleReset}
                className="px-4 h-9 rounded-lg bg-gray-700 text-white text-sm hover:bg-gray-800 transition-colors"
              >
                Reset
              </button>
              <button className="px-4 h-9 rounded-lg border border-blue-600 text-blue-600 text-sm hover:bg-blue-50 transition-colors">
                Save &amp; Print
              </button>
              <button
                onClick={handleSaveClick}
                disabled={saving}
                className="px-6 h-9 rounded-lg bg-blue-600 text-white text-sm hover:bg-blue-700 disabled:opacity-60 transition-colors"
              >
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
          </div>

        </div>
      </div>

      <DeleteConfirmPopup
        open={confirmOpen}
        title="Save Credit Note"
        message={`Are you sure you want to save Credit Note voucher #${voucherNo || ""}?`}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmedSave}
        successOpen={successOpen}
        successMessage={`✓ Credit Note #${savedVoucherNo} created successfully!`}
        successDuration={3000}
        onSuccessClose={() => { setSuccessOpen(false); navigate("/billing/credit-note"); }}
      />

      {/* NEW: Create Ledger drawer, same pattern as CreditNoteLedgerTable */}
      <RightDrawer
        open={ledgerDrawerOpen}
        onClose={() => { setLedgerDrawerOpen(false); setNewLedgerFormData(null); }}
        title="Create Ledger"
        submitLabel={savingLedger ? "CREATING..." : "CREATE"}
        onSubmit={handleSubmitLedger}
      >
        <LedgerForm
          mode="create"
          initialData={null}
          setFormData={setNewLedgerFormData}
          onStatusChange={() => { }}
        />
      </RightDrawer>

    </Layout>
  );
}