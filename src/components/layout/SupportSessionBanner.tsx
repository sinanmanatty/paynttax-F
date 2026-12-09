import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { endSupportSession, getSupportReturn } from "../../utils/supportSession";
import { endCurrentSupportSession } from "../../services/adminService";

export default function SupportSessionBanner() {
  const navigate = useNavigate();
  const [parked, setParked] = useState(getSupportReturn());
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!parked) return;
    const t = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(t);
  }, [parked]);

  const exiting = useRef(false);

  const exit = async () => {
    if (exiting.current) return;
    exiting.current = true;
    // P6-F02: end the session on the server while the support token is still active,
    // so the token stops working now rather than when it expires.
    await endCurrentSupportSession();
    const path = endSupportSession();
    setParked(null);
    navigate(path || "/dashboard");
  };

  useEffect(() => {
    if (parked && now >= parked.expiresAt) void exit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, parked]);

  if (!parked) return null;
  const minutes = Math.max(0, Math.ceil((parked.expiresAt - now) / 60_000));
  return (
    <div className="mb-2 flex items-center justify-between rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
      <span>
        Support session for {parked.company}: read-only, every request is logged. Ends in about {minutes} min.
      </span>
      <button type="button" onClick={() => void exit()} className="rounded bg-amber-600 px-3 py-1 text-white hover:bg-amber-700">
        Exit support session
      </button>
    </div>
  );
}
