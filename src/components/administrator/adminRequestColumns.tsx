// This file mixes a component (StatusActionsCell, needs local state for
// its per-row dropdown) with a plain data export (adminRequestColumns) —
// intentional, keeps the dropdown colocated with the other column
// renderers instead of a new file, same as the rest of this folder.
/* eslint-disable react-refresh/only-export-components */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Check, X, PauseCircle, Undo2 } from "lucide-react";
import { getCountryFlagEmoji } from "../../utils/countryAliases";

// Status badge + per-row action dropdown, combined into the single
// "Status" column cell. Replaces the old separate "Account Status"
// column (direct Suspend/Unsuspend/Accept/Reject buttons) — those
// actions now live behind the small arrow next to the status badge.
// Reuses the exact same row.onAction(type, row) dispatch (handleAction
// in AdminRequestsPage) that the old buttons called — no handler/API
// changes.
const STATUS_STYLES: Record<string, string> = {
  Requested: "bg-yellow-100 text-yellow-700 border border-yellow-200",
  Suspended: "bg-orange-100 text-orange-700 border border-orange-200",
  Active: "bg-green-100 text-green-700 border border-green-200",
  Rejected: "bg-red-100 text-red-700 border border-red-200",
};

type MenuItem = {
  type: string;
  label: string;
  icon: typeof Check;
  className: string;
};

const MENU_ITEMS_BY_STATUS: Record<string, MenuItem[]> = {
  Active: [
    {
      type: "suspend",
      label: "Suspend",
      icon: PauseCircle,
      className: "text-orange-700 hover:bg-orange-50",
    },
  ],
  Suspended: [
    {
      type: "unsuspend",
      label: "Unsuspend",
      icon: Undo2,
      className: "text-green-700 hover:bg-green-50",
    },
  ],
  // P4-F03: a rejected company used to be a dead end. The Administrator can accept it
  // now, or move it back to the request queue.
  Rejected: [
    {
      type: "accept",
      label: "Accept",
      icon: Check,
      className: "text-green-700 hover:bg-green-50",
    },
    {
      type: "reopen",
      label: "Reopen",
      icon: Undo2,
      className: "text-blue-700 hover:bg-blue-50",
    },
  ],
  Requested: [
    {
      type: "accept",
      label: "Accept",
      icon: Check,
      className: "text-green-700 hover:bg-green-50",
    },
    {
      type: "reject",
      label: "Reject",
      icon: X,
      className: "text-red-700 hover:bg-red-50",
    },
  ],
};

// Popup menu width/row-height used to size and position the portaled
// dropdown below (kept in sync with the w-32 / py-1.5 classes on the
// menu itself).
const MENU_WIDTH = 128;
const MENU_ITEM_HEIGHT = 28;
const MENU_PADDING = 10;

function StatusActionsCell({ row }: { row: any }) {
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(
    null,
  );
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const pending = Boolean(row.actionPending);
  const menuItems = MENU_ITEMS_BY_STATUS[row.status] || [];

  // POSITION THE PORTALED POPUP AGAINST THE TRIGGER BUTTON
  // Runs on open (and is the reason the menu isn't just an absolutely
  // positioned child of this cell): the table cell sits inside
  // NormalTable's rounded/overflow-hidden wrapper, which would clip an
  // in-place dropdown -- especially on the last row. Portaling to
  // document.body and computing fixed coordinates from the button's own
  // rect escapes that clipping entirely and lets the menu flip upward
  // when there isn't room below.
  const computePosition = () => {
    const btn = triggerRef.current;
    if (!btn) return;

    const rect = btn.getBoundingClientRect();
    const menuHeight = menuItems.length * MENU_ITEM_HEIGHT + MENU_PADDING;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < menuHeight + 8 && rect.top > menuHeight + 8;

    const top = openUpward ? rect.top - menuHeight - 4 : rect.bottom + 4;
    const left = Math.max(
      8,
      Math.min(rect.right - MENU_WIDTH, window.innerWidth - MENU_WIDTH - 8),
    );

    setMenuPos({ top, left });
  };

  const toggleOpen = () => {
    if (!open) computePosition();
    setOpen((o) => !o);
  };

  // CLOSE ON OUTSIDE CLICK, OR ON SCROLL/RESIZE
  // The page (not the table) now owns vertical scrolling for this list,
  // so rather than re-tracking the trigger's position on every scroll
  // tick, the popup just closes -- same as clicking outside.
  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleClose = () => setOpen(false);

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("scroll", handleClose, true);
    window.addEventListener("resize", handleClose);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("scroll", handleClose, true);
      window.removeEventListener("resize", handleClose);
    };
  }, [open]);

  const runAction = (type: string) => {
    setOpen(false);
    row.onAction(type, row);
  };

  return (
    <div className="inline-flex items-center gap-1">
      <div
        className={`
          inline-flex
          items-center
          justify-center
          px-3
          py-1
          rounded-full
          text-xs
          font-semibold
          min-w-[90px]
          ${STATUS_STYLES[row.status]}
        `}
      >
        {row.status}
      </div>

      {menuItems.length > 0 && (
        <button
          ref={triggerRef}
          type="button"
          disabled={pending}
          onClick={toggleOpen}
          title="Actions"
          aria-label="Actions"
          aria-haspopup="menu"
          aria-expanded={open}
          className="
            inline-flex
            h-6
            w-6
            items-center
            justify-center
            rounded-md
            text-slate-500
            cursor-pointer
            hover:bg-slate-100
            hover:text-slate-700
            disabled:cursor-not-allowed
            disabled:opacity-50
          "
        >
          <ChevronDown size={14} />
        </button>
      )}

      {open &&
        menuItems.length > 0 &&
        menuPos &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            className="fixed z-50 w-32 rounded-md border border-gray-200 bg-white py-1 shadow-lg"
            style={{ top: menuPos.top, left: menuPos.left }}
          >
            {menuItems.map((item) => (
              <button
                key={item.type}
                type="button"
                role="menuitem"
                onClick={() => runAction(item.type)}
                className={`
                  flex
                  w-full
                  items-center
                  gap-2
                  px-3
                  py-1.5
                  text-left
                  text-xs
                  cursor-pointer
                  ${item.className}
                `}
              >
                <item.icon size={13} />
                {item.label}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </div>
  );
}

export const adminRequestColumns = [
  {
    key: "superAdmin",
    label: "Super Admin",
    cardRole: "subtitle" as const,
  },

  {
    key: "country",

    label: "Country",
    cardRole: "detail" as const,

    render: (row: any) => {
      // Real flag from the ISO code (via getCountryFlagEmoji), never the
      // generic 🌍 globe -- falls back to just the country name, no icon,
      // when the stored value can't be matched to a known country.
      const flagEmoji = getCountryFlagEmoji(row.country);
      return (
        <div className="flex items-center gap-2">
          {flagEmoji && <span className="text-lg">{flagEmoji}</span>}

          <span>{row.country}</span>
        </div>
      );
    },
  },

  {
    key: "company",
    label: "Company",
    cardRole: "title" as const,
  },

  {
    key: "email",
    label: "Email",
    cardRole: "subtitle" as const,
  },

  {
    key: "duration",
    label: "Expiry",
    cardRole: "metric" as const,
  },

  {
    key: "status",

    label: "Status",
    cardRole: "status" as const,

    render: (row: any) => <StatusActionsCell row={row} />,
  },
];
