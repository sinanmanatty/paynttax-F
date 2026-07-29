import { useEffect, useState } from "react";

export type KotDetails = {
  order_type_id: string;
  order_type_name: string;
  floor_id: string;
  floor_name: string;
  section_id: string;
  section_name: string;
  table_id: string;
  table_name: string;
  chair_id: string;
  chair_name: string;
};

export const emptyKotDetails: KotDetails = {
  order_type_id: "",
  order_type_name: "",
  floor_id: "",
  floor_name: "",
  section_id: "",
  section_name: "",
  table_id: "",
  table_name: "",
  chair_id: "",
  chair_name: "",
};

export const fallbackOrderTypes = [
  { id: "dine-in", name: "Dine In" },
  { id: "takeaway", name: "Takeaway" },
  { id: "online", name: "Online" },
];

export const responseList = (response: any) => {
  const value = response?.value ?? response;
  const data = value?.data?.data ?? value?.data ?? value;

  return Array.isArray(data) ? data : [];
};

export const itemId = (item: any) =>
  String(item?.id ?? item?.value ?? item?.name ?? "");

export const itemName = (item: any) =>
  String(
    item?.name ??
      item?.order_type_name ??
      item?.table_no ??
      item?.number ??
      item?.label ??
      "Unnamed",
  );

const normalizeTableStatus = (status?: string | null) =>
  String(status || "available").toLowerCase();

const getTableStatusLabel = (status?: string | null) => {
  const normalized = normalizeTableStatus(status);

  if (normalized === "occupied") return "Occupied";
  if (normalized === "reserved") return "Reserved";
  if (normalized === "inactive") return "Inactive";

  return "Available";
};

const getTableStatusClassName = (status?: string | null, active = false) => {
  const normalized = normalizeTableStatus(status);

  if (active) {
    return "border-white/40 bg-white/20 text-white";
  }

  const styles: Record<string, string> = {
    available: "border-emerald-100 bg-emerald-50 text-emerald-700",
    occupied: "border-amber-100 bg-amber-50 text-amber-700",
    reserved: "border-blue-100 bg-blue-50 text-blue-700",
    inactive: "border-red-100 bg-red-50 text-red-700",
  };

  return styles[normalized] || "border-slate-200 bg-slate-100 text-slate-700";
};

type Props = {
  open: boolean;
  value: KotDetails;
  orderTypes: any[];
  floors: any[];
  sections: any[];
  tables: any[];
  chairs: any[];
  onChange: (value: KotDetails) => void;
  onClose: () => void;
};

export function buildKotDetailPayload(details: KotDetails) {
  const orderTypeId = Number(details.order_type_id);
  const floorId = Number(details.floor_id);
  const sectionId = Number(details.section_id);
  const tableId = Number(details.table_id);
  const chairId = Number(details.chair_id);

  return {
    order_type_id: Number.isFinite(orderTypeId) ? orderTypeId : undefined,
    order_type_name: details.order_type_name || undefined,
    floor_id: Number.isFinite(floorId) ? floorId : undefined,
    floor_name: details.floor_name || undefined,
    section_id: Number.isFinite(sectionId) ? sectionId : undefined,
    section_name: details.section_name || undefined,
    table_id: Number.isFinite(tableId) ? tableId : undefined,
    table_name: details.table_name || undefined,
    table_no: details.table_name || undefined,
    chair_id: Number.isFinite(chairId) ? chairId : undefined,
    chair_name: details.chair_name || undefined,
  };
}

