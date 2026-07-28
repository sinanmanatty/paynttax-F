import Sidebar from "./Sidebar";
import { Header } from "./Header";
import { useUIStore } from "../../store/uiStore";

const Layout = ({ children }: { children: React.ReactNode }) => {
  const { collapsed } = useUIStore();

  return (
    <div>
      <div className="print:hidden">
        <Sidebar />
      </div>

      {/* FIXED CONTENT POSITION */}
      <div
        className={`transition-all duration-300 print:ms-0 ${
          collapsed ? "ms-24" : "ms-64"
        }`}
      >
        <div className="print:hidden">
          <Header />
        </div>

        <div className="min-h-[calc(100vh-56px)] p-2 text-sm bg-gray-100 text-slate-900 print:min-h-0 print:bg-white print:p-0">
          {children}
        </div>
      </div>
    </div>
  );
};

export default Layout;
