import { ChevronDown, Eye, EyeOff, GripVertical, Table2 } from "lucide-react";
import { DynamicField } from "../DynamicSettingsPanel";
import type { DesignerLineItemColumn, DesignerSettings } from "../designerTypes";

type Props = {
  settings: DesignerSettings;
  updateSetting: <K extends keyof DesignerSettings>(
    key: K,
    value: DesignerSettings[K],
  ) => void;
};

export default function LineItemsPanel({ settings, updateSetting }: Props) {
  const updateColumn = (id: string, patch: Partial<DesignerLineItemColumn>) => {
    updateSetting(
      "lineItemColumns",
      settings.lineItemColumns.map((column) =>
        column.id === id ? { ...column, ...patch } : column,
      ),
    );
  };

  return (
    <div>
      <h2 className="text-lg font-semibold text-slate-700">Line Items</h2>

      <div className="mt-5 rounded-xl border border-slate-200 bg-white p-4">
        <div className="rounded-3xl border border-slate-300 bg-slate-100 p-7">
          <div className="mb-5 flex items-center gap-3 text-sm font-bold text-slate-600">
            <Table2 size={18} />
            Table Width
          </div>

          <div className="flex h-11 items-center rounded-lg border border-slate-300 bg-white px-3">
            <input
              type="number"
              value={settings.tableWidth}
              onChange={(event) =>
                updateSetting("tableWidth", Number(event.target.value))
              }
              className="w-full text-sm outline-none"
            />
            <span className="text-sm font-semibold text-slate-400">%</span>
          </div>
        </div>

        <div className="mt-7 rounded-3xl border border-slate-300 bg-slate-100 p-7">
          <div className="mb-5 flex items-center gap-3 text-sm font-bold text-slate-600">
            <Table2 size={18} />
            Column Management
          </div>

          <div className="space-y-2">
            {settings.lineItemColumns.map((column) => (
              <div
                key={column.id}
                className="grid grid-cols-[22px_26px_1fr_112px_52px] items-center gap-1 rounded-xl bg-white px-2 py-1"
              >
                <GripVertical size={16} className="text-slate-400" />

                <button
                  type="button"
                  onClick={() =>
                    updateColumn(column.id, { visible: !column.visible })
                  }
                  className="flex h-9 items-center justify-center text-[#0072bc]"
                >
                  {column.visible ? <Eye size={17} /> : <EyeOff size={17} />}
                </button>

                <input
                  value={column.label}
                  onChange={(event) =>
                    updateColumn(column.id, { label: event.target.value })
                  }
                  className="h-11 min-w-0 rounded-lg border border-slate-300 px-2 text-sm outline-none focus:border-[#0072bc]"
                />

                <div className="flex h-11 items-center rounded-lg border border-slate-300 bg-white px-2">
                  <input
                    type="number"
                    value={column.width}
                    onChange={(event) =>
                      updateColumn(column.id, {
                        width: Number(event.target.value),
                      })
                    }
                    className="w-full text-center text-sm outline-none"
                  />
                  <span className="text-sm text-slate-400">PX</span>
                </div>

                <select
                  value={column.align}
                  onChange={(event) =>
                    updateColumn(column.id, {
                      align:
                        event.target.value as DesignerLineItemColumn["align"],
                    })
                  }
                  className="h-11 rounded-lg border border-slate-300 bg-white px-1 text-xs outline-none focus:border-[#0072bc]"
                >
                  <option value="left">Left</option>
                  <option value="center">Center</option>
                  <option value="right">Right</option>
                </select>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-7 rounded-xl bg-white px-3 py-4">
          <div className="flex items-center justify-between text-sm font-medium text-slate-700">
            <span>Layout Settings</span>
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
              onChange={(value) => updateSetting("tableLayout", value as never)}
            />

            <DynamicField
              field={{
                key: "tableStyle",
                label: "Table Style",
                type: "select",
                options: ["bordered", "minimal", "striped"],
              }}
              value={settings.tableStyle}
              onChange={(value) => updateSetting("tableStyle", value as never)}
            />
          </div>
        </div>
      </div>
    </div>
  );
}