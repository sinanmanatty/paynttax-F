import { useEffect, useState } from "react";
import toast from "react-hot-toast";

import ConfirmDialog from "../../../components/common/ConfirmDialog";
import type { PosChargeType } from "../../../services/billing/posOrderService";
import { getPosSettings, updatePosSettings } from "../../../services/creations/posSettingsService";
import { activationErrorText, unreadyChargeNames } from "./chargeTypeForm";

/**
 * Switches this company from the old automatic fees (no tax, posted to Sales) to the charge types on this page.
 * On only: orders already open with charges need the new way until they are billed, so there is no "off" here.
 * The server repeats every check.
 */
export default function ChargesActivation({ types }: { types: PosChargeType[] }) {
  const [on, setOn] = useState<boolean | null>(null);
  const [asking, setAsking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    getPosSettings()
      .then((res) => alive && setOn(Boolean(res.data?.data?.charges_v2_enabled)))
      .catch(() => alive && setError("Could not check whether these charges are on. Reload the page."));
    return () => {
      alive = false;
    };
  }, []);

  const turnOn = async () => {
    setAsking(false);
    setSaving(true);
    setError("");
    try {
      await updatePosSettings({ charges_v2_enabled: true });
      setOn(true);
      toast.success("Charges are on. Reload any open POS screen");
    } catch (e) {
      setError(activationErrorText(e));
    } finally {
      setSaving(false);
    }
  };

  if (on === null) return error ? <p className="mb-3 text-sm text-red-600" role="alert">{error}</p> : null;

  if (on) {
    return (
      <p className="mb-3 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800" role="status">
        <b>On.</b> The POS uses these charges, with their tax and ledger.
      </p>
    );
  }

  const unready = unreadyChargeNames(types);
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
      <div className="min-w-0 flex-1">
        <p>
          <b>Off.</b> The POS still uses the old packaging and delivery fees from Settings, which carry no tax.
        </p>
        {types.length > 0 && unready.length > 0 && (
          <p className="text-xs">Set amount or percentage, tax and ledger first, or make inactive: {unready.join(", ")}.</p>
        )}
        {error && <p className="text-xs text-red-600" role="alert">{error}</p>}
      </div>
      <button
        type="button"
        disabled={saving || types.length === 0 || unready.length > 0}
        onClick={() => setAsking(true)}
        className="rounded-md bg-[#0146AD] px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
      >
        {saving ? "Turning on..." : "Turn on"}
      </button>
      <ConfirmDialog
        open={asking}
        title="Turn on charges"
        message="Bill all open tables and orders first. After this the old fees stop: only charges set to be added by themselves are, staff add the others at the till. It cannot be turned off here. Continue?"
        confirmLabel="Turn on"
        cancelLabel="Cancel"
        onCancel={() => setAsking(false)}
        onConfirm={() => void turnOn()}
      />
    </div>
  );
}
