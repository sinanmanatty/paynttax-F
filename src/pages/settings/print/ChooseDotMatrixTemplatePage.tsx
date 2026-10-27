import { useEffect, useState } from "react";
import { Pencil } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";

import Layout from "../../../components/layout/Layout";
import {
  usePrintSettings,
  type DotMatrixTemplate,
} from "../../../context/PrintSettingsContext";
import {
  getPrintSettings,
  getPrintTemplates,
  savePrintSettings,
  setDefaultPrintTemplate,
  type PrintTemplateRecord,
} from "../../../services/printSettingsService";
import { resolveModeTemplate } from "../../../utils/printTemplateResolution";

const templates: Array<{ id: DotMatrixTemplate; name: string }> = [
  { id: "dot_matrix_1", name: "Template 1" },
  { id: "dot_matrix_2", name: "Template 2" },
  { id: "dot_matrix_3", name: "Template 3" },
];

type DotField = {
  id: string;
  label: string;
  x: number;
  y: number;
  width: number;
  align?: "left" | "center" | "right";
};

type DotMatrixTemplateState = {
  pageSettings?: {
    name?: string;
    paperWidth?: number;
    paperHeight?: number;
    fontPt?: number;
    backgroundColor?: string;
  };
  designerFields?: DotField[];
};

export default function ChooseDotMatrixTemplatePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { settings, updateSetting } = usePrintSettings();
  const [toast, setToast] = useState<string | null>(null);
  const [customTemplates, setCustomTemplates] = useState<PrintTemplateRecord[]>(
    [],
  );
  const [selectedCustomTemplateId, setSelectedCustomTemplateId] = useState<
    number | null
  >(null);

  const [selectedTemplate, setSelectedTemplate] = useState(() => {
    return localStorage.getItem("dotMatrixTemplate") || "dot_matrix_1";
  });

  useEffect(() => {
    getPrintTemplates({
      print_type: "sales_invoice",
      print_mode: "dot_matrix",
    })
      .then((response) => {
        setCustomTemplates(response.data.data);

        const defaultTemplate = response.data.data.find(
          (template) => template.is_default,
        );

        if (defaultTemplate) {
          setSelectedCustomTemplateId(defaultTemplate.id);
        }
      })
      .catch(() => {
        setCustomTemplates([]);
      });

    getPrintSettings()
      .then((response) => {
        const record = response.data.data;
        const saved = record?.regular_settings?.global_settings as
          | { modeTemplates?: unknown }
          | undefined;
        const picked = resolveModeTemplate(
          {
            modeTemplates: saved?.modeTemplates,
            selectedTemplate: record?.selected_template,
          },
          "dot_matrix",
        );

        if (picked.kind === "custom") {
          setSelectedCustomTemplateId(picked.id);
        }
      })
      .catch(() => {
        // Selection remains usable locally.
      });
  }, []);

  useEffect(() => {
    const message = (location.state as { toast?: string } | null)?.toast;

    if (!message) return;

    setToast(message);
    window.history.replaceState({}, document.title);

    const timeout = window.setTimeout(() => setToast(null), 2000);

    return () => window.clearTimeout(timeout);
  }, [location.state]);

  const selectTemplate = (templateId: DotMatrixTemplate) => {
    setSelectedCustomTemplateId(null);
    setSelectedTemplate(templateId);
    localStorage.setItem("dotMatrixTemplate", templateId);
    updateSetting("modeTemplates", {
      ...settings.modeTemplates,
      dot_matrix: templateId,
    });

    savePrintSettings({
      print_mode: "dot_matrix",
    }).catch(() => {
      // Local selection remains visible.
    });
  };

  const selectCustomTemplate = (template: PrintTemplateRecord) => {
    setSelectedCustomTemplateId(template.id);
    const selectedTemplate = `custom:dot_matrix:${template.id}` as const;
    localStorage.setItem("dotMatrixTemplate", selectedTemplate);
    updateSetting("modeTemplates", {
      ...settings.modeTemplates,
      dot_matrix: selectedTemplate,
    });

    setDefaultPrintTemplate(template.id).catch(() => {
      // Visual selection should still respond immediately.
    });

    savePrintSettings({
      print_mode: "dot_matrix",
      dot_matrix_settings: {
        dot_matrix_designer: template.settings,
      },
    }).catch(() => {
      // Local selection remains visible.
    });
  };

  const editCustomTemplate = (template: PrintTemplateRecord) => {
    localStorage.removeItem("dotMatrixDesignerTemplate");
    navigate(`/settings/print/dot-matrix-designer?templateId=${template.id}`);
  };

  return (
    <Layout>
      <div className="min-h-[calc(100vh-96px)] bg-[#f4f7fb]">
        {toast && (
          <div className="fixed right-6 top-6 z-50 rounded-lg bg-green-600 px-5 py-3 text-sm font-semibold text-white shadow-lg">
            {toast}
          </div>
        )}

        <div className="min-h-[calc(100vh-120px)] rounded-2xl bg-white p-6 shadow-sm">
          <h1 className="text-xl font-bold text-[#061b44]">Choose Template</h1>

          {customTemplates.length > 0 && (
            <>
              <h2 className="mt-12 text-lg font-bold text-[#006bd6]">
                Custom Templates
              </h2>

              <div className="mt-7 flex flex-wrap gap-5">
                {customTemplates.map((template) => {
                  const active = selectedCustomTemplateId === template.id;

                  return (
                    <div
                      key={`custom-${template.id}`}
                      className={`group relative h-[255px] w-[270px] rounded-lg border bg-white text-left shadow-md transition ${
                        active
                          ? "border-2 border-blue-600 shadow-blue-100"
                          : "border-gray-300 hover:border-blue-400"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => editCustomTemplate(template)}
                        title="Edit"
                        aria-label={`Edit ${template.template_name}`}
                        className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-[#0072bc] opacity-0 shadow-sm transition hover:bg-blue-50 group-hover:opacity-100"
                      >
                        <Pencil size={14} />
                      </button>

                      <button
                        type="button"
                        onClick={() => selectCustomTemplate(template)}
                        className="flex h-full w-full flex-col justify-between p-5 text-left"
                      >
                        <DotMatrixTemplatePreview
                          template={
                            template.settings as unknown as DotMatrixTemplateState
                          }
                        />

                        <div className="text-center text-lg font-bold text-gray-500">
                          {template.template_name}
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}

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

function DotMatrixTemplatePreview({
  template,
}: {
  template: DotMatrixTemplateState;
}) {
  const fields = Array.isArray(template.designerFields)
    ? template.designerFields
    : [];
  const pageSettings = template.pageSettings || {};

  return (
    <div
      className="relative mx-auto h-[170px] w-[210px] overflow-hidden border border-slate-200 bg-white"
      style={{
        backgroundColor: pageSettings.backgroundColor || "#ffffff",
        fontSize: `${Math.max(7, (pageSettings.fontPt || 11) * 0.65)}px`,
      }}
    >
      {fields.length === 0 ? (
        <div className="flex h-full items-center justify-center text-[18px] tracking-[0.08em] text-black">
          DOT MATRIX
        </div>
      ) : (
        fields.map((field) => (
          <span
            key={field.id}
            className="absolute truncate rounded border border-dashed border-blue-100 bg-blue-50/50 px-1 text-slate-500"
            style={{
              left: `${field.x}%`,
              top: `${field.y}%`,
              width: `${Math.max(28, field.width * 0.25)}px`,
              textAlign: field.align || "left",
            }}
          >
            {field.label}
          </span>
        ))
      )}
    </div>
  );
}
