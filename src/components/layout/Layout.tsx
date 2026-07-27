import Sidebar from "./Sidebar";
import { Header } from "./Header";
import { useUIStore } from "../../store/uiStore";

const Layout = ({ children }: { children: React.ReactNode }) => {
  const { collapsed } = useUIStore();

  return (
    <div>
      <Sidebar />

      {/* FIXED CONTENT POSITION */}
      <div
        className={`transition-all duration-300 ${
          collapsed ? "ms-24" : "ms-64"
        }`}
      >
        <Header />

        <div className="min-h-[calc(100vh-56px)] p-2 text-sm bg-gray-100 text-slate-900">
          {children}
        </div>
      </div>
    </div>
  );
};

export default Layout;
