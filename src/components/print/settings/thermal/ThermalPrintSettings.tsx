import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  getPrintSettings,
  savePrintSettings,
} from "../../../../services/printSettingsService";

type ThermalSettingItem =
  | {
      type: "toggle";
      label: string;
    }
  | {
      type: "template";
      label: "Set default thermal Print Template";
    };

type ThermalSettingsState = {
  toggles: Record<string, boolean>;
};

const thermalItems: ThermalSettingItem[] = [
  { type: "toggle", label: "Make Thermal Print Default" },
  { type: "template", label: "Set default thermal Print Template" },
  { type: "toggle", label: "Hide Header" },
  { type: "toggle", label: "Hide Footer" },
  { type: "toggle", label: "Enable Previous Balance in Sales Print" },
  { type: "toggle", label: "Enable Outstanding Balance in Sales Print" },
  { type: "toggle", label: "Enable T&C in Sales" },
  { type: "toggle", label: "Narration in Sales Print" },
  { type: "toggle", label: "Enable T&C In POS" },
  { type: "toggle", label: "Footer Image In Thermal" },
  { type: "toggle", label: "Enable Specification" },
  { type: "toggle", label: "Enable Cash Tendered" },
  { type: "toggle", label: "Enable Invoice Time" },
  { type: "toggle", label: "Enable Paymode" },
  { type: "toggle", label: "Enable Custom QR" },
  { type: "toggle", label: "Enable Tagline" },
];

const defaultSettings: ThermalSettingsState = {
  toggles: Object.fromEntries(
    thermalItems
      .filter((item) => item.type === "toggle")
      .map((item) => [item.label, false]),
  ),
};

function ToggleSwitch({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onChange}
      className={`flex h-8 w-[62px] items-center rounded-full px-1 text-[10px] font-bold shadow-inner transition ${
        checked ? "bg-green-500 text-white" : "bg-gray-200 text-gray-600"
      }`}
    >
      <span
        className={`h-6 w-6 rounded-full bg-white shadow transition ${
          checked ? "translate-x-7" : "translate-x-0"
        }`}
      />

      <span className={checked ? "-ml-5" : "ml-1"}>
        {checked ? "ON" : "OFF"}
      </span>
    </button>
  );
}

export default function ThermalPrintSettings({
  search = "",
}: {
  search?: string;
}) {
  const navigate = useNavigate();
  const hydrated = useRef(false);

  const [settings, setSettings] =
    useState<ThermalSettingsState>(defaultSettings);

  useEffect(() => {
    const saved = localStorage.getItem("thermalPrintSettings");

    if (saved) {
      const parsed = JSON.parse(saved);

      setSettings({
        toggles: {
          ...defaultSettings.toggles,
          ...(parsed.toggles || {}),
        },
      });
    }

    getPrintSettings()
      .then((response) => {
        const backendSettings = response.data.data?.thermal_settings
          ?.thermal_panel as Partial<ThermalSettingsState> | undefined;

        if (!backendSettings) return;

        setSettings({
          toggles: {
            ...defaultSettings.toggles,
            ...(backendSettings.toggles || {}),
          },
        });
      })
      .catch(() => {
        // Local storage remains the offline/dev fallback.
      })
      .finally(() => {
        hydrated.current = true;
      });
  }, []);

  useEffect(() => {
    localStorage.setItem("thermalPrintSettings", JSON.stringify(settings));

    if (!hydrated.current) return;

    savePrintSettings({
      thermal_settings: {
        thermal_panel: settings as unknown as Record<string, unknown>,
      },
    }).catch(() => {
      // Local save has already succeeded.
    });
  }, [settings]);

  const filteredItems = thermalItems.filter((item) =>
    item.label.toLowerCase().includes(search.trim().toLowerCase()),
  );

  const updateToggle = (label: string) => {
    const next = !settings.toggles[label];

    setSettings((prev) => ({
      toggles: {
        ...prev.toggles,
        [label]: next,
      },
    }));

    // "Make Thermal Print Default" controls the global print_mode setting.
    if (label === "Make Thermal Print Default") {
      savePrintSettings({ print_mode: next ? "thermal" : "regular" }).catch(() => undefined);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[980px] space-y-2">
      {filteredItems.map((item) => {
        if (item.type === "template") {
          return (
            <div
              key={item.label}
              className="flex min-h-[48px] items-center justify-between rounded-xl border-l-4 border-green-500 bg-white px-4 py-1.5 shadow-sm"
            >
              <span className="text-[13px] font-semibold text-[#061b44]">
                {item.label}
              </span>

              <div className="flex items-center gap-6">
                <button
                  type="button"
                  onClick={() => navigate("/settings/print/thermal-templates")}
                  className="text-xs font-semibold text-[#0073c8]"
                >
                  Select
                </button>

                <button
                  type="button"
                  onClick={() => navigate("/settings/print/thermal-designer")}
                  className="h-8 rounded-lg border border-[#0073c8] px-4 text-xs font-semibold text-[#0073c8] hover:bg-blue-50"
                >
                  Open Thermal Designer
                </button>
              </div>
            </div>
          );
        }

        const enabled = Boolean(settings.toggles[item.label]);

        return (
          <div
            key={item.label}
            className={`flex min-h-[48px] items-center justify-between rounded-xl border-l-4 bg-white px-4 py-1.5 shadow-sm ${
              enabled ? "border-green-500" : "border-red-500"
            }`}
          >
            <span
              className={`text-sm font-semibold ${
                enabled ? "text-[#061b44]" : "text-gray-600"
              }`}
              style={{ fontSize: 13 }}
            >
              {item.label}
            </span>

            <ToggleSwitch
              checked={enabled}
              onChange={() => updateToggle(item.label)}
            />
          </div>
        );
      })}
    </div>
  );
}
