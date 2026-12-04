import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronRight, ClipboardList, Globe2, UserCog, WalletCards } from "lucide-react";

import Layout from "../../components/layout/Layout";

import Breadcrumb from "../../components/common/Breadcrumb";

import MineWhiteBody from "../../components/common/mineWhiteBody";

import ProfileDrawer from "../../components/layout/ProfileDrawer";
import { useLanguage } from "../../i18n";

// Administrator settings live on the pages that use them; this page is the
// one place that lists them. Nothing here saves anything by itself.
const settings = [
  {
    key: "profile",
    title: "My profile and password",
    description: "Your name, email, phone and sign-in password.",
    icon: UserCog,
  },
  {
    key: "plans",
    title: "Plans, offers and tax rates",
    description: "Subscription plans and prices, launch offers, and the tax charged on plan payments by country.",
    icon: WalletCards,
    path: "/A_plans",
  },
  {
    key: "sellers",
    title: "Seller billing and territory",
    description: "Country owner and invoicing details of each Super Admin. Set them when you edit a Super Admin.",
    icon: Globe2,
    path: "/superAdmin",
  },
  {
    key: "audit",
    title: "Platform audit",
    description: "Sign-ins and changes made by Administrators and Super Admins.",
    icon: ClipboardList,
    path: "/A_reports",
    state: { tab: "audit" },
  },
] as const;

export default function A_SettingsPage() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [profileOpen, setProfileOpen] = useState(false);

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="settings" />
        <MineWhiteBody>
          <div className="p-4">
            <h1 className="text-xl font-semibold text-slate-950">{t("Settings")}</h1>
            <p className="mt-1 text-sm text-slate-500">
              {t("Where each platform setting is managed.")}
            </p>

            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {settings.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() =>
                      "path" in item
                        ? navigate(item.path, "state" in item ? { state: item.state } : undefined)
                        : setProfileOpen(true)
                    }
                    className="flex items-start gap-3 rounded-md border border-slate-200 bg-white p-4 text-left shadow-sm hover:border-[#0146AD]"
                  >
                    <span className="rounded-md bg-blue-50 p-2 text-[#0146AD] ring-1 ring-blue-100">
                      <Icon size={18} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-slate-800">{t(item.title)}</span>
                      <span className="mt-1 block text-xs text-slate-500">{t(item.description)}</span>
                    </span>
                    <ChevronRight size={16} className="mt-1 shrink-0 text-slate-400" />
                  </button>
                );
              })}
            </div>
          </div>
        </MineWhiteBody>
      </div>

      <ProfileDrawer open={profileOpen} onClose={() => setProfileOpen(false)} />
    </Layout>
  );
}
