import { useOnlineStatus } from "../../offline/useOnlineStatus";

// The app opens without internet, but most screens need it for data.
export default function OfflineBar() {
  const { online } = useOnlineStatus();
  if (online) return null;
  return (
    <div role="status" className="pointer-events-none fixed bottom-3 left-1/2 z-[100] w-max max-w-[92vw] -translate-x-1/2 rounded-lg bg-slate-900 px-4 py-2 text-center text-xs font-medium text-white shadow-lg print:hidden">
      No internet. Most screens cannot load or save until you reconnect.
    </div>
  );
}
