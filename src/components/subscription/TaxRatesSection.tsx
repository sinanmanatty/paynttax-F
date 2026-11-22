import { useEffect, useState } from "react";
import {
  apiErrorMessage,
  getTaxRates,
  saveTaxRate,
  titleCase,
  type TaxRate,
} from "../../services/subscriptionService";

const inputClass =
  "w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-[#0146AD] focus:outline-none disabled:bg-gray-100";

type Row = { country: string; tax_label: string; rate: string; saved: boolean };

/** Administrator: tax charged on subscription payments, per company country. */
export default function TaxRatesSection() {
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = () =>
    getTaxRates()
      .then((rates: TaxRate[]) =>
        setRows(rates.map((r) => ({ country: titleCase(r.country), tax_label: r.tax_label, rate: String(r.rate), saved: true }))),
      )
      .catch((err) => setError(apiErrorMessage(err, "Could not load tax rates.")));

  useEffect(() => {
    load();
  }, []);

  const update = (index: number, key: keyof Row, value: string) =>
    setRows((list) => list.map((r, i) => (i === index ? { ...r, [key]: value, saved: false } : r)));

  const save = async (row: Row) => {
    const rate = Number(row.rate);
    if (!row.country.trim() || !row.tax_label.trim() || !(rate >= 0 && rate <= 100)) {
      setError("Each row needs a country, a tax name and a rate from 0 to 100.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await saveTaxRate({ country: row.country.trim(), tax_label: row.tax_label.trim(), rate });
      setNotice(`${row.country} saved. Applies to payments recorded from now on.`);
      await load();
    } catch (err) {
      setError(apiErrorMessage(err, "Could not save the tax rate."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="border-t border-gray-200 px-4 py-4 text-sm">
      <h2 className="text-base font-semibold text-gray-800">Tax on subscriptions</h2>
      <p className="mb-3 text-xs text-gray-500">
        Plan prices exclude tax. When a payment is recorded, this rate is added by the company's country and saved
        with the payment; changing a rate never changes payments already recorded.
      </p>
      {error && <p className="mb-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-red-700">{error}</p>}
      {notice && <p className="mb-2 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-green-700">{notice}</p>}
      <div className="grid max-w-2xl grid-cols-[1fr_100px_90px_auto] items-center gap-2">
        <span className="text-xs text-gray-500">Country</span>
        <span className="text-xs text-gray-500">Tax name</span>
        <span className="text-xs text-gray-500">Rate %</span>
        <span />
        {rows.map((row, index) => (
          <RowInputs key={index} row={row} busy={busy}
            onChange={(key, value) => update(index, key, value)} onSave={() => save(row)} />
        ))}
      </div>
      <button
        type="button"
        className="mt-2 text-xs font-semibold text-[#0146AD] hover:underline"
        disabled={busy}
        onClick={() => setRows((list) => [...list, { country: "", tax_label: "VAT", rate: "", saved: false }])}
      >
        + Add country
      </button>
    </section>
  );
}

function RowInputs({
  row,
  busy,
  onChange,
  onSave,
}: {
  row: Row;
  busy: boolean;
  onChange: (key: keyof Row, value: string) => void;
  onSave: () => void;
}) {
  return (
    <>
      <input className={inputClass} value={row.country} disabled={busy || (row.saved && row.country !== "")}
        aria-label="Country" onChange={(e) => onChange("country", e.target.value)} />
      <input className={inputClass} value={row.tax_label} maxLength={16} disabled={busy}
        aria-label="Tax name" onChange={(e) => onChange("tax_label", e.target.value)} />
      <input className={inputClass} type="number" min={0} max={100} step="0.01" value={row.rate} disabled={busy}
        aria-label="Rate" onChange={(e) => onChange("rate", e.target.value)} />
      <button type="button" disabled={busy || row.saved}
        className="rounded-md bg-[#0146AD] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40"
        onClick={onSave}>
        Save
      </button>
    </>
  );
}
