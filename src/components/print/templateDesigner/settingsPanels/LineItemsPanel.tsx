import { ChevronDown, Eye, EyeOff, GripVertical, Table2 } from "lucide-react";

import { DynamicField } from "../DynamicSettingsPanel";
import type {
  DesignerLineItemColumn,
  DesignerSettings,
} from "../designerTypes";
import { useLanguage } from "../../../../i18n";

type Props = {
  settings: DesignerSettings;
  updateSetting: <K extends keyof DesignerSettings>(
    key: K,
    value: DesignerSettings[K],
  ) => void;
};

export default function LineItemsPanel({ settings, updateSetting }: Props) {
  const { t, isRTL } = useLanguage();

  const updateColumn = (id: string, patch: Partial<DesignerLineItemColumn>) => {
    updateSetting(
      "lineItemColumns",
      settings.lineItemColumns.map((column) =>
        column.id === id
          ? {
              ...column,
              ...patch,
            }
          : column,
      ),
    );
  };

  return (
    <div>
      <h2 className="text-base font-semibold text-slate-700">
        {t("Line Items")}
      </h2>

      <div className="mt-5 rounded-xl border border-slate-200 bg-white p-4">
        {/* Table Width */}
        <div className="rounded-3xl border border-slate-300 bg-slate-100 p-5">
          <div className="mb-5 flex items-center gap-3 text-xs font-bold text-slate-600">
            <Table2 size={18} />
            {t("Table Width")}
          </div>

          <div className="flex h-11 items-center rounded-lg border border-slate-300 bg-white px-3">
            <input
              type="number"
              value={settings.tableWidth}
              onChange={(event) =>
                updateSetting("tableWidth", Number(event.target.value))
              }
              className="w-full text-[13px] outline-none"
            />

            <span className="text-xs font-semibold text-slate-400">%</span>
          </div>
        </div>

        {/* Column Management */}
        <div className="mt-7 rounded-3xl border border-slate-300 bg-slate-100 p-5">
          <div className="mb-5 flex items-center gap-3 text-xs font-bold text-slate-600">
            <Table2 size={18} />
            {t("Column Management")}
          </div>

          <div className="space-y-3">
            {settings.lineItemColumns.map((column) => (
              <div
                key={column.id}
                className="
                  grid grid-cols-[18px_24px_minmax(0,1fr)_88px_84px]
                  items-center gap-2 rounded-2xl bg-white px-3 py-2
                "
              >
                {/* Drag Icon */}
                <GripVertical size={16} className="text-slate-400" />

                {/* Visibility */}
                <button
                  type="button"
                  aria-label={t("Toggle column visibility")}
                  onClick={() =>
                    updateColumn(column.id, {
                      visible: !column.visible,
                    })
                  }
                  className="flex h-9 items-center justify-center text-[#0072bc]"
                >
                  {column.visible ? <Eye size={17} /> : <EyeOff size={17} />}
                </button>

                {/* Column Label */}
                <input
                  value={isRTL ? t(column.label) : column.label}
                  onChange={(event) =>
                    updateColumn(column.id, {
                      label: event.target.value,
                    })
                  }
                  className="
                    h-11 min-w-0 rounded-xl border border-slate-300
                    px-3 text-[13px] outline-none focus:border-[#0072bc]
                  "
                />

                {/* Width */}
                <div className="relative h-11 min-w-0">
                  <input
                    type="number"
                    value={column.width}
                    onChange={(event) =>
                      updateColumn(column.id, {
                        width: Number(event.target.value),
                      })
                    }
                    className="
                      h-full w-full rounded-xl border border-slate-300
                      px-2 pr-7 text-center text-[13px] outline-none
                      focus:border-[#0072bc]
                    "
                  />

                  <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-slate-400">
                    PX
                  </span>
                </div>

                {/* Alignment */}
                <select
                  value={column.align}
                  onChange={(event) =>
                    updateColumn(column.id, {
                      align: event.target
                        .value as DesignerLineItemColumn["align"],
                    })
                  }
                  className="
                    h-11 min-w-0 rounded-xl border border-slate-300
                    bg-white px-2 text-xs outline-none focus:border-[#0072bc]
                  "
                >
                  <option value="left">{t("Left")}</option>
                  <option value="center">{t("Center")}</option>
                  <option value="right">{t("Right")}</option>
                </select>
              </div>
            ))}
          </div>
        </div>

        {/* Layout Settings */}
        <div className="mt-7 rounded-xl bg-white px-3 py-4">
          <div className="flex items-center justify-between text-[13px] font-medium text-slate-700">
            <span>{t("Layout Settings")}</span>
            <ChevronDown size={18} />
          </div>

          <div className="mt-4 space-y-4">
            <DynamicField
              field={{
                key: "tableLayout",
                label: "Table Layout",
                type: "select",
                options: ["standard", "compact", "detailed"],
              }}
              value={settings.tableLayout}
              onChange={(value) =>
                updateSetting(
                  "tableLayout",
                  value as DesignerSettings["tableLayout"],
                )
              }
            />

            <DynamicField
              field={{
                key: "tableStyle",
                label: "Table Style",
                type: "select",
                options: ["bordered", "minimal", "striped"],
              }}
              value={settings.tableStyle}
              onChange={(value) =>
                updateSetting(
                  "tableStyle",
                  value as DesignerSettings["tableStyle"],
                )
              }
            />
          </div>
        </div>
      </div>
    </div>
  );
}
