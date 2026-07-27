import type { ReactNode } from "react";
import {
  CreditCard,
  FileText,
  List,
  ReceiptText,
  Settings,
} from "lucide-react";

import { useLanguage } from "../../../i18n";
import type { DesignerSection } from "./designerTypes";

type Props = {
  activeSection: DesignerSection;
  onChange: (section: DesignerSection) => void;
};

const items: {
  key: DesignerSection;
  label: string;
  icon: ReactNode;
}[] = [
  { key: "general", label: "General Settings", icon: <Settings size={22} /> },
  { key: "document", label: "Document Info", icon: <FileText size={22} /> },
  { key: "lineItems", label: "Line Items", icon: <List size={22} /> },
  { key: "payment", label: "Payment Details", icon: <CreditCard size={22} /> },
  { key: "footer", label: "Footer", icon: <ReceiptText size={22} /> },
];

export default function DesignerSidebar({ activeSection, onChange }: Props) {
  const { t, isRTL } = useLanguage();

  return (
    <aside className="relative border-e border-slate-200 bg-white py-10">
      <div className="flex flex-col gap-4">
        {items.map((item) => {
          const active = activeSection === item.key;

          return (
            <button
              key={item.key}
              type="button"
              aria-label={t(item.label)}
              onClick={() => onChange(item.key)}
              className={`group relative mx-auto flex h-[52px] w-[58px] items-center justify-center rounded-lg transition ${
                active
                  ? "bg-sky-100 text-[#0072bc]"
                  : "text-slate-500 hover:bg-slate-100 hover:text-[#0072bc]"
              }`}
            >
              {active && (
                <span
                  className={`absolute top-2 h-8 w-1 bg-[#0072bc] ${
                    isRTL ? "right-0 rounded-l-full" : "left-0 rounded-r-full"
                  }`}
                />
              )}

              {item.icon}

              <span
                className={`pointer-events-none absolute top-1/2 z-50 -translate-y-1/2 whitespace-nowrap rounded-md bg-slate-900 px-3 py-2 text-xs font-semibold text-white opacity-0 shadow-lg transition group-hover:opacity-100 ${
                  isRTL ? "right-[66px]" : "left-[66px]"
                }`}
              >
                {t(item.label)}
              </span>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
