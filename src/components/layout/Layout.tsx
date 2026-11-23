import Sidebar from "./Sidebar";
import { Header } from "./Header";
import { useUIStore } from "../../store/uiStore";
import SubscriptionBanner from "../subscription/SubscriptionBanner";
import SupportSessionBanner from "./SupportSessionBanner";
import BranchViewOnlyBanner from "./BranchViewOnlyBanner";
import AssistantWidget from "./AssistantWidget";

const Layout = ({ children }: { children: React.ReactNode }) => {
  const { collapsed } = useUIStore();

  return (
    <div>
      <div className="print:hidden">
        <Sidebar />
      </div>

      {/* FIXED CONTENT POSITION -- md: only. Below md the desktop sidebar
          is off-canvas (see Sidebar.tsx), so content takes the full
          width; ms-24/ms-64 no longer apply unconditionally. */}
      <div
        className={`min-w-0 transition-all duration-300 print:ms-0 ${
          collapsed ? "md:ms-24" : "md:ms-24 xl:ms-64"
        }`}
      >
        <div className="print:hidden">
          <Header />
        </div>

        <main className="min-h-[calc(100dvh-56px)] min-w-0 overflow-x-hidden bg-gray-100 p-2 text-sm text-slate-900 print:min-h-0 print:overflow-visible print:bg-white print:p-0">
          <SupportSessionBanner />
          <SubscriptionBanner />
          <BranchViewOnlyBanner />
          {children}
        </main>
        <AssistantWidget />
      </div>
    </div>
  );
};

export default Layout;
