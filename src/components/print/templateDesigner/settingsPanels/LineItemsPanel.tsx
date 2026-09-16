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
    <div className="space-y-4">
      {/* Table Width */}
      <div className="rounded-lg border border-gray-200 bg-white p-3">
        <div className="mb-2 flex items-center gap-2 text-[12px] font-bold uppercase tracking-wide text-slate-500">
          <Table2 size={14} />
          {t("Table Width")}
        </div>

        <div className="flex h-10 items-center rounded-lg border border-gray-300 bg-white px-3">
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

      {/* Column Management — compact row/table-like editor */}
      <div className="rounded-lg border border-gray-200 bg-white p-3">
        <div className="mb-2 flex items-center gap-2 text-[12px] font-bold uppercase tracking-wide text-slate-500">
          <Table2 size={14} />
          {t("Line Item Columns")}
        </div>

        <div className="overflow-hidden rounded-md border border-gray-100">
          <div className="grid grid-cols-[16px_22px_minmax(0,1fr)_58px_74px] items-center gap-2 border-b border-gray-100 bg-slate-50 px-2 py-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-400">
            <span />
            <span />
            <span>{t("Column")}</span>
            <span className="text-center">{t("Width")}</span>
            <span>{t("Align")}</span>
          </div>

          <div className="divide-y divide-gray-100">
            {settings.lineItemColumns.map((column) => (
              <div
                key={column.id}
                className="grid grid-cols-[16px_22px_minmax(0,1fr)_58px_74px] items-center gap-2 px-2 py-1.5"
              >
                {/* Drag Icon */}
                <GripVertical size={13} className="text-slate-300" />

                {/* Visibility */}
                <button
                  type="button"
                  aria-label={t("Toggle column visibility")}
                  onClick={() =>
                    updateColumn(column.id, {
                      visible: !column.visible,
                    })
                  }
                  className="flex h-7 items-center justify-center text-[#0072bc]"
                >
                  {column.visible ? <Eye size={14} /> : <EyeOff size={14} className="text-slate-300" />}
                </button>

                {/* Column Label */}
                <input
                  value={isRTL ? t(column.label) : column.label}
                  onChange={(event) =>
                    updateColumn(column.id, {
                      label: event.target.value,
                    })
                  }
                  className="h-8 min-w-0 rounded-md border border-gray-200 px-2 text-[12px] outline-none focus:border-[#0072bc]"
                />

                {/* Width */}
                <input
                  type="number"
                  value={column.width}
                  onChange={(event) =>
                    updateColumn(column.id, {
                      width: Number(event.target.value),
                    })
                  }
                  className="h-8 w-full min-w-0 rounded-md border border-gray-200 px-1.5 text-center text-[12px] outline-none focus:border-[#0072bc]"
                />

                {/* Alignment */}
                <select
                  value={column.align}
                  onChange={(event) =>
                    updateColumn(column.id, {
                      align: event.target
                        .value as DesignerLineItemColumn["align"],
                    })
                  }
                  className="h-8 min-w-0 rounded-md border border-gray-200 bg-white px-1.5 text-[11px] outline-none focus:border-[#0072bc]"
                >
                  <option value="left">{t("Left")}</option>
                  <option value="center">{t("Center")}</option>
                  <option value="right">{t("Right")}</option>
                </select>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Layout Settings */}
      <div className="rounded-lg border border-gray-200 bg-white p-3">
        <div className="mb-2 flex items-center justify-between text-[12px] font-bold uppercase tracking-wide text-slate-500">
          <span>{t("Layout Settings")}</span>
          <ChevronDown size={14} />
        </div>

        <div className="space-y-3">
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
  );
}
