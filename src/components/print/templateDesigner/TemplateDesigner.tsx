import { useState } from "react";

import DesignerToolbar from "./DesignerToolbar";
import DesignerSidebar from "./DesignerSidebar";
import DynamicSettingsPanel from "./DynamicSettingsPanel";
import DesignerCanvas from "./DesignerCanvas";

import type { DesignerSection, DesignerSettings } from "./designerTypes";
import {
  defaultDesignerSettings,
  templateDesignerSections,
} from "./templateDesignerConfig";

const STORAGE_KEY = "regularTemplateDesigner";

function loadDesignerSettings(): DesignerSettings {
  const saved = localStorage.getItem(STORAGE_KEY);

  if (!saved) return defaultDesignerSettings;

  try {
    return {
      ...defaultDesignerSettings,
      ...JSON.parse(saved),
    };
  } catch {
    return defaultDesignerSettings;
  }
}

export default function TemplateDesigner() {
  const [activeSection, setActiveSection] =
    useState<DesignerSection>("general");

  const [settings, setSettings] = useState<DesignerSettings>(() =>
    loadDesignerSettings(),
  );

  const activeConfig = templateDesignerSections.find(
    (section) => section.key === activeSection,
  );

  const updateSetting = <K extends keyof DesignerSettings>(
    key: K,
    value: DesignerSettings[K],
  ) => {
    setSettings((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleSave = () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  };

  const handleReset = () => {
    localStorage.removeItem(STORAGE_KEY);
    setSettings(defaultDesignerSettings);
    setActiveSection("general");
  };

  return (
    <div className="h-screen overflow-hidden bg-[#e9eef5]">
      <DesignerToolbar onReset={handleReset} onSave={handleSave} />

      <div className="grid h-[calc(100vh-70px)] grid-cols-[82px_minmax(0,1fr)_520px] overflow-hidden">
        <DesignerSidebar
          activeSection={activeSection}
          onChange={setActiveSection}
        />

        <main className="designer-scroll min-w-0 overflow-y-auto overflow-x-hidden bg-[#e9eef5] px-3 py-4">
          <DesignerCanvas settings={settings} />
        </main>

        <aside className="designer-scroll min-w-0 overflow-y-auto border-l border-slate-200 bg-[#eef3f9] px-5 py-4">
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