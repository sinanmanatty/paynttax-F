import { useNavigate } from "react-router-dom";

type Props = {
  selectedTemplate: string;
};

export default function ChooseInvoiceButton({ selectedTemplate }: Props) {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-[72px] items-center justify-between gap-4 rounded-xl border border-gray-100 border-l-4 border-l-green-500 bg-[#fafafa] px-5 py-4">
      <div>
        <h3 className="text-[15px] font-semibold text-slate-700">
          Choose Invoice Design
        </h3>

        <p className="mt-1 text-sm text-slate-500">
          Selected: {selectedTemplate}
        </p>
      </div>

      <button
        type="button"
        onClick={() => navigate("/settings/print/templates")}
        className="rounded-lg bg-[#0f7ccf] px-5 py-2 font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#0969b0] hover:shadow-md active:translate-y-0 active:shadow-sm"
      >
        Choose Invoice Design
      </button>
    </div>
  );
}
