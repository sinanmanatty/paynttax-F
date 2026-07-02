import { useState } from "react";
import { useNavigate } from "react-router-dom";

import Layout from "../../../components/layout/Layout";

const templates = [
  { id: "dot_matrix_1", name: "Template 1" },
  { id: "dot_matrix_2", name: "Template 2" },
  { id: "dot_matrix_3", name: "Template 3" },
];

export default function ChooseDotMatrixTemplatePage() {
  const navigate = useNavigate();

  const [selectedTemplate, setSelectedTemplate] = useState(() => {
    return localStorage.getItem("dotMatrixTemplate") || "dot_matrix_1";
  });

  const selectTemplate = (templateId: string) => {
    setSelectedTemplate(templateId);
    localStorage.setItem("dotMatrixTemplate", templateId);
  };

  return (
    <Layout>
      <div className="min-h-[calc(100vh-96px)] bg-[#f4f7fb]">
        <div className="min-h-[calc(100vh-120px)] rounded-2xl bg-white p-6 shadow-sm">
          <h1 className="text-xl font-bold text-[#061b44]">
            Choose Template
          </h1>

          <h2 className="mt-12 text-lg font-bold text-[#006bd6]">
            Preset Templates
          </h2>

          <div className="mt-7 flex flex-wrap gap-5">
            {templates.map((template) => {
              const active = selectedTemplate === template.id;

              return (
                <button
                  key={template.id}
                  type="button"
                  onClick={() => selectTemplate(template.id)}
                  className={`h-[255px] w-[270px] rounded-lg border bg-white text-left shadow-md transition ${
                    active
                      ? "border-2 border-blue-600 shadow-blue-100"
                      : "border-gray-300 hover:border-blue-400"
                  }`}
                >
                  <div className="flex h-full flex-col justify-between p-9">
                    <div className="text-center text-[30px] tracking-[0.08em] text-black">
                      DOT MATRIX
                    </div>

                    <div className="text-center text-lg font-bold text-gray-500">
                      {template.name}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-28 flex items-center justify-between">
            <button
              type="button"
              onClick={() => navigate("/settings/print/dot-matrix-designer")}
              className="h-12 rounded-lg border border-[#0073c8] px-6 font-semibold text-[#0073c8] hover:bg-blue-50"
            >
              Open Dot Matrix Designer
            </button>

            <button
              type="button"
              onClick={() => navigate("/settings/print")}
              className="h-12 rounded-lg bg-[#0073c8] px-7 font-semibold text-white hover:bg-[#005fa6]"
            >
              Back
            </button>
          </div>
        </div>
      </div>
    </Layout>
  );
}