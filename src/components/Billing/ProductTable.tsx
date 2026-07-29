import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import type { ReactNode } from "react";
import { Trash2, FileText, X,
  Bold as BoldIcon, Italic as ItalicIcon,
  Underline as UnderlineIcon, Strikethrough as StrikeIcon,
  List as ListIcon, ListOrdered as ListOrderedIcon,
  AlignLeft as AlignLeftIcon, AlignCenter as AlignCenterIcon, AlignRight as AlignRightIcon,
} from "lucide-react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TiptapUnderline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import type { PageType } from "../../types/pageTypes";
import ProductSearchInput from "../common/ProductSearchInput";
import { useUnits } from "../common/useUnits";
import type { PurchaseOrderItemCreate } from "../../services/inventory/purchaseOrderService";

// ─── Column config ────────────────────────────────────────────────────────────

type ColDef = {
  key: string;
  label: string;
  width?: string;
  readOnly?: boolean;
  inputType?: "text" | "number" | "select" | "product";
  isAction?: boolean;
  isSelect?: boolean; // checkbox column (preset-items mode only)
};

const standardCols: ColDef[] = [
  {
    key: "code",
    label: "Code Or Item Name",
    width: "w-56",
    inputType: "product",
  },
  { key: "qty", label: "Qty", width: "w-16", inputType: "number" },
  { key: "unit", label: "Unit", width: "w-24", inputType: "select" },
  { key: "rate", label: "Rate", width: "w-20", inputType: "number" },
  { key: "amount", label: "Amount", width: "w-20", readOnly: true },
  { key: "dis_pct", label: "Dis %", width: "w-16", inputType: "number" },
  { key: "dis_amt", label: "Dis Amt", width: "w-20", readOnly: true },
  { key: "tax_pct", label: "Tax %", width: "w-16", inputType: "number" },
  { key: "tax_amt", label: "Tax Amt", width: "w-24", readOnly: true },
  { key: "total", label: "Total", width: "w-24", readOnly: true },
  { key: "_action", label: "", width: "w-14", isAction: true },
];

// No-discount column set — matches the KOTItem model exactly (kitchen tickets
// don't discount food, so there's no Dis % / Dis Amt column here).
const kotCols: ColDef[] = [
  {
    key: "code",
    label: "Code Or Item Name",
    width: "w-56",
    inputType: "product",
  },
  { key: "qty", label: "Qty", width: "w-16", inputType: "number" },
  { key: "unit", label: "Unit", width: "w-24", inputType: "select" },
  { key: "rate", label: "Rate", width: "w-20", inputType: "number" },
  { key: "amount", label: "Amount", width: "w-20", readOnly: true },
  { key: "tax_pct", label: "Tax %", width: "w-16", inputType: "number" },
  { key: "tax_amt", label: "Tax Amt", width: "w-24", readOnly: true },
  { key: "total", label: "Total", width: "w-24", readOnly: true },
  { key: "_action", label: "", width: "w-14", isAction: true },
];

// Same column shape, but with a leading checkbox column instead of trailing delete —
// used for purchase_return preset-items mode.
const presetCols: ColDef[] = [
  { key: "_select", label: "", width: "w-8", isSelect: true },
  {
    key: "code",
    label: "Code Or Item Name",
    width: "w-56",
    inputType: "product",
  },
  { key: "qty", label: "Qty", width: "w-16", inputType: "number" },
  { key: "unit", label: "Unit", width: "w-24", inputType: "select" },
  { key: "rate", label: "Rate", width: "w-20", inputType: "number" },
  { key: "amount", label: "Amount", width: "w-20", readOnly: true },
  { key: "dis_pct", label: "Dis %", width: "w-16", inputType: "number" },
  { key: "dis_amt", label: "Dis Amt", width: "w-20", readOnly: true },
  { key: "tax_pct", label: "Tax %", width: "w-16", inputType: "number" },
  { key: "tax_amt", label: "Tax Amt", width: "w-24", readOnly: true },
  { key: "total", label: "Total", width: "w-24", readOnly: true },
];

