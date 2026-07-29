export function hasPermission(permissions: string[] | undefined, permission?: string) {
  if (!permission) return true;
  const available = permissions ?? [];
  return available.includes("ALL") || available.includes(permission);
}

export function normalizePermissions(permissions: string[] | undefined) {
  return Array.from(new Set(permissions ?? []));
}
