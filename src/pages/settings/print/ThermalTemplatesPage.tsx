import { useNavigate } from "react-router-dom";

import Layout from "../../../components/layout/Layout";
import {
  usePrintSettings,
  type ThermalTemplate,
} from "../../../context/PrintSettingsContext";

const thermalTemplates: {
  id: ThermalTemplate;
  name: string;
  variant: "center" | "arabic" | "rpt" | "boxed" | "logo" | "instore";
}[] = [
  { id: "thermal_template_1", name: "Template 1", variant: "center" },
  { id: "thermal_template_2", name: "Template 2", variant: "arabic" },
  { id: "thermal_template_3", name: "Template 3", variant: "rpt" },
  { id: "thermal_template_4", name: "Template 4", variant: "boxed" },
  { id: "thermal_template_5", name: "Template 5", variant: "logo" },
  { id: "thermal_template_6", name: "Template 6", variant: "instore" },
];

export default function ThermalTemplatesPage() {
  const navigate = useNavigate();
  const { settings, updateSetting } = usePrintSettings();

  return (
    <Layout>
      <div className="min-h-screen bg-[#f5f7fb] px-6 py-6">
        <div className="rounded-2xl bg-white px-6 py-6 shadow-sm">
          <div className="mb-10 flex items-center justify-between">
            <h1 className="text-[18px] font-semibold text-slate-900">
              Select Thermal Template
            </h1>

            <button
              type="button"
              onClick={() => navigate("/settings/print/thermal-designer")}
              className="rounded-lg bg-[#0072bc] px-7 py-3 font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#005f9e] hover:shadow-md active:translate-y-0"
            >
              + New Custom Template
            </button>
          </div>

          <div className="mb-6 flex items-center gap-3">
            <span className="h-7 w-1 rounded-full bg-slate-500" />

            <h2 className="text-[18px] font-bold text-slate-900">
              Professional Presets
            </h2>
          </div>

          <div className="grid gap-x-16 gap-y-10 md:grid-cols-2 xl:grid-cols-5">
            {thermalTemplates.map((template) => {
              const selected = settings.thermalTemplate === template.id;

              return (
                <button
                  key={template.id}
                  type="button"
                  onClick={() => updateSetting("thermalTemplate", template.id)}
                  className={`overflow-hidden rounded-lg border bg-white text-left shadow-sm transition hover:-translate-y-1 hover:shadow-lg ${
                    selected
                      ? "border-[#0072bc] ring-2 ring-[#0072bc]/20"
                      : "border-gray-300"
                  }`}
                >
                  <div className="flex h-[390px] items-start justify-center overflow-hidden bg-white px-4 pt-4">
                    <ThermalTemplatePreview variant={template.variant} />
                  </div>

                  <div className="bg-white px-4 py-6 text-center">
                    <h3 className="text-[20px] font-bold text-slate-600">
                      {template.name}
                    </h3>

                    {selected && (
                      <p className="mt-2 text-sm font-semibold text-[#0072bc]">
                        Selected
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-10 flex justify-end">
            <button
              type="button"
              onClick={() => navigate("/settings/print")}
              className="h-12 rounded-lg bg-[#0072bc] px-7 font-semibold text-white hover:bg-[#005f9e]"
            >
              Back
            </button>
          </div>
        </div>
      </div>
    </Layout>
  );
}

function ThermalTemplatePreview({
  variant,
}: {
  variant: "center" | "arabic" | "rpt" | "boxed" | "logo" | "instore";
}) {
  const isBoxed = variant === "boxed";
  const isInstore = variant === "instore";

  return (
    <div
      className={`h-[330px] w-[210px] bg-white p-3 text-[7px] text-black ${
        isBoxed || isInstore ? "border border-gray-600" : ""
      }`}
    >
      <div className={variant === "arabic" ? "text-right" : "text-center"}>
        {variant === "rpt" || variant === "boxed" ? (
          <h1 className="text-[14px] font-black italic">RPT</h1>
        ) : (
          <div className="mx-auto mb-1 flex h-8 w-8 items-center justify-center text-[16px] font-bold text-teal-600">
            M
          </div>
        )}

        <h2 className="text-[8px] font-bold">
          {isInstore ? "INSTORE" : "MySale App"}
        </h2>

        <p>Zeest, Gajala Trading</p>
        <p>Dubai, UAE</p>
        <p>TRN: 100000000000003</p>
      </div>

      <div className="mt-4 space-y-1">
        <div className="flex justify-between">
          <span>Invoice No:</span>
          <span>812</span>
        </div>

        <div className="flex justify-between">
          <span>Date:</span>
          <span>29-06-2026</span>
        </div>

        <div className="flex justify-between">
          <span>Cashier:</span>
          <span>Admin</span>
        </div>
      </div>

      <div className="my-3 border-t border-dashed border-black" />

      <table className="w-full">
        <thead>
          <tr className={isInstore ? "border-y border-black" : ""}>
            <th className="py-1 text-left">Item</th>
            <th className="py-1 text-right">Qty</th>
            <th className="py-1 text-right">Amount</th>
          </tr>
        </thead>

        <tbody>
          <tr>
            <td className="py-1">Laptop</td>
            <td className="py-1 text-right">1</td>
            <td className="py-1 text-right">52.50</td>
          </tr>

          <tr>
            <td className="py-1">Mouse</td>
            <td className="py-1 text-right">2</td>
            <td className="py-1 text-right">1.57</td>
          </tr>

          <tr>
            <td className="py-1">Keyboard</td>
            <td className="py-1 text-right">1</td>
            <td className="py-1 text-right">2.31</td>
          </tr>
        </tbody>
      </table>

      <div className="my-3 border-t border-dashed border-black" />

      <div className="space-y-1">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span>53.70</span>
        </div>

        <div className="flex justify-between">
          <span>Tax</span>
          <span>2.68</span>
        </div>

        <div className="flex justify-between font-bold">
          <span>Net Amount</span>
          <span>55.88</span>
        </div>
      </div>

      <p className="mt-4 text-center font-semibold">
        For {variant === "arabic" ? "Customer Copy" : "Zeest General Trading"}
      </p>

      {variant === "logo" && (
        <div className="mt-4 text-center">
          <p>Thank you, visit again</p>
        </div>
      )}
    </div>
  );
}