const columnConfig: Record<string, ColDef[]> = {
  billing: standardCols,
  purchase_order: standardCols,
  purchase: standardCols,
  purchase_return: standardCols,
  quotation: standardCols,
  sales_order: standardCols,
  sales_return: standardCols,
  delivery_note: standardCols,
  proforma_invoice: standardCols,
  kot: kotCols,

  credit_note: [
    { key: "total_qty", label: "Total Qty", width: "w-20", readOnly: true },
    { key: "code", label: "Description", width: "w-44", inputType: "product" },
    { key: "qty", label: "Qty", width: "w-16", inputType: "number" },
    { key: "unit", label: "Unit", width: "w-20", inputType: "select" },
    { key: "prev_rate", label: "Prev. Rate", width: "w-20", readOnly: true },
    { key: "rate", label: "Rate", width: "w-20", inputType: "number" },
    { key: "vat_pct", label: "VAT %", width: "w-16", inputType: "number" },
    { key: "vat_amt", label: "Total VAT", width: "w-20", readOnly: true },
    { key: "net_rate", label: "Net Rate", width: "w-20", readOnly: true },
    { key: "discount", label: "Discount", width: "w-20", inputType: "number" },
    { key: "total", label: "Total Amt", width: "w-20", readOnly: true },
    { key: "wo_disc", label: "W/O Disc", width: "w-20", readOnly: true },
    { key: "cn_amt", label: "CN Amt", width: "w-20", readOnly: true },
    { key: "_action", label: "", width: "w-14", isAction: true },
  ],

  debit_note: [
    { key: "total_qty", label: "Total Qty", width: "w-20", readOnly: true },
    { key: "code", label: "Description", width: "w-44", inputType: "product" },
    { key: "qty", label: "Qty", width: "w-16", inputType: "number" },
    { key: "unit", label: "Unit", width: "w-20", inputType: "select" },
    { key: "prev_rate", label: "Prev. Rate", width: "w-20", readOnly: true },
    { key: "rate", label: "Rate", width: "w-20", inputType: "number" },
    { key: "vat_pct", label: "VAT %", width: "w-16", inputType: "number" },
    { key: "vat_amt", label: "Total VAT", width: "w-20", readOnly: true },
    { key: "net_rate", label: "Net Rate", width: "w-20", readOnly: true },
    { key: "discount", label: "Discount", width: "w-20", inputType: "number" },
    { key: "total", label: "Total Amt", width: "w-20", readOnly: true },
    { key: "wo_disc", label: "W/O Disc", width: "w-20", readOnly: true },
    { key: "dn_amt", label: "DN Amt", width: "w-20", readOnly: true },
    { key: "_action", label: "", width: "w-14", isAction: true },
  ],
};

// ─── Row type ─────────────────────────────────────────────────────────────────

type Row = Record<string, string | number | boolean>;

const makeEmptyRow = (): Row => ({
  product_id: 0,
  product_name: "",
  product_code: "",
  code: "",
  qty: 0,
  unit: "",
  rate: 0,
  amount: 0,
  dis_pct: 0,
  dis_amt: 0,
  tax_pct: 0,
  tax_amt: 0,
  total: 0,
  total_qty: 0,
  prev_rate: 0,
  vat_pct: 0,
  vat_amt: 0,
  net_rate: 0,
  discount: 0,
  wo_disc: 0,
  cn_amt: 0,
  dn_amt: 0,
  selected: false,
  max_qty: 0,
  stock_qty: "",
  stock_unit: "",
  sub_label: "",
  specification: "",
});

// ─── Calculation ──────────────────────────────────────────────────────────────

const round4 = (value: number) =>
  Math.round((value + Number.EPSILON) * 10000) / 10000;

