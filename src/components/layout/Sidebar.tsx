import { ChevronLeft, ChevronRight } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { sidebarConfig } from "../../config/sidebar";
import { useAuthStore } from "../../store/authStore";
import { useUIStore } from "../../store/uiStore";
import { useState, useRef, useCallback } from "react";
import { createPortal } from "react-dom";

// ─── Types ────────────────────────────────────────────────────────────────────
type MenuChild = {
  name: string;
  path: string;
  children?: MenuChild[];
};

type MenuItem = {
  name: string;
  path: string;
  icon: React.ElementType;
  children?: MenuChild[];
};

// ─── Helpers: smart viewport-aware positioning ────────────────────────────────

/** Clamp top so popup never overflows top or bottom of viewport */
function clampTop(rawTop: number, popupHeight: number): number {
  const margin = 8;
  return Math.min(
    Math.max(margin, rawTop),
    window.innerHeight - popupHeight - margin
  );
}

/** Vertically center a popup on an anchor element, clamped inside viewport */
function getCenteredTop(el: HTMLElement, popupHeight: number): number {
  const rect = el.getBoundingClientRect();
  const center = rect.top + rect.height / 2;
  return clampTop(center - popupHeight / 2, popupHeight);
}

/**
 * Decide whether a panel should open to the RIGHT or LEFT of its anchor.
 * Returns the resolved `left` pixel value.
 */
function getSmartLeft(
  anchorLeft: number,   // left edge of the panel that spawns this one
  anchorWidth: number,  // width of that panel
  popupWidth: number,
  gap = 4
): number {
  const vw = window.innerWidth;
  const rightLeft = anchorLeft + anchorWidth + gap;

  // Enough space to the right?
  if (rightLeft + popupWidth + 8 <= vw) return rightLeft;

  // Flip to the left of the anchor panel
  const leftLeft = anchorLeft - popupWidth - gap;
  return Math.max(8, leftLeft);
}

// ─── Constants ────────────────────────────────────────────────────────────────
const SIDEBAR_W = 86;   // collapsed sidebar width px
const L2_W      = 224;  // L2 panel width px
const L3_W      = 210;  // L3 flyout width px

// ─── L3 Flyout ───────────────────────────────────────────────────────────────
type L3FlyoutProps = {
  sub: MenuChild;
  anchorEl: HTMLElement;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onClose: () => void;
};

const L3Flyout = ({ sub, anchorEl, onMouseEnter, onMouseLeave, onClose }: L3FlyoutProps) => {
  const itemCount  = sub.children?.length ?? 0;
  const FLYOUT_H   = Math.min(itemCount * 40 + 44, window.innerHeight - 16);

  const top  = getCenteredTop(anchorEl, FLYOUT_H);
  const left = getSmartLeft(SIDEBAR_W, L2_W, L3_W);

  return createPortal(
    <div
      className="fixed z-9999 bg-white border border-gray-200 rounded-xl shadow-2xl overflow-hidden"
      style={{
        left: left - 10,
        top,
        width: L3_W,
        maxHeight: window.innerHeight - top - 8,
        overflowY: "auto",
      }}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <div className="px-4 py-2 text-xs font-bold text-[#0146AD] uppercase tracking-wider border-b border-gray-100 bg-blue-50">
        {sub.name}
      </div>
      {sub.children?.map((leaf) => (
        <Link
          key={leaf.name}
          to={leaf.path}
          onClick={onClose}
          className="flex items-center px-4 py-2.5 text-sm text-gray-700 hover:bg-blue-50 hover:text-[#0146AD] transition-colors"
        >
          {leaf.name}
        </Link>
      ))}
    </div>,
    document.body
  );
};

// ─── L2 Popup ────────────────────────────────────────────────────────────────
type L2PopupProps = {
  item: MenuItem;
  anchorEl: HTMLElement;
  onClose: () => void;
  // shared timer controls from parent so L1 leave doesn't kill while in L2
  onMouseEnter: () => void;
  onMouseLeave: () => void;
};

