export type CountryOwnerDraft = {
  is_owner: boolean;
  legal_name: string;
  tax_number: string;
};

export const ownerDraftFrom = (row: {
  is_country_owner?: boolean | null;
  legal_name?: string | null;
  tax_number?: string | null;
} | null): CountryOwnerDraft => ({
  is_owner: Boolean(row?.is_country_owner),
  legal_name: row?.legal_name ?? "",
  tax_number: row?.tax_number ?? "",
});

export const ownerDraftChanged = (a: CountryOwnerDraft, b: CountryOwnerDraft) =>
  a.is_owner !== b.is_owner || a.legal_name.trim() !== b.legal_name.trim() || a.tax_number.trim() !== b.tax_number.trim();

type Props = {
  country?: string | null;
  value: CountryOwnerDraft;
  onChange: (next: CountryOwnerDraft) => void;
  disabled?: boolean;
};

const inputClass =
  "w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-[#0146AD] focus:outline-none focus:ring-1 focus:ring-[#0146AD] disabled:bg-gray-100";

/**
 * Administrator: country ownership and invoicing details of a Super Admin.
 * Part of the Edit Super Admin form; saved by its UPDATE button.
 */
export default function CountryOwnerSection({ country, value, onChange, disabled = false }: Props) {
  const place = country || "this Super Admin's country";
  const set = (patch: Partial<CountryOwnerDraft>) => onChange({ ...value, ...patch });

  return (
    <section className="mt-6 space-y-3 border-t border-gray-200 pt-4 text-sm">
      <div>
        <h2 className="text-base font-semibold">Billing &amp; territory</h2>
        <p className="text-xs text-gray-500">Used on subscription payments this Super Admin records.</p>
      </div>
      <label className="flex cursor-pointer items-start gap-3 rounded-md border border-gray-200 p-3 hover:bg-gray-50">
        <input
          type="checkbox"
          className="mt-0.5 h-4 w-4"
          checked={value.is_owner}
          disabled={disabled}
          onChange={(e) => set({ is_owner: e.target.checked })}
        />
        <span>
          <span className="block font-medium text-gray-900">Country owner for {place}</span>
          <span className="block text-xs text-gray-500">
            New self sign-ups from {place} are assigned to this Super Admin, who is emailed about each new trial.
            One owner per country.
          </span>
        </span>
      </label>
      <div>
        <label className="mb-1 block text-xs font-semibold text-gray-600" htmlFor="owner-legal">
          Legal business name (on invoices)
        </label>
        <input id="owner-legal" className={inputClass} value={value.legal_name} maxLength={200} disabled={disabled}
          placeholder="e.g. Paynttek Solutions Pvt Ltd" onChange={(e) => set({ legal_name: e.target.value })} />
      </div>
      <div>
        <label className="mb-1 block text-xs font-semibold text-gray-600" htmlFor="owner-tax">
          Tax registration number (GSTIN / TRN / VAT)
        </label>
        <input id="owner-tax" className={inputClass} value={value.tax_number} maxLength={40} disabled={disabled}
          onChange={(e) => set({ tax_number: e.target.value.toUpperCase() })} />
      </div>
    </section>
  );
}
