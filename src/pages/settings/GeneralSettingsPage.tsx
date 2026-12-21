import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Search } from "lucide-react";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import Switch from "../../components/common/Switch";
import { useAuthStore } from "../../store/authStore";
import { hasPermission } from "../../utils/permissionAliases";
import {
  SETTING_CATEGORIES,
  canEditToggle,
  visibleCategories,
  visibleEntries,
  type SettingCategoryId,
  type SettingEntry,
  type SelectSetting,
  type DateSetting,
  type NumberSetting,
  type SettingsContext,
  type ToggleSetting,
} from "./generalSettingsRegistry";

type ControlSetting = ToggleSetting | SelectSetting | DateSetting | NumberSetting;

type ToggleState = {
  status: "loading" | "ready" | "error";
  value: boolean | string;
  saving: boolean;
  error: string;
};

const SCOPE_NOTE: Record<string, string> = {
  "admin-policy": "Administrator only",
  user: "This browser",
};

const NOT_ADMIN_NOTE = "Read-only. Only the administrator can change this setting.";

function errorText(e: any, fallback: string) {
  const detail = e?.response?.data?.detail;
  return typeof detail === "string" && detail ? detail : fallback;
}

export default function GeneralSettingsPage() {
  const role = useAuthStore((s) => s.role);
  const permissions = useAuthStore((s) => s.permissions);
  const businessCategory = useAuthStore((s) => s.businessCategory);

  const ctx: SettingsContext = useMemo(
    () => ({ role, permissions, businessCategory }),
    [role, permissions, businessCategory],
  );

  const [query, setQuery] = useState("");
  const [active, setActive] = useState<SettingCategoryId | null>(null);
  const [toggles, setToggles] = useState<Record<string, ToggleState>>({});
  const [numberDrafts, setNumberDrafts] = useState<Record<string, string>>({});

  const searching = query.trim().length > 0;
  const categories = useMemo(() => visibleCategories(ctx, query), [ctx, query]);
  const allCategories = useMemo(() => visibleCategories(ctx), [ctx]);
  const current: SettingCategoryId | null =
    searching ? null : active && allCategories.some((c) => c.id === active) ? active : (allCategories[0]?.id ?? null);

  const shown = useMemo(
    () => visibleEntries(ctx, query).filter((e) => searching || e.category === current),
    [ctx, query, searching, current],
  );

  // Load every visible toggle once from its existing backend endpoint.
  const toggleEntries = useMemo(
    () =>
      visibleEntries(ctx).filter(
        (e): e is ControlSetting =>
          e.kind === "toggle" || e.kind === "select" || e.kind === "date" || e.kind === "number",
      ),
    [ctx],
  );
  useEffect(() => {
    let cancelled = false;
    toggleEntries.forEach((entry) => {
      const blank = entry.kind === "select" || entry.kind === "date" || entry.kind === "number" ? "" : false;
      setToggles((prev) => ({ ...prev, [entry.id]: { status: "loading", value: blank, saving: false, error: "" } }));
      (entry.adapter.load() as Promise<boolean | string>)
        .then((value) => {
          if (!cancelled) {
            setToggles((p) => ({ ...p, [entry.id]: { status: "ready", value, saving: false, error: "" } }));
            if (entry.kind === "number") {
              setNumberDrafts((d) => ({ ...d, [entry.id]: String(value) }));
            }
          }
        })
        .catch((e) => {
          if (!cancelled)
            setToggles((p) => ({
              ...p,
              [entry.id]: { status: "error", value: blank, saving: false, error: errorText(e, "Could not load this setting.") },
            }));
        });
    });
    return () => {
      cancelled = true;
    };
  }, [toggleEntries]);

  const changeToggle = async (entry: ControlSetting, next: boolean | string) => {
    const before = toggles[entry.id];
    if (!before || before.status !== "ready" || before.saving || !canEditToggle(entry, ctx)) return;
    const previous = before.value;
    setToggles((p) => ({ ...p, [entry.id]: { ...before, value: next, saving: true, error: "" } }));
    try {
      // Select/date/number adapters return the value the server stored; show that, not the optimistic one.
      const saved = await (entry.adapter.save as (v: boolean | string) => Promise<unknown>)(next);
      const stored =
        (entry.kind === "select" || entry.kind === "date" || entry.kind === "number") && typeof saved === "string"
          ? saved
          : next;
      setToggles((p) => ({ ...p, [entry.id]: { status: "ready", value: stored, saving: false, error: "" } }));
      if (entry.kind === "number") {
        setNumberDrafts((d) => ({ ...d, [entry.id]: String(stored) }));
      }
    } catch (e) {
      // Failed save: show the error and put back the last saved value.
      setToggles((p) => ({
        ...p,
        [entry.id]: {
          status: "ready",
          value: previous,
          saving: false,
          error: errorText(e, "Could not save this setting. Your change was not applied."),
        },
      }));
      if (entry.kind === "number") {
        setNumberDrafts((d) => ({ ...d, [entry.id]: String(previous) }));
      }
    }
  };

  const renderControl = (entry: SettingEntry) => {
    if (entry.kind === "info") {
      return (
        <span className="inline-flex items-center rounded-md bg-white px-2.5 py-1 text-xs font-semibold text-gray-700 ring-1 ring-gray-200">
          {entry.value()}
        </span>
      );
    }
    if (entry.kind === "link") {
      return (
        <Link
          to={entry.to}
          className="inline-flex items-center rounded-md border border-[#0146AD] px-3 py-1 text-xs font-semibold text-[#0146AD] hover:bg-blue-50"
        >
          {entry.linkLabel} &rarr;
        </Link>
      );
    }
    const state = toggles[entry.id];
    const editable = canEditToggle(entry, ctx);
    if (entry.kind === "number") {
      const disabled = !state || state.status !== "ready" || state.saving || !editable;
      const savedStr = String(state?.value ?? "");
      const draft = numberDrafts[entry.id] ?? savedStr;
      const min = entry.min ?? 0;
      const parsed = draft.trim() === "" ? Number.NaN : Number(draft);
      const valid = Number.isFinite(parsed) && parsed >= min;
      const dirty = valid && parsed !== Number(savedStr);
      return (
        <div className="flex flex-col items-end gap-1">
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              inputMode="decimal"
              aria-label={entry.label}
              min={min}
              step={entry.step ?? "any"}
              placeholder={entry.placeholder}
              value={draft}
              disabled={disabled}
              onChange={(e) => setNumberDrafts((d) => ({ ...d, [entry.id]: e.target.value }))}
              className="w-28 rounded-md border border-gray-300 bg-white px-2 py-1 text-right text-xs focus:border-[#0146AD] focus:outline-none focus:ring-1 focus:ring-[#0146AD] disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-500"
            />
            {editable && (
              <button
                type="button"
                disabled={disabled || !dirty}
                onClick={() => changeToggle(entry, String(parsed))}
                className="rounded-md border border-[#0146AD] bg-[#0146AD] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#003b91] disabled:cursor-not-allowed disabled:border-gray-300 disabled:bg-gray-100 disabled:text-gray-400"
              >
                {state?.saving ? "Saving..." : "Save"}
              </button>
            )}
          </div>
          {!disabled && draft.trim() !== "" && !valid && (
            <p className="text-[11px] text-red-600">Enter {min} or a higher number.</p>
          )}
        </div>
      );
    }
    if (entry.kind === "date") {
      const disabled = !state || state.status !== "ready" || state.saving || !editable;
      const current = String(state?.value ?? "");
      return (
        <div className="flex items-center gap-1.5">
          <input
            type="date"
            aria-label={entry.label}
            value={current}
            disabled={disabled}
            onChange={(e) => changeToggle(entry, e.target.value)}
            className="rounded-md border border-gray-300 bg-white px-2 py-1 text-xs focus:border-[#0146AD] focus:outline-none focus:ring-1 focus:ring-[#0146AD] disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-500"
          />
          {current && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => changeToggle(entry, "")}
              className="rounded-md border border-gray-300 px-2 py-1 text-xs font-semibold text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Clear
            </button>
          )}
        </div>
      );
    }
    if (entry.kind === "select") {
      const offered = entry.options.filter(
        (o) => !entry.optionPermissions?.[o.value] || hasPermission(permissions, entry.optionPermissions[o.value]),
      );
      const stored = String(state?.value ?? "");
      const shown = stored && !offered.some((o) => o.value === stored) && entry.fallbackValue ? entry.fallbackValue : stored;
      return (
        <select
          aria-label={entry.label}
          value={shown}
          disabled={!state || state.status !== "ready" || state.saving || !editable}
          onChange={(e) => changeToggle(entry, e.target.value)}
          className="w-64 max-w-full rounded-md border border-gray-300 bg-white px-2 py-1 text-xs focus:border-[#0146AD] focus:outline-none focus:ring-1 focus:ring-[#0146AD] disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-500"
        >
          {state?.status !== "ready" && <option value="">{state?.status === "error" ? "Unavailable" : "Loading..."}</option>}
          {offered.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      );
    }
    return (
      <Switch
        label={entry.label}
        checked={state?.value === true}
        disabled={!state || state.status !== "ready" || state.saving || !editable}
        onChange={(next) => changeToggle(entry, next)}
      />
    );
  };

  const renderNote = (entry: SettingEntry) => {
    if (entry.kind === "link" || entry.kind === "info") return null;
    const state = toggles[entry.id];
    if (state?.error) {
      return (
        <p role="alert" className="mt-1 text-xs text-red-600">
          {state.error}
        </p>
      );
    }
    if (!canEditToggle(entry, ctx)) {
      return <p className="mt-1 text-xs text-gray-500">{NOT_ADMIN_NOTE}</p>;
    }
    return null;
  };

  const groups = useMemo(() => {
    const map = new Map<string, SettingEntry[]>();
    shown.forEach((e) => {
      const key = searching ? `${SETTING_CATEGORIES.find((c) => c.id === e.category)?.label} / ${e.group}` : e.group;
      map.set(key, [...(map.get(key) ?? []), e]);
    });
    return Array.from(map.entries());
  }, [shown, searching]);

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="settings" />
        <MineWhiteBody>
          <div className="w-full px-4 py-4 sm:px-6">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="text-lg font-bold text-gray-900">General Settings</h1>
                <p className="text-xs text-gray-500">Each option edits, or links to, an existing configuration.</p>
              </div>
              <div className="relative w-full sm:w-72">
                <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="search"
                  aria-label="Search settings"
                  placeholder="Search by option name..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 py-1.5 pl-9 pr-3 text-sm focus:border-[#0146AD] focus:outline-none focus:ring-1 focus:ring-[#0146AD]"
                />
              </div>
            </div>

            <div className="mt-3 flex flex-col gap-3 md:flex-row md:items-start">
              <nav aria-label="Settings categories" className="md:w-44 md:shrink-0">
                <ul className="flex gap-1.5 overflow-x-auto pb-1 md:flex-col md:overflow-visible md:pb-0">
                  {categories.map((c) => (
                    <li key={c.id} className="shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setActive(c.id);
                          setQuery("");
                        }}
                        aria-current={current === c.id ? "page" : undefined}
                        className={`w-full rounded-md border px-3 py-1.5 text-left text-xs font-semibold uppercase tracking-wide transition-colors ${
                          current === c.id
                            ? "border-[#0146AD] bg-[#0146AD] text-white"
                            : "border-gray-300 bg-white text-gray-600 hover:bg-gray-50"
                        }`}
                      >
                        {c.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </nav>

              <section className="min-w-0 flex-1">
                {groups.length === 0 ? (
                  <p className="py-8 text-center text-sm text-gray-500">No settings match your search.</p>
                ) : (
                  groups.map(([group, entries]) => (
                    <div key={group} className="mb-3 last:mb-0">
                      <h2 className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">{group}</h2>
                      <ul className="space-y-1.5">
                        {entries.map((entry) => (
                          <li
                            key={entry.id}
                            className="flex flex-col gap-2 rounded-lg border-l-4 border-[#0146AD] bg-gray-50 px-3 py-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-gray-900">
                                {entry.label}
                                {SCOPE_NOTE[entry.scope] && (
                                  <span className="ml-2 rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-gray-600 ring-1 ring-gray-200">
                                    {SCOPE_NOTE[entry.scope]}
                                  </span>
                                )}
                              </p>
                              <p className="mt-0.5 text-xs text-gray-500">{entry.description}</p>
                              {renderNote(entry)}
                            </div>
                            <div className="shrink-0 sm:pt-0.5">{renderControl(entry)}</div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))
                )}
              </section>
            </div>
          </div>
        </MineWhiteBody>
      </div>
    </Layout>
  );
}