const L2Popup = ({ item, anchorEl, onClose, onMouseEnter, onMouseLeave }: L2PopupProps) => {
  const [hoveredSub, setHoveredSub] = useState<string | null>(null);
  const subRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Per-L2-row close timer — shared between L2 row and L3 flyout
  const l3Timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelL3 = useCallback(() => {
    if (l3Timer.current) clearTimeout(l3Timer.current);
  }, []);

  const scheduleL3Close = useCallback((subName: string) => {
    l3Timer.current = setTimeout(() => {
      setHoveredSub((prev) => (prev === subName ? null : prev));
    }, 100);
  }, []);

  const POPUP_H = Math.min(44 + (item.children?.length ?? 0) * 40, window.innerHeight - 16);
  const top     = getCenteredTop(anchorEl, POPUP_H);
  const left    = getSmartLeft(0, SIDEBAR_W, L2_W);   // opens right of sidebar, or flips left

  return createPortal(
    <div
      className="fixed z-9998"
      style={{ left, top, width: L2_W }}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <div
        className="bg-white border border-gray-200 rounded-xl shadow-2xl overflow-hidden"
        style={{ maxHeight: window.innerHeight - top - 8, overflowY: "auto" }}
      >
        {/* Panel header */}
        <div className="px-4 py-2 text-xs font-bold text-[#0146AD] uppercase tracking-wider border-b border-gray-100 bg-blue-50">
          {item.name}
        </div>

        {item.children?.map((sub) => {
          const hasKids = !!sub.children?.length;
          const isL3Open = hoveredSub === sub.name;

          return (
            <div
              key={sub.name}
              ref={(el) => { subRefs.current[sub.name] = el; }}
              className="relative"
              onMouseEnter={() => {
                cancelL3();                         // cancel any pending close
                if (hasKids) setHoveredSub(sub.name);
              }}
              onMouseLeave={() => {
                if (hasKids) scheduleL3Close(sub.name); // schedule close with delay
              }}
            >
              {hasKids ? (
                <div
                  className={`flex items-center justify-between px-4 py-2.5 text-sm cursor-default select-none transition-colors ${
                    isL3Open
                      ? "bg-blue-50 text-[#0146AD]"
                      : "text-gray-700 hover:bg-blue-50 hover:text-[#0146AD]"
                  }`}
                >
                  <span>{sub.name}</span>
                  <ChevronRight size={14} className={isL3Open ? "text-[#0146AD]" : "text-gray-400"} />
                </div>
              ) : (
                <Link
                  to={sub.path}
                  onClick={onClose}
                  className="flex items-center px-4 py-2.5 text-sm text-gray-700 hover:bg-blue-50 hover:text-[#0146AD] transition-colors"
                >
                  {sub.name}
                </Link>
              )}

              {/* L3 flyout — passes cancel/schedule back up */}
              {hasKids && isL3Open && subRefs.current[sub.name] && (
                <L3Flyout
                  sub={sub}
                  anchorEl={subRefs.current[sub.name]!}
                  onClose={onClose}
                  onMouseEnter={cancelL3}                          // entering L3 cancels close
                  onMouseLeave={() => scheduleL3Close(sub.name)}  // leaving L3 schedules close
                />
              )}
            </div>
          );
        })}
      </div>
    </div>,
    document.body
  );
};

// ─── Expanded sidebar accordion (3 levels) ───────────────────────────────────
type ExpandedMenuProps = {
  menu: MenuItem[];
  location: ReturnType<typeof useLocation>;
};

