type PartyExpandedDetailsProps = {
  party: {
    ledger_name?: string;
    ledger_code?: string;
    ledger_local_name?: string;
    account_group?: string;
    address?: string;
    local_address?: string;
    trn?: string;
    zipcode?: string;
    phone_number?: string;
    phone?: string;
    mobile?: string;
    email?: string;
    country?: string;
    state?: string;
    opening_balance?: number;
    opening_type?: string;
    maintain_billwise?: boolean;
    is_vendor?: boolean;
    is_customer?: boolean;
    is_auto_created?: boolean;
    status?: string;
  };
  type: "customer" | "supplier";
};

const display = (value: unknown) =>
  value === null || value === undefined || value === "" ? "-" : String(value);

export default function PartyExpandedDetails({
  party,
  type,
}: PartyExpandedDetailsProps) {
  const isCustomer = type === "customer";
  const details = [
    { label: isCustomer ? "Customer Name" : "Supplier Name", value: party.ledger_name },
    { label: "Ledger Code", value: party.ledger_code },
    { label: "Ledger Local Name", value: party.ledger_local_name },
    { label: "Account Group", value: party.account_group },
    { label: "Address", value: party.address },
    { label: "Local Address", value: party.local_address },
    { label: "Tax Registration Number", value: party.trn },
    { label: "Zipcode", value: party.zipcode },
    { label: "Phone Number", value: party.phone_number },
    { label: "Phone", value: party.phone },
    { label: "Mobile", value: party.mobile },
    { label: "Email", value: party.email },
    { label: "Country", value: party.country },
    { label: "State", value: party.state },
    {
      label: "Opening Balance",
      value: `${display(party.opening_balance ?? 0)}${party.opening_type ? ` (${party.opening_type})` : ""}`,
    },
    { label: "Maintain BillWise", value: party.maintain_billwise ? "Yes" : "No" },
    {
      label: "Relationship",
      value: isCustomer
        ? party.is_vendor || party.is_auto_created
          ? "Customer & Supplier"
          : "Customer"
        : party.is_customer || party.is_auto_created
          ? "Supplier & Customer"
          : "Supplier",
    },
    { label: "Status", value: party.status },
  ];

  return (
    <div className="mx-auto w-[94%] max-w-[1550px] py-2 text-xs">
      <h3 className="mb-2 text-sm font-semibold text-[#0d254b]">
        {isCustomer ? "Customer Details" : "Supplier Details"}
      </h3>
      <div className="grid grid-cols-1 gap-x-8 gap-y-1.5 rounded-md border border-slate-300 px-5 py-3 sm:grid-cols-2 xl:grid-cols-3">
        {details.map((item) => (
          <div
            key={item.label}
            className="grid min-w-0 grid-cols-[132px_minmax(0,1fr)] items-baseline gap-3 leading-5"
          >
            <p className="truncate font-semibold text-[#0d254b]">{item.label}</p>
            <p className="break-words text-slate-600">{display(item.value)}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
