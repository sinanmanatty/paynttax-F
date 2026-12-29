import React, { useEffect, useMemo, useState } from "react";
import { ChevronDown, Globe, Menu, Search, X } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import ProfileDrawer from "./ProfileDrawer";
import { dashboardScreens, sidebarConfig } from "../../config/sidebar";
import { useAuthStore } from "../../store/authStore";
import { useLanguage } from "../../i18n";
import { getMyProfile } from "../../services/profileService";
import type { SidebarItem } from "../../types/sidebar";
import { hasPermission } from "../../utils/permissionAliases";
import { useUIStore } from "../../store/uiStore";

// Header (and the Layout it lives in) is mounted fresh by every single
// page component -- there is no persistent layout route / <Outlet>, so
// switching pages fully unmounts+remounts Sidebar/Header, not just the
// page content. That full remount is the real cause of the app-wide
// "refreshing effect" on navigation; fixing it properly means routing
// through a shared layout route instead of each page self-wrapping in
// <Layout>, which is a much larger routing refactor.
// This module-level cache targets the most visible symptom of it cheaply:
// getMyProfile() used to re-run from a blank state on every mount, so the
// header briefly showed literal "Loading..." text on every page switch.
// Seeding useState from this cache means a remount paints the last-known
// profile immediately while the fresh fetch below still runs in the
// background to catch changes -- no more per-navigation blank flash. See
// project_header_profile_flicker_2026_09_09.md.
let cachedProfile: any = null;

type PageSearchItem = {
  name: string;
  path: string;
  group: string;
};

const canUseItem = (
  item: SidebarItem,
  permissions: string[],
  businessCategory: string | null | undefined,
) => {
  if (item.requiresCategory?.length && !item.requiresCategory.includes(businessCategory ?? "")) {
    return false;
  }
  return hasPermission(permissions, item.permission);
};

const flattenPages = (
  items: SidebarItem[],
  permissions: string[],
  businessCategory: string | null | undefined,
  parents: string[] = [],
): PageSearchItem[] => {
  return items.flatMap((item) => {
    if (!canUseItem(item, permissions, businessCategory)) return [];

    const trail = [...parents, item.name];
    const current =
      item.path && item.path !== "#"
        ? [{ name: item.name, path: item.path, group: parents.join(" > ") }]
        : [];

    return [
      ...current,
      ...flattenPages(item.children ?? [], permissions, businessCategory, trail),
    ];
  });
};

