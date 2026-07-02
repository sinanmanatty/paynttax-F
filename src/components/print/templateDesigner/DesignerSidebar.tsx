import type { ReactNode } from "react";
import {
  CreditCard,
  FileText,
  List,
  ReceiptText,
  Settings,
} from "lucide-react";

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
  return (
    <aside className="relative border-r border-slate-200 bg-white py-10">
      <div className="flex flex-col gap-4">
        {items.map((item) => {
          const active = activeSection === item.key;

          return (
            <button
              key={item.key}
              type="button"
              title={item.label}
              onClick={() => onChange(item.key)}
              className={`relative mx-auto flex h-[52px] w-[58px] items-center justify-center rounded-lg transition ${
                active
                  ? "bg-sky-100 text-[#0072bc]"
                  : "text-slate-500 hover:bg-slate-100 hover:text-[#0072bc]"
              }`}
            >
              {active && (
                <span className="absolute left-0 top-2 h-8 w-1 rounded-r-full bg-[#0072bc]" />
              )}

              {item.icon}
            </button>
          );
        })}
      </div>
    </aside>
  );
}