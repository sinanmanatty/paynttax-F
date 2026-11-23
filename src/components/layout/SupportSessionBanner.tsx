import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { endSupportSession, getSupportReturn } from "../../utils/supportSession";

export default function SupportSessionBanner() {
  const navigate = useNavigate();
  const [parked, setParked] = useState(getSupportReturn());
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!parked) return;
    const t = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(t);
  }, [parked]);

  const exit = () => {
    const path = endSupportSession();
    setParked(null);
    navigate(path || "/dashboard");
  };

  useEffect(() => {
    if (parked && now >= parked.expiresAt) exit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, parked]);

  if (!parked) return null;
  const minutes = Math.max(0, Math.ceil((parked.expiresAt - now) / 60_000));
  return (
    <div className="mb-2 flex items-center justify-between rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
      <span>
        Support session for {parked.company}: read-only, every request is logged. Ends in about {minutes} min.
      </span>
      <button type="button" onClick={exit} className="rounded bg-amber-600 px-3 py-1 text-white hover:bg-amber-700">
        Exit support session
      </button>
    </div>
  );
}
