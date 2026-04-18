// components/billing/BillingForm.tsx

export default function BillingForm() {
  return (
    <div className="grid grid-cols-4 gap-3">

      <input className="input" defaultValue="CUST-8821" />
      <select className="input"><option>Select Customer</option></select>
      <input className="input" placeholder="TRN No" />
      <input className="input" placeholder="Phone No" />

      <input className="input" placeholder="Scan Item..." />
      <select className="input"><option>Ahmad Khalil</option></select>
      <input className="input" placeholder="Email" />

      {/* VAT */}
      <div className="col-span-4 flex items-center gap-3">
        <span>VAT Exclusive</span>
        <div className="w-10 h-5 bg-blue-600 rounded-full relative">
          <div className="w-4 h-4 bg-white rounded-full absolute right-1 top-0.5" />
        </div>
        <span>VAT Inclusive</span>
      </div>

    </div>
  );
}