import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bot, GripHorizontal, Maximize2, Minimize2, Send, Settings, X } from "lucide-react";
import { useAuthStore } from "../../store/authStore";
import { useLanguage } from "../../i18n";
import {
  askAssistant,
  getAssistantStatus,
  getAssistantUserPreference,
  type AssistantMessage,
} from "../../services/assistantService";
import AssistantViews from "./AssistantViews";

const SUGGESTIONS = [
  "Today's sales",
  "Sales trend this month as a chart",
  "Top 5 products this month",
  "Who owes us money?",
  "What do we owe suppliers?",
  "Low stock items",
  "Profit and loss this month",
  "How do I make a sales return?",
];

// Laundry shops ask about orders, tokens and dues, not sales lines or stock.
const LAUNDRY_SUGGESTIONS = [
  "Today's orders and money",
  "Orders ready for pickup",
  "Late orders",
  "Who still owes money?",
  "Revenue by service this month",
  "Orders per day this week as a chart",
  "How do I add a garment?",
  "How do I change the tax?",
];

const REPLY_LANGUAGES = [
  { code: "auto", label: "Auto" },
  { code: "en", label: "English" },
  { code: "ml", label: "മലയാളം" },
  { code: "ar", label: "العربية" },
  { code: "hi", label: "हिन्दी" },
];

const clamp = (val: number, min: number, max: number) => Math.min(Math.max(min, val), Math.max(min, max));

