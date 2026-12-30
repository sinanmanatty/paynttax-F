import { useEffect, useState } from "react";
import toast from "react-hot-toast";

import ConfirmDialog from "../../../components/common/ConfirmDialog";
import InfoTooltip from "../../../components/common/InfoTooltip";
import type { PosChargeType } from "../../../services/billing/posOrderService";
import { getPosSettings, updatePosSettings } from "../../../services/creations/posSettingsService";
import { activationErrorText, unreadyChargeNames } from "./chargeTypeForm";

const CHIP = "inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold";
const OFF = "border-amber-300 bg-amber-50 text-amber-800";

/**
 * Beside the title of the page: whether the POS uses the charge types, with the details on hover.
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

  const problem = error && <span className="text-xs font-normal text-red-600" role="alert">{error}</span>;
  if (on === null) return problem || null;

  if (on) {
    return (
      <span className={`${CHIP} border-green-200 bg-green-50 text-green-800`} role="status">
        On
        <InfoTooltip
          label="What On means"
          text="The POS uses these charges, with their tax and ledger. A change here is for new orders: bills and running orders keep what they have."
        />
      </span>
    );
  }

  const unready = unreadyChargeNames(types);
  return (
    <>
      <span className={`${CHIP} ${OFF}`} role="status">
        Off
        <InfoTooltip label="What Off means" text="The POS still uses the old packaging and delivery fees from Settings, which carry no tax." />
      </span>
      {unready.length > 0 && (
        <span className={`${CHIP} ${OFF}`}>
          {unready.length} not ready
          <InfoTooltip
            label="What is missing"
            text={`Set amount or percentage, tax and ledger first, or make inactive: ${unready.join(", ")}.`}
          />
        </span>
      )}
      <button
        type="button"
        disabled={saving || types.length === 0 || unready.length > 0}
        onClick={() => setAsking(true)}
        className="shrink-0 rounded-md bg-[#0146AD] px-3 py-1 text-xs font-semibold text-white disabled:opacity-50"
      >
        {saving ? "Turning on..." : "Turn on"}
      </button>
      {problem}
      <ConfirmDialog
        open={asking}
        title="Turn on charges"
        message="Bill all open tables and orders first. After this the old fees stop: only charges set to be added by themselves are, staff add the others at the till. It cannot be turned off here. Continue?"
        confirmLabel="Turn on"
        cancelLabel="Cancel"
        onCancel={() => setAsking(false)}
        onConfirm={() => void turnOn()}
      />
    </>
  );
}
