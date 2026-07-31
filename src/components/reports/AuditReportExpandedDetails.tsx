import { useLanguage } from "../../i18n";

type ChangedField = { label: string; from: unknown; to: unknown };

type Props = {
  row: {
    userDetails?: { username?: string; role?: string; branch?: string };
    entityDetails?: { entityType?: string; entityId?: string | number; entityNo?: string; module?: string };
    changeDetails?: { changedFields?: ChangedField[] } | null;
    requestDetails?: { ipAddress?: string; userAgent?: string; createdAt?: string };
    resultDetails?: { status?: string; failureReason?: string | null };
  };
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-md border border-slate-200 bg-white p-3">
      <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[#0d254b]">{title}</p>
      <div className="space-y-1.5">{children}</div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: unknown }) {
  return (
    <div className="grid grid-cols-[110px_minmax(0,1fr)] gap-3 text-[12px] leading-5">
      <p className="truncate font-semibold text-slate-500">{label}</p>
      <p className="truncate text-slate-700">{value === null || value === undefined || value === "" ? "-" : String(value)}</p>
    </div>
  );
}

export default function AuditReportExpandedDetails({ row }: Props) {
  const { t } = useLanguage();
  const user = row.userDetails ?? {};
  const entity = row.entityDetails ?? {};
  const request = row.requestDetails ?? {};
  const result = row.resultDetails ?? {};
  const changedFields = row.changeDetails?.changedFields ?? [];
  const failed = String(result.status || "").toUpperCase() === "FAILED";

  return (
    <div className="mx-auto grid w-[92%] max-w-[1550px] grid-cols-1 gap-3 py-3 sm:grid-cols-2 xl:grid-cols-3">
      <Section title={t("User Details")}>
        <Row label={t("Username")} value={user.username} />
        <Row label={t("Role")} value={user.role} />
        <Row label={t("Branch")} value={user.branch} />
      </Section>

      <Section title={t("Entity Details")}>
        <Row label={t("Entity Type")} value={entity.entityType} />
        <Row label={t("Entity ID")} value={entity.entityId} />
        <Row label={t("Entity Number")} value={entity.entityNo} />
        <Row label={t("Module")} value={entity.module} />
      </Section>

      {/* Hidden entirely when there's nothing changed (e.g. login/logout) */}
      {changedFields.length > 0 && (
        <Section title={t("Change Details")}>
          <div className="space-y-1">
            {changedFields.map((field, idx) => (
              <p key={idx} className="text-[12px] leading-5 text-slate-700">
                <span className="font-semibold text-slate-500">{t(field.label)}: </span>
                <span>{String(field.from ?? "-")}</span>
                <span className="mx-1 text-slate-400">&rarr;</span>
                <span className="font-medium text-[#0d254b]">{String(field.to ?? "-")}</span>
              </p>
            ))}
          </div>
        </Section>
      )}

      <Section title={t("Request Details")}>
        <Row label={t("IP Address")} value={request.ipAddress} />
        <Row label={t("Browser / Device")} value={request.userAgent} />
        <Row label={t("Date & Time")} value={request.createdAt} />
      </Section>

      <Section title={t("Result Details")}>
        <Row label={t("Status")} value={result.status} />
        {/* Only shown for failed records */}
        {failed && <Row label={t("Failure Reason")} value={result.failureReason} />}
      </Section>
    </div>
  );
}
