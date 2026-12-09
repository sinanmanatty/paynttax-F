// Laundry POS workspace: New Order and Orders (list + detail panel) on one full-screen page.
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ClipboardList, Maximize2, Minimize2, Plus } from "lucide-react";
import { laundryApi, type LaundryAny } from "../../services/laundry/laundryService";
import { useAuthStore } from "../../store/authStore";
import { LAUNDRY_ORDER_VIEW } from "../../config/laundrySidebar";
import LaundryNewOrderPage from "./LaundryNewOrderPage";
import LaundryPosOrders from "./LaundryPosOrders";
import { LaundryShell, btnSecondary } from "./LaundryCommon";
import { LaundryEmbedContext } from "./laundryContext";

// Switches between New Order and Orders: navy so it stands out next to the white toolbar controls
// without competing with the blue Give Token button.
const switchBtn =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-[#102c57] px-3.5 text-sm font-semibold text-white shadow-sm hover:bg-[#0b2142] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#102c57]";

type View = "new" | "orders";

const VIEWS: { key: View; label: string; permissions: string[] }[] = [
  { key: "new", label: "New Order", permissions: ["LAUNDRY_ORDER"] },
  { key: "orders", label: "Orders", permissions: LAUNDRY_ORDER_VIEW },
];

export default function LaundryPosPage() {
  const [params, setParams] = useSearchParams();
  const [permissions, setPermissions] = useState<string[] | null>(null);
  const signedIn = useAuthStore((s) => s.permissions);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    laundryApi.bootstrap().then((data: LaundryAny) => setPermissions(data?.permissions || [])).catch(() => setPermissions(null));
  }, []);

  // The signed-in permissions answer until the server's list arrives.
  const mine: string[] = permissions ?? signedIn ?? [];
  const allowed = VIEWS.filter((v) => !mine.length || mine.includes("ALL") || v.permissions.some((p) => mine.includes(p)));
  const requested = params.get("view") as View | null;
  const view: View = allowed.some((v) => v.key === requested) ? (requested as View) : allowed[0]?.key ?? "new";

  const toggleFullscreen = () => {
    setFullscreen((on) => {
      const next = !on;
      try {
        if (next) void document.documentElement.requestFullscreen?.().catch(() => undefined);
        else if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
      } catch { /* the overlay still works without browser full screen */ }
      return next;
    });
  };

  useEffect(() => {
    const onChange = () => { if (!document.fullscreenElement) setFullscreen(false); };
    const onKey = (event: KeyboardEvent) => {
      // Esc closes an open dialog first; it only leaves full screen when nothing else is open.
      if (event.key === "Escape" && fullscreen && !document.querySelector('[role="dialog"]')) setFullscreen(false);
    };
    document.addEventListener("fullscreenchange", onChange);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      window.removeEventListener("keydown", onKey);
    };
  }, [fullscreen]);

  const other = allowed.find((v) => v.key !== view);
  const toolbar = (
    <>
      {other ? (
        <button type="button" className={switchBtn}
          onClick={() => setParams(other.key === "new" ? {} : { view: other.key }, { replace: true })}>
          {other.key === "new" ? <Plus size={15} aria-hidden="true" /> : <ClipboardList size={15} aria-hidden="true" />}
          {other.label}
        </button>
      ) : null}
      <button type="button" className={`${btnSecondary} h-9`} aria-label={fullscreen ? "Exit full screen" : "Full screen"}
        title={fullscreen ? "Exit full screen (Esc)" : "Full screen"} onClick={toggleFullscreen}>
        {fullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
      </button>
    </>
  );

  const body = (
    <LaundryEmbedContext.Provider value={true}>
      <div className={`flex flex-col gap-2 ${fullscreen ? "lg:h-[calc(100vh-24px)]" : "lg:h-[calc(100vh-84px)]"}`}>
        {view === "new" ? <LaundryNewOrderPage toolbar={toolbar} /> : null}
        {view === "orders" ? (
          <LaundryPosOrders key={`${params.get("tab") ?? ""}-${params.get("order") ?? ""}`} toolbar={toolbar}
            initialTab={params.get("tab") ?? undefined} initialOrderId={Number(params.get("order")) || undefined} />
        ) : null}
      </div>
    </LaundryEmbedContext.Provider>
  );

  return fullscreen ? (
    <div className="fixed inset-0 z-[100] overflow-auto bg-white p-3">{body}</div>
  ) : (
    <LaundryShell title="Laundry POS" hideHeader hideNav bare>{body}</LaundryShell>
  );
}
