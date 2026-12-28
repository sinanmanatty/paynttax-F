import type { TicketFlags } from "../../utils/kdsTickets";

/** Rush / priority and allergy, above the dishes so they are read first. */
export default function KdsTicketBadges({ flags }: { flags: TicketFlags }) {
  if (!flags.priority && !flags.allergy) return null;
  return (
    <div className="mb-2 flex flex-wrap items-center gap-1.5 text-sm font-black uppercase tracking-wide">
      {flags.priority === "rush" && <span className="rounded bg-red-600 px-2 py-0.5 text-white">Rush</span>}
      {flags.priority === "priority" && <span className="rounded bg-orange-500 px-2 py-0.5 text-black">Priority</span>}
      {flags.allergy && (
        <span className="rounded border-2 border-yellow-300 bg-yellow-300 px-2 py-0.5 text-black">
          Allergy{/^allerg(y|ies|ic)$/i.test(flags.allergy) ? "" : `: ${flags.allergy.replace(/^allergy\s*[:-]\s*/i, "")}`}
        </span>
      )}
    </div>
  );
}
