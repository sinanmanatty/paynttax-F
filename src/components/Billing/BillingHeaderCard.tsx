// components/billing/BillingHeaderCard.tsx

export default function BillingHeaderCard() {
  return (
    <div className="flex justify-between items-start p-4  border-gray-200 r overflow-hidden border-b">

      {/* LEFT */}
      <div>
        <h2 className="text-lg font-semibold">Billing</h2>
        <p className="font-medium">ABC Trading Co.</p>
        <p className="text-sm text-gray-500">
          Branch: Dubai Main · +971 4 000 000 · billing@abctrading.com
        </p>
      </div>

      {/* RIGHT */}
      <div className="flex gap-2">
        <button className="btn-orange">Drafts</button>
        <button className="btn-blue">+ Quick Create</button>
        <button className="btn-cyan">Refresh</button>
      </div>

    </div>
  );
}