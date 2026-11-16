import { CATEGORY_PERMISSIONS } from "../auth/roleGroups";
import { buildDrawerGroups, permissionLabel } from "../auth/permissionCatalog";

// ── Merge every business category's permission groups into one flat,
// deduplicated grouping source, since a saved selectedRoles list carries
// no record of which business category it was chosen under. ──
const ALL_CATEGORY_GROUPS = buildDrawerGroups(
  Object.values(CATEGORY_PERMISSIONS).flat(),
  { includeCatalog: true },
);

type Props = {
  selectedRoles: string[];
};

export default function RolesSummary({ selectedRoles }: Props) {
  const roles = selectedRoles || [];

  return (
    <div className="mt-3 w-full min-w-0 rounded-md border border-gray-300 p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-semibold text-gray-700">Roles</span>
        <span className="text-xs text-gray-500">
          {roles.length} permission{roles.length !== 1 ? "s" : ""}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {ALL_CATEGORY_GROUPS.map((group) => {
          const groupRoles = group.permissions.filter((p) =>
            roles.includes(p),
          );

          if (groupRoles.length === 0) return null;

          return (
            <div
              key={group.label}
              className="rounded-md border border-gray-200 bg-gray-50 p-2"
            >
              <div className="mb-2 flex min-h-8 items-center justify-between gap-2">
                <span className="break-words text-sm font-semibold text-gray-700">
                  {group.label}
                </span>
                <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-xs text-gray-500">
                  {groupRoles.length}
                </span>
              </div>

              <div className="flex flex-wrap gap-1">
                {groupRoles.map((perm) => (
                  <span
                    key={perm}
                    className="max-w-full break-words rounded-full border border-gray-300 bg-white px-2 py-1 text-xs text-gray-700"
                  >
                    {permissionLabel(perm)}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