/** Floating read-only ERP assistant for company admins and staff. Draggable across the ERP and can be disabled in Settings. */
export default function AssistantWidget() {
  const role = useAuthStore((s) => s.role);
  const laundry = useAuthStore((s) => s.businessCategory) === "LAUNDRY";
  const suggestions = laundry ? LAUNDRY_SUGGESTIONS : SUGGESTIONS;
  const navigate = useNavigate();
  const { language: uiLanguage } = useLanguage();
  const [replyLanguage, setReplyLanguage] = useState(() => localStorage.getItem("assistant-language") || "auto");
  const [wide, setWide] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [userEnabled, setUserEnabled] = useState(() => getAssistantUserPreference());
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  // Position state (persisted per session)
  const [btnPos, setBtnPos] = useState<{ x: number; y: number } | null>(() => {
    try {
      const saved = sessionStorage.getItem("paynttax_assistant_btn_pos");
      if (!saved) return null;
      const p = JSON.parse(saved) as { x: number; y: number };
      return { x: clamp(p.x, 8, window.innerWidth - 56), y: clamp(p.y, 8, window.innerHeight - 56) };
    } catch {
      return null;
    }
  });

  const [winPos, setWinPos] = useState<{ x: number; y: number } | null>(() => {
    try {
      const saved = sessionStorage.getItem("paynttax_assistant_win_pos");
      if (!saved) return null;
      const p = JSON.parse(saved) as { x: number; y: number };
      return { x: clamp(p.x, 8, window.innerWidth - 380 - 8), y: clamp(p.y, 8, window.innerHeight - 520 - 8) };
    } catch {
      return null;
    }
  });

  const btnDragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);
  const justDraggedBtnRef = useRef(false);

  const winDragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    if (role !== "admin" && role !== "user") {
      setEnabled(false);
      return;
    }
    let alive = true;
    getAssistantStatus()
      .then((s) => alive && setEnabled(s.enabled))
      .catch(() => alive && setEnabled(false));
    return () => {
      alive = false;
    };
  }, [role]);

  // Listen for preference changes from Settings > General Settings
  useEffect(() => {
    const onPref = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (detail && typeof detail.enabled === "boolean") {
        setUserEnabled(detail.enabled);
      } else {
        setUserEnabled(getAssistantUserPreference());
      }
    };
    window.addEventListener("paynttax-assistant-preference-changed", onPref);
    window.addEventListener("storage", onPref);
    return () => {
      window.removeEventListener("paynttax-assistant-preference-changed", onPref);
      window.removeEventListener("storage", onPref);
    };
  }, []);

  // Viewport resize keeps widget clamped within bounds
  useEffect(() => {
    const onResize = () => {
      if (typeof window === "undefined") return;
      if (btnPos) {
        setBtnPos((prev) => {
          if (!prev) return null;
          const x = clamp(prev.x, 8, window.innerWidth - 56);
          const y = clamp(prev.y, 8, window.innerHeight - 56);
          return x === prev.x && y === prev.y ? prev : { x, y };
        });
      }
      if (winPos) {
        const w = wide ? Math.min(640, window.innerWidth - 16) : Math.min(380, window.innerWidth - 16);
        const h = wide ? Math.min(640, window.innerHeight - 16) : Math.min(520, window.innerHeight - 16);
        setWinPos((prev) => {
          if (!prev) return null;
          const x = clamp(prev.x, 8, window.innerWidth - w - 8);
          const y = clamp(prev.y, 8, window.innerHeight - h - 8);
          return x === prev.x && y === prev.y ? prev : { x, y };
        });
      }
    };
    onResize(); // also re-clamp right away when the window is toggled larger
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [btnPos, winPos, wide]);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: "end" });
  }, [messages, busy]);

  if (!enabled || !userEnabled) return null;

  // Keep default button above sticky ActionFooter bars (and right of Grand Total text).
  const defaultBtnX = typeof window !== "undefined" ? Math.max(8, window.innerWidth - 58) : 20;
  const defaultBtnY = typeof window !== "undefined" ? Math.max(8, window.innerHeight - 136) : 20;
  const currentBtnX = btnPos ? btnPos.x : defaultBtnX;
  const currentBtnY = btnPos ? btnPos.y : defaultBtnY;

  const winW = typeof window !== "undefined"
    ? wide ? Math.min(640, window.innerWidth - 16) : Math.min(380, window.innerWidth - 16)
    : 380;
  const winH = typeof window !== "undefined"
    ? wide ? Math.min(640, window.innerHeight - 16) : Math.min(520, window.innerHeight - 16)
    : 520;

  const defaultWinX = typeof window !== "undefined" ? Math.max(8, window.innerWidth - winW - 20) : 20;
  const defaultWinY = typeof window !== "undefined" ? Math.max(8, window.innerHeight - winH - 20) : 20;
  const currentWinX = winPos ? winPos.x : defaultWinX;
  const currentWinY = winPos ? winPos.y : defaultWinY;

  // Pointer event handlers for floating button dragging
  const handleBtnPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    btnDragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: currentBtnX,
      origY: currentBtnY,
      moved: false,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
  };

  const handleBtnPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!btnDragRef.current) return;
    const dx = e.clientX - btnDragRef.current.startX;
    const dy = e.clientY - btnDragRef.current.startY;
    if (!btnDragRef.current.moved && Math.hypot(dx, dy) > 4) {
      btnDragRef.current.moved = true;
    }
    if (btnDragRef.current.moved) {
      const nextX = clamp(btnDragRef.current.origX + dx, 8, window.innerWidth - 56);
      const nextY = clamp(btnDragRef.current.origY + dy, 8, window.innerHeight - 56);
      setBtnPos({ x: nextX, y: nextY });
    }
  };

  const handleBtnPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!btnDragRef.current) return;
    const wasMoved = btnDragRef.current.moved;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
    btnDragRef.current = null;
    if (wasMoved) {
      justDraggedBtnRef.current = true;
      setTimeout(() => {
        justDraggedBtnRef.current = false;
      }, 100);
      if (btnPos) {
        try {
          sessionStorage.setItem("paynttax_assistant_btn_pos", JSON.stringify(btnPos));
        } catch {}
      }
    } else {
      setOpen(true);
    }
  };

  // Pointer event handlers for chat window header dragging
  const handleWinPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button, select, input, a")) return;
    winDragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: currentWinX,
      origY: currentWinY,
      moved: false,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
  };

  const handleWinPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!winDragRef.current) return;
    const dx = e.clientX - winDragRef.current.startX;
    const dy = e.clientY - winDragRef.current.startY;
    if (!winDragRef.current.moved && Math.hypot(dx, dy) > 3) {
      winDragRef.current.moved = true;
    }
    const nextX = clamp(winDragRef.current.origX + dx, 8, window.innerWidth - winW - 8);
    const nextY = clamp(winDragRef.current.origY + dy, 8, window.innerHeight - winH - 8);
    setWinPos({ x: nextX, y: nextY });
  };

  const handleWinPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!winDragRef.current) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
    winDragRef.current = null;
    if (winPos) {
      try {
        sessionStorage.setItem("paynttax_assistant_win_pos", JSON.stringify(winPos));
      } catch {}
    }
  };

  const send = async (text: string) => {
    const q = text.trim();
    if (!q || busy) return;
    const next: AssistantMessage[] = [...messages, { role: "user", content: q }];
    setMessages(next);
    setInput("");
    setBusy(true);
    setError(null);
    try {
      const lang = replyLanguage === "auto" ? uiLanguage : replyLanguage;
      const res = await askAssistant(next.slice(-12), lang);
      setMessages([...next, { role: "assistant", content: res.reply, views: res.views, links: res.links }]);
    } catch (e) {
      const detail = (e as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
      setError(typeof detail === "string" ? detail : "Assistant could not answer.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="print:hidden">
      {!open && (
        <button
          type="button"
          onClick={() => {
            if (justDraggedBtnRef.current) return;
            setOpen(true);
          }}
          onPointerDown={handleBtnPointerDown}
          onPointerMove={handleBtnPointerMove}
          onPointerUp={handleBtnPointerUp}
          onPointerCancel={handleBtnPointerUp}
          style={{ left: `${currentBtnX}px`, top: `${currentBtnY}px` }}
          className="fixed z-40 flex h-12 w-12 cursor-grab touch-none items-center justify-center rounded-full bg-[#0146AD] text-white shadow-xl hover:bg-[#003f98] active:cursor-grabbing select-none"
          aria-label="Open assistant"
          title="Drag to move or click to open assistant"
        >
          <Bot size={22} />
        </button>
      )}
      {open && (
        <div
          data-no-translate
          style={{
            left: `${currentWinX}px`,
            top: `${currentWinY}px`,
            width: `${winW}px`,
            height: `${winH}px`,
          }}
          className="fixed z-40 flex max-h-[92dvh] max-w-[calc(100vw-1rem)] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
        >
          <div
            onPointerDown={handleWinPointerDown}
            onPointerMove={handleWinPointerMove}
            onPointerUp={handleWinPointerUp}
            onPointerCancel={handleWinPointerUp}
            className="flex cursor-grab touch-none items-center justify-between bg-[#0146AD] px-3 py-2 text-white active:cursor-grabbing select-none"
            title="Drag header to move window"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <GripHorizontal size={14} className="opacity-70 shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-bold truncate">Assistant</div>
                <div className="text-[10px] opacity-80 truncate">Read-only · Drag to move</div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0" onPointerDown={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => navigate("/settings/general")}
                className="rounded p-1 hover:bg-white/20 text-white/90 hover:text-white"
                title="Open Settings to configure or disable assistant"
                aria-label="Settings"
              >
                <Settings size={15} />
              </button>
              <select
                value={replyLanguage}
                onChange={(e) => {
                  setReplyLanguage(e.target.value);
                  localStorage.setItem("assistant-language", e.target.value);
                }}
                className="rounded bg-white/15 px-1 py-0.5 text-xs text-white"
                aria-label="Reply language"
              >
                {REPLY_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code} className="text-slate-900">
                    {l.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setWide((w) => !w)}
                className="rounded p-1 hover:bg-white/20"
                aria-label={wide ? "Smaller" : "Larger"}
              >
                {wide ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded p-1 hover:bg-white/20"
                aria-label="Close assistant"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto p-3 text-sm">
            {messages.length === 0 && (
              <div className="space-y-2">
                <div className="text-slate-500">
                  {laundry
                    ? "Ask about orders, tokens, payments, money due, reports, or how to use the app."
                    : "Ask about sales, purchases, customers, suppliers, stock, accounts, reports, or how to use the ERP."}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {suggestions.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => send(s)}
                      className="rounded-full border border-slate-300 px-2.5 py-1 text-xs text-slate-700 hover:border-[#0146AD] hover:text-[#0146AD]"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
                <div
                  dir="auto"
                  className={`max-w-[92%] whitespace-pre-wrap rounded-lg px-3 py-2 ${
                    m.role === "user" ? "bg-[#0146AD] text-white" : "w-full bg-slate-100 text-slate-800"
                  }`}
                >
                  {m.content}
                  {m.views && m.views.length > 0 && <AssistantViews views={m.views} />}
                  {m.links && m.links.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {m.links.map((l) => (
                        <button
                          key={l.path}
                          type="button"
                          onClick={() => navigate(l.path)}
                          className="rounded-full border border-[#0146AD] bg-white px-2.5 py-0.5 text-xs font-semibold text-[#0146AD] hover:bg-blue-50"
                        >
                          Open {l.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {busy && <div className="text-xs text-slate-400">Thinking...</div>}
            {error && <div className="rounded bg-red-50 px-2 py-1 text-xs font-semibold text-red-700">{error}</div>}
            <div ref={endRef} />
          </div>

          <form
            className="flex gap-2 border-t border-slate-200 p-2"
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={2000}
              placeholder="Type a question"
              className="min-w-0 flex-1 rounded-md border border-slate-300 px-2 py-1.5 text-sm"
              aria-label="Question"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              className="rounded-md bg-[#0146AD] px-3 text-white disabled:opacity-50"
              aria-label="Send"
            >
              <Send size={16} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

