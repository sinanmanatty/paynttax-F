import { useNavigate } from "react-router-dom";

import Layout from "../../../components/layout/Layout";
import ClassicTemplate from "../../../components/print/templates/invoice/ClassicTemplate";
import ModernTemplate from "../../../components/print/templates/invoice/ModernTemplate";
import CompactTemplate from "../../../components/print/templates/invoice/CompactTemplate";
import ThermalTemplate from "../../../components/print/templates/thermal/ThermalTemplate";
import { invoiceData } from "../../../components/print/templates/invoice/invoiceTemplateData";
import {
  usePrintSettings,
  type InvoiceTemplate,
} from "../../../context/PrintSettingsContext";

const categories = [
  "Invoice",
  "Purchase",
  "Quotation",
  "RFQ Issued",
  "Sale Return",
  "Purchase Return",
  "Sale Order",
  "Purchase Order",
  "Delivery Note",
];

const templates: {
  id: InvoiceTemplate;
  name: string;
  component: React.ReactNode;
}[] = [
  {
    id: "classic",
    name: "Template 1",
    component: <ClassicTemplate {...invoiceData} />,
  },
  {
    id: "modern",
    name: "Template 2",
    component: <ModernTemplate {...invoiceData} />,
  },
  {
    id: "compact",
    name: "Template 3",
    component: <CompactTemplate {...invoiceData} />,
  },
  {
    id: "thermal",
    name: "Template 4",
    component: <ThermalTemplate {...invoiceData} />,
  },
];

export default function ChooseTemplatePage() {
  const navigate = useNavigate();
  const { settings, updateSetting } = usePrintSettings();

  const handleSaveAndUpdate = () => {
    navigate("/settings/print");
  };

  return (
    <Layout>
      <div className="min-h-screen bg-white px-8 py-8">
        <div className="mb-10 flex items-center justify-between">
          <h1 className="text-[20px] font-semibold text-slate-800">
            Choose Template
          </h1>

          <button
            type="button"
            onClick={() => navigate("/settings/print/template-designer")}
            className="rounded-lg bg-[#0072bc] px-7 py-3 font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#005f9e] hover:shadow-md active:translate-y-0"
          >
            Design a Template
          </button>
        </div>

        <div className="scrollbar-hide mb-9 flex gap-4 overflow-x-auto pb-4">
          {categories.map((category) => (
            <button
              key={category}
              type="button"
              className="shrink-0 rounded-full border border-slate-200 bg-white px-7 py-4 text-[16px] font-semibold text-slate-700 shadow-sm"
            >
              {category}
            </button>
          ))}
        </div>

        <div className="grid gap-x-20 gap-y-8 md:grid-cols-2 xl:grid-cols-4">
          {templates.map((template) => {
            const selected = settings.invoiceTemplate === template.id;

            return (
              <button
                key={template.id}
                type="button"
                onClick={() => updateSetting("invoiceTemplate", template.id)}
                className={`overflow-hidden rounded-lg border bg-white text-left shadow-sm transition hover:-translate-y-1 hover:shadow-lg ${
                  selected
                    ? "border-[#0072bc] ring-2 ring-[#0072bc]/20"
                    : "border-gray-300"
                }`}
              >
                <div className="flex h-[450px] items-start justify-center overflow-hidden bg-white px-4 pt-4">
                  <div className="h-[360px] w-[230px] overflow-hidden bg-white">
                    <div className="origin-top-left scale-[0.42]">
                      <div className="w-[540px]">{template.component}</div>
                    </div>
                  </div>
                </div>

                <div className="border-t bg-white px-4 py-7 text-center">
                  <h2 className="text-[22px] font-bold text-slate-800">
                    {template.name}
                  </h2>

                  {selected && (
                    <p className="mt-3 text-sm font-semibold text-[#0072bc]">
                      Selected
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-8 flex items-center justify-end gap-3 border-t pt-5">
          <button
            type="button"
            onClick={() => navigate("/settings/print")}
            className="rounded-lg border border-gray-300 bg-white px-6 py-3 font-semibold text-slate-700 transition-all duration-200 hover:bg-gray-50 hover:shadow-sm"
          >
            Back
          </button>

          <button
            type="button"
            onClick={handleSaveAndUpdate}
            className="rounded-lg bg-[#0072bc] px-6 py-3 font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#005f9e] hover:shadow-md active:translate-y-0"
          >
            Save and Update
          </button>
        </div>
      </div>
    </Layout>
  );
}