function calcRow(row: Row, taxMode: "exclusive" | "inclusive" = "exclusive"): Row {
  const qty = Number(row.qty) || 0;
  const rate = Number(row.rate) || 0;
  const disPct = Number(row.dis_pct) || 0;
  const taxPct = Number(row.tax_pct) || 0;

  const amount = round4(qty * rate);
  const dis_amt = round4((amount * disPct) / 100);
  const grossAfterDiscount = amount - dis_amt;
  const net =
    taxMode === "inclusive" && taxPct
      ? round4(grossAfterDiscount / (1 + taxPct / 100))
      : round4(grossAfterDiscount);
  const tax_amt =
    taxMode === "inclusive" && taxPct
      ? round4(grossAfterDiscount - net)
      : round4((net * taxPct) / 100);
  const total = taxMode === "inclusive" ? round4(grossAfterDiscount) : round4(net + tax_amt);

  return { ...row, amount, dis_amt, tax_amt, total };
}

const purchaseTypes: PageType[] = [
  "purchase",
  "purchase_order",
  "purchase_return",
];

// ─── Preset item (for purchase_return / any "pick from existing list" mode) ───

export interface PresetItem {
  product_id: number;
  product_name: string;
  product_code?: string;
  qty: number; // available / max qty
  initial_qty?: number;
  unit?: string;
  rate: number;
  tax_pct?: number;
  sub_label?: string; // small grey text under the product name (e.g. "Purchased 10 · Returned 2")
}

// ─── Initial item (free-entry mode prefill, e.g. from a merged Quotation) ─────

export interface InitialItem {
  product_id?: number;
  product_name: string;
  product_code?: string;
  qty: number;
  unit?: string;
  rate: number;
  discount_pct?: number;
  tax_pct?: number;
}

// ─── Props ────────────────────────────────────────────────────────────────────

interface Props {
  type?: PageType;
  onGetItems?: (fn: () => PurchaseOrderItemCreate[]) => void;
  onTotalChange?: (total: number) => void;
  onSubTotalChange?: (subTotal: number) => void;
  onTaxChange?: (tax: number) => void;

  /**
   * Preset-items mode: instead of free product search + "Add New Row",
   * rows are seeded from this list (e.g. items eligible for return on a
   * given Purchase). Each row gets a checkbox; qty is capped at the
   * preset item's `qty`. Pass `[]` to show an explicit empty state, and
   * `undefined`/omit to keep normal free-entry behaviour.
   */
  presetItems?: PresetItem[];
  /** Message shown in the table body when presetItems is an empty array. */
  emptyMessage?: string;
  /** Loading state shown instead of rows / empty message (preset mode only). */
  loadingPreset?: boolean;
  /** Message shown while loadingPreset is true. */
  loadingMessage?: string;
  /** Notifies parent how many preset rows are currently checked + qty>0. */
  onSelectedCountChange?: (count: number) => void;

  /**
   * Free-entry mode only. Seeds the table's editable rows from an external
   * source (e.g. items merged from one or more Quotations). Rows remain
   * fully editable afterwards — this only sets the starting values.
   * Re-seeds whenever this array's identity changes (e.g. after loading a
   * new Quotation), replacing whatever rows are currently in the table.
   * Ignored entirely when presetItems is set.
   */
  initialItems?: InitialItem[];
  toolbarRight?: ReactNode;
  onCreateItemClick?: () => void;
  createItemLabel?: string;
  taxMode?: "exclusive" | "inclusive";
}

// ─── Specification Modal ──────────────────────────────────────────────────────

