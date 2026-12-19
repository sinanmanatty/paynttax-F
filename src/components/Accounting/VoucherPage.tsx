import { useRetryKey } from "../../utils/retryKey";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Building2,
  ChevronDown,
  ImageIcon,
  Paperclip,
  PlusCircle,
  Printer,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { useLocation, useNavigate } from "react-router-dom";

import Layout from "../layout/Layout";
import Breadcrumb from "../common/Breadcrumb";
import type { PageType } from "../../types/pageTypes";
import ModuleTabs from "../common/ModuleTabs";
import RightDrawer from "../common/RightDrawer";
import DeleteConfirmPopup from "../common/DeleteConfirmPopup";
import ActionFooter from "../Billing/ActionFooter";
import { todayLocalDate } from "../../utils/localDate";
import { useUnsavedNavigationWarning } from "../../hooks/useUnsavedNavigationWarning";
import LedgerForm from "../creation/LedgerForm";
import MoreVoucherInfoDrawer, { type MoreVoucherInfo } from "./MoreVoucherInfoDrawer";
import {
  getSharedMoreInfo,
  updateSharedMoreInfo,
} from "../Billing/sharedMoreInfo";
import {
  VoucherSectionField,
  voucherInputClass,
} from "./VoucherLayout";
import {
  ExchangeRateAction,
  LedgerSelect,
  PaymentModeSelect,
  VoucherNarrationModal,
} from "./VoucherControls";
import { createLedger, getAllLedgers, getPaymentModeLedgers } from "../../services/creations/ledgerService";
import * as employeeService from "../../services/creations/employeeService";
import { getBanks } from "../../services/creations/bankService";
import { createAccountingVoucher, getNextAccountingVoucherNo } from "../../services/accounting/voucherService";
import type { Ledger } from "../../types/creationTable";
import { getResponseList, getResponseObject } from "../../utils/apiResponse";
import { useAuthStore } from "../../store/authStore";
import { isPathAllowedForCategory } from "../../config/laundryNavigation";
import { usePrintModal } from "../../context/PrintModalContext";
import { NOTE_PRINT_TYPE } from "../../utils/noteReprint";
import { createBasePrintSnapshot, getTenantCurrency } from "../../utils/printCompanyProfile";
import Select from "../common/Select";
import { backdropDismiss } from "../../utils/backdropDismiss";
import {
  eligibleSettlementBanks,
  isBankChoiceMode,
  resolveVoucherSettlement,
  type SettlementLedger,
} from "./voucherSettlement";
import { currencyCode, formatMoney } from "../../utils/currency";
import { roundNearest } from "../../utils/money";

// ─── Types ────────────────────────────────────────────────────────────────────

type VoucherRow = {
  id: number;
  type: "Debit" | "Credit";
  ledgerId: number | null;
  ledgerName: string;
  debitAmount: number;
  creditAmount: number;
  narration: string;
};

type BankOption = {
  id?: number;
  bank_id?: number;
  name?: string;
  account_number?: string;
  account_name?: string;
  branch_name?: string;
  is_primary?: boolean;
  payment_eligible?: boolean;
};

type LedgerFormData = {
  ledger_name: string;
  ledger_code?: string;
  ledger_local_name?: string;
  account_group?: string;
  maintain_billwise?: boolean;
  sub_ledger?: boolean;
  opening_type?: "Debit" | "Credit";
  opening_balance?: number;
  status?: "Active" | "Suspended";
};

type VoucherPrefillState = {
  source?: string;
  narration?: string;
  addBlankCreditRow?: boolean;
  selectedLedger?: {
    id?: number | string | null;
    ledgerId?: number | string | null;
    customerId?: number | string | null;
    supplierId?: number | string | null;
    ledgerName?: string;
    name?: string;
    amount?: number | string | null;
  };
} | null;
// Row id of the settlement row VoucherPage generates for a Ledger Fund prefill.
const GENERATED_SETTLEMENT_ROW_ID = 2;

// ─── Config passed in by the thin wrapper pages ───────────────────────────────

export type VoucherPageConfig = {
  /** "payment" | "receipt" | "journal" | "debit_note" | "credit_note" */
  voucherType: "payment" | "receipt" | "journal" | "debit_note" | "credit_note" | "contra";
  /** Breadcrumb type -- must be a valid PageType for the Breadcrumb component */
  breadcrumbType: PageType;
  /** Page header title */
  title: string;
  /** Page header subtitle */
  subtitle: string;
  /** Initial series shown in MoreVoucherInfo */
  defaultSeries: string;
  /** Series choices shown in MoreVoucherInfoDrawer */
  seriesOptions: string[];
  /** Whether the first row starts as Debit or Credit */
  initialRowType: "Debit" | "Credit";
  /** grandTotal is debitTotal (Payment) or creditTotal (Receipt) */
  grandTotalSource: "debit" | "credit";
  /** If set, renders a ModuleTabs bar below the breadcrumb (e.g. "billing" | "inventory" | "accounting") */
  moduleTabs?: "billing" | "inventory" | "creation" | "accounting";
  /** If provided, called on mount to fetch the real next voucher number from the backend */
  nextVoucherNoFn?: () => Promise<string>;
  /**
   * 2026-08-24: debit_note / credit_note only — optional lookup letting the
   * user link this note to an already-posted Sales/Purchase Return
   * (source_type/source_id, see repository/billing/creditNoteRepository.py
   * ::_validate_credit_note_source). Leaving the selector on "Standalone"
   * omits both fields and the note posts its own voucher instead (see
   * AskUserQuestion answer "Both" in project memory
   * project_credit_debit_note_ledger_posting.md).
   */
  returnLinking?: {
    sourceType: "sales_return" | "purchase_return";
    /** Fetches the full Return list (any status) — VoucherPage filters to
     * status === "posted" itself, since only a posted Return can be linked. */
    fetchReturns: () => Promise<any>;
  };
  /**
   * Optional override for saving — receives the note-shaped payload.
   * When provided, VoucherPage calls this instead of createAccountingVoucher.
   * Use for debit_note and credit_note which have different API shapes.
   */
  /**
   * Contra only: supplies the selectable ledgers (Cash/Bank only) instead of
   * the full ledger master.
   */
  ledgersFn?: () => Promise<any>;
  /** Contra only: account group forced onto ledgers created from this page. */
  newLedgerGroup?: string;
  /** Contra only: extra row-level validation; return an error message or null. */
  validateRows?: (
    rows: { type: "Debit" | "Credit"; ledgerId: number | null; debitAmount: number; creditAmount: number }[],
  ) => string | null;
  /** Shows a Remove Row action next to rows (Contra). */
  allowRemoveRow?: boolean;
  /** Called after a successful save (e.g. refresh a history list). */
  onSaved?: () => void;
  /** Rendered below the voucher card (e.g. voucher history). */
  afterForm?: React.ReactNode;
  /** Optional button/action rendered in the top-right header action bar. */
  headerAction?: React.ReactNode;
  /** Optional report route for the Report shortcut button. */
  reportRoute?: string;
  saveFn?: (payload: {
    idempotency_key?: string;
    voucher_date?: string;
    currency?: string;
    exchange_rate: number;
    ref_inv_no?: string;
    narration?: string;
    payment_mode?: string;
    employee?: string;
    source_type?: "sales_return" | "purchase_return";
    source_id?: number;
    lines: {
      debit_credit: "Debit" | "Credit";
      ledger_id: number | null;
      ledger_name: string;
      narration?: string;
      debit_amount: number;
      credit_amount: number;
    }[];
  }) => Promise<any>;
};

// ─── Shared VoucherPage component ─────────────────────────────────────────────

