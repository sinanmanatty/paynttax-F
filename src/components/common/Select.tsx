import {
  Children,
  isValidElement,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ReactElement,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";

/**
 * Drop-in replacement for a native <select>: same props (value, onChange with
 * event.target.value, disabled, className) and same <option> children, but the
 * list renders as a rounded, shadowed popover with the selected row highlighted.
 */
type Opt = { value: string; label: string; disabled: boolean; group?: string };

const textOf = (node: ReactNode): string => {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement(node)) return textOf((node.props as { children?: ReactNode }).children);
  return "";
};

const collect = (children: ReactNode, group?: string, out: Opt[] = []): Opt[] => {
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    const el = child as ReactElement<{
      value?: string | number;
      disabled?: boolean;
      label?: string;
      children?: ReactNode;
    }>;
    if (el.type === "option") {
      const label = textOf(el.props.children);
      out.push({
        value: el.props.value !== undefined ? String(el.props.value) : label,
        label,
        disabled: Boolean(el.props.disabled),
        group,
      });
    } else if (el.type === "optgroup") {
      collect(el.props.children, el.props.label, out);
    } else {
      collect(el.props.children, group, out);
    }
  });
  return out;
};

// Layout classes belong on the wrapper so the control sits in flex/grid rows
// exactly like the native select did.
const LAYOUT = /^(w-|min-w-|max-w-|flex-|flex$|grow|shrink|basis-|col-|row-|self-|order-|m[trblxy]?-|-m)/;

export default function Select({
  value,
  defaultValue,
  onChange,
  disabled,
  className = "",
  children,
  id,
  name,
  title,
  required,
  autoFocus,
  onBlur,
  style,
  multiple,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement>) {
  const options = useMemo(() => collect(children), [children]);
  const [inner, setInner] = useState(defaultValue !== undefined ? String(defaultValue) : "");
  const controlled = value !== undefined;
  const current = controlled ? String(value ?? "") : inner;

  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [pos, setPos] = useState({ top: 0, left: 0, width: 0, up: false });
  const btnRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.value === current) ?? (current === "" ? options[0] : undefined);

  const place = () => {
    const el = btnRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const need = Math.min(320, options.length * 32 + 16);
    const up = window.innerHeight - r.bottom < need + 12 && r.top > window.innerHeight - r.bottom;
    setPos({ top: up ? r.top - 4 : r.bottom + 4, left: r.left, width: Math.max(r.width, 120), up });
  };

  const openList = () => {
    if (disabled) return;
    place();
    setActive(options.findIndex((o) => o.value === current));
    setOpen(true);
  };

  const pick = (o: Opt) => {
    if (o.disabled) return;
    if (!controlled) setInner(o.value);
    const target = { value: o.value, name: name ?? "", id: id ?? "" };
    onChange?.({ target, currentTarget: target } as unknown as ChangeEvent<HTMLSelectElement>);
    setOpen(false);
    btnRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!btnRef.current?.contains(t) && !listRef.current?.contains(t)) setOpen(false);
    };
    const move = () => place();
    document.addEventListener("mousedown", down);
    window.addEventListener("scroll", move, true);
    window.addEventListener("resize", move);
    return () => {
      document.removeEventListener("mousedown", down);
      window.removeEventListener("scroll", move, true);
      window.removeEventListener("resize", move);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useLayoutEffect(() => {
    if (open && active >= 0) {
      listRef.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView?.({ block: "nearest" });
    }
  }, [open, active]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        openList();
      }
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const dir = e.key === "ArrowDown" ? 1 : -1;
      let i = active;
      for (let n = 0; n < options.length; n++) {
        i = (i + dir + options.length) % options.length;
        if (!options[i].disabled) break;
      }
      setActive(i);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (options[active]) pick(options[active]);
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  };

  // multi-select has no sensible popover equivalent; keep it native.
  if (multiple) {
    return (
      <select
        {...rest}
        multiple
        id={id}
        name={name}
        title={title}
        required={required}
        disabled={disabled}
        className={className}
        style={style}
        value={value}
        defaultValue={defaultValue}
        onChange={onChange}
        onBlur={onBlur}
      >
        {children}
      </select>
    );
  }

  const tokens = className.split(/\s+/).filter(Boolean);
  // `.input` (index.css) carries w-full; the wrapper must be full width too.
  const wrapCls = [...tokens.filter((t) => LAYOUT.test(t)), ...(tokens.includes("input") ? ["w-full"] : [])].join(" ");
  const btnCls = tokens.filter((t) => !LAYOUT.test(t)).join(" ");

  // aria-label, aria-describedby, data-testid ... belong on the control the user reaches, which is the button.
  const forwarded = Object.fromEntries(
    Object.entries(rest).filter(([key]) => key.startsWith("aria-") || key.startsWith("data-")),
  );

  return (
    <div className={`relative inline-block ${wrapCls}`} style={style}>
      <button
        {...forwarded}
        ref={btnRef}
        id={id}
        type="button"
        title={title}
        disabled={disabled}
        autoFocus={autoFocus}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-required={required}
        data-name={name}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKeyDown}
        onBlur={onBlur as unknown as React.FocusEventHandler<HTMLButtonElement>}
        style={{ paddingRight: "1.75rem" }}
        className={`${btnCls} w-full truncate text-left disabled:cursor-not-allowed disabled:opacity-60`}
      >
        <span className={`block truncate ${selected && selected.value === "" ? "text-slate-400" : ""}`}>
          {selected?.label || "\u00A0"}
        </span>
      </button>
      <ChevronDown
        size={14}
        className={`pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 transition-transform ${open ? "rotate-180" : ""}`}
      />
      {open &&
        createPortal(
          <div
            ref={listRef}
            role="listbox"
            onMouseDown={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              left: pos.left,
              minWidth: pos.width,
              zIndex: 10000,
              ...(pos.up ? { bottom: window.innerHeight - pos.top } : { top: pos.top }),
            }}
            className="max-h-80 overflow-y-auto rounded-2xl border border-gray-100 bg-white py-2 text-xs shadow-2xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {options.map((o, i) => (
              <div key={`${o.value}-${i}`}>
                {o.group && o.group !== options[i - 1]?.group && (
                  <div className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase text-slate-400">{o.group}</div>
                )}
                <button
                  type="button"
                  role="option"
                  data-i={i}
                  aria-selected={o.value === current}
                  disabled={o.disabled}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    pick(o);
                  }}
                  className={`block w-full whitespace-nowrap px-3 py-1.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                    o.value === current
                      ? "bg-blue-50 font-medium text-[#0146AD]"
                      : i === active
                        ? "bg-gray-50 text-gray-700"
                        : "text-gray-600"
                  }`}
                >
                  {o.label || "\u00A0"}
                </button>
              </div>
            ))}
          </div>,
          document.body,
        )}
    </div>
  );
}
