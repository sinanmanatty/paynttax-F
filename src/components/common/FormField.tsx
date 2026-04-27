// components/FormField.tsx

export default function FormField({ field }) {
  if (field.type === "input")
    return <input className="input" placeholder={field.placeholder} />;

  if (field.type === "select")
    return (
      <select className="input">
        <option>{field.placeholder}</option>
      </select>
    );

  if (field.type === "date")
    return (
      <div>
        <p className="text-xs mb-1">{field.label}</p>
        <input type="date" className="input" />
      </div>
    );

  if (field.type === "checkbox")
    return (
      <div className="flex items-center gap-2">
        <input type="checkbox" />
        <span>{field.label}</span>
      </div>
    );

  if (field.type === "toggle")
    return (
      <div className="col-span-4 flex items-center gap-3">
        <span>VAT Exclusive</span>
        <div className="w-10 h-5 bg-blue-600 rounded-full relative">
          <div className="w-4 h-4 bg-white absolute right-1 top-0.5 rounded-full" />
        </div>
        <span>VAT Inclusive</span>
      </div>
    );

  if (field.type === "buttons")
    return (
      <div className="flex gap-2">
        <button className="btn-blue">Filter</button>
        <button className="border px-3">Clear</button>
      </div>
    );

  return null;
}