import { useState } from "react";
import {
  forceLogoutUser,
  resetUserPassword,
  setUserStatus,
} from "../../../services/creations/userService";

type Action = "reset" | "status" | "logout";

type Props = {
  userId: number;
  userName: string;
  status?: string;
  /** called after any action succeeds so the page can reload the user and history */
  onDone: () => void;
};

const errorText = (e: any, fallback: string) => {
  const d = e?.response?.data?.detail;
  return typeof d === "string" ? d : fallback;
};

export default function UserAdminActions({ userId, userName, status, onDone }: Props) {
  const [action, setAction] = useState<Action | null>(null);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const suspended = status !== "Active";

  const close = () => {
    setAction(null);
    setPassword("");
    setError(null);
    setBusy(false);
  };

  const run = async () => {
    if (!action) return;
    setBusy(true);
    setError(null);
    try {
      if (action === "reset") {
        await resetUserPassword(userId, password);
        setNotice("Password reset. The user must sign in again.");
      } else if (action === "logout") {
        await forceLogoutUser(userId);
        setNotice("All sessions ended.");
      } else {
        await setUserStatus(userId, suspended ? "Active" : "Suspended");
        setNotice(suspended ? "User activated." : "User suspended and signed out.");
      }
      close();
      onDone();
    } catch (e) {
      setError(errorText(e, "Action failed."));
      setBusy(false);
    }
  };

  const title =
    action === "reset"
      ? `Reset password for ${userName}`
      : action === "logout"
        ? `Sign ${userName} out everywhere?`
        : suspended
          ? `Activate ${userName}?`
          : `Suspend ${userName}?`;

  const body =
    action === "reset"
      ? "Set a new password (at least 8 characters). Every open session of this user ends."
      : action === "logout"
        ? "Every open session of this user ends now. They can sign in again."
        : suspended
          ? "The user can sign in again."
          : "The user is signed out now and cannot sign in until activated.";

  const btn =
    "rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-[#102c57] hover:border-[#0146AD] hover:text-[#0146AD]";

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {notice && <span className="text-xs font-semibold text-green-700">{notice}</span>}
        <button type="button" className={btn} onClick={() => { setNotice(null); setAction("reset"); }}>
          Reset password
        </button>
        <button type="button" className={btn} onClick={() => { setNotice(null); setAction("logout"); }}>
          Force logout
        </button>
        <button
          type="button"
          className={`${btn} ${suspended ? "" : "!border-red-300 !text-red-600 hover:!border-red-500"}`}
          onClick={() => { setNotice(null); setAction("status"); }}
        >
          {suspended ? "Activate" : "Suspend"}
        </button>
      </div>

      {action && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-sm rounded-lg bg-white p-5 shadow-xl">
            <h3 className="mb-1 text-base font-bold text-[#102c57]">{title}</h3>
            <p className="mb-3 text-sm text-slate-600">{body}</p>
            {action === "reset" && (
              <input
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="New password"
                className="mb-3 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            )}
            {error && <div className="mb-3 rounded-md bg-red-50 p-2 text-xs font-semibold text-red-700">{error}</div>}
            <div className="flex justify-end gap-2">
              <button type="button" className={btn} onClick={close} disabled={busy}>
                Cancel
              </button>
              <button
                type="button"
                onClick={run}
                disabled={busy || (action === "reset" && password.length < 8)}
                className="rounded-md bg-[#0146AD] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
              >
                {busy ? "Working..." : "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