function SpecificationModal({
  content,
  onDone,
  onClose,
}: {
  content: string;
  onDone: (html: string) => void;
  onClose: () => void;
}) {
  const editor = useEditor({
    extensions: [
      StarterKit,
      TiptapUnderline,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
    ],
    content: content || "<p></p>",
  });

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  const Btn = ({
    onClick,
    active,
    children,
  }: {
    onClick: () => void;
    active?: boolean;
    children: ReactNode;
  }) => (
    <button
      type="button"
      onMouseDown={(e) => { e.preventDefault(); onClick(); }}
      className={`p-1.5 rounded transition-colors ${
        active ? "bg-[#0146AD] text-white" : "text-gray-600 hover:bg-gray-100"
      }`}
    >
      {children}
    </button>
  );

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-60 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200">
          <h3 className="text-sm font-semibold text-gray-800">Specification</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 p-1 rounded hover:bg-gray-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Toolbar */}
        <div className="flex items-center gap-0.5 px-3 py-2 border-b border-gray-100 flex-wrap">
          <Btn onClick={() => editor?.chain().focus().toggleBold().run()} active={editor?.isActive("bold")}>
            <BoldIcon className="w-3.5 h-3.5" />
          </Btn>
          <Btn onClick={() => editor?.chain().focus().toggleItalic().run()} active={editor?.isActive("italic")}>
            <ItalicIcon className="w-3.5 h-3.5" />
          </Btn>
          <Btn onClick={() => editor?.chain().focus().toggleUnderline().run()} active={editor?.isActive("underline")}>
            <UnderlineIcon className="w-3.5 h-3.5" />
          </Btn>
          <Btn onClick={() => editor?.chain().focus().toggleStrike().run()} active={editor?.isActive("strike")}>
            <StrikeIcon className="w-3.5 h-3.5" />
          </Btn>
          <div className="w-px h-5 bg-gray-200 mx-1" />
          <Btn onClick={() => editor?.chain().focus().toggleBulletList().run()} active={editor?.isActive("bulletList")}>
            <ListIcon className="w-3.5 h-3.5" />
          </Btn>
          <Btn onClick={() => editor?.chain().focus().toggleOrderedList().run()} active={editor?.isActive("orderedList")}>
            <ListOrderedIcon className="w-3.5 h-3.5" />
          </Btn>
          <div className="w-px h-5 bg-gray-200 mx-1" />
          <Btn onClick={() => editor?.chain().focus().setTextAlign("left").run()} active={editor?.isActive({ textAlign: "left" })}>
            <AlignLeftIcon className="w-3.5 h-3.5" />
          </Btn>
          <Btn onClick={() => editor?.chain().focus().setTextAlign("center").run()} active={editor?.isActive({ textAlign: "center" })}>
            <AlignCenterIcon className="w-3.5 h-3.5" />
          </Btn>
          <Btn onClick={() => editor?.chain().focus().setTextAlign("right").run()} active={editor?.isActive({ textAlign: "right" })}>
            <AlignRightIcon className="w-3.5 h-3.5" />
          </Btn>
        </div>

        {/* Editor area */}
        <div className="flex-1 overflow-y-auto px-5 py-4 min-h-[200px] [&_.ProseMirror]:outline-none [&_.ProseMirror]:min-h-[180px] [&_.ProseMirror]:text-sm [&_.ProseMirror_p]:my-1 [&_.ProseMirror_ul]:list-disc [&_.ProseMirror_ul]:pl-5 [&_.ProseMirror_ol]:list-decimal [&_.ProseMirror_ol]:pl-5">
          <EditorContent editor={editor} />
        </div>

        {/* Footer */}
        <div className="flex justify-end px-5 py-3 border-t border-gray-200 gap-2">
          <button
            type="button"
            onClick={onClose}
            className="btn-outline px-4 py-1.5 text-sm"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onDone(editor?.getHTML() ?? "")}
            className="btn-blue px-5 py-1.5 text-sm"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function ProductTable({
  type = "billing",
  onGetItems,
  onTotalChange,
  onSubTotalChange,
  onTaxChange,
  presetItems,
  emptyMessage = "No items available.",
  loadingPreset = false,
  loadingMessage = "Loading items...",
  onSelectedCountChange,
  initialItems,
  toolbarRight,
  onCreateItemClick,
  createItemLabel = "Create New Item",
  taxMode = "exclusive",
}: Props) {
  const isPresetMode = presetItems !== undefined;
  const cols = isPresetMode ? presetCols : (columnConfig[type] ?? standardCols);
  const { units } = useUnits();
  const forPurchase = purchaseTypes.includes(type);
  const defaultUnitName =
    units.find((unit) =>
      [unit.name, unit.symbol, unit.short_name]
        .filter(Boolean)
        .some((value) => String(value).trim().toLowerCase() === "nos"),
    )?.name ?? "Nos";

  const [rows, setRows] = useState<Row[]>(isPresetMode ? [] : [makeEmptyRow()]);
  const [specRowIdx, setSpecRowIdx] = useState<number | null>(null);

  // ── Seed rows from presetItems whenever the list changes ─────────────────
  useEffect(() => {
    if (!isPresetMode) return;
    setRows(
      (presetItems ?? []).map((p) => ({
        ...makeEmptyRow(),
        product_id: p.product_id,
        product_name: p.product_name,
        product_code: p.product_code ?? "",
        code: p.product_name,
        sub_label: p.sub_label ?? "",
        max_qty: p.qty,
        qty: p.initial_qty ?? 0,
        unit: p.unit || defaultUnitName,
        rate: p.rate,
        tax_pct: p.tax_pct ?? 0,
        dis_pct: 0,
        selected: Boolean(p.initial_qty),
      })),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetItems, isPresetMode]);

  // ── Seed rows from initialItems (free-entry mode only) ───────────────────
  // Replaces current rows whenever a new initialItems array arrives (e.g.
  // after loading/merging Quotation(s)). Rows are plain editable rows
  // afterwards, same as manually-added ones.
  useEffect(() => {
    if (isPresetMode) return;
    if (!initialItems || initialItems.length === 0) return;
    setRows(
      initialItems.map((it) =>
        calcRow({
          ...makeEmptyRow(),
          product_id: it.product_id ?? 0,
          product_name: it.product_name,
          product_code: it.product_code ?? "",
          code: it.product_name,
          qty: it.qty,
          unit: it.unit || defaultUnitName,
          rate: it.rate,
          dis_pct: it.discount_pct ?? 0,
          tax_pct: it.tax_pct ?? 0,
        }, taxMode),
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialItems, isPresetMode, taxMode]);

  useEffect(() => {
    setRows((prev) => prev.map((row) => calcRow(row, taxMode)));
  }, [taxMode]);

  // ── Expose getItems to parent ─────────────────────────────────────────────
  useEffect(() => {
    if (!onGetItems) return;
    onGetItems(() =>
      rows
        .filter(
          (r) =>
            Number(r.product_id) !== 0 &&
            (!isPresetMode || (r.selected && Number(r.qty) > 0)),
        )
        .map((r) => ({
          product_id: Number(r.product_id),
          product_name: String(r.product_name || r.code),
          product_code: String(r.product_code || ""),
          qty: Number(r.qty),
          unit: String(r.unit || "Nos"),
          rate: Number(r.rate),
          discount_pct: Number(r.dis_pct),
          tax_pct: Number(r.tax_pct),
          specification: String(r.specification || ""),
        })),
    );
  }, [rows, onGetItems, isPresetMode]);

  // ── Notify parent of totals (only counts selected rows in preset mode) ───
  useEffect(() => {
    const activeRows = isPresetMode
      ? rows.filter((r) => r.selected && Number(r.qty) > 0)
      : rows;
    const subTotal = activeRows.reduce(
      (sum, r) => {
        const grossAfterDiscount = (Number(r.amount) || 0) - (Number(r.dis_amt) || 0);
        const net = taxMode === "inclusive"
          ? grossAfterDiscount - (Number(r.tax_amt) || 0)
          : grossAfterDiscount;
        return sum + net;
      },
      0,
    );
    const taxAmount = activeRows.reduce(
      (sum, r) => sum + (Number(r.tax_amt) || 0),
      0,
    );
    const total = activeRows.reduce(
      (sum, r) => sum + (Number(r.total) || 0),
      0,
    );
    onTotalChange?.(total);
    onSubTotalChange?.(subTotal);
    onTaxChange?.(taxAmount);
    onSelectedCountChange?.(activeRows.length);
  }, [
    rows,
    onTotalChange,
    onSubTotalChange,
    onTaxChange,
    onSelectedCountChange,
    isPresetMode,
    taxMode,
  ]);

  // ── Product selected (free-entry mode only) ───────────────────────────────
  const handleProductSelect = (rowIdx: number, product: any) => {
    setRows((prev) =>
      prev.map((r, i) => {
        if (i !== rowIdx) return r;
        return calcRow({
          ...r,
          product_id: product.id,
          product_name: product.name,
          product_code: product.code ?? "",
          code: product.name,
          rate: forPurchase
            ? (product.purchase_cost ?? 0)
            : (product.selling_price_exc_tax ?? 0),
          unit: product.unit_name || defaultUnitName,
          stock_qty: product.stock_qty ?? "",
          stock_unit: product.stock_unit || product.unit_name || defaultUnitName,
          dis_pct: 0,
          tax_pct: forPurchase                              // ✅ fixed
            ? (product.purchase_tax_percent ?? 0)
            : (product.sale_tax_percent ?? 0),
        }, taxMode);
      }),
    );
  };

  const updateRow = (index: number, key: string, value: string | number) =>
    setRows((prev) =>
      prev.map((r, i) => {
        if (i !== index) return r;
        let next = { ...r, [key]: value };
        if (isPresetMode && key === "qty") {
          const max = Number(r.max_qty) || 0;
          const clamped = Math.min(Math.max(Number(value) || 0, 0), max);
          next = { ...next, qty: clamped, selected: clamped > 0 };
        }
        return calcRow(next, taxMode);
      }),
    );

  const toggleSelected = (index: number) =>
    setRows((prev) =>
      prev.map((r, i) => {
        if (i !== index) return r;
        const nextSelected = !r.selected;
        const max = Number(r.max_qty) || 0;
        return calcRow({
          ...r,
          selected: nextSelected,
          qty: nextSelected ? (Number(r.qty) > 0 ? r.qty : max) : 0,
        }, taxMode);
      }),
    );

  const addRow = () => {
    const last = rows[rows.length - 1];
    if (last && (!last.product_id || last.product_id === 0)) {
      toast.error("Please choose an item & enter quantity", {
        position: "top-right",
        duration: 2500,
      });
      return;
    }
    if (last && Number(last.qty) <= 0) {
      toast.error("Please enter quantity before adding a new row", {
        position: "top-right",
        duration: 2500,
      });
      return;
    }
    setRows((prev) => [...prev, makeEmptyRow()]);
  };
  const deleteRow = (index: number) =>
    setRows((prev) =>
      prev.length === 1 ? [makeEmptyRow()] : prev.filter((_, i) => i !== index),
    );

  const fmt = (v: string | number | boolean) =>
    typeof v === "number" ? v.toFixed(2) : String(v);

  return (
    <div className="space-y-0">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        {isPresetMode ? (
          <span className="text-xs text-gray-400">
            Select items above to add them to this return.
          </span>
        ) : onCreateItemClick ? (
          <button
            type="button"
            onClick={onCreateItemClick}
            className="flex items-center gap-1 text-sm font-semibold text-[#0146AD] transition-opacity hover:opacity-80"
          >
            <span className="text-lg leading-none">+</span>
            {createItemLabel}
          </button>
        ) : (
          <span />
        )}

        {toolbarRight && <div className="ml-auto">{toolbarRight}</div>}
      </div>

      <div className="border border-gray-200 rounded-t-lg overflow-x-auto">
        <table className="w-full text-xs min-w-max border-separate border-spacing-0">
          <thead>
            <tr className="bg-[#f0f4fa] text-gray-500 text-[11px] font-semibold uppercase tracking-wide">
              {!isPresetMode && (
                <th className="px-3 py-2 text-left w-8 border-b border-r border-gray-200">
                  #
                </th>
              )}
              {cols.map((col) =>
                col.isAction || col.isSelect ? (
                  col.isSelect ? (
                    <th
                      key={col.key}
                      className="px-3 py-2 text-left w-8 border-b border-r border-gray-200"
                    >
                      ✓
                    </th>
                  ) : null
                ) : (
                  <th
                    key={col.key}
                    className={`px-3 py-2 text-left border-b border-r border-gray-200 ${col.width ?? ""}`}
                  >
                    {col.label}
                  </th>
                ),
              )}
              {!isPresetMode && (
                <th className="px-3 py-2 w-14 border-b border-gray-200" />
              )}
            </tr>
          </thead>

          <tbody>
            {/* ── Preset mode: loading / empty states ───────────────────── */}
            {isPresetMode && loadingPreset && (
              <tr>
                <td
                  colSpan={cols.length}
                  className="px-3 py-8 text-center text-gray-400 border-b border-gray-200"
                >
                  {loadingMessage}
                </td>
              </tr>
            )}
            {isPresetMode && !loadingPreset && rows.length === 0 && (
              <tr>
                <td
                  colSpan={cols.length}
                  className="px-3 py-8 text-center text-gray-400 border-b border-gray-200"
                >
                  {emptyMessage}
                </td>
              </tr>
            )}

            {(!isPresetMode || (!loadingPreset && rows.length > 0)) &&
              rows.map((row, rowIdx) => (
                <tr
                  key={rowIdx}
                  className={`hover:bg-blue-50/30 transition-colors ${isPresetMode && row.selected ? "bg-blue-50/40" : ""}`}
                >
                  {!isPresetMode && (
                    <td className="px-3 py-1.5 text-gray-400 text-[11px] border-b border-r border-gray-200">
                      {rowIdx + 1}
                    </td>
                  )}

                  {cols.map((col) => {
                    if (col.isSelect) {
                      return (
                        <td
                          key={col.key}
                          className="px-3 py-1.5 border-b border-r border-gray-200"
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(row.selected)}
                            onChange={() => toggleSelected(rowIdx)}
                            className="w-4 h-4"
                          />
                        </td>
                      );
                    }

                    if (col.isAction) return null;

                    const val = row[col.key] ?? "";

                    if (col.readOnly) {
                      return (
                        <td
                          key={col.key}
                          className="px-3 py-1.5 text-gray-400 text-right border-b border-r border-gray-200 bg-gray-50"
                        >
                          {fmt(val as number)}
                        </td>
                      );
                    }

                    if (col.inputType === "product") {
                      if (isPresetMode) {
                        return (
                          <td
                            key={col.key}
                            className="px-3 py-1.5 border-b border-r border-gray-200 min-w-[160px]"
                          >
                            <div className="font-medium text-gray-700">
                              {row.product_name}
                            </div>
                            {row.sub_label ? (
                              <div className="text-[10px] text-gray-400">
                                {String(row.sub_label)}
                              </div>
                            ) : row.product_code ? (
                              <div className="text-[10px] text-gray-400">
                                {row.product_code}
                              </div>
                            ) : null}
                          </td>
                        );
                      }
                      const hasSelectedProduct = Number(row.product_id || 0) !== 0;
                      const productLabel = [
                        row.product_name || row.code,
                        row.product_code,
                      ]
                        .filter(Boolean)
                        .join(" - ");
                      const itemColorClass =
                        Number(row.stock_qty ?? 0) <= 0
                          ? "text-red-600"
                          : "text-slate-700";
                      return (
                        <td
                          key={col.key}
                          className="px-1 py-1 border-b border-r border-gray-200"
                        >
                          {hasSelectedProduct ? (
                            <div className="flex min-h-7 items-center justify-between gap-2 px-2 text-sm">
                              <span className={`truncate font-medium ${itemColorClass}`}>
                                {productLabel}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setRows((prev) =>
                                    prev.map((r, i) => (i === rowIdx ? makeEmptyRow() : r)),
                                  )
                                }
                                className="shrink-0 rounded px-1 text-lg font-semibold leading-none text-slate-500 hover:bg-slate-100 hover:text-red-600"
                                aria-label="Clear item"
                              >
                                x
                              </button>
                            </div>
                          ) : (
                            <ProductSearchInput
                              value={String(val)}
                              forPurchase={forPurchase}
                              onSelect={(product) =>
                                handleProductSelect(rowIdx, product)
                              }
                            />
                          )}
                        </td>
                      );
                    }

                    if (col.inputType === "select" && col.key === "unit") {
                      return (
                        <td
                          key={col.key}
                          className="px-1 py-1 border-b border-r border-gray-200"
                        >
                          <select
                            value={String(val || defaultUnitName)}
                            onChange={(e) =>
                              updateRow(rowIdx, col.key, e.target.value)
                            }
                            className="w-full border-0 px-2 py-1 text-xs focus:outline-none bg-transparent"
                          >
                            {units.length === 0 ? (
                              <option>Nos</option>
                            ) : (
                              units.map((u) => (
                                <option key={u.id} value={u.name}>
                                  {u.symbol || u.short_name || u.name}
                                </option>
                              ))
                            )}
                          </select>
                        </td>
                      );
                    }

                    if (col.key === "qty" && isPresetMode) {
                      return (
                        <td
                          key={col.key}
                          className="px-1 py-1 border-b border-r border-gray-200"
                        >
                          <input
                            type="number"
                            min={0}
                            max={Number(row.max_qty) || 0}
                            value={val as number}
                            onChange={(e) =>
                              updateRow(rowIdx, col.key, Number(e.target.value))
                            }
                            className="w-full border-0 bg-transparent px-2 py-1 text-xs text-right focus:outline-none"
                          />
                        </td>
                      );
                    }

                    return (
                      <td
                        key={col.key}
                        className="px-1 py-1 border-b border-r border-gray-200"
                      >
                        <input
                          type={col.inputType === "number" ? "number" : "text"}
                          value={val as string | number}
                          onChange={(e) =>
                            updateRow(
                              rowIdx,
                              col.key,
                              col.inputType === "number"
                                ? Number(e.target.value)
                                : e.target.value,
                            )
                          }
                          className={`w-full border-0 bg-transparent px-2 py-1 text-xs focus:outline-none
                            placeholder:text-gray-300 ${col.inputType === "number" ? "text-right" : ""}`}
                        />
                      </td>
                    );
                  })}

                  {!isPresetMode && (
                    <td className="px-2 py-1 text-right border-b border-gray-200">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => deleteRow(rowIdx)}
                          className="text-red-400 hover:text-red-600 p-1 rounded hover:bg-red-50 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setSpecRowIdx(rowIdx)}
                          className={`relative p-1 rounded transition-colors ${row.specification ? "text-[#0146AD] hover:bg-blue-50" : "text-gray-400 hover:text-gray-600 hover:bg-gray-100"}`}
                          title="Specification"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          {row.specification && (
                            <span className="absolute top-0 right-0 w-1.5 h-1.5 rounded-full bg-[#0146AD]" />
                          )}
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      <div className="border border-t-0 border-gray-200 rounded-b-lg px-3 py-2 flex items-center justify-between bg-white">
        {isPresetMode ? (
          <span className="text-xs text-gray-400">
            Selected rows are included in this document.
          </span>
        ) : (
          <button
            type="button"
            onClick={addRow}
            className="flex items-center gap-1.5 text-xs font-semibold text-[#0146AD] transition-opacity hover:opacity-80"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#0146AD] text-sm leading-none">
              +
            </span>
            Add New Row
          </button>
        )}
        <span className="text-xs text-gray-500 font-medium border border-[#0146AD] px-3 py-1 rounded">
          {isPresetMode
            ? `Selected : ${rows.filter((r) => r.selected && Number(r.qty) > 0).length} Nos`
            : `Total Items : ${rows.length} Nos`}
        </span>
      </div>

      {specRowIdx !== null && (
        <SpecificationModal
          content={String(rows[specRowIdx]?.specification || "")}
          onDone={(html) => {
            setRows((prev) =>
              prev.map((r, i) => (i === specRowIdx ? { ...r, specification: html } : r)),
            );
            setSpecRowIdx(null);
          }}
          onClose={() => setSpecRowIdx(null)}
        />
      )}
    </div>
  );
}
