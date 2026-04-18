// components/common/ModuleTabs.tsx

const tabs = [
  "Billing",
  "Transaction History",
  "Stock",
  "Sales Return",
  "Quotation",
  "Sales Order",
  "Delivery Note",
  "Proforma Invoice",
  "Ledger Fund",
  "Credit Note",
];

export default function ModuleTabs() {
  return (
    <div className="flex gap-6 border-b border-gray-300 text-sm">
      {tabs.map((tab, i) => (
        <div
          key={i}
          className={`pb-2 cursor-pointer ${
            i === 0
              ? "border-b-2 border-gray text-[#0146AD]"
              : "text-gray-500"
          }`}
        >
          {tab}
        </div>
      ))}
    </div>
  );
}