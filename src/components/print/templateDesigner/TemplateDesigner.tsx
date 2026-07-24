import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import DesignerToolbar from "./DesignerToolbar";
import DesignerSidebar from "./DesignerSidebar";
import DynamicSettingsPanel from "./DynamicSettingsPanel";
import DesignerCanvas from "./DesignerCanvas";

import type { DesignerSection, DesignerSettings } from "./designerTypes";
import {
  applyPresetToDesignerSettings,
  defaultDesignerSettings,
  normalizeDesignerSettings,
  templateDesignerSections,
} from "./templateDesignerConfig";
import {
  createPrintTemplate,
  getPrintTemplate,
  savePrintSettings,
  updatePrintTemplate,
} from "../../../services/printSettingsService";

const STORAGE_KEY = "regularTemplateDesigner";

export default function TemplateDesigner() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const hydrated = useRef(false);
  const templateIdParam = searchParams.get("templateId");
  const editingTemplateId = templateIdParam ? Number(templateIdParam) : null;

  const [activeSection, setActiveSection] =
    useState<DesignerSection>("general");

  const [settings, setSettings] = useState<DesignerSettings>(
    defaultDesignerSettings,
  );
  const [saveStatus, setSaveStatus] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");

  const activeConfig = templateDesignerSections.find(
    (section) => section.key === activeSection,
  );

  useEffect(() => {
    if (editingTemplateId && Number.isFinite(editingTemplateId)) {
      hydrated.current = true;
      return;
    }

    const savedDraft = localStorage.getItem(STORAGE_KEY);

    if (savedDraft) {
      try {
        setSettings(
          normalizeDesignerSettings(
            JSON.parse(savedDraft) as Partial<DesignerSettings>,
          ),
        );
      } catch {
        localStorage.removeItem(STORAGE_KEY);
      }
    }

    hydrated.current = true;
  }, [editingTemplateId]);

  useEffect(() => {
    if (!hydrated.current) return;
    if (editingTemplateId && Number.isFinite(editingTemplateId)) return;

    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  }, [editingTemplateId, settings]);

  useEffect(() => {
    if (!editingTemplateId || !Number.isFinite(editingTemplateId)) return;

    setSaveStatus("saving");

    getPrintTemplate(editingTemplateId)
      .then((response) => {
        setSettings(
          normalizeDesignerSettings(
            response.data.data.settings as Partial<DesignerSettings>,
          ),
        );
        setSaveStatus("idle");
      })
      .catch(() => {
        setSaveStatus("error");
      });
  }, [editingTemplateId]);

  const updateSetting = <K extends keyof DesignerSettings>(
    key: K,
    value: DesignerSettings[K],
  ) => {
    setSettings((prev) => {
      if (key === "preset") {
        return applyPresetToDesignerSettings(
          prev,
          value as DesignerSettings["preset"],
        );
      }

      return {
        ...prev,
        [key]: value,
      };
    });
  };

  const handleSave = () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    setSaveStatus("saving");

    const templatePayload = {
      template_name: settings.templateName || "Custom Template",
      print_type: "sales_invoice",
      print_mode: "regular",
      selected_template: settings.preset,
      settings: settings as unknown as Record<string, unknown>,
      is_default: true,
    };

    const saveTemplate =
      editingTemplateId && Number.isFinite(editingTemplateId)
        ? updatePrintTemplate(editingTemplateId, {
            ...templatePayload,
            note: "Updated from regular template designer",
          })
        : createPrintTemplate(templatePayload);

    saveTemplate
      .then((templateResponse) => {
        const templateId = templateResponse.data.data.id;

        return savePrintSettings({
          print_mode: "regular",
          selected_template: `custom:${templateId}`,
          designer_settings: settings as unknown as Record<string, unknown>,
        });
      })
      .then(() => {
        setSaveStatus("saved");
        localStorage.removeItem(STORAGE_KEY);
        setSettings(defaultDesignerSettings);
        navigate("/settings/print/templates", {
          state: {
            toast:
              editingTemplateId && Number.isFinite(editingTemplateId)
                ? "Template updated"
                : "Successfully saved",
          },
        });
      })
      .catch(() => {
        setSaveStatus("error");
      });
  };

  const handleReset = () => {
    localStorage.removeItem(STORAGE_KEY);
    setSettings(defaultDesignerSettings);
    setActiveSection("general");

    if (hydrated.current) {
      setSaveStatus("saving");
      savePrintSettings({
        print_mode: "regular",
        designer_settings: defaultDesignerSettings as unknown as Record<
          string,
          unknown
        >,
      })
        .then(() => {
          setSaveStatus("saved");
          window.setTimeout(() => setSaveStatus("idle"), 2000);
        })
        .catch(() => {
          setSaveStatus("error");
        });
    }
  };

  return (
    <div className="h-screen overflow-hidden bg-[#e9eef5]">
      <DesignerToolbar
        onReset={handleReset}
        onSave={handleSave}
        saveStatus={saveStatus}
      />

      <div className="grid h-[calc(100vh-70px)] grid-cols-[82px_minmax(0,1fr)_440px] overflow-hidden">
        <DesignerSidebar
          activeSection={activeSection}
          onChange={setActiveSection}
        />

        <main className="designer-scroll min-w-0 overflow-y-auto overflow-x-hidden bg-[#e9eef5] px-3 py-4">
          <DesignerCanvas settings={settings} preview />
        </main>

        <aside className="designer-scroll min-w-0 overflow-y-auto border-l border-slate-200 bg-[#eef3f9] px-4 py-4">
          {activeConfig && (
            <DynamicSettingsPanel
              config={activeConfig}
              settings={settings}
              updateSetting={updateSetting}
            />
          )}
        </aside>
      </div>
    </div>
  );
}
