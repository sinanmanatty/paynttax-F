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
          collapsed ? "ml-24" : "ml-64"
        }`}
      >
        <Header />

        <div className="p-4 bg-gray-100 min-h-[calc(100vh-56px)]">
          {children}
        </div>
      </div>
    </div>
  );
};

export default Layout;