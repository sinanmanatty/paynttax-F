// components/pages/Ledger/LedgerForm_FIXED.tsx

import { useState, useEffect, useRef } from "react";
import {
  getCustomerInvoices,
  getSupplierBills,
  createReceipt,
  createPayment,
  type ReceiptCreate,
  type PaymentCreate,
  type InvoiceForReceipt,
  type BillForPayment,
  PAYMENT_TYPES,
} from "../../../services/billing/ledgerService";
import { getBanks } from "../../../services/creations/bankService";
import { getCustomerById } from "../../../services/creations/customerService";
import { getSupplierById } from "../../../services/creations/supplierService";
import { todayLocalDate } from "../../../utils/localDate";
import { getResponseList } from "../../../utils/apiResponse";
import Select from "../../common/Select";
import {
  defaultSettlementBank,
  eligibleSettlementBanks,
  settlementBankId,
} from "../../Accounting/voucherSettlement";
import { currencyMark, currencySign } from "../../../utils/currency";
import { currencyDecimals } from "../../../utils/money";

type Props = {
  type: "customer" | "supplier";
  data?: any;
  onSuccess?: () => void;
};

export default function LedgerForm({
  type,
  data,
  onSuccess,
}: Props) {
  const isCustomer =
    type === "customer";

  // ════════════════════════════════════════════════════════════════════════════
  // STATE
  // ════════════════════════════════════════════════════════════════════════════

  const [documents, setDocuments] =
    useState<
      (InvoiceForReceipt | BillForPayment)[]
    >([]);
  const [loading, setLoading] =
    useState(false);
  const [error, setError] = useState<
    string | null
  >(null);
  const [submitting, setSubmitting] =
    useState(false);
  const [success, setSuccess] =
    useState(false);
  const [savedDocNo, setSavedDocNo] =
    useState("");
  const [banks, setBanks] = useState<
    { id?: number; bank_id?: number; name?: string; is_primary?: boolean; is_default?: boolean; payment_eligible?: boolean }[]
  >([]);
  // Bank chosen for THIS receipt/payment only (Bank Transfer / Cheque /
  // Online settle to that bank's ledger). null = the default (primary
  // eligible bank, or the only eligible one). Never written back to the
  // company's bank master.
  const [selectedBankId, setSelectedBankId] = useState<number | null>(null);
  const [multiMode, setMultiMode] = useState(false);
  const [allocations, setAllocations] = useState<Record<number, string>>({});

  const initialPaymentDate = (() => {
    const raw = data?.payment_date || data?.date;
    return raw ? String(raw).slice(0, 10) : todayLocalDate();
  })();

  const initialChequeDate = (() => {
    const raw = data?.cheque_date || data?.chequeDate;
    return raw ? String(raw).slice(0, 10) : "";
  })();

  const initialPdcCheque = (() => {
    if (data?.pdc_cheque !== undefined) return Boolean(data.pdc_cheque);
    if (data?.pdcCheque !== undefined) return Boolean(data.pdcCheque);
    return Boolean(initialChequeDate && initialPaymentDate && initialChequeDate > initialPaymentDate);
  })();

  // Form state
  const [formData, setFormData] = useState({
    paymentDate: initialPaymentDate,
    selectedDocument: null as number | null,
    amount: data?.amount ? String(data.amount) : "",
    paymentType: (data?.payment_type || data?.paymentType || "Cash") as
      | "Cash"
      | "Bank Transfer"
      | "Cheque"
      | "Online",
    remarks: data?.remarks || "",
    // Only used/sent when paymentType === "Cheque" (PDC audit Bug 4 fix —
    // this workflow never captured cheque metadata before).
    chequeNumber: data?.cheque_number || data?.chequeNumber || "",
    chequeDate: initialChequeDate,
    pdcCheque: initialPdcCheque,
  });

  useEffect(() => {
    if (!data) return;
    const txDate = data.payment_date
      ? String(data.payment_date).slice(0, 10)
      : (data.date ? String(data.date).slice(0, 10) : todayLocalDate());
    const chqDate = data.cheque_date
      ? String(data.cheque_date).slice(0, 10)
      : (data.chequeDate ? String(data.chequeDate).slice(0, 10) : "");
    const isPdc = data.pdc_cheque !== undefined
      ? Boolean(data.pdc_cheque)
      : (data.pdcCheque !== undefined
          ? Boolean(data.pdcCheque)
          : Boolean(chqDate && txDate && chqDate > txDate));

    setFormData((prev) => ({
      ...prev,
      paymentDate: txDate,
      chequeDate: chqDate,
      pdcCheque: isPdc,
      ...(data.amount ? { amount: String(data.amount) } : {}),
      ...(data.cheque_number ? { chequeNumber: String(data.cheque_number) } : {}),
      ...(data.chequeNumber ? { chequeNumber: String(data.chequeNumber) } : {}),
      ...(data.remarks ? { remarks: String(data.remarks) } : {}),
      ...(data.payment_type ? { paymentType: data.payment_type } : {}),
      ...(data.paymentType ? { paymentType: data.paymentType } : {}),
    }));
  }, [data]);

  // ════════════════════════════════════════════════════════════════════════════
  // FETCH INVOICES/BILLS
  // ════════════════════════════════════════════════════════════════════════════

  const fetchSeqRef = useRef(0);

  const fetchDocuments = async () => {
    if (!data?.id) return;
    const seq = ++fetchSeqRef.current;
    setLoading(true);
    setError(null);

    try {
      const response = isCustomer
        ? await getCustomerInvoices(
            data.id
          )
        : await getSupplierBills(data.id);

      if (seq !== fetchSeqRef.current) return;
      if (response.data.success) {
        setDocuments(response.data.data);
      } else {
        setError(
          "Failed to load invoices/bills"
        );
      }
    } catch (err: any) {
      if (seq !== fetchSeqRef.current) return;
      const errorMsg =
        err.response?.data?.detail ||
        err.message ||
        "Error loading documents";
      setError(errorMsg);
    } finally {
      if (seq === fetchSeqRef.current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    if (!data?.id) return;
    fetchDocuments();
    return () => {
      fetchSeqRef.current += 1;
    };
  }, [data?.id, isCustomer]);

  // Clear success message after 2 seconds
  useEffect(() => {
    if (success) {
      const timer = setTimeout(() => {
        setSuccess(false);
        if (onSuccess) {
          onSuccess();
        }
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [success, onSuccess]);

  useEffect(() => {
    getBanks()
      .then((res) => setBanks(getResponseList<any>(res)))
      .catch(() => setBanks([]));
  }, []);

  // ════════════════════════════════════════════════════════════════════════════
  // COMPUTED
  // ════════════════════════════════════════════════════════════════════════════

  const selectedDocument = documents.find(
    (doc: any) =>
      doc.id === formData.selectedDocument
  );
  const isBankPaymentType = ["Bank Transfer", "Cheque", "Online"].includes(
    formData.paymentType,
  );
  const eligibleBanks = eligibleSettlementBanks(banks);
  // The bank actually used: the one picked for this entry if it is still
  // eligible, else the deterministic default. No eligible bank -> null, and
  // submission is blocked (never silently recorded as cash).
  const resolvedBankId: number | null = isBankPaymentType
    ? (selectedBankId != null &&
        eligibleBanks.some((bank) => settlementBankId(bank) === selectedBankId)
        ? selectedBankId
        : settlementBankId(defaultSettlementBank(banks)))
    : null;

  // The party's due as its ledger stands after a save made here. The parent's copy (data.balance) is read again only
  // when the success message closes, so TOTAL DUE kept the amount from before the receipt until then.
  const [savedDue, setSavedDue] = useState<{ partyId: unknown; due: number } | null>(null);
  const refreshDue = async () => {
    const partyId = data?.id;
    if (!partyId) return;
    try {
      const res: any = isCustomer ? await getCustomerById(partyId) : await getSupplierById(partyId);
      const raw = res?.data?.data?.current_ledger_balance;
      if (raw == null) return;
      // Same rule as the settlement drawer: a customer owes Dr - Cr, a supplier is owed Cr - Dr.
      setSavedDue({ partyId, due: Math.max(0, isCustomer ? Number(raw) : -Number(raw)) });
    } catch {
      /* the parent's copy stays */
    }
  };
  const partyTotalDue = savedDue && savedDue.partyId === data?.id ? savedDue.due : Number(data?.balance || 0);

  const remainingBalance =
    selectedDocument
      ? selectedDocument.remaining_balance
      : partyTotalDue;

  const selectedAllocList = documents.filter((doc: any) => doc.id in allocations);
  const multiTotalDue = selectedAllocList.reduce(
    (sum: number, doc: any) => sum + Number(doc.remaining_balance || 0),
    0,
  );
  const multiTotalAmount = selectedAllocList.reduce(
    (sum: number, doc: any) => sum + (parseFloat(allocations[doc.id] || "0") || 0),
    0,
  );

  const openDocumentsTotal = documents.reduce(
    (sum: number, doc: any) => sum + Number(doc.remaining_balance || 0),
    0,
  );
  // TOTAL DUE is the net ledger balance; advances, notes or opening balance can
  // make it differ from what is still open bill by bill.
  const showOpenDocumentsTotal =
    !loading &&
    documents.length > 0 &&
    Math.abs(openDocumentsTotal - partyTotalDue) >= 10 ** -currencyDecimals() / 2;

  const documentLabel = isCustomer
    ? "INVOICE"
    : "BILL";

  const documentNoKey = isCustomer
    ? "invoice_no"
    : "purchase_no";

  const multiValidationError: string | null = (() => {
    if (!multiMode) return null;
    if (selectedAllocList.length === 0) {
      return `Select at least one ${documentLabel.toLowerCase()}`;
    }
    for (const doc of selectedAllocList as any[]) {
      const val = parseFloat(allocations[doc.id] || "0");
      if (!(val > 0)) {
        return `Enter a valid amount for ${doc[documentNoKey]}`;
      }
      if (val > Number(doc.remaining_balance || 0)) {
        return `Amount for ${doc[documentNoKey]} exceeds due of ${currencySign()}${Number(doc.remaining_balance || 0).toFixed(currencyDecimals())}`;
      }
    }
    if (formData.paymentType === "Cheque" && selectedAllocList.length > 1) {
      return `Single cheque cannot be split across multiple ${isCustomer ? "invoices" : "bills"}; use Cash, Bank Transfer, or Online`;
    }
    return null;
  })();

  const toggleMultiMode = () => {
    setError(null);
    if (!multiMode) {
      if (selectedDocument) {
        const initAmt =
          formData.amount && parseFloat(formData.amount) > 0
            ? formData.amount
            : String(selectedDocument.remaining_balance);
        setAllocations({ [selectedDocument.id]: initAmt });
      } else {
        setAllocations({});
      }
      setMultiMode(true);
    } else {
      setMultiMode(false);
      setAllocations({});
      setFormData((prev) => ({
        ...prev,
        selectedDocument: null,
        amount: "",
      }));
    }
  };

  const toggleDocAllocation = (doc: any) => {
    setError(null);
    setAllocations((prev) => {
      if (doc.id in prev) {
        const next = { ...prev };
        delete next[doc.id];
        return next;
      }
      return { ...prev, [doc.id]: String(doc.remaining_balance) };
    });
  };

  const updateDocAllocation = (docId: number, value: string) => {
    if (value.startsWith("-")) return;
    setError(null);
    setAllocations((prev) => ({ ...prev, [docId]: value }));
  };

  // ════════════════════════════════════════════════════════════════════════════
  // HANDLERS
  // ════════════════════════════════════════════════════════════════════════════

  const handleInputChange = (
    e: React.ChangeEvent<
      HTMLInputElement |
      HTMLSelectElement |
      HTMLTextAreaElement
    >
  ) => {
    const { name, value } = e.target;

    if (name === "paymentDate") {
      const newPaymentDate = value;
      const chqDate = formData.chequeDate;
      const isAutoPdc = Boolean(chqDate && newPaymentDate && chqDate > newPaymentDate);
      setFormData((prev) => ({
        ...prev,
        paymentDate: newPaymentDate,
        pdcCheque: prev.paymentType === "Cheque" ? isAutoPdc : false,
      }));
      return;
    }

    if (name === "chequeDate") {
      const txDate = formData.paymentDate || todayLocalDate();
      const isAutoPdc = Boolean(value && txDate && value > txDate);
      setFormData((prev) => ({
        ...prev,
        chequeDate: value,
        pdcCheque: isAutoPdc,
      }));
      return;
    }

    if (name === "pdcCheque") {
      // Contradictory manual toggling prevented
      return;
    }

    if (name === "bankId") {
      setSelectedBankId(value ? Number(value) : null);
      setError(null);
      return;
    }

    if (name === "paymentType") {
      const isCheque = value === "Cheque";
      const txDate = formData.paymentDate || todayLocalDate();
      const isAutoPdc = Boolean(isCheque && formData.chequeDate && txDate && formData.chequeDate > txDate);
      if (value === "Cash") {
        // Leaving a bank-channel mode drops the per-entry bank choice, so
        // coming back starts from the eligible default again.
        setSelectedBankId(null);
      }
      setFormData((prev) => ({
        ...prev,
        paymentType: value as any,
        pdcCheque: isAutoPdc,
      }));
      return;
    }

    if (name === "selectedDocument") {
      setFormData((prev) => ({
        ...prev,
        selectedDocument: value
          ? parseInt(value)
          : null,
      }));
      setError(null);
    } else if (name === "amount") {
      if (value.startsWith("-")) return;
      setFormData((prev) => ({
        ...prev,
        amount: value,
      }));
      setError(null);
    } else {
      setFormData((prev) => ({
        ...prev,
        [name]: value,
      }));
    }
  };

  const validateForm = (): boolean => {
    if (!data?.id) {
      setError(
        `No ${
          isCustomer
            ? "customer"
            : "supplier"
        } selected`
      );
      return false;
    }

    if (multiMode) {
      if (multiValidationError) {
        setError(multiValidationError);
        return false;
      }
    } else {
      if (
        !formData.amount ||
        parseFloat(formData.amount) <= 0
      ) {
        setError(
          "Please enter a valid amount"
        );
        return false;
      }

      const amount = parseFloat(
        formData.amount
      );
      if (
        amount > remainingBalance
      ) {
        setError(
          `Amount cannot exceed remaining balance of ${currencySign()}${remainingBalance.toFixed(currencyDecimals())}`
        );
        return false;
      }
    }

    if (isBankPaymentType && resolvedBankId == null) {
      setError(
        eligibleBanks.length === 0
          ? `No bank is enabled for payments. Add a bank (or enable "List in Payment Mode" on its ledger) before recording ${formData.paymentType}.`
          : `Please select the bank for ${formData.paymentType}.`
      );
      return false;
    }

    if (
      formData.paymentType === "Cheque" &&
      !formData.chequeNumber.trim()
    ) {
      setError("Please enter the cheque number");
      return false;
    }

    return true;
  };

  // Synchronous double-click guard: `submitting` state updates asynchronously, so two clicks in the same
  // tick would both pass and post the receipt/payment twice. Released in the finally below.
  const submitInFlight = useRef(false);

  // Submission key: one per logical submission. Reused while the payload is unchanged, so a retry after a
  // timeout / uncertain network failure returns the already-saved document; a changed payload or a
  // successful save starts a new key.
  const attempt = useRef<{ sig: string; key: string }>({ sig: "", key: "" });
  const keyFor = (payload: object): string => {
    const sig = JSON.stringify(payload);
    if (attempt.current.sig !== sig) {
      attempt.current = {
        sig,
        key:
          typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`,
      };
    }
    return attempt.current.key;
  };

  const handleSubmit = async () => {
    if (submitInFlight.current) return;
    if (!validateForm()) return;

    submitInFlight.current = true;
    setSubmitting(true);
    setError(null);

    try {
      const isCheque = formData.paymentType === "Cheque";

      if (multiMode) {
        const createdNos: string[] = [];
        for (let idx = 0; idx < selectedAllocList.length; idx++) {
          const doc: any = selectedAllocList[idx];
          const docAmt = parseFloat(allocations[doc.id]);
          try {
            if (isCustomer) {
              const payload: ReceiptCreate = {
                customer_id: data.id,
                invoice_id: doc.id,
                bank_id: resolvedBankId,
                amount: docAmt,
                payment_type: formData.paymentType,
                remarks: formData.remarks || undefined,
                payment_date: formData.paymentDate || undefined,
                cheque_number: isCheque ? formData.chequeNumber.trim() : undefined,
                cheque_date: isCheque ? formData.chequeDate || undefined : undefined,
                pdc_cheque: isCheque ? formData.pdcCheque : false,
              };
              const res = await createReceipt({ ...payload, idempotency_key: keyFor({ ...payload, seq: idx }) });
              if (!res.data.success) {
                throw new Error(res.data.detail || "Failed to create receipt");
              }
              if (res.data.data?.receipt_no) createdNos.push(String(res.data.data.receipt_no));
            } else {
              const payload: PaymentCreate = {
                supplier_id: data.id,
                bill_id: doc.id,
                bank_id: resolvedBankId,
                amount: docAmt,
                payment_type: formData.paymentType,
                remarks: formData.remarks || undefined,
                payment_date: formData.paymentDate || undefined,
                cheque_number: isCheque ? formData.chequeNumber.trim() : undefined,
                cheque_date: isCheque ? formData.chequeDate || undefined : undefined,
                pdc_cheque: isCheque ? formData.pdcCheque : false,
              };
              const res = await createPayment({ ...payload, idempotency_key: keyFor({ ...payload, seq: idx }) });
              if (!res.data.success) {
                throw new Error(res.data.detail || "Failed to create payment");
              }
              if (res.data.data?.payment_no) createdNos.push(String(res.data.data.payment_no));
            }
          } catch (itemErr: any) {
            const detail = itemErr?.response?.data?.detail || itemErr?.message || "Failed";
            const prefix = createdNos.length > 0 ? `Created ${createdNos.join(", ")}; failed on ${doc[documentNoKey]}: ` : `${doc[documentNoKey]}: `;
            setError(prefix + detail);
            if (createdNos.length > 0) {
              fetchDocuments();
              void refreshDue();
              onSuccess?.();
            }
            return;
          }
        }
        attempt.current = { sig: "", key: "" };
        setSavedDocNo(createdNos.join(", "));
        setSuccess(true);
        setSelectedBankId(null);
        setAllocations({});
        setMultiMode(false);
        setFormData({
          paymentDate: todayLocalDate(),
          selectedDocument: null,
          amount: "",
          paymentType: "Cash",
          remarks: "",
          chequeNumber: "",
          chequeDate: "",
          pdcCheque: false,
        });
        fetchDocuments();
        void refreshDue();
        return;
      }

      const amount = parseFloat(
        formData.amount
      );

      if (isCustomer) {
        const payload: ReceiptCreate = {
          customer_id: data.id,
          invoice_id:
            formData.selectedDocument ||
            undefined,
          bank_id: resolvedBankId,
          amount,
          payment_type:
            formData.paymentType,
          remarks:
            formData.remarks || undefined,
          payment_date: formData.paymentDate || undefined,
          cheque_number: isCheque ? formData.chequeNumber.trim() : undefined,
          cheque_date: isCheque ? formData.chequeDate || undefined : undefined,
          pdc_cheque: isCheque ? formData.pdcCheque : false,
        };

        const response =
          await createReceipt({ ...payload, idempotency_key: keyFor(payload) });

        if (response.data.success) {
          attempt.current = { sig: "", key: "" };
          setSavedDocNo(String(response.data.data?.receipt_no || ""));
          setSuccess(true);
          // Reset form
          setSelectedBankId(null);
          setFormData({
            paymentDate: todayLocalDate(),
            selectedDocument: null,
            amount: "",
            paymentType: "Cash",
            remarks: "",
            chequeNumber: "",
            chequeDate: "",
            pdcCheque: false,
          });
          fetchDocuments();
          void refreshDue();
        } else {
          setError(
            response.data.detail ||
            "Failed to create receipt"
          );
        }
      } else {
        const payload: PaymentCreate = {
          supplier_id: data.id,
          bill_id:
            formData.selectedDocument ||
            undefined,
          bank_id: resolvedBankId,
          amount,
          payment_type:
            formData.paymentType,
          remarks:
            formData.remarks || undefined,
          payment_date: formData.paymentDate || undefined,
          cheque_number: isCheque ? formData.chequeNumber.trim() : undefined,
          cheque_date: isCheque ? formData.chequeDate || undefined : undefined,
          pdc_cheque: isCheque ? formData.pdcCheque : false,
        };

        const response =
          await createPayment({ ...payload, idempotency_key: keyFor(payload) });

        if (response.data.success) {
          attempt.current = { sig: "", key: "" };
          setSavedDocNo(String(response.data.data?.payment_no || ""));
          setSuccess(true);
          // Reset form
          setSelectedBankId(null);
          setFormData({
            paymentDate: todayLocalDate(),
            selectedDocument: null,
            amount: "",
            paymentType: "Cash",
            remarks: "",
            chequeNumber: "",
            chequeDate: "",
            pdcCheque: false,
          });
          fetchDocuments();
          void refreshDue();
        } else {
          setError(
            response.data.detail ||
            "Failed to create payment"
          );
        }
      }
    } catch (err: any) {
      const errorMsg =
        err.response?.data?.detail ||
        err.message ||
        "Error submitting form";
      setError(errorMsg);
    } finally {
      submitInFlight.current = false;
      setSubmitting(false);
    }
  };

  // ════════════════════════════════════════════════════════════════════════════
  // RENDER
  // ════════════════════════════════════════════════════════════════════════════

  return (
    <div className="p-4 space-y-4">
      {/* TITLE */}
      <h2 className="text-center font-semibold text-lg">
        Ledger Fund |{" "}
        {isCustomer
          ? "Customer | Receipt"
          : "Supplier | Payment"}
      </h2>

      <div className="border-t border-gray-300 pt-4 grid grid-cols-2 gap-4">
        {/* NAME */}
        <div>
          <label className="text-xs font-medium">
            {isCustomer
              ? "CUSTOMER NAME"
              : "SUPPLIER NAME"}
          </label>
          <input
            value={data?.name || ""}
            disabled
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm bg-gray-100"
          />
        </div>

        {/* TOTAL DUE */}
        <div>
          <label className="text-xs font-medium">
            TOTAL DUE
          </label>
          <input
            value={`${currencyMark()} ${partyTotalDue.toFixed(currencyDecimals())}`}
            disabled
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm bg-gray-100"
          />
          {showOpenDocumentsTotal && (
            <p className="mt-1 text-xs text-amber-700">
              Open {isCustomer ? "invoices" : "bills"}: {currencyMark()} {openDocumentsTotal.toFixed(currencyDecimals())}.
              Total due is the net ledger balance.
            </p>
          )}
        </div>

        {/* INVOICE/BILL SELECT */}
        <div className={multiMode ? "col-span-2" : ""}>
          <div className="flex items-center justify-between gap-2 mb-1">
            <label className="text-xs font-medium">
              {multiMode ? `SELECT ${documentLabel}S` : `SELECT ${documentLabel} NO`}
            </label>
            {documents.length > 1 && (
              <button
                type="button"
                onClick={toggleMultiMode}
                className="text-xs font-medium text-[#0146AD] hover:underline"
              >
                {multiMode
                  ? `Single ${documentLabel.toLowerCase()}`
                  : `+ Multiple ${documentLabel.toLowerCase()}s`}
              </button>
            )}
          </div>
          {loading ? (
            <div className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm text-gray-500 bg-gray-50">
              Loading...
            </div>
          ) : documents.length === 0 ? (
            <div className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm text-gray-500 bg-gray-50">
              No pending{" "}
              {isCustomer
                ? "invoices"
                : "bills"}
            </div>
          ) : multiMode ? (
            <div className="max-h-52 overflow-y-auto border border-gray-300 rounded-md bg-white">
              <table className="w-full border-collapse text-xs">
                <thead className="sticky top-0 bg-slate-100 text-slate-600">
                  <tr>
                    <th className="w-8 border-b border-gray-200 px-2 py-1.5 text-center">
                      <input
                        type="checkbox"
                        aria-label={`Select all ${documentLabel.toLowerCase()}s`}
                        checked={documents.length > 0 && selectedAllocList.length === documents.length}
                        onChange={(e) => {
                          setError(null);
                          if (e.target.checked) {
                            const all: Record<number, string> = {};
                            documents.forEach((d: any) => {
                              all[d.id] = allocations[d.id] || String(d.remaining_balance);
                            });
                            setAllocations(all);
                          } else {
                            setAllocations({});
                          }
                        }}
                      />
                    </th>
                    <th className="border-b border-gray-200 px-2 py-1.5 text-left">{documentLabel} NO</th>
                    <th className="border-b border-gray-200 px-2 py-1.5 text-right">DUE</th>
                    <th className="w-28 border-b border-gray-200 px-2 py-1.5 text-right">PAY AMOUNT</th>
                  </tr>
                </thead>
                <tbody>
                  {documents.map((doc: any) => {
                    const checked = doc.id in allocations;
                    const rawVal = allocations[doc.id] ?? "";
                    const numVal = parseFloat(rawVal || "0");
                    const rowInvalid = checked && (!(numVal > 0) || numVal > Number(doc.remaining_balance || 0));
                    return (
                      <tr key={doc.id} className={checked ? "bg-blue-50/40" : ""}>
                        <td className="border-b border-gray-100 px-2 py-1.5 text-center">
                          <input
                            type="checkbox"
                            aria-label={doc[documentNoKey]}
                            checked={checked}
                            onChange={() => toggleDocAllocation(doc)}
                          />
                        </td>
                        <td className="border-b border-gray-100 px-2 py-1.5 font-medium text-[#102c57]">
                          {doc[documentNoKey]}
                        </td>
                        <td className="border-b border-gray-100 px-2 py-1.5 text-right text-slate-600">
                          {currencyMark()} {Number(doc.remaining_balance || 0).toFixed(currencyDecimals())}
                        </td>
                        <td className="border-b border-gray-100 px-2 py-1 text-right">
                          {checked ? (
                            <input
                              type="number"
                              min="0"
                              max={doc.remaining_balance}
                              step="any"
                              aria-label={`Amount for ${doc[documentNoKey]}`}
                              value={rawVal}
                              onChange={(e) => updateDocAllocation(doc.id, e.target.value)}
                              className={`w-24 rounded border px-2 py-1 text-right text-xs ${
                                rowInvalid ? "border-red-400 bg-red-50" : "border-gray-300"
                              }`}
                            />
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <Select
              name="selectedDocument"
              value={
                formData.selectedDocument ||
                ""
              }
              onChange={handleInputChange}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
            >
              <option value="">
                Select {documentLabel}
              </option>
              {documents.map((doc: any) => (
                <option
                  key={doc.id}
                  value={doc.id}
                >
                  {doc[documentNoKey]} - {currencyMark()}
                  {doc.remaining_balance.toFixed(currencyDecimals())}
                </option>
              ))}
            </Select>
          )}
        </div>

        {/* INVOICE/BILL DUE */}
        <div>
          <label className="text-xs font-medium">
            {multiMode ? `SELECTED ${documentLabel}S DUE` : `${documentLabel} DUE`}
          </label>
          <input
            value={
              multiMode
                ? `${currencyMark()} ${multiTotalDue.toFixed(currencyDecimals())}`
                : selectedDocument
                  ? `${currencyMark()} ${selectedDocument.remaining_balance.toFixed(currencyDecimals())}`
                  : `${currencyMark()} ${(0).toFixed(currencyDecimals())}`
            }
            disabled
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm bg-gray-100"
          />
        </div>

        {/* TRANSACTION DATE */}
        <div>
          <label className="text-xs font-medium">
            {isCustomer ? "RECEIPT DATE" : "PAYMENT DATE"}
          </label>
          <input
            type="date"
            name="paymentDate"
            value={formData.paymentDate}
            onChange={handleInputChange}
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
          />
        </div>

        {/* AMOUNT */}
        <div>
          <label className="text-xs font-medium">
            {multiMode ? "TOTAL PAYING" : "AMOUNT"}
          </label>
          {multiMode ? (
            <>
              <input
                value={`${currencyMark()} ${multiTotalAmount.toFixed(currencyDecimals())}`}
                disabled
                className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm bg-gray-100 font-semibold"
              />
              {multiValidationError && (
                <p className="mt-1 text-xs text-red-600">{multiValidationError}</p>
              )}
            </>
          ) : (
            <>
              <input
                type="number"
                name="amount"
                placeholder={(0).toFixed(currencyDecimals())}
                min="0"
                value={formData.amount}
                onChange={handleInputChange}
                max={remainingBalance}
                className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
              />
              {parseFloat(formData.amount) > remainingBalance && (
                <p className="mt-1 text-xs text-red-600">
                  Exceeds due of {currencyMark()} {remainingBalance.toFixed(currencyDecimals())}
                </p>
              )}
            </>
          )}
        </div>

        {/* PAYMENT TYPE */}
        <div>
          <label className="text-xs font-medium">
            PAYMENT TYPE
          </label>
          <Select
            name="paymentType"
            value={formData.paymentType}
            onChange={handleInputChange}
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
          >
            {PAYMENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </Select>
        </div>

        {/* BANK — Bank Transfer / Cheque / Online settle to this bank */}
        {isBankPaymentType && (
          <div>
            <label className="text-xs font-medium" htmlFor="receiptFormBank">
              BANK
            </label>
            {eligibleBanks.length === 0 ? (
              <div className="w-full border border-red-200 rounded-md px-3 py-2 text-sm text-red-600 bg-red-50">
                No bank enabled for payments
              </div>
            ) : (
              <Select
                id="receiptFormBank"
                name="bankId"
                value={resolvedBankId ?? ""}
                onChange={handleInputChange}
                className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
              >
                {resolvedBankId == null && <option value="">Select bank</option>}
                {eligibleBanks.map((bank) => (
                  <option key={settlementBankId(bank)} value={settlementBankId(bank) ?? ""}>
                    {bank.name || "Unnamed Bank"}
                    {bank.is_primary ? " (Primary)" : ""}
                  </option>
                ))}
              </Select>
            )}
          </div>
        )}

        {/* CHEQUE DETAILS — only when payment type is Cheque */}
        {formData.paymentType === "Cheque" && (
          <>
            <div>
              <label className="text-xs font-medium">
                CHEQUE NUMBER
              </label>
              <input
                type="text"
                name="chequeNumber"
                placeholder="Cheque number"
                value={formData.chequeNumber}
                onChange={handleInputChange}
                className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-medium">
                CHEQUE DATE
              </label>
              <input
                type="date"
                name="chequeDate"
                value={formData.chequeDate}
                onChange={handleInputChange}
                className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
              />
            </div>

            <div className="flex items-center gap-2 pt-5">
              <input
                type="checkbox"
                id="pdcCheque"
                name="pdcCheque"
                checked={formData.pdcCheque}
                onChange={handleInputChange}
                disabled={true}
                className="h-4 w-4 disabled:cursor-not-allowed"
              />
              <label htmlFor="pdcCheque" className="text-xs font-medium text-gray-700">
                POST-DATED CHEQUE (PDC)
              </label>
              {formData.pdcCheque && (
                <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700 ring-1 ring-blue-200">
                  Auto-PDC
                </span>
              )}
            </div>
          </>
        )}
      </div>

      {/* REMARKS */}
      <div>
        <label className="text-xs font-medium">
          REMARKS
        </label>
        <textarea
          name="remarks"
          placeholder="Enter Remarks"
          value={formData.remarks}
          onChange={handleInputChange}
          className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
        />
      </div>

      {/* ERROR */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded p-3">
          <p className="text-sm text-red-700">
            ⚠ {error}
          </p>
        </div>
      )}

      {/* SUCCESS */}
      {success && (
        <div className="bg-green-50 border border-green-200 rounded p-3">
          <p className="text-sm text-green-700">
            ✓{" "}
            {isCustomer
              ? "Receipt"
              : "Payment"}
            {savedDocNo ? ` ${savedDocNo}` : ""}{" "}
            created successfully!
          </p>
        </div>
      )}

      {/* SUBMIT */}
      {(() => {
        const parsedAmount = parseFloat(formData.amount);
        const submitDisabled =
          submitting ||
          loading ||
          !data?.id ||
          (multiMode
            ? multiValidationError !== null
            : !(parsedAmount > 0) || parsedAmount > remainingBalance);
        return (
          <div className="flex justify-center">
            <button
              onClick={handleSubmit}
              disabled={submitDisabled}
              className={`px-6 py-2 rounded text-sm font-semibold transition-all ${
                submitDisabled
                  ? "bg-gray-400 text-gray-600 cursor-not-allowed"
                  : "bg-[#0146AD] text-white hover:bg-[#0133a0]"
              }`}
            >
              {submitting
                ? "SUBMITTING..."
                : "SUBMIT"}
            </button>
          </div>
        );
      })()}
    </div>
  );
}
