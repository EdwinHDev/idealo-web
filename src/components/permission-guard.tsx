"use client";

import React from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { UserLock01Icon, ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import Link from "next/link";
import { usePermissions } from "@/hooks/usePermissions";

interface PermissionGuardProps {
  /** Single permission required to render children */
  permission?: string;
  /** List of permissions — by default requires at least ONE (canAny) */
  permissions?: string[];
  /** If true, requires ALL permissions in the list */
  requireAll?: boolean;
  /** Custom content to show when access is denied. Defaults to full AccessDenied screen */
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Protects a block of UI based on user permissions.
 * Admins always see the children regardless of permissions.
 *
 * @example
 *   // Block-level (hides a button)
 *   <PermissionGuard permission="users:create" fallback={null}>
 *     <Button>Crear Usuario</Button>
 *   </PermissionGuard>
 *
 *   // Page-level (shows access denied)
 *   <PermissionGuard permission="users:read">
 *     <UsersPage />
 *   </PermissionGuard>
 */
export function PermissionGuard({
  permission,
  permissions,
  requireAll = false,
  fallback,
  children,
}: PermissionGuardProps) {
  const { can, canAny, canAll } = usePermissions();

  let hasAccess = true;

  if (permission) {
    hasAccess = can(permission);
  } else if (permissions && permissions.length > 0) {
    hasAccess = requireAll ? canAll(...permissions) : canAny(...permissions);
  }

  if (!hasAccess) {
    // If a custom fallback is provided (including null for hiding), use it
    if (fallback !== undefined) {
      return <>{fallback}</>;
    }
    // Default: full access-denied page
    return <AccessDeniedScreen />;
  }

  return <>{children}</>;
}

// ─── Default Access Denied Screen ────────────────────────────────────────────
function AccessDeniedScreen() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] px-4 text-center animate-in fade-in duration-300">
      {/* Icon */}
      <div className="relative mb-8">
        <div className="h-24 w-24 rounded-3xl bg-rose-500/8 border border-rose-500/15 flex items-center justify-center">
          <HugeiconsIcon icon={UserLock01Icon} className="h-12 w-12 text-rose-500/70" />
        </div>
        {/* Glow */}
        <div className="absolute inset-0 rounded-3xl bg-rose-500/5 blur-xl -z-10 scale-150" />
      </div>

      {/* Text */}
      <div className="space-y-3 max-w-sm">
        <h2 className="text-2xl font-extrabold tracking-tight text-foreground">
          Acceso Denegado
        </h2>
        <p className="text-sm text-muted-foreground leading-relaxed">
          No tienes permisos suficientes para acceder a esta sección. Contacta al
          administrador del sistema si crees que esto es un error.
        </p>
      </div>

      {/* Action */}
      <Link
        href="/dashboard"
        className="mt-8 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 transition-opacity"
      >
        <HugeiconsIcon icon={ArrowLeft01Icon} className="h-4 w-4" />
        Volver al Dashboard
      </Link>
    </div>
  );
}