const ExpandedMenu = ({ menu, location }: ExpandedMenuProps) => {
  const [openL1, setOpenL1] = useState<string | null>(null);
  const [openL2, setOpenL2] = useState<string | null>(null);

  return (
    <>
      {menu.map((item) => {
        const isActive = location.pathname === item.path;
        const l1Open = openL1 === item.name;

        return (
          <div key={item.name}>
            {/* L1 */}
            {item.children ? (
              <div
                onClick={() => { setOpenL1(l1Open ? null : item.name); setOpenL2(null); }}
                className="flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-gray-100"
              >
                <div className="flex items-center border border-[#0146AD] justify-center text-[#0146AD]">
                  <item.icon size={20} />
                </div>
                <span className="flex-1 text-sm font-bold text-gray-500">{item.name}</span>
                <ChevronRight size={14} className={`text-gray-400 transition-transform ${l1Open ? "rotate-90" : ""}`} />
              </div>
            ) : (
              <Link to={item.path} className="flex items-center gap-3 px-3 py-2 hover:bg-gray-100">
                <div className={`flex items-center border border-[#0146AD] justify-center text-[#0146AD]`}>
                  <item.icon size={20} />
                </div>
                <span className={`text-sm font-bold ${isActive ? "text-[#0146AD]" : "text-gray-500"}`}>{item.name}</span>
              </Link>
            )}

            {/* L2 accordion */}
            {l1Open && item.children && (
              <div className="ml-4 border-l border-gray-100 pl-2">
                {item.children.map((sub) => {
                  const l2Open = openL2 === sub.name;
                  const hasKids = !!sub.children?.length;

                  return (
                    <div key={sub.name}>
                      {hasKids ? (
                        <div
                          onClick={() => setOpenL2(l2Open ? null : sub.name)}
                          className="flex items-center justify-between px-3 py-2 text-sm text-gray-600 hover:text-[#0146AD] cursor-pointer hover:bg-gray-50 rounded"
                        >
                          <span className="font-medium">{sub.name}</span>
                          <ChevronRight size={13} className={`text-gray-400 transition-transform ${l2Open ? "rotate-90" : ""}`} />
                        </div>
                      ) : (
                        <Link to={sub.path} className="block px-3 py-2 text-sm text-gray-600 hover:text-[#0146AD] hover:bg-gray-50 rounded">
                          {sub.name}
                        </Link>
                      )}

                      {/* L3 accordion */}
                      {l2Open && hasKids && (
                        <div className="ml-3 border-l border-gray-100 pl-2 pb-1">
                          {sub.children!.map((leaf) => (
                            <Link
                              key={leaf.name}
                              to={leaf.path}
                              className="block px-3 py-1.5 text-sm text-gray-500 hover:text-[#0146AD] hover:bg-gray-50 rounded"
                            >
                              {leaf.name}
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </>
  );
};

// ─── Main Sidebar ─────────────────────────────────────────────────────────────
const Sidebar = () => {
  const { collapsed, toggleSidebar } = useUIStore();
  const { role } = useAuthStore();
  const location = useLocation();

  const [hoveredL1, setHoveredL1] = useState<string | null>(null);
  const [hoveredAnchor, setHoveredAnchor] = useState<HTMLElement | null>(null);
  const menuItemRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Shared L1 close timer — cancelled when mouse enters L2 popup
  const l1Timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelL1 = useCallback(() => {
    if (l1Timer.current) clearTimeout(l1Timer.current);
  }, []);

  const scheduleL1Close = useCallback(() => {
    l1Timer.current = setTimeout(() => {
      setHoveredL1(null);
      setHoveredAnchor(null);
    }, 100);
  }, []);

  const menu = (sidebarConfig[role as keyof typeof sidebarConfig] || []) as MenuItem[];

  const handleL1Enter = (itemName: string) => {
    if (!collapsed) return;
    cancelL1();
    const el = menuItemRefs.current[itemName];
    if (el) { setHoveredAnchor(el); setHoveredL1(itemName); }
  };

  const closePopup = useCallback(() => {
    setHoveredL1(null);
    setHoveredAnchor(null);
  }, []);

  return (
    <div
      className={`fixed top-0 left-0 h-screen bg-white border-r border-gray-200 flex flex-col transition-all duration-200 ${
        collapsed ? "w-24" : "w-64"
      }`}
    >
      {/* HEADER */}
      <div className="p-3 text-center shrink-0">
        <h1 className="text-lg font-bold">TT</h1>
        <div className="h-px bg-gray-200 mt-3.5" />
      </div>

      {/* MENU */}
      <div className={`flex-1 ${collapsed ? "overflow-hidden" : "overflow-y-auto"}`}>
        {collapsed ? (
          menu.map((item) => {
            const isActive = location.pathname === item.path;

            return (
              <div
                key={item.name}
                ref={(el) => { menuItemRefs.current[item.name] = el; }}
                onMouseEnter={() => handleL1Enter(item.name)}
                onMouseLeave={scheduleL1Close}   // schedule, not instant close
                className="relative"
              >
                {item.children ? (
                  <div className="flex flex-col items-center justify-center py-3 cursor-pointer hover:bg-gray-100">
                    <div className={`flex items-center justify-center w-10 h-10 rounded-full border border-[#0146AD] ${isActive ? "bg-[#0146AD] text-white" : "text-[#0146AD]"}`}>
                      <item.icon size={20} />
                    </div>
                    <span className="text-[10px] mt-1 font-bold text-gray-700 text-center">{item.name}</span>
                  </div>
                ) : (
                  <Link to={item.path} className="flex flex-col items-center justify-center py-1.5 hover:bg-gray-100">
                    <div className={`flex items-center justify-center w-10 h-10 rounded-full border border-[#0146AD] ${isActive ? "bg-[#0146AD] text-white" : "text-[#0146AD]"}`}>
                      <item.icon size={20} />
                    </div>
                    <span className="text-[10px] font-bold mt-1 text-gray-700 text-center">{item.name}</span>
                  </Link>
                )}

                {/* L2 popup portal — passes cancel/schedule for L1 timer */}
                {hoveredL1 === item.name && item.children && hoveredAnchor && (
                  <L2Popup
                    item={item}
                    anchorEl={hoveredAnchor}
                    onClose={closePopup}
                    onMouseEnter={cancelL1}       // entering L2 keeps L1 popup alive
                    onMouseLeave={scheduleL1Close} // leaving L2 schedules close
                  />
                )}
              </div>
            );
          })
        ) : (
          <ExpandedMenu menu={menu} location={location} />
        )}
      </div>

      {/* BOTTOM */}
      <div className="p-2 shrink-0">
        <div className="h-px bg-gray-300 mb-3" />
        <button
          onClick={toggleSidebar}
          className={`w-full flex ${collapsed ? "justify-center" : "items-center gap-2"} p-2 hover:bg-gray-100`}
        >
          <ChevronLeft className={collapsed ? "size-3 rotate-180" : "size-3"} />
          {!collapsed && <span className="text-xs">Collapse Menu</span>}
        </button>
      </div>
    </div>
  );
};

export default Sidebar;