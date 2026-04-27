import { ChevronLeft } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { sidebarConfig } from "../../config/sidebar";
import { useAuthStore } from "../../store/authStore";
import { useUIStore } from "../../store/uiStore";
import { useState } from "react";
import { createPortal } from "react-dom";

const Sidebar = () => {
  const { collapsed, toggleSidebar } = useUIStore();
  const { role } = useAuthStore();
  const location = useLocation();

  const [hoveredMenu, setHoveredMenu] = useState<string | null>(null);
  const [openMenu, setOpenMenu] = useState<string | null>(null);

  const menu = sidebarConfig[role as keyof typeof sidebarConfig] || [];

  return (
    <div
      className={`fixed top-0 left-0 h-screen bg-white border-r border-gray-200 flex flex-col ${collapsed ? "w-24" : "w-64"
        }`}
    >
      {/* HEADER */}
      <div className="p-3 text-center shrink-0">
        <h1 className="text-lg font-bold">TT</h1>
        <div className="h-px bg-gray-200 mt-3"></div>
      </div>

      {/* 🔥 MENU AREA */}
      <div
        className={`flex-1 ${collapsed ? "" : "overflow-y-auto"
          }`} // ✅ scroll only expanded
      >
        {menu.map((item) => {
          const isActive = location.pathname === item.path;

          return (
            <div
              key={item.name}
              className="relative"
              onMouseEnter={() => collapsed && setHoveredMenu(item.name)}
              onMouseLeave={() => collapsed && setHoveredMenu(null)}
            >
              {/* 🔥 MAIN ITEM */}
              {item.children ? (
                <div
                  onClick={() => {
                    if (!collapsed) {
                      setOpenMenu(
                        openMenu === item.name ? null : item.name
                      );
                    }
                  }}
                  className={`flex cursor-pointer ${collapsed
                      ? "flex-col items-center  justify-center py-3 "
                      : "items-center gap-3 px-3 py-2"
                    } hover:bg-gray-100`}
                >
                  {/* ICON */}
                  <div
                    className={`flex items-center border border-[#0146AD] justify-center ${collapsed ? "w-10 h-10 rounded-full" : ""
                      } ${isActive && collapsed
                        ? "bg-[#0146AD] text-white"
                        : "text-[#0146AD]"
                      }`}
                  >
                    <item.icon size={20} />
                  </div>

                  {/* TEXT */}
                  {!collapsed && (
                    <span className="text-sm font-bold text-gray-500">
                      {item.name}
                    </span>
                  )}

                  {/* COLLAPSED TEXT UNDER ICON */}
                  {collapsed && (
                    <span className="text-[10px] mt-1 font-bold text-gray-700 text-center">
                      {item.name}
                    </span>
                  )}
                </div>
              ) : (
                <Link
                  to={item.path}
                  className={`flex ${collapsed
                      ? "flex-col items-center justify-center py-1.5 "
                      : "items-center gap-3 px-3 py-2"
                    } hover:bg-gray-100`}
                >
                  <div
                    className={`flex items-center border border-[#0146AD] justify-center ${collapsed ? "w-10 h-10 rounded-full" : ""
                      } ${isActive && collapsed
                        ? "bg-[#0146AD] text-white "
                        : isActive
                          ? "text-[#0146AD]"
                          : "text-[#0146AD]"
                      }`}
                  >
                    <item.icon size={20} />
                  </div>

                  {!collapsed && (
                    <span
                      className={`text-sm font-bold ${isActive ? "text-[#0146AD]" : "text-gray-500"
                        }`}
                    >
                      {item.name}
                    </span>
                  )}

                  {collapsed && (
                    <span className="text-[10px] font-bold mt-1 text-gray-700 text-center">
                      {item.name}
                    </span>
                  )}
                </Link>
              )}

              {/* 🔥 COLLAPSED POPUP (NO SCROLL ISSUE) */}
              {collapsed && item.children && hoveredMenu === item.name &&
                createPortal(
                  <div
                    className="fixed left-[96px] top-[100px] w-60 bg-white shadow-2xl border border-gray-200 rounded-xl p-2 z-9999"
                    onMouseEnter={() => setHoveredMenu(item.name)}
                    onMouseLeave={() => setHoveredMenu(null)}
                  >
                    {item.children.map((sub) => (
                      <Link
                        key={sub.name}
                        to={sub.path}
                        className="block px-3 py-2 text-sm hover:bg-gray-100 rounded"
                      >
                        {sub.name}
                      </Link>
                    ))}
                  </div>,
                  document.body
                )}

              {/* 🔥 EXPANDED DROPDOWN (SCROLL ENABLED HERE) */}
              {!collapsed && item.children && openMenu === item.name && (
                <div className="ml-10 mt-1 space-y-1">
                  {item.children.map((sub) => (
                    <Link
                      key={sub.name}
                      to={sub.path}
                      className="block text-sm px-2 py-1 text-gray-600 hover:text-[#0146AD]"
                    >
                      {sub.name}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* 🔥 BOTTOM */}
      <div className="p-4 shrink-0">
        <div className="h-px bg-gray-300 mb-3"></div>

        <button
          onClick={toggleSidebar}
          className={`w-full flex ${collapsed ? "justify-center" : "items-center gap-2"
            } p-2 hover:bg-gray-100`}
        >
          <ChevronLeft
            className={`${collapsed ? "rotate-180" : ""}`}
          />

          {!collapsed && <span>Collapse Menu</span>}
        </button>
      </div>
    </div>
  );
};

export default Sidebar;