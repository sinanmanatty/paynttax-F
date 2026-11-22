import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bot, Maximize2, Minimize2, Send, X } from "lucide-react";
import { useAuthStore } from "../../store/authStore";
import { useLanguage } from "../../i18n";
import { askAssistant, getAssistantStatus, type AssistantMessage } from "../../services/assistantService";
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

const REPLY_LANGUAGES = [
  { code: "auto", label: "Auto" },
  { code: "en", label: "English" },
  { code: "ml", label: "മലയാളം" },
  { code: "ar", label: "العربية" },
  { code: "hi", label: "हिन्दी" },
];

/** Floating read-only ERP assistant for company admins and staff. Hidden when the server has it switched off. */
export default function AssistantWidget() {
  const role = useAuthStore((s) => s.role);
  const navigate = useNavigate();
  const { language: uiLanguage } = useLanguage();
  const [replyLanguage, setReplyLanguage] = useState(() => localStorage.getItem("assistant-language") || "auto");
  const [wide, setWide] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: "end" });
  }, [messages, busy]);

  if (!enabled) return null;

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
          onClick={() => setOpen(true)}
          className="fixed bottom-5 right-5 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-[#0146AD] text-white shadow-lg hover:bg-[#003f98]"
          aria-label="Open assistant"
          title="Ask the assistant"
        >
          <Bot size={22} />
        </button>
      )}
      {open && (
        <div
          data-no-translate
          className={`fixed bottom-5 right-5 z-40 flex max-h-[85dvh] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl ${
            wide ? "h-[640px] w-[640px]" : "h-[520px] w-[380px]"
          }`}
        >
          <div className="flex items-center justify-between bg-[#0146AD] px-3 py-2 text-white">
            <div>
              <div className="text-sm font-bold">Assistant</div>
              <div className="text-[11px] opacity-80">Read-only. Answers from your company data.</div>
            </div>
            <div className="flex items-center gap-2">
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
              <button type="button" onClick={() => setWide((w) => !w)} aria-label={wide ? "Smaller" : "Larger"}>
                {wide ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
              </button>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close assistant">
                <X size={18} />
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto p-3 text-sm">
            {messages.length === 0 && (
              <div className="space-y-2">
                <div className="text-slate-500">
                  Ask about sales, purchases, customers, suppliers, stock, accounts, reports, or how to use the ERP.
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTIONS.map((s) => (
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