export const Header: React.FC = () => {
  const { t, language, setLanguage } = useLanguage();
  const [open, setOpen] = useState(false);
  const [languageOpen, setLanguageOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [profile, setProfile] = useState<any>(cachedProfile);
  const navigate = useNavigate();

  const { role, permissions, businessCategory } = useAuthStore();
  const { toggleMobileDrawer } = useUIStore();

  const pages = useMemo(() => {
    const rawMenu = sidebarConfig[role ?? "user"] ?? [];
    const menu = flattenPages(rawMenu, permissions ?? [], businessCategory);
    const screens = flattenPages(dashboardScreens, permissions ?? [], businessCategory, ["Dashboard"]);
    // Right after the Dashboard: "kitchen" and Enter opens the kitchen screen, "dashboard" and Enter still the dashboard.
    return [...menu.slice(0, 1), ...screens, ...menu.slice(1)];
  }, [permissions, role, businessCategory]);

  const matches = useMemo(() => {
    const value = query.trim().toLowerCase();
    if (!value) return [];

    return pages
      .filter((page) => {
        const translatedGroup = page.group
          .split(" > ")
          .filter(Boolean)
          .map((part) => t(part))
          .join(" ");

        return `${page.group} ${page.name} ${page.path} ${t(page.name)} ${translatedGroup}`
          .toLowerCase()
          .includes(value);
      })
      .slice(0, 8);
  }, [pages, query, t]);

  const goToPage = (path: string) => {
    navigate(path);
    setQuery("");
    setSearchOpen(false);
  };

  const currentLanguageLabel = language === "ar" ? "AR" : language === "hi" ? "HI" : "ENG";

  const chooseLanguage = (nextLanguage: "en" | "ar" | "hi") => {
    setLanguage(nextLanguage);
    setLanguageOpen(false);
  };

  useEffect(() => {
    getMyProfile()
      .then((res) => {
        cachedProfile = res.data;
        setProfile(res.data);
      })
      .catch(() => {
        cachedProfile = null;
        setProfile(null);
      });
  }, []);

  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-gray-200 bg-white px-2 sm:px-4 lg:gap-4 lg:px-6">
        <button
          type="button"
          onClick={toggleMobileDrawer}
          aria-label={t("Open menu")}
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-slate-700 hover:bg-gray-100 md:hidden"
        >
          <Menu size={22} />
        </button>

        <Link
          to="/dashboard"
          className="shrink-0 text-base font-semibold text-gray-800 hover:text-[#0146AD] sm:text-lg lg:text-xl"
          title={t("Go to dashboard")}
        >
          PAYNTTAX
        </Link>

        <div className="relative mx-2 hidden max-w-xl flex-1 md:block">
          <Search
            size={16}
            className="absolute start-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setSearchOpen(true);
            }}
            onFocus={() => setSearchOpen(true)}
            onBlur={() => setTimeout(() => setSearchOpen(false), 120)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && matches[0]) {
                goToPage(matches[0].path);
              }
              if (event.key === "Escape") {
                setSearchOpen(false);
                setQuery("");
              }
            }}
            placeholder={t("Search pages")}
            className="h-9 w-full rounded-md border ps-9 pe-3 text-sm outline-none transition focus:border-[#0146AD] border-slate-300 bg-white text-slate-900"
          />

          {searchOpen && query.trim() && (
            <div className="absolute start-0 end-0 top-11 overflow-hidden rounded-md border shadow-xl border-slate-200 bg-white">
              {matches.length ? (
                matches.map((page) => (
                  <Link
                    key={`${page.path}-${page.group}`}
                    to={page.path}
                    onClick={() => {
                      setQuery("");
                      setSearchOpen(false);
                    }}
                    className="block w-full px-3 py-2 text-start transition hover:bg-blue-50"
                  >
                    <span className="block text-sm font-semibold text-slate-800">
                      {t(page.name)}
                    </span>
                    {page.group && (
                      <span className="block text-xs text-slate-500">
                        {page.group
                          .split(" > ")
                          .filter(Boolean)
                          .map((part) => t(part))
                          .join(" > ")}
                      </span>
                    )}
                  </Link>
                ))
              ) : (
                <div className="px-3 py-2 text-sm text-slate-500">
                  {t("No page found")}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="ms-auto flex min-w-0 items-center gap-1.5 sm:gap-3">
          <button
            type="button"
            onClick={() => setSearchOpen((value) => !value)}
            aria-label={t("Search pages")}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-slate-700 hover:bg-gray-100 md:hidden"
          >
            {searchOpen ? <X size={19} /> : <Search size={19} />}
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setLanguageOpen((value) => !value)}
              onBlur={() => setTimeout(() => setLanguageOpen(false), 120)}
              className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 md:h-9 md:min-h-0 md:min-w-[86px] md:justify-between md:px-3"
              title={t("Choose language")}
            >
              <span className="flex items-center gap-2">
                <Globe size={16} />
                <span className="hidden md:inline">{currentLanguageLabel}</span>
              </span>
              <ChevronDown size={15} className="hidden md:block" />
            </button>

            {languageOpen && (
              <div className="absolute end-0 top-11 z-30 w-36 overflow-hidden rounded-md border border-slate-200 bg-white py-1 shadow-xl">
                <button
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => chooseLanguage("en")}
                  className={`block w-full px-3 py-2 text-start text-sm transition hover:bg-blue-50 ${
                    language === "en"
                      ? "font-semibold text-[#0146AD]"
                      : "text-slate-700"
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => chooseLanguage("ar")}
                  className={`block w-full px-3 py-2 text-start text-sm transition hover:bg-blue-50 ${
                    language === "ar"
                      ? "font-semibold text-[#0146AD]"
                      : "text-slate-700"
                  }`}
                >
                  Arabic
                </button>
                <button
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => chooseLanguage("hi")}
                  className={`block w-full px-3 py-2 text-start text-sm transition hover:bg-blue-50 ${
                    language === "hi"
                      ? "font-semibold text-[#0146AD]"
                      : "text-slate-700"
                  }`}
                >
                  Hindi
                </button>
              </div>
            )}
          </div>

          <div className="hidden text-end leading-tight xl:block">
            <p className="text-[15px] capitalize text-gray-600">
              {role || "-"}
            </p>

            <p className="text-[12px] text-gray-400">
              {/* Company owners log in by email; show their name rather than the
                  generated username (self-signup usernames are random). */}
              {(role === "admin" ? profile?.admin_name : null) || profile?.username || "Loading..."}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label={t("Open profile")}
            className="h-9 w-9 shrink-0 cursor-pointer rounded-full bg-blue-100 transition hover:bg-blue-200"
          />
        </div>
      </header>

      {searchOpen && (
        <div className="relative z-20 border-b border-gray-200 bg-white p-3 md:hidden">
          <Search size={16} className="absolute start-6 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && matches[0]) goToPage(matches[0].path);
              if (event.key === "Escape") {
                setSearchOpen(false);
                setQuery("");
              }
            }}
            placeholder={t("Search pages")}
            className="h-11 w-full rounded-md border border-slate-300 bg-white ps-9 pe-3 text-sm text-slate-900 outline-none focus:border-[#0146AD]"
          />
          {query.trim() && (
            <div className="absolute start-3 end-3 top-[calc(100%+2px)] max-h-72 overflow-y-auto rounded-md border border-slate-200 bg-white shadow-xl">
              {matches.length ? matches.map((page) => (
                <button
                  type="button"
                  key={`${page.path}-${page.group}-mobile`}
                  onClick={() => goToPage(page.path)}
                  className="block min-h-11 w-full px-3 py-2 text-start hover:bg-blue-50"
                >
                  <span className="block text-sm font-semibold text-slate-800">{t(page.name)}</span>
                  {page.group && <span className="block text-xs text-slate-500">{page.group.split(" > ").filter(Boolean).map((part) => t(part)).join(" > ")}</span>}
                </button>
              )) : <div className="px-3 py-3 text-sm text-slate-500">{t("No page found")}</div>}
            </div>
          )}
        </div>
      )}

      <ProfileDrawer open={open} onClose={() => setOpen(false)} />
    </>
  );
};
