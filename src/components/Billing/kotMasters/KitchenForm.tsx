import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";

import { getOrderTypes } from "../../../services/creations/kotMasterService";
import { getResponseList } from "../../../utils/apiResponse";

interface KitchenFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: any) => void;
}

type OrderType = {
  id: number | string;
  name: string;
};

export default function KitchenForm({
  mode = "create",
  initialData,
  setFormData,
}: KitchenFormProps) {
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const [orderTypes, setOrderTypes] = useState<OrderType[]>([]);
  const [openOrderType, setOpenOrderType] = useState(false);

  const [form, setForm] = useState({
    name: "",
    local_name: "",
    category: "",
    printer_name: "",
    printer_address: "",
    order_type_id: "",
  });

  useEffect(() => {
    getOrderTypes()
      .then((res) => setOrderTypes(getResponseList(res)))
      .catch(() => setOrderTypes([]));
  }, []);

  useEffect(() => {
    if (mode === "edit" && initialData) {
      setForm({
        name: initialData.name ?? "",
        local_name: initialData.local_name ?? "",
        category: initialData.category ?? "",
        printer_name: initialData.printer_name ?? "",
        printer_address: initialData.printer_address ?? "",
        order_type_id: initialData.order_type_id
          ? String(initialData.order_type_id)
          : "",
      });
    }
  }, [mode, initialData]);

  useEffect(() => {
    setFormData?.(form);
  }, [form, setFormData]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setOpenOrderType(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const selectedOrderTypeName = useMemo(() => {
    return (
      orderTypes.find(
        (orderType) => String(orderType.id) === form.order_type_id,
      )?.name || ""
    );
  }, [orderTypes, form.order_type_id]);

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = event.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSelectOrderType = (value: string) => {
    setForm((prev) => ({
      ...prev,
      order_type_id: value,
    }));

    setOpenOrderType(false);
  };

  return (
    <div className="h-full text-sm text-[#23395f]">
      <div className="space-y-4">
        <div>
          <label className="mb-2 block font-semibold">Kitchen name</label>
          <input
            name="name"
            className="h-11 w-full rounded-md border border-slate-300 px-4 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus:border-[#087bc1]"
            placeholder="Enter kitchen name"
            value={form.name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="mb-2 block font-semibold">Kitchen local name</label>
          <input
            name="local_name"
            className="h-11 w-full rounded-md border border-slate-300 px-4 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus:border-[#087bc1]"
            placeholder="Optional"
            value={form.local_name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="mb-2 block font-semibold">Kitchen category</label>
          <input
            name="category"
            className="h-11 w-full rounded-md border border-slate-300 px-4 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus:border-[#087bc1]"
            placeholder="Optional"
            value={form.category}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="mb-2 block font-semibold">
            Kitchen printer name
          </label>
          <input
            name="printer_name"
            className="h-11 w-full rounded-md border border-slate-300 px-4 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus:border-[#087bc1]"
            placeholder="Optional"
            value={form.printer_name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="mb-2 block font-semibold">
            Kitchen printer address
          </label>
          <input
            name="printer_address"
            className="h-11 w-full rounded-md border border-slate-300 px-4 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus:border-[#087bc1]"
            placeholder="Optional"
            value={form.printer_address}
            onChange={handleChange}
          />
        </div>

        <div ref={dropdownRef} className="relative pt-1">
          <button
            type="button"
            onClick={() => setOpenOrderType((open) => !open)}
            className={`relative flex h-11 w-full items-center justify-between rounded-md border bg-white px-4 text-left text-sm outline-none transition ${
              openOrderType
                ? "border-[#087bc1] ring-1 ring-[#087bc1]"
                : "border-slate-300"
            }`}
          >
            {openOrderType && (
              <span className="absolute -top-2 left-3 bg-white px-1 text-xs text-[#087bc1]">
                Order type name
              </span>
            )}

            <span
              className={
                selectedOrderTypeName ? "text-slate-800" : "text-slate-400"
              }
            >
              {selectedOrderTypeName || "Order type name"}
            </span>

            <ChevronDown
              size={18}
              className={`text-slate-400 transition ${
                openOrderType ? "rotate-180" : ""
              }`}
            />
          </button>

          {openOrderType && (
            <div className="absolute left-0 right-0 top-12 z-50 rounded-b-xl border border-t-0 border-slate-200 bg-white px-7 py-5 shadow-xl">
              <button
                type="button"
                onClick={() => handleSelectOrderType("")}
                className="mb-1 block w-full rounded-md bg-slate-100 px-4 py-2 text-left text-sm text-[#23395f]"
              >
                None
              </button>

              {orderTypes.map((orderType) => (
                <button
                  key={orderType.id}
                  type="button"
                  onClick={() => handleSelectOrderType(String(orderType.id))}
                  className="block w-full rounded-md px-4 py-2 text-left text-sm text-slate-500 hover:bg-slate-50 hover:text-[#23395f]"
                >
                  {orderType.name}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
