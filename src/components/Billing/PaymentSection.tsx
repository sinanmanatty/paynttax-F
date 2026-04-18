// components/billing/PaymentSection.tsx

export default function PaymentSection() {
  return (
    <div className="space-y-3">

      <div className="grid grid-cols-3 gap-3">
        <select className="input h-9 text-sm">
          <option>CASH</option>
        </select>

        <input className="input h-9 text-sm" placeholder="Amount / %" />

        <select className="input h-9 text-sm">
          <option>AED</option>
        </select>
      </div>

      <textarea
        className="input w-full h-20 text-sm"
        placeholder="Add any internal remarks here..."
      />

    </div>
  );
}