export default function KotDetailsModal({
  open,
  value,
  orderTypes,
  floors,
  sections,
  tables,
  chairs,
  onChange,
  onClose,
}: Props) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    if (open) setStep(0);
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  if (!open) return null;

  const filteredSections = sections.filter((section) => {
    const floorId = String(section?.floor_id ?? section?.floor?.id ?? "");
    return !value.floor_id || !floorId || floorId === value.floor_id;
  });

  const filteredTables = tables.filter((table) => {
    const floorId = String(table?.floor_id ?? table?.floor?.id ?? "");
    const sectionId = String(table?.section_id ?? table?.section?.id ?? "");

    const matchesFloor =
      !value.floor_id || !floorId || floorId === value.floor_id;
    const matchesSection =
      !value.section_id || !sectionId || sectionId === value.section_id;

    return matchesFloor && matchesSection;
  });

  const filteredChairs = chairs.filter((chair) => {
    const floorId = String(chair?.floor_id ?? chair?.floor?.id ?? "");
    const sectionId = String(chair?.section_id ?? chair?.section?.id ?? "");
    const tableId = String(chair?.table_id ?? chair?.table?.id ?? "");

    const matchesFloor =
      !value.floor_id || !floorId || floorId === value.floor_id;
    const matchesSection =
      !value.section_id || !sectionId || sectionId === value.section_id;
    const matchesTable =
      !value.table_id || !tableId || tableId === value.table_id;

    return matchesFloor && matchesSection && matchesTable;
  });

  const steps = [
    {
      title: "ORDER TYPE",
      items: orderTypes,
      empty: "No order types found",
      selectedId: value.order_type_id,
      onSelect: (item: any) =>
        onChange({
          ...value,
          order_type_id: itemId(item),
          order_type_name: itemName(item),
        }),
    },
    {
      title: "FLOOR",
      items: floors,
      empty: "No floors found",
      selectedId: value.floor_id,
      onSelect: (item: any) =>
        onChange({
          ...value,
          floor_id: itemId(item),
          floor_name: itemName(item),
          section_id: "",
          section_name: "",
          table_id: "",
          table_name: "",
          chair_id: "",
          chair_name: "",
        }),
    },
    {
      title: "SECTION",
      items: filteredSections,
      empty: "No sections found",
      selectedId: value.section_id,
      onSelect: (item: any) =>
        onChange({
          ...value,
          section_id: itemId(item),
          section_name: itemName(item),
          table_id: "",
          table_name: "",
          chair_id: "",
          chair_name: "",
        }),
    },
    {
      title: "TABLE",
      items: filteredTables,
      empty: "No tables found",
      selectedId: value.table_id,
      onSelect: (item: any) => {
        const status = normalizeTableStatus(item?.status);

        if (status === "inactive") {
          return;
        }

        onChange({
          ...value,
          table_id: itemId(item),
          table_name: itemName(item),
          chair_id: "",
          chair_name: "",
        });
      },
    },
    {
      title: "CHAIR",
      items: filteredChairs,
      empty: "No chairs found",
      selectedId: value.chair_id,
      onSelect: (item: any) =>
        onChange({
          ...value,
          chair_id: itemId(item),
          chair_name: itemName(item),
        }),
    },
  ];

  const current = steps[step];

  const goNext = () => {
    if (step === steps.length - 1) {
      onClose();
      return;
    }

    setStep((currentStep) => currentStep + 1);
  };

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/20 px-6 backdrop-blur-sm">
      <div className="w-full max-w-5xl overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="px-7 py-6">
          <h2 className="text-base font-bold text-[#820911]">KOT details</h2>

          <p className="mt-3 text-sm font-semibold uppercase text-slate-500">
            STEP {step + 1} OF {steps.length}
          </p>

          <p className="mt-6 text-sm text-slate-600">
            Complete each step in order. Only options enabled in KOT Settings
            are shown. You can change these later from More info.
          </p>
        </div>

        <div className="bg-slate-50 px-28 py-6">
          <div className="grid grid-cols-5 items-start gap-0">
            {steps.map((item, index) => {
              const active = index === step;
              const done = index < step;

              return (
                <div
                  key={item.title}
                  className="relative flex flex-col items-center"
                >
                  {index < steps.length - 1 && (
                    <div className="absolute left-1/2 top-3 h-px w-full bg-slate-300" />
                  )}

                  <button
                    type="button"
                    onClick={() => setStep(index)}
                    className={`relative z-10 flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold ${
                      active || done
                        ? "bg-[#b85b64] text-white"
                        : "bg-slate-200 text-slate-500"
                    }`}
                  >
                    {index + 1}
                  </button>

                  <span
                    className={`mt-5 text-sm font-semibold ${
                      active ? "text-[#820911]" : "text-slate-500"
                    }`}
                  >
                    {item.title}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="min-h-44 px-7 py-8">
          <h3 className="mb-4 text-sm font-semibold text-slate-800">
            Select {current.title.toLowerCase()}
          </h3>

          {current.items.length === 0 ? (
            <p className="text-sm text-slate-500">{current.empty}</p>
          ) : (
            <div className="flex flex-wrap gap-3">
              {current.items.map((item) => {
                const id = itemId(item);
                const active = current.selectedId === id;
                const isTableStep = current.title === "TABLE";
                const isChairStep = current.title === "CHAIR";

                const status = normalizeTableStatus(item?.status);
                const statusLabel = getTableStatusLabel(status);
                const isInactiveTable = isTableStep && status === "inactive";

                const tableMeta = [
                  item?.floor_name,
                  item?.section_name,
                ].filter(Boolean);

                return (
                  <button
                    key={id}
                    type="button"
                    disabled={isInactiveTable}
                    onClick={() => current.onSelect(item)}
                    className={`min-w-24 rounded-md border px-5 py-3 text-sm font-semibold transition ${
                      active
                        ? "border-[#820911] bg-[#820911] text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:border-[#820911] hover:text-[#820911]"
                    } ${
                      isInactiveTable
                        ? "cursor-not-allowed opacity-60 hover:border-slate-200 hover:text-slate-700"
                        : ""
                    }`}
                  >
                    {!isTableStep && !isChairStep ? (
                      itemName(item)
                    ) : isTableStep ? (
                      <span className="flex flex-col items-start gap-1 text-left">
                        <span>{itemName(item)}</span>

                        {tableMeta.length > 0 && (
                          <span
                            className={`text-xs font-medium ${
                              active ? "text-white/80" : "text-slate-400"
                            }`}
                          >
                            {tableMeta.join(" / ")}
                          </span>
                        )}

                        <span
                          className={`mt-1 inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${getTableStatusClassName(
                            status,
                            active,
                          )}`}
                        >
                          {statusLabel}
                        </span>

                        {status === "occupied" && (
                          <span
                            className={`text-[10px] font-semibold ${
                              active ? "text-white/80" : "text-amber-600"
                            }`}
                          >
                            Active KOT exists
                          </span>
                        )}

                        {status === "reserved" && (
                          <span
                            className={`text-[10px] font-semibold ${
                              active ? "text-white/80" : "text-blue-600"
                            }`}
                          >
                            Confirm before use
                          </span>
                        )}

                        {status === "inactive" && (
                          <span className="text-[10px] font-semibold text-red-600">
                            Cannot select
                          </span>
                        )}
                      </span>
                    ) : (
                      <span className="flex flex-col items-start gap-1 text-left">
                        <span>{itemName(item)}</span>
                        {[item?.floor_name, item?.section_name, item?.table_name]
                          .filter(Boolean)
                          .join(" / ") && (
                          <span
                            className={`text-xs font-medium ${
                              active ? "text-white/80" : "text-slate-400"
                            }`}
                          >
                            {[item?.floor_name, item?.section_name, item?.table_name]
                              .filter(Boolean)
                              .join(" / ")}
                          </span>
                        )}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between px-7 py-5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
          >
            Cancel
          </button>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() =>
                setStep((currentStep) => Math.max(0, currentStep - 1))
              }
              disabled={step === 0}
              className="rounded-md border border-slate-200 px-6 py-2 text-sm font-semibold text-slate-500 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Back
            </button>

            <button
              type="button"
              onClick={goNext}
              className="rounded-md bg-[#820911] px-6 py-2 text-sm font-semibold text-white transition hover:bg-[#6f0710]"
            >
              {step === steps.length - 1 ? "Done" : "Next"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
