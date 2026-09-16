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

// Same five designer sections as before — only the presentation changed
// (labeled rows instead of an icon-only mystery rail). No section was
// added, renamed, or removed.
const items: {
  key: DesignerSection;
  label: string;
  icon: ReactNode;
}[] = [
  { key: "general", label: "General", icon: <Settings size={17} /> },
  { key: "document", label: "Document Info", icon: <FileText size={17} /> },
  { key: "lineItems", label: "Line Items", icon: <List size={17} /> },
  { key: "payment", label: "Payment Details", icon: <CreditCard size={17} /> },
  { key: "footer", label: "Footer", icon: <ReceiptText size={17} /> },
];

export default function DesignerSidebar({ activeSection, onChange }: Props) {
  const { t } = useLanguage();

  return (
    <aside className="flex flex-col border-e border-slate-200 bg-white px-3 py-4">
      <div className="mb-2 px-2 text-[11px] font-bold uppercase tracking-wide text-slate-400">
        {t("Template")}
      </div>

      <nav className="space-y-0.5">
        {items.map((item) => {
          const active = activeSection === item.key;

          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onChange(item.key)}
              aria-current={active ? "true" : undefined}
              className={`flex min-h-[42px] w-full items-center gap-2.5 rounded-lg px-3 text-left text-[13px] font-medium transition ${
                active
                  ? "bg-[#eaf4fd] text-[#0072bc]"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <span className={active ? "text-[#0072bc]" : "text-slate-400"}>
                {item.icon}
              </span>
              <span className="truncate">{t(item.label)}</span>
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
