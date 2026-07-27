import { useAuthStore } from "@/features/auth/store/useAuthStore";

/**
 * Hook centralizado para verificar permisos del usuario.
 *
 * Regla de bypass: si el usuario tiene el rol de sistema "admin",
 * SIEMPRE se considera que tiene todos los permisos, sin importar
 * qué customRole tenga asignado.
 *
 * @example
 *   const { can, isAdmin } = usePermissions()
 *   if (can("users:create")) { ... }
 */
export function usePermissions() {
  const user = useAuthStore((state) => state.user);
  const permissions = useAuthStore((state) => state.permissions);

  /** True if the user has the system-level ADMIN role (bypass all checks) */
  const isAdmin = user?.role?.toUpperCase() === "ADMIN";

  /**
   * Check if the user has a specific permission.
   * Admins always return true.
   */
  const can = (permission: string): boolean => {
    if (isAdmin) return true;
    return permissions.includes(permission);
  };

  /**
   * Check if the user has at least one of the given permissions.
   * Admins always return true.
   */
  const canAny = (...perms: string[]): boolean => {
    if (isAdmin) return true;
    return perms.some((p) => permissions.includes(p));
  };

  /**
   * Check if the user has ALL of the given permissions.
   * Admins always return true.
   */
  const canAll = (...perms: string[]): boolean => {
    if (isAdmin) return true;
    return perms.every((p) => permissions.includes(p));
  };

  return { can, canAny, canAll, isAdmin, permissions };
}
