import { ROLE_GROUPS } from "../auth/roleGroups";

type Props = {
  selectedRoles: string[];
};

export default function RolesSummary({ selectedRoles }: Props) {
  const roles = selectedRoles || [];

  return (
    <div className="mt-3 rounded-md border border-gray-300 p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-semibold text-gray-700">Roles</span>
        <span className="text-[11px] text-gray-400">
          {roles.length} permission{roles.length !== 1 ? "s" : ""}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {ROLE_GROUPS.map((group) => {
          const groupRoles = group.permissions.filter((p) =>
            roles.includes(p),
          );

          if (groupRoles.length === 0) return null;

          return (
            <div
              key={group.label}
              className="rounded-md border border-gray-200 bg-gray-50 p-2"
            >
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[11px] font-semibold text-gray-600">
                  {group.label}
                </span>
                <span className="text-[10px] text-gray-400">
                  {groupRoles.length}
                </span>
              </div>

              <div className="flex flex-wrap gap-1">
                {groupRoles.map((perm) => (
                  <span
                    key={perm}
                    className="rounded-full border border-gray-300 bg-white px-2 py-0.5 text-[10px] text-gray-700"
                  >
                    {perm}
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