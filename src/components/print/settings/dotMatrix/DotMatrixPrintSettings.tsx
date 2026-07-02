import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

type DotMatrixSettingItem =
  | {
      type: "toggle";
      label: string;
    }
  | {
      type: "template";
      label: "Set Default Dot Matrix Template";
    };

type DotMatrixSettingsState = {
  toggles: Record<string, boolean>;
};

const dotMatrixItems: DotMatrixSettingItem[] = [
  { type: "toggle", label: "Make Dot Matrix Default" },
  { type: "template", label: "Set Default Dot Matrix Template" },
];

const defaultSettings: DotMatrixSettingsState = {
  toggles: Object.fromEntries(
    dotMatrixItems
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

export default function DotMatrixPrintSettings({
  search = "",
}: {
  search?: string;
}) {
  const navigate = useNavigate();

  const [settings, setSettings] =
    useState<DotMatrixSettingsState>(defaultSettings);

  useEffect(() => {
    const saved = localStorage.getItem("dotMatrixPrintSettings");

    if (!saved) return;

    const parsed = JSON.parse(saved);

    setSettings({
      toggles: {
        ...defaultSettings.toggles,
        ...(parsed.toggles || {}),
      },
    });
  }, []);

  useEffect(() => {
    localStorage.setItem("dotMatrixPrintSettings", JSON.stringify(settings));
  }, [settings]);

  const filteredItems = dotMatrixItems.filter((item) =>
    item.label.toLowerCase().includes(search.trim().toLowerCase()),
  );

  const updateToggle = (label: string) => {
    setSettings((prev) => ({
      toggles: {
        ...prev.toggles,
        [label]: !prev.toggles[label],
      },
    }));
  };

  return (
    <div className="mx-auto max-w-7xl space-y-2">
      {filteredItems.map((item) => {
        if (item.type === "template") {
          return (
            <div
              key={item.label}
              className="flex min-h-[56px] items-center justify-between rounded-xl border-l-4 border-green-500 bg-white px-4 py-2 shadow-sm"
            >
              <span className="text-sm font-semibold text-[#061b44]">
                {item.label}
              </span>

              <div className="flex items-center gap-6">
                <button
                  type="button"
                  onClick={() =>
                    navigate("/settings/print/dot-matrix-templates")
                  }
                  className="text-sm font-semibold text-[#0073c8]"
                >
                  Select
                </button>

                <button
                  type="button"
                  onClick={() =>
                    navigate("/settings/print/dot-matrix-designer")
                  }
                  className="h-10 rounded-lg border border-[#0073c8] px-5 text-sm font-semibold text-[#0073c8] hover:bg-blue-50"
                >
                  Open Dot Matrix Designer
                </button>
              </div>
            </div>
          );
        }

        const enabled = Boolean(settings.toggles[item.label]);

        return (
          <div
            key={item.label}
            className={`flex min-h-[56px] items-center justify-between rounded-xl border-l-4 bg-white px-4 py-2 shadow-sm ${
              enabled ? "border-green-500" : "border-red-500"
            }`}
          >
            <span
              className={`text-sm font-semibold ${
                enabled ? "text-[#061b44]" : "text-gray-600"
              }`}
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
