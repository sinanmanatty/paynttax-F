import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { useLanguage } from "../../i18n";
import { sidebarConfig } from "../../config/sidebar";
import { laundrySidebarConfig } from "../../config/laundrySidebar";
import { useAuthStore } from "../../store/authStore";
import { hasPermission } from "../../utils/permissionAliases";
import { useUIStore } from "../../store/uiStore";
import { useState, useRef, useCallback, useEffect } from "react";
import { createPortal } from "react-dom";
import { getAllAdmins } from "../../services/adminService";
import CountBadge from "../common/CountBadge";
import { usePriceApprovalStore } from "../../store/priceApprovalStore";

// ─── Types ────────────────────────────────────────────────────────────────────
type MenuChild = {
  name: string;
  path: string;
  permission?: string;
  children?: MenuChild[];
};

type MenuItem = {
  name: string;
  path: string;
  icon: React.ElementType;
  permission?: string;
  children?: MenuChild[];
};

function menuPathIsActive(
  item: { name?: string; path: string; children?: MenuChild[] },
  pathname: string,
): boolean {
  if (pathname === "/billing/credit-note" && (item.name === "Sales" || item.path === "/billing")) return false;
  if (pathname === "/inventory/debit-note" && (item.name === "Purchase" || item.path === "/inventory/purchase")) return false;
  if (item.path !== "#") {
    if (item.path === pathname) return true;
    if (item.path !== "/" && pathname.startsWith(item.path + "/")) return true;
  }
  if (item.path === "/creation/tax-tax-models" && pathname.startsWith("/creation/tax")) return true;
  if (item.path === "/creation/offers-combos" && (pathname.startsWith("/creation/offers") || pathname.startsWith("/creation/combo"))) return true;
  return item.children?.some((child) => menuPathIsActive(child, pathname)) ?? false;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function clampTop(rawTop: number, popupHeight: number): number {
  const margin = 8;
  return Math.min(
    Math.max(margin, rawTop),
    window.innerHeight - popupHeight - margin,
  );
}

function getCenteredTop(el: HTMLElement, popupHeight: number): number {
  const rect = el.getBoundingClientRect();
  return clampTop(rect.top + rect.height / 2 - popupHeight / 2, popupHeight);
}

// RTL-aware: when the sidebar is mirrored to the right edge of the
// screen, flyouts should try to open to the LEFT of their anchor first,
// falling back to the right if there isn't room.
function getSmartHorizontal(
  anchorRect: DOMRect,
  popupWidth: number,
  isRTL: boolean,
  gap = -6,
): number {
  if (isRTL) {
    const leftPos = anchorRect.left - popupWidth - gap;
    if (leftPos >= 8) return leftPos;
    return Math.min(anchorRect.right + gap, window.innerWidth - popupWidth - 8);
  }
  const rightPos = anchorRect.right + gap;
  if (rightPos + popupWidth + 8 <= window.innerWidth) return rightPos;
  return Math.max(8, anchorRect.left - popupWidth - gap);
}

// ─── Requests notification badge ─────────────────────────────────────────────
// Small circular count badge shown on the "Requests" sidebar icon only.
// Count comes from the same admin-requests data source the Admin Requests
// page itself uses (getAllAdmins, filtered to status === "Requested") —
// no separate/fake count, no backend change.
function RequestBadge({ count }: { count: number }) {
  return <CountBadge count={count} className="absolute -top-1 -right-1" />;
}

// Pending below-minimum price requests, on the Purchase module (its Units, Pricing & Returns page decides them).
function PurchaseBadge() {
  const pending = usePriceApprovalStore((state) => state.pending);
  return <CountBadge count={pending} className="absolute -top-1 -right-1" />;
}

const L2_W = 224;
const L3_W = 210;

// ─── L3 Flyout ───────────────────────────────────────────────────────────────
type L3FlyoutProps = {
  sub: MenuChild;
  anchorEl: HTMLElement;
  isRTL: boolean;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onClose: () => void;
};

const L3Flyout = ({
  sub,
  anchorEl,
  isRTL,
  onMouseEnter,
  onMouseLeave,
  onClose,
}: L3FlyoutProps) => {
  const { t } = useLanguage();
  const FLYOUT_H = Math.min(
    (sub.children?.length ?? 0) * 40 + 44,
    window.innerHeight - 16,
  );
  const top = getCenteredTop(anchorEl, FLYOUT_H);
  const left = getSmartHorizontal(anchorEl.getBoundingClientRect(), L3_W, isRTL);

  return createPortal(
    <div
      className="fixed z-9999 bg-white border border-gray-200 rounded-xl shadow-2xl overflow-hidden"
      dir={isRTL ? "rtl" : "ltr"}
      style={{
        left,
        top,
        width: L3_W,
        maxHeight: window.innerHeight - top - 8,
        overflowY: "auto",
      }}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <div className="px-4 py-2 text-xs font-bold text-[#0146AD] uppercase tracking-wider border-b border-gray-100 bg-blue-50">
        {t(sub.name)}
      </div>
      {sub.children?.map((leaf) => (
        <Link
          key={leaf.name}
          to={leaf.path}
          onClick={onClose}
          className="flex items-center px-4 py-1.5 text-sm font-medium text-gray-600 hover:bg-blue-50 hover:text-[#0146AD] transition-colors"
        >
          {t(leaf.name)}
        </Link>
      ))}
    </div>,
    document.body,
  );
};

// ─── L2 Popup ────────────────────────────────────────────────────────────────
type L2PopupProps = {
  item: MenuItem;
  anchorEl: HTMLElement;
  isRTL: boolean;
  onClose: () => void;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
};

const L2Popup = ({
  item,
  anchorEl,
  isRTL,
  onClose,
  onMouseEnter,
  onMouseLeave,
}: L2PopupProps) => {
  const { t } = useLanguage();
  const location = useLocation();
  const [hoveredSub, setHoveredSub] = useState<string | null>(null);
  const subRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Two flags per active L3 sub-item
  const mouseInL2Row = useRef(false);
  const mouseInL3 = useRef(false);
  const activeSubRef = useRef<string | null>(null); // which sub is currently open
  const l3CloseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelL3Close = useCallback(() => {
    if (l3CloseTimer.current) {
      clearTimeout(l3CloseTimer.current);
      l3CloseTimer.current = null;
    }
  }, []);

  const maybeCloseL3 = useCallback(
    (subName: string) => {
      cancelL3Close();
      l3CloseTimer.current = setTimeout(() => {
        // Only close if mouse is in neither zone AND this sub is still the active one
        if (!mouseInL2Row.current && !mouseInL3.current) {
          setHoveredSub((prev) => (prev === subName ? null : prev));
          activeSubRef.current = null;
        }
      }, 80);
    },
    [cancelL3Close],
  );

  // ✅ Force-close L3 immediately — used when hovering a DIFFERENT L2 row
  const forceCloseL3 = useCallback(() => {
    cancelL3Close();
    mouseInL2Row.current = false;
    mouseInL3.current = false;
    activeSubRef.current = null;
    setHoveredSub(null);
  }, [cancelL3Close]);

  const POPUP_H = Math.min(
    44 + (item.children?.length ?? 0) * 40,
    window.innerHeight - 16,
  );
  const top = getCenteredTop(anchorEl, POPUP_H);
  const left = getSmartHorizontal(anchorEl.getBoundingClientRect(), L2_W, isRTL);

  return createPortal(
    <div
      className="fixed z-9998"
      dir={isRTL ? "rtl" : "ltr"}
      style={{ left, top, width: L2_W }}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <div
        className="bg-white border border-gray-200 rounded-xl shadow-2xl overflow-hidden"
        style={{ maxHeight: window.innerHeight - top - 8, overflowY: "auto" }}
      >
        <div className="px-4 py-1 text-xs font-bold text-[#0146AD] uppercase tracking-wider border-b border-gray-100 bg-blue-50">
          {t(item.name)}
        </div>

        {item.children?.map((sub) => {
          const hasKids = !!sub.children?.length;
          const isL3Open = hoveredSub === sub.name;
          const isActive = menuPathIsActive(sub, location.pathname);

          return (
            <div
              key={sub.name}
              ref={(el) => {
                subRefs.current[sub.name] = el;
              }}
              className="relative"
              onMouseEnter={() => {
                if (hasKids) {
                  // Same sub: just set flag + cancel close
                  mouseInL2Row.current = true;
                  cancelL3Close();
                  activeSubRef.current = sub.name;
                  setHoveredSub(sub.name);
                } else {
                  // ✅ Different row with NO children: force-close any open L3
                  forceCloseL3();
                }
              }}
              onMouseLeave={() => {
                if (hasKids) {
                  mouseInL2Row.current = false;
                  maybeCloseL3(sub.name);
                }
              }}
            >
              {hasKids ? (
                <div
                  className={`flex items-center justify-between px-4 py-1.5 text-sm font-medium cursor-default select-none transition-colors ${isL3Open ? "bg-blue-50 text-[#0146AD]" : "text-gray-600 hover:bg-blue-50 hover:text-[#0146AD]"}`}
                >
                  <span>{t(sub.name)}</span>
                  <ChevronRight
                    size={14}
                    className={`rtl:rotate-180 ${isL3Open ? "text-[#0146AD]" : "text-gray-400"}`}
                  />
                </div>
              ) : (
                <Link
                  to={sub.path}
                  onClick={onClose}
                  className={`flex items-center px-4 py-1.5 text-sm font-medium hover:bg-blue-50 hover:text-[#0146AD] transition-colors ${isActive ? "bg-blue-50 text-[#0146AD]" : "text-gray-600"}`}
                >
                  {t(sub.name)}
                </Link>
              )}

              {hasKids && isL3Open && subRefs.current[sub.name] && (
                <L3Flyout
                  sub={sub}
                  anchorEl={subRefs.current[sub.name]!}
                  isRTL={isRTL}
                  onClose={onClose}
                  onMouseEnter={() => {
                    mouseInL3.current = true;
                    cancelL3Close();
                  }}
                  onMouseLeave={() => {
                    mouseInL3.current = false;
                    maybeCloseL3(sub.name);
                  }}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>,
    document.body,
  );
};

// ─── Expanded sidebar accordion (3 levels) ───────────────────────────────────
type ExpandedMenuProps = {
  menu: MenuItem[];
  location: ReturnType<typeof useLocation>;
  pendingRequestCount: number;
  // Only passed by the mobile drawer -- a Link click both navigates AND
  // (since there's no persistent layout route) unmounts Sidebar in the
  // same tick, so this needs to close the drawer BEFORE that happens,
  // not rely on some effect noticing the route changed.
  onNavigate?: () => void;
};

const ExpandedMenu = ({ menu, location, pendingRequestCount, onNavigate }: ExpandedMenuProps) => {
  const { t } = useLanguage();
  const [openL1, setOpenL1] = useState<string | null>(null);
  const [openL2, setOpenL2] = useState<string | null>(null);

  return (
    <>
      {menu.map((item) => {
        const isActive = menuPathIsActive(item, location.pathname);
        const l1Open = openL1 === item.name;
        const targetPath = item.path && item.path !== "#" ? item.path : null;
        return (
          <div key={item.name}>
            {item.children ? (
              <div className="flex items-center gap-1 px-3 py-2 hover:bg-gray-100 transition-colors">
                {targetPath ? (
                  <Link
                    to={targetPath}
                    onClick={onNavigate}
                    className="flex flex-1 items-center gap-3"
                  >
                    <div className="relative flex items-center border-[#0146AD] justify-center text-[#0146AD]">
                      <item.icon size={20} />
                      {item.name === "Requests" && (
                        <RequestBadge count={pendingRequestCount} />
                      )}
                      {item.name === "Purchase" && <PurchaseBadge />}
                    </div>
                    <span className={`flex-1 text-sm font-bold ${isActive ? "text-[#0146AD]" : "text-gray-500"}`}>
                      {t(item.name)}
                    </span>
                  </Link>
                ) : (
                  <div
                    onClick={() => {
                      setOpenL1(l1Open ? null : item.name);
                      setOpenL2(null);
                    }}
                    className="flex flex-1 items-center gap-3 cursor-pointer"
                  >
                    <div className="relative flex items-center border-[#0146AD] justify-center text-[#0146AD]">
                      <item.icon size={20} />
                      {item.name === "Requests" && (
                        <RequestBadge count={pendingRequestCount} />
                      )}
                      {item.name === "Purchase" && <PurchaseBadge />}
                    </div>
                    <span className={`flex-1 text-sm font-bold ${isActive ? "text-[#0146AD]" : "text-gray-500"}`}>
                      {t(item.name)}
                    </span>
                  </div>
                )}
                <button
                  type="button"
                  aria-label={`Toggle ${item.name} submenu`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenL1(l1Open ? null : item.name);
                    setOpenL2(null);
                  }}
                  className="p-1.5 text-gray-400 hover:text-gray-600 rounded transition-colors"
                >
                  <ChevronRight
                    size={14}
                    className={`transition-transform rtl:rotate-180 ${l1Open ? "rotate-90 rtl:rotate-90" : ""}`}
                  />
                </button>
              </div>
            ) : (
              <Link
                to={item.path}
                onClick={onNavigate}
                className="flex items-center gap-3 px-3 py-2 hover:bg-gray-100"
              >
                <div className="relative flex items-center border-[#0146AD] justify-center text-[#0146AD]">
                  <item.icon size={20} />
                  {item.name === "Requests" && (
                    <RequestBadge count={pendingRequestCount} />
                  )}
                  {item.name === "Purchase" && <PurchaseBadge />}
                </div>
                <span
                  className={`text-sm font-bold ${isActive ? "text-[#0146AD]" : "text-gray-500"}`}
                >
                  {t(item.name)}
                </span>
              </Link>
            )}
            {l1Open && item.children && (
              <div className="ms-4 border-s border-gray-100 ps-2">
                {item.children.map((sub) => {
                  const l2Open = openL2 === sub.name;
                  const hasKids = !!sub.children?.length;
                  const isSubActive = menuPathIsActive(sub, location.pathname);
                  return (
                    <div key={sub.name}>
                      {hasKids ? (
                        <div
                          onClick={() => setOpenL2(l2Open ? null : sub.name)}
                          className="flex items-center justify-between px-3 py-1.5 text-sm text-gray-600 hover:text-[#0146AD] cursor-pointer hover:bg-gray-50 rounded"
                        >
                          <span className="font-medium">{t(sub.name)}</span>
                          <ChevronRight
                            size={13}
                            className={`text-gray-400 transition-transform rtl:rotate-180 ${l2Open ? "rotate-90 rtl:rotate-90" : ""}`}
                          />
                        </div>
                      ) : (
                        <Link
                          to={sub.path}
                          onClick={onNavigate}
                          className={`block px-3 py-2 text-sm hover:text-[#0146AD] hover:bg-gray-50 rounded ${isSubActive ? "bg-blue-50 text-[#0146AD]" : "text-gray-600"}`}
                        >
                          {t(sub.name)}
                        </Link>
                      )}
                      {l2Open && hasKids && (
                        <div className="ms-3 border-s border-gray-100 ps-2 pb-1">
                          {sub.children!.map((leaf) => (
                            <Link
                              key={leaf.name}
                              to={leaf.path}
                              onClick={onNavigate}
                              className="block px-3 py-1.5 text-sm text-gray-500 hover:text-[#0146AD] hover:bg-gray-50 rounded"
                            >
                              {t(leaf.name)}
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

//---------------------------------------------------------------------------

// ─── Main Sidebar ─────────────────────────────────────────────────────────────
const Sidebar = () => {
  const { t, isRTL } = useLanguage();
  const { collapsed, toggleSidebar, isMobileDrawerOpen, closeMobileDrawer } = useUIStore();
  const { role, permissions, businessCategory } = useAuthStore();
  const location = useLocation();

  const [hoveredL1, setHoveredL1] = useState<string | null>(null);
  const [hoveredAnchor, setHoveredAnchor] = useState<HTMLElement | null>(null);
  const menuItemRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const mouseInSidebar = useRef(false);
  const mouseInPopup = useRef(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // REQUESTS BADGE COUNT — administrator role only (only role with a
  // "Requests" menu item). Reuses the same getAllAdmins() data source as
  // AdminRequestsPage; refetches on navigation so it stays in step with
  // accept/reject/suspend actions taken there.
  const [pendingRequestCount, setPendingRequestCount] = useState(0);
  // Price requests, for approvers only (the server refuses the list to anyone else). Re-read on navigation and
  // every 30 seconds, so a cashier's request shows up without reloading.
  const mayApprovePrices = role === "admin" || !!permissions?.includes("ALL")
    || hasPermission(permissions || [], "PRICE_OVERRIDE_APPROVE");
  useEffect(() => {
    const { refresh, clear } = usePriceApprovalStore.getState();
    // Platform logins have no price requests of their own (the server answers them 403).
    if (!mayApprovePrices || role === "administrator" || role === "superAdmin") { clear(); return; }
    void refresh();
    const timer = setInterval(() => void refresh(), 30000);
    return () => clearInterval(timer);
  }, [mayApprovePrices, role, location.pathname]);
  const [isTablet, setIsTablet] = useState(() =>
    window.matchMedia("(min-width: 768px) and (max-width: 1279px)").matches,
  );
  const compact = collapsed || isTablet;

  useEffect(() => {
    const media = window.matchMedia("(min-width: 768px) and (max-width: 1279px)");
    const updateTablet = () => setIsTablet(media.matches);
    media.addEventListener("change", updateTablet);
    return () => media.removeEventListener("change", updateTablet);
  }, []);

  useEffect(() => {
    if (role !== "administrator") return;

    let cancelled = false;

    getAllAdmins()
      .then((response: any) => {
        if (cancelled) return;
        const count = (response.data || []).filter(
          (admin: any) => admin.status === "Requested",
        ).length;
        setPendingRequestCount(count);
      })
      .catch(() => {
        // Non-critical UI badge — stay silent on failure.
      });

    return () => {
      cancelled = true;
    };
  }, [role, location.pathname]);

  const cancelClose = useCallback(() => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }, []);

  const maybeClose = useCallback(() => {
    cancelClose();
    closeTimer.current = setTimeout(() => {
      if (!mouseInSidebar.current && !mouseInPopup.current) {
        setHoveredL1(null);
        setHoveredAnchor(null);
      }
    }, 80);
  }, [cancelClose]);

  // requiresCategory (e.g. ["RESTAURANT", "CAFE"] on the KOT section / KOT
  // Report entries) is a hard gate independent of permission -- checked even
  // under the permissions.includes("ALL") bypass below, so an owner/admin
  // role with blanket "ALL" permission on a non-restaurant tenant still
  // doesn't see Restaurant/Cafe-only nav. See
  // project_kot_category_leak_2026_09_09.md.
  function filterMenu(
    items: any[],
    permissions: string[],
    businessCategory: string | null | undefined,
  ): any[] {
    return items
      .map((item) => {
        const children = item.children
          ? filterMenu(item.children, permissions, businessCategory)
          : undefined;

        // A parent opens its own page. When that page is one this user may not open, it opens their first allowed one.
        const ownPageHidden = !!children?.length
          && item.children.some((child: any) => child.path === item.path)
          && !children.some((child: any) => child.path === item.path);

        return { ...item, children, path: ownPageHidden ? children[0].path : item.path };
      })
      .filter((item) => {
        if (
          item.requiresCategory &&
          !item.requiresCategory.includes(businessCategory)
        ) {
          return false;
        }
        // The reverse: an entry some kinds of company have no use for (retail counters in a restaurant).
        if (item.hiddenForCategories?.includes(businessCategory)) {
          return false;
        }

        const hasItemPermission =
          item.alwaysVisible || permissions?.includes("ALL") || hasPermission(permissions, item.permission) ||
          !!item.anyPermission?.some((p: string) => hasPermission(permissions, p));
        const hasVisibleChildren = !!item.children?.length;

        return hasItemPermission || hasVisibleChildren;
      });
  }

  // LAUNDRY companies get their own menu tree (spec section 4); every other
  // category keeps the existing sidebarConfig exactly as before.
  const menuSource = businessCategory === "LAUNDRY" ? laundrySidebarConfig : sidebarConfig;
  const rawMenu = (menuSource[role as keyof typeof menuSource] ||
    []) as MenuItem[];

  const menu = filterMenu(rawMenu, permissions || [], businessCategory);

  const handleSidebarItemEnter = useCallback(
    (itemName: string) => {
      if (!compact) return;
      mouseInSidebar.current = true;
      cancelClose();
      const el = menuItemRefs.current[itemName];
      if (el) {
        setHoveredAnchor(el);
        setHoveredL1(itemName);
      }
    },
    [compact, cancelClose],
  );

  const handleSidebarItemLeave = useCallback(() => {
    mouseInSidebar.current = false;
    maybeClose();
  }, [maybeClose]);

  const handlePopupEnter = useCallback(() => {
    mouseInPopup.current = true;
    cancelClose();
  }, [cancelClose]);

  const handlePopupLeave = useCallback(() => {
    mouseInPopup.current = false;
    maybeClose();
  }, [maybeClose]);

  const closePopup = useCallback(() => {
    mouseInSidebar.current = false;
    mouseInPopup.current = false;
    cancelClose();
    setHoveredL1(null);
    setHoveredAnchor(null);
  }, [cancelClose]);

  // Body scroll lock while the mobile drawer is open -- Sidebar remounts
  // per page (no persistent layout route), so this effect re-applies
  // cleanly on every mount rather than needing to survive navigation.
  useEffect(() => {
    if (!isMobileDrawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeMobileDrawer();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [closeMobileDrawer, isMobileDrawerOpen]);

  return (
    <>
    {/* Desktop sidebar -- unchanged behavior, just hidden below md now. The
        hover flyouts (L2Popup/L3Flyout) below are mouse-only by design
        (onMouseEnter/onMouseLeave) and intentionally NOT reused on mobile --
        the mobile drawer renders ExpandedMenu directly instead, since accordion
        click-to-expand is what actually works with touch. */}
    <div
      dir={isRTL ? "rtl" : "ltr"}
      className={`fixed start-0 top-0 hidden h-screen border-e border-gray-200 bg-white transition-all duration-200 md:flex md:flex-col ${compact ? "w-24" : "w-64"}`}
    >
      <div className="p-3 text-center shrink-0">
        <h1 className="text-lg font-bold">TT</h1>
        <div className="h-px bg-gray-200 mt-3.5" />
      </div>

      <div
        className={`flex-1 ${compact ? "overflow-hidden" : "overflow-y-auto"}`}
      >
        {compact ? (
          menu.map((item) => {
            const isActive = menuPathIsActive(item, location.pathname);
            const targetPath = item.path && item.path !== "#" ? item.path : null;
            return (
              <div
                key={item.name}
                ref={(el) => {
                  menuItemRefs.current[item.name] = el;
                }}
                onMouseEnter={() => handleSidebarItemEnter(item.name)}
                onMouseLeave={handleSidebarItemLeave}
                className="relative"
              >
                {targetPath ? (
                  <Link
                    to={targetPath}
                    onClick={closePopup}
                    className="flex flex-col items-center justify-center py-2.5 hover:bg-gray-100 transition-colors"
                  >
                    <div
                      className={`relative flex items-center justify-center w-9 h-9 rounded-full border border-[#0146AD] ${isActive ? "bg-[#0146AD] text-white" : "text-[#0146AD]"}`}
                    >
                      <item.icon size={20} />
                      {item.name === "Requests" && (
                        <RequestBadge count={pendingRequestCount} />
                      )}
                      {item.name === "Purchase" && <PurchaseBadge />}
                    </div>
                    <span className="text-[10px] mt-1 font-bold text-gray-700 text-center">
                      {t(item.name)}
                    </span>
                  </Link>
                ) : (
                  <div className="flex flex-col items-center justify-center py-2.5 cursor-pointer hover:bg-gray-100 transition-colors">
                    <div
                      className={`relative flex items-center justify-center w-9 h-9 rounded-full border border-[#0146AD] ${isActive ? "bg-[#0146AD] text-white" : "text-[#0146AD]"}`}
                    >
                      <item.icon size={20} />
                      {item.name === "Requests" && (
                        <RequestBadge count={pendingRequestCount} />
                      )}
                      {item.name === "Purchase" && <PurchaseBadge />}
                    </div>
                    <span className="text-[10px] mt-1 font-bold text-gray-700 text-center">
                      {t(item.name)}
                    </span>
                  </div>
                )}

                {hoveredL1 === item.name && item.children && hoveredAnchor && (
                  <L2Popup
                    item={item}
                    anchorEl={hoveredAnchor}
                    isRTL={isRTL}
                    onClose={closePopup}
                    onMouseEnter={handlePopupEnter}
                    onMouseLeave={handlePopupLeave}
                  />
                )}
              </div>
            );
          })
        ) : (
          <ExpandedMenu menu={menu} location={location} pendingRequestCount={pendingRequestCount} />
        )}
      </div>

      <div className="hidden shrink-0 p-2 xl:block">
        <div className="h-px bg-gray-300 mb-3" />
        <button
          onClick={toggleSidebar}
          className={`flex w-full ${collapsed ? "justify-center" : "items-center gap-2"} p-2 hover:bg-gray-100`}
        >
          <ChevronLeft className={`rtl:-scale-x-100 ${collapsed ? "size-3 rotate-180" : "size-3"}`} />
          {!collapsed && <span className="text-xs">{t("Collapse Menu")}</span>}
        </button>
      </div>
    </div>

    {/* Mobile off-canvas drawer -- md:hidden, always mounted (so the
        transform transition actually animates both directions) and made
        non-interactive + invisible-via-transform/opacity when closed
        rather than unmounted. Renders ExpandedMenu (click/accordion, not
        hover) since that's what touch needs -- same menu data/filtering
        as desktop, different interaction model only. */}
    <div
      className={`fixed inset-0 z-50 md:hidden ${isMobileDrawerOpen ? "" : "pointer-events-none"}`}
      aria-hidden={!isMobileDrawerOpen}
    >
      <div
        className={`absolute inset-0 bg-black/50 transition-opacity duration-200 ${isMobileDrawerOpen ? "opacity-100" : "opacity-0"}`}
        onClick={closeMobileDrawer}
      />
      <div
        dir={isRTL ? "rtl" : "ltr"}
        role="dialog"
        aria-modal="true"
        aria-label={t("Navigation")}
        className={`absolute top-0 start-0 h-full w-72 max-w-[80vw] bg-white shadow-2xl flex flex-col transition-transform duration-200 ${isMobileDrawerOpen ? "translate-x-0" : "-translate-x-full rtl:translate-x-full"}`}
      >
        <div className="flex items-center justify-between p-3 shrink-0 border-b border-gray-200">
          <h1 className="text-lg font-bold">TT</h1>
          <button
            onClick={closeMobileDrawer}
            aria-label="Close menu"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md hover:bg-gray-100"
          >
            <X size={20} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">
          <ExpandedMenu
            menu={menu}
            location={location}
            pendingRequestCount={pendingRequestCount}
            onNavigate={closeMobileDrawer}
          />
        </div>
      </div>
    </div>
    </>
  );
};

export default Sidebar;