export default function VoucherPage({ config }: { config: VoucherPageConfig }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { openPrintForm } = usePrintModal();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const currentUser = useAuthStore((s) => s.user);
  const currentUserId = useAuthStore((s) => s.userId);
  const businessCategory = useAuthStore((s) => s.businessCategory);
  const userRole = useAuthStore((s) => s.role);
  // A category can hide a report page (Laundry has no Payment Report): the Day Book lists every voucher.
  const reportTarget = config.reportRoute
    ? isPathAllowedForCategory(businessCategory, userRole, config.reportRoute) ? config.reportRoute : "/report/day-book"
    : undefined;
  // Contra shares this Journal layout but is restricted to Cash/Bank ledgers and
  // keeps the Journal fields. Payment Mode / attachments are UI-only for Contra
  // (not stored by the Contra API); cheque detail fields are not shown.
  const isContra = config.voucherType === "contra";

  // Backend is the sole authority on voucher numbers (VoucherNumberService).
  // "" here means "not generated yet" — shown as a placeholder until either
  // config.nextVoucherNoFn resolves a preview (debit/credit note) or a save
  // completes and the backend hands back the real, persisted number.
  const [voucherNo, setVoucherNo] = useState("");
  // Decoupled from `voucherNo` (which resetForm() blanks right back to
  // the "Auto-generated" placeholder for the NEXT voucher) so the just-
  // saved number stays visible in a success banner instead of being
  // thrown away in the same tick it was captured. Same pattern as
  // billingPage.tsx's savedInvoiceNo/successOpen.
  const [successOpen, setSuccessOpen] = useState(false);
  const [savedVoucherNo, setSavedVoucherNo] = useState("");
  // Read-only preview of the next number. Nothing is reserved; the backend
  // assigns the authoritative number on save and the success banner shows it.
  const loadVoucherNoPreview = () => {
    const fetchNo = config.nextVoucherNoFn
      ? config.nextVoucherNoFn()
      : getNextAccountingVoucherNo(config.voucherType).then((res) => res?.data?.data?.voucher_no ?? "");
    fetchNo.then((no) => setVoucherNo(String(no))).catch(() => setVoucherNo(""));
  };
  const [tenantCurrency, setTenantCurrency] = useState(currencyCode());
  useEffect(() => {
    let mounted = true;
    getTenantCurrency()
      .then((cur) => {
        if (mounted && cur) {
          setTenantCurrency(cur);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const CURRENCY_DISPLAY_NAMES: Record<string, string> = {
    INR: "Indian Rupee",
    AED: "UAE Dirham",
    SAR: "Saudi Riyal",
    USD: "US Dollar",
    GBP: "British Pound",
    QAR: "Qatari Riyal",
    OMR: "Omani Rial",
    KWD: "Kuwaiti Dinar",
    BHD: "Bahraini Dinar",
  };
  const currencyDisplay = CURRENCY_DISPLAY_NAMES[tenantCurrency] || tenantCurrency;
  const [ledgers, setLedgers] = useState<Ledger[]>([]);
  const [refNo, setRefNo] = useState("");
  const [narration, setNarration] = useState("");
  // 2026-08-24: config.returnLinking (debit_note/credit_note only) —
  // options loaded once on mount, selection reset on save (resetForm).
  const [availableReturns, setAvailableReturns] = useState<
    { id: number; label: string; returnNo: string; partyName: string; grandTotal: number }[]
  >([]);
  const [selectedReturnId, setSelectedReturnId] = useState<number | null>(null);
  const [paymentMode, setPaymentMode] = useState("CASH");
  // Seeded with the built-ins so the dropdown is never empty while the ledger list
  // (which adds "List in Payment Mode" ledgers) is still loading.
  const [paymentModeOptions, setPaymentModeOptions] = useState<string[]>(["CASH", "BANK", "CHEQUE"]);
  const [banks, setBanks] = useState<BankOption[]>([]);
  const [bankChooserOpen, setBankChooserOpen] = useState(false);
  // Bank picked for THIS voucher only (BANK / CHEQUE). null = the default
  // (primary eligible bank, or the only eligible one). Never written back to
  // the company's bank master -- VoucherPage does not change the primary bank.
  const [selectedBankId, setSelectedBankId] = useState<number | null>(null);
  // Id of the settlement row VoucherPage generated itself (Ledger Fund
  // prefill). Only that row follows payment-mode changes; once the user
  // changes its ledger or its Debit/Credit side it is theirs and is never
  // rewritten. Blank vouchers have no generated row (fully manual).
  const [autoSettlementRowId, setAutoSettlementRowId] = useState<number | null>(null);
  // Includes each Bank's own ledger (excluded from the manual ledger picker).
  const [settlementLedgers, setSettlementLedgers] = useState<Ledger[]>([]);
  const [ledgersLoaded, setLedgersLoaded] = useState(false);
  const prefillAppliedRef = useRef(false);
  const [chequeNumber, setChequeNumber] = useState("");
  const [chequeDate, setChequeDate] = useState(() => todayLocalDate());
  const [pdcCheque, setPdcCheque] = useState(false);

  const [activeNarrationRowId, setActiveNarrationRowId] = useState<number | null>(null);

  const [showMoreInfo, setShowMoreInfo] = useState(false);
  const [showLedgerDrawer, setShowLedgerDrawer] = useState(false);
  const [saving, setSaving] = useState(false);
  const [attachments, setAttachments] = useState<File[]>([]);
  const [showAttachments, setShowAttachments] = useState(false);
  const [ledgerFormData, setLedgerFormData] = useState<LedgerFormData | null>(null);
  const [employees, setEmployees] = useState<{ id: number; name: string }[]>([]);
  const prefillState = location.state as VoucherPrefillState;

  const [moreInfo, setMoreInfo] = useState<MoreVoucherInfo>({
    date: todayLocalDate(),
    series: config.defaultSeries,
    user: currentUserId != null ? String(currentUserId) : (currentUser ?? ""),
    employee: getSharedMoreInfo().employee_id || "",
    keepSameInfo: false,
  });

  const isAutoPdc = useMemo(() => {
    if (paymentMode !== "CHEQUE" || !chequeDate) return false;
    const vDate = moreInfo?.date || todayLocalDate();
    return chequeDate > vDate;
  }, [paymentMode, chequeDate, moreInfo?.date]);

  useEffect(() => {
    if (paymentMode !== "CHEQUE") return;
    setPdcCheque(isAutoPdc);
  }, [paymentMode, isAutoPdc]);

  const [rows, setRows] = useState<VoucherRow[]>([
    { id: 1, type: config.initialRowType, ledgerId: null, ledgerName: "", debitAmount: 0, creditAmount: 0, narration: "" },
  ]);

  const debitTotal = useMemo(
    () => rows.reduce((sum, row) => sum + Number(row.debitAmount || 0), 0),
    [rows],
  );
  const creditTotal = useMemo(
    () => rows.reduce((sum, row) => sum + Number(row.creditAmount || 0), 0),
    [rows],
  );
  const grandTotal = config.grandTotalSource === "debit" ? debitTotal : creditTotal;
  const eligibleBanks = useMemo(() => eligibleSettlementBanks(banks), [banks]);
  const visiblePaymentModeOptions = useMemo(() => {
    const selectedBank = banks.find((bank) => bank.name === paymentMode);
    const hideBankModes = banks.length > 0 && eligibleBanks.length === 0;
    const baseOptions = hideBankModes
      ? paymentModeOptions.filter((m) => m !== "BANK" && m !== "CHEQUE")
      : paymentModeOptions;
    return Array.from(
      new Set([
        ...baseOptions,
        ...(selectedBank?.name ? [selectedBank.name] : []),
      ]),
    );
  }, [banks, eligibleBanks.length, paymentMode, paymentModeOptions]);
  const resolverLedgers = useMemo(() => {
    const byId = new Map<number, SettlementLedger>();
    [...settlementLedgers, ...ledgers].forEach((ledger) => {
      // Merge (not replace): the Contra ledger list is a slimmer shape without bank_id, and
      // must not wipe the bank link the full ledger master already provided.
      if (ledger?.id != null) byId.set(ledger.id, { ...byId.get(ledger.id), ...(ledger as unknown as SettlementLedger) });
    });
    return Array.from(byId.values());
  }, [ledgers, settlementLedgers]);
  // What the selected payment mode settles to (ledger + honest bank_id).
  const settlement = useMemo(
    () =>
      resolveVoucherSettlement({
        mode: paymentMode,
        banks,
        ledgers: resolverLedgers,
        selectedBankId,
      }),
    [paymentMode, banks, resolverLedgers, selectedBankId],
  );

  const loadPaymentModeOptions = () =>
    getPaymentModeLedgers()
      .then((modes) =>
        setPaymentModeOptions(Array.from(new Set(["CASH", "BANK", "CHEQUE", ...modes]))),
      )
      .catch(() => setPaymentModeOptions(["CASH", "BANK", "CHEQUE"]));

  const loadBanks = () =>
    getBanks()
      .then((res) => setBanks(getResponseList<BankOption>(res)))
      .catch(() => setBanks([]));

  const getBankId = (bank: BankOption) => bank.id ?? bank.bank_id;

  // Use a bank for THIS voucher only -- no backend call, the company's
  // primary bank is left alone.
  const handleUseBankForVoucher = (bank: BankOption) => {
    const bankId = getBankId(bank);
    if (bankId == null) return;
    setSelectedBankId(bankId);
    setBankChooserOpen(false);
  };

  useEffect(() => {
    const handleSharedMoreInfoUpdate = () => {
      const shared = getSharedMoreInfo();
      setMoreInfo((prev) => ({ ...prev, employee: shared.employee_id || "" }));
    };

    window.addEventListener("paynttax:shared-more-info", handleSharedMoreInfoUpdate);
    window.addEventListener("storage", handleSharedMoreInfoUpdate);

    return () => {
      window.removeEventListener("paynttax:shared-more-info", handleSharedMoreInfoUpdate);
      window.removeEventListener("storage", handleSharedMoreInfoUpdate);
    };
  }, []);

  useEffect(() => {
    // Applied ONCE, after the ledger list has loaded -- re-applying it on a
    // later ledger-list change (e.g. a ledger created from the drawer) would
    // silently overwrite rows the user has already edited.
    if (prefillAppliedRef.current || !ledgersLoaded) return;
    const selectedLedger = prefillState?.selectedLedger;
    if (!selectedLedger) return;

    const ledgerName = selectedLedger.ledgerName || selectedLedger.name || "";
    if (!ledgerName.trim()) return;
    prefillAppliedRef.current = true;
    if (prefillState?.narration) setNarration(prefillState.narration);

    // Stable ledger id wins; name match is only a fallback for older callers.
    const requestedId = selectedLedger.ledgerId != null ? Number(selectedLedger.ledgerId) : null;
    const matchedLedger =
      (requestedId != null ? ledgers.find((ledger) => Number(ledger.id) === requestedId) : undefined) ??
      ledgers.find((ledger) => ledger.ledger_name?.trim().toLowerCase() === ledgerName.trim().toLowerCase());
    const ledgerId = matchedLedger?.id ?? requestedId;
    const amount = Number(selectedLedger.amount || 0);

    setRows((prev) => {
      const next = [...prev];
      const firstRow = next[0] || {
        id: 1,
        type: config.initialRowType,
        ledgerId: null,
        ledgerName: "",
        debitAmount: 0,
        creditAmount: 0,
        narration: "",
      };
      const prefilledRow = {
        ...firstRow,
        type: config.initialRowType,
        ledgerId: typeof ledgerId === "number" && Number.isFinite(ledgerId) ? ledgerId : null,
        ledgerName,
        debitAmount: config.initialRowType === "Debit" ? amount : 0,
        creditAmount: config.initialRowType === "Credit" ? amount : 0,
      };

      // Generated settlement row (Receipt: Dr, Payment: Cr). Its ledger is
      // filled -- and kept in step with the payment mode -- by the sync
      // effect below for as long as the user has not taken it over.
      if (config.voucherType === "receipt" || config.voucherType === "payment") {
        const isReceipt = config.voucherType === "receipt";
        return [
          prefilledRow,
          {
            id: GENERATED_SETTLEMENT_ROW_ID,
            type: isReceipt ? "Debit" : "Credit",
            ledgerId: null,
            ledgerName: "",
            debitAmount: isReceipt ? amount : 0,
            creditAmount: isReceipt ? 0 : amount,
            narration: "",
          },
        ];
      }

      next[0] = prefilledRow;
      // Petty Cash replenishment: leave the funding (Credit) ledger blank so the
      // user must choose Cash/Bank explicitly -- never auto-selected.
      if (prefillState?.addBlankCreditRow && next.length === 1) {
        next.push({
          id: Date.now(), type: "Credit", ledgerId: null, ledgerName: "",
          debitAmount: 0, creditAmount: 0, narration: "",
        });
      }
      return next;
    });
    if (config.voucherType === "receipt" || config.voucherType === "payment") {
      setAutoSettlementRowId(GENERATED_SETTLEMENT_ROW_ID);
    }
  }, [config.initialRowType, config.voucherType, ledgers, ledgersLoaded, prefillState]);

  // Keep ONLY the generated (untouched) settlement row on the ledger the
  // selected payment mode settles to. An unresolvable mode clears it so it
  // can never silently stay on CASH; save then reports why.
  useEffect(() => {
    if (autoSettlementRowId == null) return;
    const ledgerId = settlement.ledgerId;
    const ledgerName = ledgerId != null ? settlement.ledgerName : "";
    setRows((prev) =>
      prev.map((row) =>
        row.id === autoSettlementRowId && (row.ledgerId !== ledgerId || row.ledgerName !== ledgerName)
          ? { ...row, ledgerId, ledgerName }
          : row,
      ),
    );
  }, [autoSettlementRowId, settlement.ledgerId, settlement.ledgerName]);

  // Closing balances change with every saved voucher. A failed refresh keeps
  // the list already on screen.
  const refreshLedgers = () => {
    (config.ledgersFn ?? getAllLedgers)()
      .then((res) => setLedgers(getResponseList<Ledger>(res)))
      .catch(() => {});
    getAllLedgers(true)
      .then((res) => setSettlementLedgers(getResponseList<Ledger>(res)))
      .catch(() => {});
  };

  useEffect(() => {
    (config.ledgersFn ?? getAllLedgers)()
      .then((res) => setLedgers(getResponseList<Ledger>(res)))
      .catch(() => setLedgers([]))
      .finally(() => setLedgersLoaded(true));
    getAllLedgers(true)
      .then((res) => setSettlementLedgers(getResponseList<Ledger>(res)))
      .catch(() => setSettlementLedgers([]));
    loadPaymentModeOptions();
    loadBanks();
    const hasSelectionApi = Object.keys(employeeService).includes("getEmployeeSelection");
    const loadEmployeesList: () => Promise<any> = hasSelectionApi
      ? (employeeService as any).getEmployeeSelection
      : employeeService.getEmployees;
    loadEmployeesList()
      .then((res: any) => {
        const raw = res?.data?.data ?? res?.data ?? {};
        const data = Array.isArray(raw?.employees) ? raw.employees : Array.isArray(raw) ? raw : [];
        const mapped = data.map((e: any) => ({
          id: e.id,
          name: e.name ?? e.employee_name ?? `Employee #${e.id}`,
        }));
        setEmployees(mapped);
        const defaultEmpId = raw?.employee_id ?? (mapped.length === 1 ? mapped[0].id : null);
        if (defaultEmpId != null) {
          const matched = mapped.find((e: { id: number; name: string }) => Number(e.id) === Number(defaultEmpId));
          if (matched) {
            setMoreInfo((prev) => (prev.employee ? prev : { ...prev, employee: matched.name }));
            updateSharedMoreInfo("employee_id", String(matched.id));
            updateSharedMoreInfo("employee_name", matched.name);
          }
        }
      })
      .catch(() => setEmployees([]));
    loadVoucherNoPreview();
    if (config.returnLinking) {
      config.returnLinking
        .fetchReturns()
        .then((res) => {
          const rows = getResponseList<any>(res);
          const posted = rows.filter(
            (row) => String(row.status || "").toLowerCase() === "posted",
          );
          setAvailableReturns(
            posted.map((row) => ({
              id: row.id,
              returnNo: String(row.return_no || `#${row.id}`),
              partyName: String(row.customer_name || row.supplier_name || ""),
              grandTotal: Number(row.grand_total || 0),
              label: `${row.return_no || `#${row.id}`} — ${
                row.customer_name || row.supplier_name || ""
              } (${formatMoney(Number(row.grand_total || 0))})`,
            })),
          );
        })
        .catch(() => setAvailableReturns([]));
    }
  }, []);

  const handleMoreInfoChange = (next: MoreVoucherInfo) => {
    if (next.employee !== moreInfo.employee) {
      const employee = employees.find(
        (item) => item.name === next.employee || String(item.id) === String(next.employee),
      );
      updateSharedMoreInfo("employee_id", employee ? String(employee.id) : next.employee);
      updateSharedMoreInfo("employee_name", employee?.name || next.employee || "");
      if (employee?.id && Object.keys(employeeService).includes("saveEmployeeSelection")) {
        void Promise.resolve((employeeService as any).saveEmployeeSelection(Number(employee.id))).catch(() => {});
      }
    }
    setMoreInfo(next);
  };

  const updateMoreInfo = <K extends keyof MoreVoucherInfo>(key: K, value: MoreVoucherInfo[K]) => {
    setMoreInfo((prev) => ({ ...prev, [key]: value }));
  };

  const updateRow = <K extends keyof VoucherRow>(id: number, key: K, value: VoucherRow[K]) => {
    // The user changing the generated settlement row's ledger or side makes
    // it a manual row: payment-mode changes no longer touch it. (Amount and
    // narration edits keep it generated -- they don't choose the account.)
    if (id === autoSettlementRowId && (key === "ledgerId" || key === "ledgerName" || key === "type")) {
      setAutoSettlementRowId(null);
    }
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
        if (key === "debitAmount" || key === "creditAmount") {
          return { ...row, [key]: Math.max(Number(value) || 0, 0) };
        }
        return { ...row, [key]: value };
      }),
    );
  };

  const showVoucherWarning = (message: string) => {
    toast(message, {
      icon: "!",
      duration: 2500,
      style: { background: "#ff9800", color: "#ffffff", fontWeight: 700 },
    });
  };

  const isRowReady = (row: VoucherRow) => {
    const amount = row.type === "Debit" ? row.debitAmount : row.creditAmount;
    return row.ledgerName.trim().length > 0 && Number(amount || 0) > 0;
  };

  const addRow = () => {
    const lastRow = rows[rows.length - 1];
    if (lastRow && !isRowReady(lastRow)) {
      showVoucherWarning("Please Choose Ledger & Enter Amount");
      return;
    }
    // Alternate: new row is the opposite of the last row so the entry can be balanced naturally
    const newType: "Debit" | "Credit" = lastRow?.type === "Debit" ? "Credit" : "Debit";
    setRows((prev) => [
      ...prev,
      { id: Date.now(), type: newType, ledgerId: null, ledgerName: "", debitAmount: 0, creditAmount: 0, narration: "" },
    ]);
  };

  const removeRow = (id: number) => setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== id) : prev));

  const openLedgerDrawer = () => { setLedgerFormData(null); setShowLedgerDrawer(true); };
  const closeLedgerDrawer = () => { setShowLedgerDrawer(false); setLedgerFormData(null); };

  const handleCreateLedger = async () => {
    if (!ledgerFormData?.ledger_name?.trim()) {
      toast.error("Ledger Name is required");
      return;
    }
    try {
      const response = await createLedger({
        ...ledgerFormData,
        ledger_code: ledgerFormData.ledger_code || `LED-${Date.now()}`,
        is_general: true,
        // Contra: only Cash ledgers can be created here (banks come from Bank master).
        ...(config.newLedgerGroup ? { account_group: config.newLedgerGroup } : {}),
      });
      const createdLedger = getResponseObject<Ledger | null>(response, null);
      if (createdLedger) {
        setLedgers((prev) => [createdLedger, ...prev]);
        setRows((prev) =>
          prev.map((row, index) =>
            index === 0
              ? { ...row, ledgerId: createdLedger.id, ledgerName: createdLedger.ledger_name }
              : row,
          ),
        );
      }
      closeLedgerDrawer();
      toast.success("Ledger created");
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || err?.message || "Failed to create ledger");
    }
  };

  const buildVoucherPayload = () => {
    const lines = rows
      .filter((row) => row.ledgerId && (Number(row.debitAmount) > 0 || Number(row.creditAmount) > 0))
      .map((row) => ({
        ledger_id: Number(row.ledgerId),
        ledger_name: row.ledgerName,
        entry_type: row.type,
        debit_amount: Number(row.debitAmount || 0),
        credit_amount: Number(row.creditAmount || 0),
        narration: row.narration || null,
      }));

    return {
      // voucher_no intentionally omitted — the backend generates and owns
      // it (VoucherNumberService); sending a client-side value here would
      // just be ignored server-side anyway.
      voucher_type: config.voucherType,
      voucher_date: moreInfo.date ? `${moreInfo.date}T00:00:00` : null,
      series: moreInfo.series || null,
      employee: moreInfo.employee || null,
      // currency intentionally omitted (CUR-12): the backend resolves and
      // validates the tenant accounting currency for manual vouchers; the
      // "Indian Rupee" display label above is not a transmittable ISO code.
      ref_no: refNo || null,
      narration: narration || null,
      payment_mode: paymentMode || null,
      // Honest metadata: BANK/CHEQUE -> the bank picked for this voucher,
      // a bank-name mode -> that bank, every other mode -> null.
      bank_id: settlement.bankId,
      cheque_number: paymentMode === "CHEQUE" ? chequeNumber || null : null,
      cheque_date: paymentMode === "CHEQUE" ? chequeDate || null : null,
      pdc_cheque: paymentMode === "CHEQUE" ? (isAutoPdc || pdcCheque) : false,
      debit_total: debitTotal,
      credit_total: creditTotal,
      grand_total: grandTotal,
      lines,
    };
  };

  const resetForm = () => {
    setRows([{ id: 1, type: config.initialRowType, ledgerId: null, ledgerName: "", debitAmount: 0, creditAmount: 0, narration: "" }]);
    setRefNo("");
    setNarration("");
    setPaymentMode("CASH");
    setSelectedBankId(null);
    setAutoSettlementRowId(null);
    setChequeNumber("");
    setChequeDate(todayLocalDate());
    setPdcCheque(false);
    setAttachments([]);
    setShowAttachments(false);
    setSelectedReturnId(null);
    setVoucherNo("");
    loadVoucherNoPreview();
    if (!moreInfo.keepSameInfo) {
      setMoreInfo((prev) => ({ ...prev, date: todayLocalDate() }));
    }
  };

  const voucherPrintTitle =
    config.voucherType === "payment"
      ? "Payment Voucher"
      : config.voucherType === "receipt"
        ? "Receipt Voucher"
        : config.voucherType === "journal"
          ? "Journal Voucher"
          : config.voucherType === "contra"
            ? "Contra Voucher"
            : config.voucherType === "debit_note"
              ? "Debit Note"
              : "Credit Note";

  // Print a voucher through the shared pipeline. Ledger lines render as the
  // item table; documentTitle carries the voucher kind. Passing data overrides
  // form state (used after save, when the form has already been reset).
  // Was building the print payload with companyName/companyAddress/
  // companyPhone/trn hardcoded to "" and no currencySymbol at all — every
  // voucher (Payment/Receipt/Journal/Debit/Credit Note) printed with a
  // blank letterhead and fell back to formatMoney's "AED" default
  // regardless of tenant currency. Wired through createBasePrintSnapshot
  // like every other print builder (see PurchaseReturn.tsx buildPrintSnapshot).
  const openVoucherPrint = async (data?: {
    voucherNo?: string;
    date?: string;
    rows?: typeof rows;
    total?: number;
    paymentMode?: string;
    narration?: string;
    employee?: string;
  }) => {
    const rowsToPrint = data?.rows ?? rows;
    const dateToPrint = data?.date || moreInfo.date;
    const totalToPrint = data?.total ?? grandTotal;

    const base = await createBasePrintSnapshot({
      documentTitle: voucherPrintTitle,
      invoiceNo: data?.voucherNo || voucherNo,
      invoiceDate: dateToPrint,
      dueDate: dateToPrint,
    });

    // Credit / Debit Notes print as their document family (Sales Return /
    // Purchase Return) with their own number label and supplier/customer
    // party label, same as the saved-note reprint in NoteVoucherHistory.
    const isPayment = config.voucherType === "payment";
    const isReceipt = config.voucherType === "receipt";
    const isContra = config.voucherType === "contra";
    const isJournal = config.voucherType === "journal";
    const isDebitNote = config.voucherType === "debit_note";
    const isCreditNote = config.voucherType === "credit_note";
    const noteKind =
      isCreditNote ? "credit" : isDebitNote ? "debit" : null;

    const ledgerEntries = rowsToPrint.map((row) => ({
      id: row.id,
      ledgerId: row.ledgerId,
      ledgerName: row.ledgerName || "-",
      entryType: row.type,
      debitAmount: row.type === "Debit" ? Number(row.debitAmount || 0) : 0,
      creditAmount: row.type === "Credit" ? Number(row.creditAmount || 0) : 0,
      narration: row.narration || null,
    }));

    const debitLines = ledgerEntries.filter((l) => l.entryType === "Debit");
    const creditLines = ledgerEntries.filter((l) => l.entryType === "Credit");

    const partyLabel =
      isDebitNote || isPayment
        ? ("Supplier" as const)
        : isCreditNote || isReceipt
          ? ("Customer" as const)
          : undefined;

    const partyName =
      isCreditNote || isReceipt
        ? creditLines.map((r) => r.ledgerName).filter(Boolean).join(", ")
        : isDebitNote || isPayment
          ? debitLines.map((r) => r.ledgerName).filter(Boolean).join(", ")
          : "";

    const payingAccount = isPayment
      ? creditLines.map((r) => r.ledgerName).filter(Boolean).join(", ")
      : undefined;
    const receivingAccount = isReceipt
      ? debitLines.map((r) => r.ledgerName).filter(Boolean).join(", ")
      : undefined;
    const sourceAccount = isContra
      ? creditLines.map((r) => r.ledgerName).filter(Boolean).join(", ")
      : undefined;
    const destinationAccount = isContra
      ? debitLines.map((r) => r.ledgerName).filter(Boolean).join(", ")
      : undefined;

    const totalDebit = debitLines.reduce((sum, l) => sum + l.debitAmount, 0);
    const totalCredit = creditLines.reduce((sum, l) => sum + l.creditAmount, 0);

    // Journal & Contra do not default to Payment: CASH
    const activePaymentMode =
      data?.paymentMode ||
      (isJournal || isContra ? "" : paymentMode || "");

    const references = [
      refNo,
      activePaymentMode === "CHEQUE" && chequeNumber
        ? `Cheque #${chequeNumber}${chequeDate ? ` (${chequeDate})` : ""}`
        : null,
    ]
      .map((val) => String(val ?? "").trim())
      .filter(Boolean);

    const currentBank = banks.find((b) => (b.id ?? b.bank_id) === settlement.bankId);
    const bankDetails = currentBank
      ? {
          bankName: currentBank.name || "",
          accountName: currentBank.account_name || "",
          accountNumber: currentBank.account_number || "",
          iban: (currentBank as any).iban || "",
          swift: (currentBank as any).swift || "",
          branch: currentBank.branch_name || "",
        }
      : null;

    openPrintForm(noteKind ? NOTE_PRINT_TYPE[noteKind] : "voucher", {
      ...base,
      isVoucher: !noteKind,
      voucherType: config.voucherType,
      numberLabel: `${voucherPrintTitle} No`,
      ...(partyLabel ? { partyLabel } : {}),
      customerName: partyName,
      customerPhone: "",
      customerAddress: "",
      ...(receivingAccount ? { receivingAccount } : {}),
      ...(payingAccount ? { payingAccount } : {}),
      ...(sourceAccount ? { sourceAccount } : {}),
      ...(destinationAccount ? { destinationAccount } : {}),
      ...(references.length
        ? { referenceLabel: "Reference", referenceNo: references.join(" / ") }
        : {}),
      paymentMode: activePaymentMode,
      salesman: data?.employee ?? moreInfo.employee ?? "",
      ledgerEntries,
      totalDebit,
      totalCredit,
      items: ledgerEntries.map((row) => {
        const side = row.entryType === "Debit" ? "Dr" : "Cr";
        const amount = row.debitAmount || row.creditAmount;
        return {
          name: row.ledgerName || "-",
          description: row.narration ? `${side} - ${row.narration}` : side,
          qty: 1,
          price: amount,
          tax: 0,
          total: amount,
        };
      }),
      subtotal: totalToPrint,
      taxAmount: 0,
      discount: 0,
      total: totalToPrint,
      amountInWords: "",
      terms: data?.narration ?? narration ?? "",
      bankDetails,
    });
  };

  // Synchronous double-click guard: `saving` state updates asynchronously, so two clicks in the same tick
  // would both pass; a ref closes that window (released in the finally below).
  const saveInFlight = useRef(false);
  const sendNoteWithRetryKey = useRetryKey();
  // Journal submission key: reused while the payload is unchanged (a retry after a timeout/error returns the
  // saved voucher instead of posting twice); a changed payload, or a successful save, starts a new key.
  const journalAttempt = useRef<{ sig: string; key: string }>({ sig: "", key: "" });

  const handleSave = async (): Promise<string | null> => {
    if (saveInFlight.current) return null;
    const payload = buildVoucherPayload();
    if (!config.saveFn) {
      // BANK / CHEQUE must name a real eligible bank -- never sent bank-less
      // (which the backend would refuse for CHEQUE, or record as cash).
      if (isBankChoiceMode(paymentMode) && (settlement.bankId == null || settlement.error)) {
        toast.error(settlement.error || `Select an eligible bank for ${paymentMode} payment mode`);
        return null;
      }
      if (autoSettlementRowId != null && settlement.ledgerId == null) {
        toast.error(settlement.error || "The settlement ledger for this payment mode is not available");
        return null;
      }
    }
    if (isContra && isBankChoiceMode(paymentMode)) {
      // Payment Mode is not stored for Contra; but a BANK/CHEQUE choice must still
      // match a bank account actually used in the entries -- never a silent
      // primary-bank substitution.
      if (settlement.error || settlement.ledgerId == null) {
        toast.error(settlement.error || `Select an eligible bank for ${paymentMode} payment mode`);
        return null;
      }
      if (!payload.lines.some((line) => line.ledger_id === settlement.ledgerId)) {
        toast.error(
          `Selected bank (${settlement.ledgerName}) is not one of the accounts in this contra. Choose the matching bank, or change the payment mode.`,
        );
        return null;
      }
    }
    const rowError = config.validateRows?.(rows);
    if (rowError) {
      toast.error(rowError);
      return null;
    }
    if (!payload.lines.length) {
      toast.error("Please choose a ledger and enter an amount");
      return null;
    }
    const debitSum = roundNearest(payload.debit_total);
    const creditSum = roundNearest(payload.credit_total);
    if (debitSum !== creditSum) {
      toast.error(`Debit total (${formatMoney(debitSum)}) must equal Credit total (${formatMoney(creditSum)})`);
      return null;
    }
    saveInFlight.current = true;
    try {
      setSaving(true);
      let savedNo = "";
      if (config.saveFn) {
        // Note types (debit_note / credit_note) use a different API shape
        const notePayload = {
          voucher_date: moreInfo.date ? `${moreInfo.date}T00:00:00` : undefined,
          // Credit and Debit Note currency is resolved server-side (company base
          // currency / source document currency); the display label above is not
          // an ISO code, so no currency is transmitted for either note type.
          exchange_rate: 1,
          ref_inv_no: refNo || undefined,
          narration: narration || undefined,
          payment_mode: paymentMode || undefined,
          ...(isContra ? { employee: moreInfo.employee || undefined } : {}),
          // 2026-08-24: omit both when "Standalone" is selected (or no
          // returnLinking config at all) — backend requires both-or-neither.
          ...(config.returnLinking && selectedReturnId
            ? { source_type: config.returnLinking.sourceType, source_id: selectedReturnId }
            : {}),
          lines: payload.lines.map((line) => ({
            debit_credit: line.entry_type as "Debit" | "Credit",
            ledger_id: line.ledger_id,
            ledger_name: line.ledger_name,
            narration: line.narration || undefined,
            debit_amount: line.debit_amount,
            credit_amount: line.credit_amount,
          })),
        };
        const res = await sendNoteWithRetryKey(notePayload, config.saveFn);
        toast.success(`${config.title} saved`);
        savedNo =
          res?.data?.data?.voucher_no ||
          res?.data?.data?.note_no ||
          "";
      } else {
        // payment/receipt only path — note types always pass config.saveFn above
        // Journal / Receipt / Payment: the whole payload (date, refs, mode, bank, cheque, rows) is the
        // signature, so any material edit starts a new key and an unchanged retry reuses the old one.
        const sig = JSON.stringify(payload);
        if (journalAttempt.current.sig !== sig) {
          journalAttempt.current = {
            sig,
            key:
              typeof crypto !== "undefined" && "randomUUID" in crypto
                ? crypto.randomUUID()
                : `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`,
          };
        }
        const idempotencyKey = journalAttempt.current.key;
        const res = await createAccountingVoucher({
          ...payload,
          voucher_type: payload.voucher_type as "payment" | "receipt",
          idempotency_key: idempotencyKey,
        });
        journalAttempt.current = { sig: "", key: "" };
        // Backend is the sole authority on voucher numbers — surface
        // whatever it actually persisted, not anything guessed client-side.
        savedNo = res?.data?.data?.voucher_no || "";
        toast.success(savedNo ? `${config.title} saved — ${savedNo}` : `${config.title} saved`);
      }
      // Capture the voucher number BEFORE resetForm clears the field.
      const voucherNoBeforeReset = savedNo || voucherNo;
      // Surface the real backend-assigned number in a success banner,
      // independent of the form's own `voucherNo` field -- resetForm()
      // below blanks that field back to "Auto-generated" immediately
      // (correct: this is now a NEW, unsaved voucher), but the number
      // that was actually just saved stays visible here instead of
      // disappearing in the same tick it was assigned.
      if (voucherNoBeforeReset) {
        setSavedVoucherNo(voucherNoBeforeReset);
      }
      resetForm();
      refreshLedgers();
      config.onSaved?.();
      return voucherNoBeforeReset || null;
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || err?.message || "Failed to save voucher");
      return null;
    } finally {
      saveInFlight.current = false;
      setSaving(false);
    }
  };

  const handleSaveAndPrint = async () => {
    // Snapshot the form BEFORE save — resetForm() clears it on success.
    const snapshot = {
      voucherNo: voucherNo || "",
      date: moreInfo.date,
      rows: rows.map((row) => ({ ...row })),
      total: grandTotal,
      paymentMode,
      narration,
      employee: moreInfo.employee,
    };
    const savedNo = await handleSave();
    if (savedNo === null) return;
    openVoucherPrint({
      ...snapshot,
      voucherNo: savedNo || snapshot.voucherNo,
    });
  };

  const handleAttachmentChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(event.target.files || []);
    const totalSize = selectedFiles.reduce((sum, file) => sum + file.size, 0);
    if (totalSize > 2 * 1024 * 1024) {
      toast.error("Total upload size should be 2MB or less");
      event.target.value = "";
      return;
    }
    setAttachments(selectedFiles);
  };

  const removeAttachment = (index: number) => {
    setAttachments((current) => {
      const next = current.filter((_, i) => i !== index);
      if (!next.length) setShowAttachments(false);
      return next;
    });
  };

  const formatFileSize = (size: number) => {
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(2)}kb`;
    return `${(size / (1024 * 1024)).toFixed(2)}mb`;
  };

  const effectiveModuleTabs =
    config.moduleTabs ??
    (["payment", "receipt", "journal", "contra"].includes(config.voucherType)
      ? "accounting"
      : undefined);

  const isDirty = useMemo(() => {
    if (successOpen) return false;
    const hasRowData = rows.some(
      (r) =>
        r.ledgerId != null ||
        Number(r.debitAmount || 0) > 0 ||
        Number(r.creditAmount || 0) > 0 ||
        Boolean(r.narration?.trim()),
    );
    const hasHeaderData = Boolean(refNo.trim()) || Boolean(narration.trim());
    return hasRowData || hasHeaderData;
  }, [rows, refNo, narration, successOpen]);

  const unsavedNavigationWarning = useUnsavedNavigationWarning(
    isDirty,
    config.title || "this voucher",
  );

  return (
    <Layout>
      <div className="space-y-2">
        <Breadcrumb type={config.breadcrumbType} />

        {effectiveModuleTabs && <ModuleTabs type={effectiveModuleTabs} />}

        <div className="min-w-0 rounded-xl border border-slate-200 bg-white shadow-sm">
          {/* HEADER */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 px-4 py-4">
            <div className="flex items-start gap-3">
              <div>
                <h2 className="text-lg font-bold uppercase text-[#102c57]">
                  {config.title}
                </h2>
                <p className="text-sm text-slate-500">{config.subtitle}</p>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="flex min-w-65 border border-slate-200">
                  <span className="flex w-28 items-center justify-center bg-slate-100 text-sm font-semibold text-[#102c57]">
                    Voucher No.
                  </span>
                  <input
                    value={voucherNo}
                    readOnly
                    placeholder="Auto-generated"
                    title="Assigned by the server on save — not editable"
                    className="h-9 flex-1 cursor-default bg-slate-50 px-3 text-sm text-slate-600 outline-none placeholder:text-slate-400"
                  />
                </div>

                <div className="flex min-w-65 border border-slate-200">
                  <span className="flex w-24 items-center justify-center bg-slate-100 text-sm font-semibold text-[#102c57]">
                    Date
                  </span>
                  <input
                    type="date"
                    value={moreInfo.date}
                    onChange={(e) => updateMoreInfo("date", e.target.value)}
                    className="h-9 flex-1 px-3 text-sm outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-2">
                {config.headerAction}
                <button
                  type="button"
                  onClick={() => setShowMoreInfo(true)}
                  className="rounded-md bg-[#0146AD] px-4 py-2 text-sm font-semibold text-white hover:bg-[#003f98]"
                >
                  More Voucher Info
                </button>
                {reportTarget ? (
                  <button
                    type="button"
                    onClick={() => navigate(reportTarget)}
                    className="rounded-md bg-[#0146AD] px-4 py-2 text-sm font-semibold text-white hover:bg-[#003f98]"
                  >
                    Report
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => navigate("/settings/print")}
                  className="flex h-9 w-9 items-center justify-center rounded-md bg-[#0146AD] text-white hover:bg-[#003f98]"
                  aria-label="Print"
                >
                  <Printer size={17} />
                </button>
              </div>
            </div>
          </div>

          {/* BODY */}
          <div className="min-w-0 space-y-4 p-3 pb-40 sm:p-4 sm:pb-24">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={openLedgerDrawer}
                className="flex items-center gap-2 rounded-md bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-200"
              >
                <PlusCircle size={17} />
                Create New Ledger
              </button>

              <div
                className="flex w-45 flex-col items-start"
              >
                <div className="flex h-10 w-full items-center justify-between rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-400">
                  <span>{currencyDisplay}</span>
                  <ChevronDown size={16} className="text-slate-400" />
                </div>
                <ExchangeRateAction
                  currency={tenantCurrency}
                  onClick={() => showVoucherWarning("You cannot change the exchange rate of your base currency.")}
                />
              </div>
            </div>

            {/* TABLE */}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] lg:min-w-[820px] border-collapse border border-slate-200 text-xs">
                <thead>
                  <tr className="bg-slate-100 text-left text-xs font-semibold text-gray-500">
                    <th className="w-24 border border-slate-200 px-2 py-2 sm:w-42.5 sm:px-3">Debit/Credit</th>
                    <th className="min-w-[240px] border border-slate-200 px-3 py-2">Ledger Name</th>
                    <th className="w-28 border border-slate-200 px-2 py-2 sm:w-45 sm:px-3">Debit Amount</th>
                    <th className="w-28 border border-slate-200 px-2 py-2 sm:w-45 sm:px-3">Credit Amount</th>
                    <th className="w-20 border border-slate-200 px-2 py-2 sm:w-37.5 sm:px-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, rowIndex) => (
                    <tr key={row.id}>
                      <td className="border border-slate-200 px-2 py-2">
                        <Select
                          value={row.type}
                          onChange={(e) => updateRow(row.id, "type", e.target.value as "Debit" | "Credit")}
                          className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-xs outline-none"
                        >
                          <option>Debit</option>
                          <option>Credit</option>
                        </Select>
                      </td>

                      <td className="border border-slate-200 px-2 py-2">
                        <div className="flex items-center gap-2">
                          <LedgerSelect
                            value={row.ledgerName}
                            currency={tenantCurrency}
                            ledgers={
                              config.voucherType === "receipt" || config.voucherType === "payment"
                                ? (resolverLedgers as unknown as Ledger[])
                                : ledgers
                            }
                            onChange={(ledger) => {
                              updateRow(row.id, "ledgerId", ledger.id);
                              updateRow(row.id, "ledgerName", ledger.ledger_name);
                            }}
                          />
                          <div className="flex min-w-32.5 flex-col">
                            <button
                              type="button"
                              onClick={() => setActiveNarrationRowId(row.id)}
                              className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-slate-500 hover:text-[#0146AD]"
                            >
                              <PlusCircle size={15} />
                              {row.narration ? "Edit Narration" : "Add Narration"}
                            </button>
                            {row.narration && (
                              <span className="mt-1 max-w-42.5 truncate text-[11px] text-slate-400">
                                {row.narration}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="border border-slate-200 px-2 py-2">
                        <input
                          type="number"
                          min="0"
                          value={row.debitAmount}
                          disabled={row.type === "Credit"}
                          onChange={(e) => updateRow(row.id, "debitAmount", Math.max(Number(e.target.value || 0), 0))}
                          className="h-9 w-full rounded-md border border-slate-200 px-3 text-right text-xs outline-none disabled:bg-slate-100"
                        />
                      </td>

                      <td className="border border-slate-200 px-2 py-2">
                        <input
                          type="number"
                          min="0"
                          value={row.creditAmount}
                          disabled={row.type === "Debit"}
                          onChange={(e) => updateRow(row.id, "creditAmount", Math.max(Number(e.target.value || 0), 0))}
                          className="h-9 w-full rounded-md border border-slate-200 px-3 text-right text-xs outline-none disabled:bg-slate-100"
                        />
                      </td>

                      <td className="border border-slate-200 px-1 py-2 text-center sm:px-2">
                        <div className="flex flex-col items-stretch gap-1 sm:block">
                        {config.allowRemoveRow && rows.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeRow(row.id)}
                            className="rounded-md border border-red-300 px-2 py-2 sm:mr-2 sm:px-3 text-xs font-semibold text-red-600 hover:bg-red-50"
                          >
                            Remove
                          </button>
                        )}
                        {rowIndex === rows.length - 1 && (
                          <button
                            type="button"
                            onClick={addRow}
                            className="whitespace-nowrap rounded-md bg-[#0146AD] px-2 py-2 text-xs font-semibold text-white hover:bg-[#003f98] sm:px-4"
                          >
                            Add Row
                          </button>
                        )}
                        </div>
                      </td>
                    </tr>
                  ))}

                  <tr>
                    <td colSpan={2} className="border border-slate-200 px-3 py-2 text-right font-bold text-[#102c57]">
                      TOTAL
                    </td>
                    <td className="border border-slate-200 px-3 py-2 text-right font-semibold text-green-600">
                      {formatMoney(debitTotal)}
                    </td>
                    <td className="border border-slate-200 px-3 py-2 text-right font-semibold text-red-600">
                      {formatMoney(creditTotal)}
                    </td>
                    <td className="border border-slate-200"></td>
                  </tr>
                </tbody>
              </table>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                {(() => {
                  const d = roundNearest(debitTotal);
                  const c = roundNearest(creditTotal);
                  const diff = roundNearest(Math.abs(d - c));
                  if ((d > 0 || c > 0) && d !== c) {
                    return (
                      <span role="alert" className="font-semibold text-red-600">
                        Out of balance: Debit ({formatMoney(d)}) != Credit ({formatMoney(c)}) — Diff {formatMoney(diff)}
                      </span>
                    );
                  }
                  return <span />;
                })()}
                <p className="font-medium text-slate-500">
                  * Every debit has a corresponding credit.
                </p>
              </div>
            </div>

            {/* FORM FIELDS */}
            <div className="space-y-4">
              <VoucherSectionField label="Ref / Inv No.">
                <input
                  value={refNo}
                  onChange={(e) => setRefNo(e.target.value)}
                  placeholder="Ref / Inv No."
                  className={`${voucherInputClass} max-w-[390px]`}
                />
              </VoucherSectionField>

              <VoucherSectionField label="Narration">
                <input
                  value={narration}
                  onChange={(e) => setNarration(e.target.value)}
                  placeholder="Narration"
                  className={voucherInputClass}
                />
              </VoucherSectionField>

              {config.returnLinking && (
                <VoucherSectionField
                  label={`Link to ${
                    config.returnLinking.sourceType === "sales_return" ? "Sales Return" : "Purchase Return"
                  } (optional)`}
                >
                  <Select
                    value={selectedReturnId ?? ""}
                    onChange={(e) => {
                      const nextId = e.target.value ? Number(e.target.value) : null;
                      setSelectedReturnId(nextId);
                      if (!nextId) return;
                      const picked = availableReturns.find((r) => r.id === nextId);
                      if (!picked) return;
                      if (!refNo.trim()) setRefNo(picked.returnNo);
                      if (!narration.trim()) {
                        setNarration(`Against ${picked.returnNo}${picked.partyName ? ` (${picked.partyName})` : ""}`);
                      }
                      const matchedLedger = picked.partyName
                        ? ledgers.find(
                            (l) => l.ledger_name.trim().toLowerCase() === picked.partyName.trim().toLowerCase(),
                          )
                        : undefined;
                      const amt = Math.max(picked.grandTotal, 0);
                      const oppositeType: "Debit" | "Credit" =
                        config.initialRowType === "Debit" ? "Credit" : "Debit";
                      setRows((prev) => {
                        const next = prev.map((row, idx) => {
                          if (idx === 0) {
                            const isEmptyRow = !row.ledgerId && row.debitAmount === 0 && row.creditAmount === 0;
                            if (!isEmptyRow) return row;
                            return {
                              ...row,
                              ledgerId: matchedLedger ? matchedLedger.id : row.ledgerId,
                              ledgerName: matchedLedger ? matchedLedger.ledger_name : row.ledgerName,
                              debitAmount: row.type === "Debit" ? amt : 0,
                              creditAmount: row.type === "Credit" ? amt : 0,
                            };
                          }
                          if (idx === 1) {
                            const isEmptyRow = !row.ledgerId && row.debitAmount === 0 && row.creditAmount === 0;
                            if (!isEmptyRow) return row;
                            return {
                              ...row,
                              type: oppositeType,
                              debitAmount: oppositeType === "Debit" ? amt : 0,
                              creditAmount: oppositeType === "Credit" ? amt : 0,
                            };
                          }
                          return row;
                        });
                        if (next.length === 1 && amt > 0) {
                          const nextId = Math.max(0, ...next.map((r) => r.id)) + 1;
                          next.push({
                            id: nextId,
                            type: oppositeType,
                            ledgerId: null,
                            ledgerName: "",
                            debitAmount: oppositeType === "Debit" ? amt : 0,
                            creditAmount: oppositeType === "Credit" ? amt : 0,
                            narration: "",
                          });
                        }
                        return next;
                      });
                    }}
                    className={`${voucherInputClass} max-w-[420px]`}
                  >
                    <option value="">Standalone (no linked return)</option>
                    {availableReturns.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </Select>
                  {selectedReturnId != null && (() => {
                    const picked = availableReturns.find((r) => r.id === selectedReturnId);
                    if (picked && picked.grandTotal > 0 && grandTotal > picked.grandTotal) {
                      return (
                        <p role="alert" className="mt-1 text-xs font-semibold text-amber-700">
                          Note amount ({formatMoney(grandTotal)}) exceeds linked return ({formatMoney(picked.grandTotal)}).
                        </p>
                      );
                    }
                    return null;
                  })()}
                </VoucherSectionField>
              )}

              <div
                className={`grid items-start gap-4 ${
                  paymentMode === "CHEQUE" && !isContra
                    ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-[repeat(3,minmax(0,1fr))_auto] max-w-5xl"
                    : "grid-cols-1 max-w-[380px]"
                }`}
              >
                <VoucherSectionField
                label={config.voucherType === "receipt" ? "Receipt Mode" : "Payment Mode"}
              >
                  <PaymentModeSelect
                    value={paymentMode}
                    onChange={setPaymentMode}
                    modes={visiblePaymentModeOptions}
                    className="w-[260px] max-w-full"
                    compact
                    getOptionAction={(mode, close) =>
                      isBankChoiceMode(mode) ? (
                        <button
                          type="button"
                          onMouseDown={(event) => {
                            event.preventDefault();
                            event.stopPropagation();
                          }}
                          onClick={(event) => {
                            event.stopPropagation();
                            close();
                            setBankChooserOpen(true);
                          }}
                          className="ml-3 inline-flex h-7 shrink-0 items-center gap-1 rounded-md bg-blue-50 px-2 text-xs font-semibold text-[#0b74c4] transition hover:bg-blue-100"
                          title="Choose bank for this voucher"
                          aria-label="Choose bank for this voucher"
                        >
                          <Building2 size={12} />
                          Change
                        </button>
                      ) : null
                    }
                  />
                  {isBankChoiceMode(paymentMode) && (
                    <span
                      data-testid="voucher-settlement-bank"
                      className={`mt-1 flex items-center gap-2 text-xs ${settlement.error ? "text-red-600" : "text-slate-500"}`}
                    >
                      {settlement.error || `Bank: ${settlement.ledgerName}`}
                      <button
                        type="button"
                        onClick={(event) => {
                          event.preventDefault();
                          setBankChooserOpen(true);
                        }}
                        className="font-semibold text-[#0b74c4] hover:underline"
                      >
                        Change
                      </button>
                    </span>
                  )}
                </VoucherSectionField>

                {paymentMode === "CHEQUE" && !isContra && (
                  <>
                    <VoucherSectionField label="Cheque Number">
                      <input
                        value={chequeNumber}
                        onChange={(e) => setChequeNumber(e.target.value)}
                        placeholder="Cheque Number"
                        className={voucherInputClass}
                      />
                    </VoucherSectionField>
                    <VoucherSectionField label="Cheque Date">
                      <input
                        type="date"
                        value={chequeDate}
                        onChange={(e) => setChequeDate(e.target.value)}
                        className={voucherInputClass}
                      />
                    </VoucherSectionField>
                    <div className="flex flex-col">
                      <span
                        className="mb-1 hidden text-sm font-semibold select-none sm:block sm:invisible"
                        aria-hidden="true"
                      >
                        &nbsp;
                      </span>
                      <div className="flex h-9 items-center">
                        <label
                          className={`inline-flex items-center gap-2 text-sm font-medium whitespace-nowrap ${
                            isAutoPdc ? "cursor-default text-[#0146AD]" : "cursor-default text-[#102c57]"
                          }`}
                          title={
                            isAutoPdc
                              ? "Automatically identified as Post-Dated Cheque (cheque date is after voucher date)"
                              : "Cheque date is on or before voucher date (Normal cheque)"
                          }
                        >
                          <input
                            type="checkbox"
                            checked={pdcCheque}
                            onChange={() => {
                              // Contradictory manual toggling prevented
                            }}
                            disabled={true}
                            className="h-5 w-5 rounded border-slate-300 accent-[#0146AD] disabled:cursor-not-allowed"
                          />
                          <span>PDC Cheque</span>
                          {isAutoPdc && (
                            <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700 ring-1 ring-blue-200">
                              Auto-PDC
                            </span>
                          )}
                        </label>
                      </div>
                    </div>
                  </>
                )}
              </div>

              <div>
                <p className="mb-2 text-sm font-semibold text-[#102c57]">
                  Attach File(s) to {config.title}
                </p>
                <div className="flex items-center gap-3">
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={handleAttachmentChange}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex h-10 min-w-55 items-center justify-center gap-2 rounded-md border border-[#0146AD] bg-white px-4 text-sm font-semibold text-[#0146AD] hover:bg-blue-50"
                  >
                    <Upload size={17} />
                    Upload Files
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAttachments((open) => attachments.length ? !open : false)}
                    className="flex h-10 items-center gap-2 rounded-md bg-[#0146AD] px-4 text-sm font-semibold text-white"
                  >
                    <Paperclip size={17} />
                    {attachments.length}
                  </button>
                </div>

                {showAttachments && attachments.length > 0 && (
                  <div className="mt-3 w-full max-w-115 rounded-lg border border-slate-200 bg-white shadow-md">
                    {attachments.map((file, index) => (
                      <div key={`${file.name}-${file.size}-${index}`} className="flex items-center gap-3 px-4 py-3">
                        <ImageIcon size={22} className="shrink-0 text-[#102c57]" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-[#102c57]">{file.name}</p>
                          <p className="text-sm text-[#314a6e]">File size: {formatFileSize(file.size)}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeAttachment(index)}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-red-600 hover:bg-red-50"
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <p className="mt-2 text-xs text-slate-500">
                  You can upload multiple files with a total size limit of 2MB.
                </p>
              </div>
            </div>
          </div>

          <ActionFooter
            sticky
            grandTotal={grandTotal}
            currency={tenantCurrency}
            currencyPosition="after"
            tertiaryLabel="Reset"
            tertiaryVariant="outline"
            primaryLoading={saving}
            onTertiary={resetForm}
            onSecondary={handleSaveAndPrint}
            onPrimary={handleSave}
          />
        </div>

        {config.afterForm}

        <MoreVoucherInfoDrawer
          open={showMoreInfo}
          value={moreInfo}
          onChange={handleMoreInfoChange}
          onClose={() => setShowMoreInfo(false)}
          employees={employees}
          seriesOptions={config.seriesOptions}
        />

        <RightDrawer
          open={showLedgerDrawer}
          onClose={closeLedgerDrawer}
          title={isContra ? "Create Cash Ledger" : "Create Ledger"}
          submitLabel="CREATE"
          onSubmit={handleCreateLedger}
        >
          {isContra && (
            <p className="mb-3 rounded-md bg-blue-50 px-3 py-2 text-xs text-[#0146AD]">
              Contra vouchers allow only Cash and Bank accounts. A ledger created here is saved under
              Cash-in-hand; add bank accounts from the Bank master.
            </p>
          )}
          <LedgerForm
            mode="create"
            initialData={null}
            setFormData={setLedgerFormData}
            lockedAccountGroup={config.newLedgerGroup}
          />
        </RightDrawer>

        {bankChooserOpen && (
          <div {...backdropDismiss(() => setBankChooserOpen(false))} className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 px-4">
            <div
            role="dialog"
            aria-modal="true"
            aria-label="Choose Bank"
            className="w-full max-w-md rounded-xl bg-white shadow-2xl"
          >
              <div className="flex items-center justify-between border-b px-4 py-3">
                <div>
                  <h3 className="text-sm font-semibold text-[#102c57]">
                    Choose Bank
                  </h3>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Bank used by this voucher for BANK / CHEQUE. The company's primary bank is not changed.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setBankChooserOpen(false)}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="max-h-[280px] overflow-y-auto p-3">
                {eligibleBanks.length === 0 && (
                  <div className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600">
                    No bank is enabled for payments. Add a bank (or enable "List in Payment Mode" on its ledger) first.
                  </div>
                )}

                <div className="space-y-2">
                  {eligibleBanks.map((bank) => {
                    const bankId = getBankId(bank);
                    const isPrimary = Boolean(bank.is_primary);
                    const isSelected = bankId != null && bankId === settlement.bankId;

                    return (
                      <div
                        key={bankId ?? bank.name}
                        className={`group flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-left ${
                          isSelected
                            ? "border-[#0b74c4] bg-blue-50"
                            : "border-slate-200 bg-white"
                        }`}
                      >
                        <span className="min-w-0">
                          <span className="flex items-center gap-2">
                            <span className="block text-sm font-semibold text-[#102c57]">
                              {bank.name || "Unnamed Bank"}
                            </span>
                            {isPrimary && (
                              <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                                Primary
                              </span>
                            )}
                          </span>
                        </span>

                        <span className="flex shrink-0 items-center gap-2">
                          {isSelected ? (
                            <span className="rounded-md bg-[#0146AD] px-2.5 py-1 text-xs font-semibold text-white">
                              Selected
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleUseBankForVoucher(bank)}
                              className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#102c57] transition hover:bg-slate-100"
                            >
                              Use for this voucher
                            </button>
                          )}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        <VoucherNarrationModal
          open={activeNarrationRowId !== null}
          value={rows.find((row) => row.id === activeNarrationRowId)?.narration || ""}
          onChange={(value) => {
            if (activeNarrationRowId !== null) updateRow(activeNarrationRowId, "narration", value);
          }}
          onClose={() => setActiveNarrationRowId(null)}
        />

        {/* Success banner only -- no confirm step exists for vouchers
           today (open={false} always), reusing DeleteConfirmPopup purely
           for its independent successOpen/successMessage toast so the
           real backend-assigned number stays visible after save instead
           of being discarded by resetForm() in the same tick. */}
        <DeleteConfirmPopup
          open={false}
          onClose={() => {}}
          onConfirm={() => {}}
          successOpen={successOpen}
          successMessage={
            savedVoucherNo
              ? `\u2713 ${config.title} ${savedVoucherNo} created successfully!`
              : `\u2713 ${config.title} created successfully!`
          }
          successDuration={4000}
          onSuccessClose={() => setSuccessOpen(false)}
        />
        {unsavedNavigationWarning}
      </div>
    </Layout>
  );
}
