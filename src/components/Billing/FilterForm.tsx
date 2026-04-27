import { formConfig } from "../../config/formConfig";
import FormField from "../common/FormField";

export default function FormRenderer({ type }) {
  const config = formConfig[type] || formConfig.billing;

  // 🔥 STOCK CUSTOM UI
  if (config.custom === "stock") {
    return (
      <div className="space-y-3">
        <div className="flex justify-between">
          <input className="input w-[250px]" placeholder="Search..." />

          <div className="text-xs flex gap-2">
            <span>1</span>
            <span className="bg-blue-600 text-white px-2">2</span>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-3">
          <select className="input"><option>Category</option></select>
          <select className="input"><option>Status</option></select>
        </div>
      </div>
    );
  }

  // 🔥 NORMAL FORMS
  return (
    <div className="space-y-3">

      {/* sections support */}
      {config.sections
        ? config.sections.map((sec, i) => (
            <div key={i} className={`grid grid-cols-${config.grid} gap-3`}>
              {sec.fields.map((f, j) => (
                <FormField key={j} field={f} />
              ))}
            </div>
          ))
        : (
          <div className={`grid grid-cols-${config.grid} gap-3`}>
            {config.fields.map((f, i) => (
              <div key={i} className={f.colSpan ? `col-span-${f.colSpan}` : ""}>
                <FormField field={f} />
              </div>
            ))}
          </div>
        )}

    </div>
  );
}