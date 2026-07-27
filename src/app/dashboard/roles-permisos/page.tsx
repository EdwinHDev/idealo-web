"use client"

import React, { useState, useMemo, useEffect, useCallback } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  UserLock01Icon,
  LockIcon,
  Shield01Icon,
  Key01Icon,
  Add01Icon,
  Edit02Icon,
  Delete02Icon,
  MoreHorizontalIcon,
  Tick02Icon,
  ArrowRight01Icon,
  Search01Icon,
  AlertCircleIcon,
} from "@hugeicons/core-free-icons"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { api } from "@/lib/api"
import { PermissionGuard } from "@/components/permission-guard"
import { usePermissions } from "@/hooks/usePermissions"

// ─── Interfaces ────────────────────────────────────────────────────────────
interface Permission {
  id: string
  name: string
  description: string
  module: string
}

interface Role {
  id: string
  name: string
  description: string
  permissions: string[] // List of permission IDs
  isSystem?: boolean
  createdAt: string
}

// ─── Page Component ─────────────────────────────────────────────────────────
export default function RolesPermisosPage() {
  const router = useRouter()
  const { can } = usePermissions()

  // Data
  const [roles, setRoles] = useState<Role[]>([])
  const [allPermissions, setAllPermissions] = useState<Permission[]>([])
  const [activeRoleId, setActiveRoleId] = useState<string>("")
  const [searchTerm, setSearchTerm] = useState("")
  const [isLoaded, setIsLoaded] = useState(false)

  // Delete modal state
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [roleToDelete, setRoleToDelete] = useState<Role | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  // ─── Data fetching ─────────────────────────────────────────────────────
  const fetchData = useCallback(async () => {
    try {
      const [rolesRes, permsRes] = await Promise.all([
        api.get("/roles"),
        api.get("/roles/permissions"),
      ])

      const fetchedPerms: Permission[] = permsRes.data
      setAllPermissions(fetchedPerms)

      const mappedRoles: Role[] = rolesRes.data.map((r: {
        id: string
        name: string
        description: string
        isSystem?: boolean
        permissions: { id: string }[]
        createdAt: string
      }) => ({
        id: r.id,
        name: r.name,
        description: r.description,
        isSystem: r.isSystem,
        permissions: r.permissions.map((p) => p.id),
        createdAt: new Date(r.createdAt).toLocaleDateString("es-ES", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }),
      }))

      setRoles(mappedRoles)
      if (mappedRoles.length > 0) {
        setActiveRoleId((prev) =>
          mappedRoles.some((mr) => mr.id === prev) ? prev : mappedRoles[0].id
        )
      }
    } catch (error) {
      console.log("Error al cargar roles o permisos", error)
    } finally {
      setIsLoaded(true)
    }
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  // ─── Derived data ──────────────────────────────────────────────────────
  const activeRole = useMemo(
    () => roles.find((r) => r.id === activeRoleId) ?? roles[0],
    [roles, activeRoleId]
  )

  const filteredRoles = useMemo(
    () =>
      roles.filter(
        (r) =>
          r.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          r.description.toLowerCase().includes(searchTerm.toLowerCase())
      ),
    [roles, searchTerm]
  )

  const totalSystemPermissions = allPermissions.length

  const permissionsByModule = useMemo(() => {
    const map: Record<string, Permission[]> = {}
    allPermissions.forEach((p) => {
      if (!map[p.module]) map[p.module] = []
      map[p.module].push(p)
    })
    return map
  }, [allPermissions])

  // ─── Delete handlers ───────────────────────────────────────────────────
  const openDeleteModal = (role: Role) => {
    if (role.isSystem) return
    setRoleToDelete(role)
    setDeleteError(null)
    setIsDeleteOpen(true)
  }

  const confirmDeleteRole = async () => {
    if (!roleToDelete) return
    setIsDeleting(true)
    setDeleteError(null)
    try {
      await api.delete(`/roles/${roleToDelete.id}`)
      const updatedRoles = roles.filter((r) => r.id !== roleToDelete.id)
      setRoles(updatedRoles)
      if (activeRoleId === roleToDelete.id) {
        setActiveRoleId(updatedRoles[0]?.id ?? "")
      }
      setIsDeleteOpen(false)
      setRoleToDelete(null)
    } catch (error: unknown) {
      const msg =
        (error as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        "Error al eliminar el rol. Intente de nuevo."
      setDeleteError(Array.isArray(msg) ? msg.join(", ") : msg)
    } finally {
      setIsDeleting(false)
    }
  }

  // ─── Loading state ─────────────────────────────────────────────────────
  if (!isLoaded) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  return (
    <PermissionGuard permission="users:read">
    <div className="flex-1 space-y-6 pb-12">
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <HugeiconsIcon icon={UserLock01Icon} className="h-8 w-8 text-primary" />
            Roles y Permisos
          </h1>
          <p className="text-muted-foreground mt-1">
            Define los perfiles de acceso de tus empleados y asigna privilegios específicos por módulo.
          </p>
        </div>
        <PermissionGuard permission="users:write" fallback={null}>
          <Link href="/dashboard/roles-permisos/nuevo">
            <Button className="gap-2 rounded-xl h-10 px-4">
              <HugeiconsIcon icon={Add01Icon} className="h-5 w-5" />
              Crear Rol
            </Button>
          </Link>
        </PermissionGuard>
      </div>

      {/* ── Metric Cards ────────────────────────────────────────────────── */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="border border-border bg-card shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">Roles Definidos</CardTitle>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/5 text-primary">
              <HugeiconsIcon icon={Shield01Icon} className="h-5 w-5" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-foreground">{roles.length}</div>
            <p className="text-xs text-muted-foreground mt-1">Perfiles de seguridad activos</p>
          </CardContent>
        </Card>

        <Card className="border border-border bg-card shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">Permisos en Sistema</CardTitle>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/5 text-indigo-600">
              <HugeiconsIcon icon={Key01Icon} className="h-5 w-5" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-indigo-600">{totalSystemPermissions}</div>
            <p className="text-xs text-muted-foreground mt-1">Capacidades de control granular</p>
          </CardContent>
        </Card>

        <Card className="border border-border bg-card shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">Roles del Sistema</CardTitle>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/5 text-amber-600">
              <HugeiconsIcon icon={LockIcon} className="h-5 w-5" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-amber-600">
              {roles.filter((r) => r.isSystem).length}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Perfiles básicos no eliminables</p>
          </CardContent>
        </Card>
      </div>

      {/* ── Main Two-Column Layout ───────────────────────────────────────── */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">

        {/* Left: Role List */}
        <div className="lg:col-span-5 space-y-4">
          <Card className="border border-border bg-card shadow-sm">
            <CardHeader className="pb-4">
              <CardTitle className="text-base font-bold">Listado de Roles</CardTitle>
              <CardDescription>Selecciona un rol para visualizar sus permisos detallados.</CardDescription>
              <div className="relative mt-2">
                <HugeiconsIcon
                  icon={Search01Icon}
                  className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
                />
                <Input
                  placeholder="Buscar rol por nombre..."
                  className="pl-9 h-10 rounded-xl bg-background border-border"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </CardHeader>
            <CardContent className="space-y-3 pt-0 max-h-[500px] overflow-y-auto">
              {filteredRoles.length === 0 ? (
                <p className="text-center text-sm text-muted-foreground py-6">No se encontraron roles.</p>
              ) : (
                filteredRoles.map((role) => {
                  const isSelected = role.id === activeRoleId
                  return (
                    <div
                      key={role.id}
                      onClick={() => setActiveRoleId(role.id)}
                      className={`group relative flex items-center justify-between p-4 rounded-2xl border transition-all duration-200 cursor-pointer ${
                        isSelected
                          ? "border-primary bg-primary/5 shadow-xs"
                          : "border-border hover:border-border hover:bg-muted/40"
                      }`}
                    >
                      <div className="space-y-1 pr-6 flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-semibold text-sm text-foreground">{role.name}</h4>
                          {role.isSystem && (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-400 px-2 py-0.5 text-[10px] font-bold shrink-0">
                              <HugeiconsIcon icon={LockIcon} className="h-2.5 w-2.5 inline" />
                              Sistema
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                          {role.description}
                        </p>
                        <span className="inline-block text-[11px] font-medium text-primary mt-1">
                          {role.permissions.length === totalSystemPermissions
                            ? "Acceso Completo"
                            : `${role.permissions.length} de ${totalSystemPermissions} permisos`}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {isSelected && (
                          <HugeiconsIcon
                            icon={ArrowRight01Icon}
                            className="h-4 w-4 text-primary animate-in fade-in slide-in-from-left-2 duration-200 hidden md:block"
                          />
                        )}

                        {can("users:write") && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                              <Button variant="ghost" className="h-8 w-8 p-0 hover:bg-muted rounded-lg">
                                <HugeiconsIcon icon={MoreHorizontalIcon} className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                              align="end"
                              className="w-40 border border-border bg-popover rounded-xl shadow-md p-1"
                            >
                              <DropdownMenuItem
                                onClick={(e) => {
                                  e.stopPropagation()
                                  router.push(`/dashboard/roles-permisos/nuevo?edit=${role.id}`)
                                }}
                                className="flex items-center gap-2 px-2.5 py-2 text-xs rounded-lg cursor-pointer hover:bg-muted"
                              >
                                <HugeiconsIcon icon={Edit02Icon} className="h-4 w-4 text-muted-foreground" />
                                Editar Rol
                              </DropdownMenuItem>
                              {can("users:delete") && !role.isSystem && (
                                <DropdownMenuItem
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    openDeleteModal(role)
                                  }}
                                  className="flex items-center gap-2 px-2.5 py-2 text-xs text-rose-600 rounded-lg cursor-pointer hover:bg-rose-500/10 focus:text-rose-600"
                                >
                                  <HugeiconsIcon icon={Delete02Icon} className="h-4 w-4" />
                                  Eliminar
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </div>
                    </div>
                  )
                })
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: Active Role Permission Detail */}
        <div className="lg:col-span-7">
          {activeRole ? (
            <Card className="border border-border bg-card shadow-sm">
              <CardHeader className="border-b border-border/60 pb-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                  <div>
                    <CardTitle className="text-base font-bold flex items-center gap-2">
                      <HugeiconsIcon icon={Shield01Icon} className="h-5 w-5 text-primary" />
                      Permisos del Rol: {activeRole.name}
                    </CardTitle>
                    <p className="text-xs text-muted-foreground mt-1">{activeRole.description}</p>
                  </div>
                  <PermissionGuard permission="users:write" fallback={null}>
                  <Link href={`/dashboard/roles-permisos/nuevo?edit=${activeRole.id}`}>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 rounded-lg text-xs gap-1 border-border shrink-0"
                    >
                      <HugeiconsIcon icon={Edit02Icon} className="h-3.5 w-3.5" />
                      Editar Permisos
                    </Button>
                  </Link>
                  </PermissionGuard>
                </div>
              </CardHeader>
              <CardContent className="pt-6 space-y-6 max-h-[500px] overflow-y-auto">
                {allPermissions.length === 0 ? (
                  <p className="text-center text-sm text-muted-foreground py-4">Cargando permisos...</p>
                ) : (
                  Object.entries(permissionsByModule).map(([moduleName, modulePermissions]) => {
                    const activeInModule = modulePermissions.filter((p) =>
                      activeRole.permissions.includes(p.id)
                    )
                    const hasSome = activeInModule.length > 0
                    const hasAll = activeInModule.length === modulePermissions.length

                    return (
                      <div key={moduleName} className="space-y-3">
                        <div className="flex items-center justify-between border-b border-border/40 pb-1.5">
                          <h4 className="text-xs font-bold text-foreground uppercase tracking-wider">
                            {moduleName}
                          </h4>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                              hasAll
                                ? "bg-primary/10 text-primary"
                                : hasSome
                                ? "bg-amber-500/10 text-amber-700 dark:text-amber-400"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {activeInModule.length} de {modulePermissions.length} activos
                          </span>
                        </div>

                        <div className="grid gap-2 sm:grid-cols-2">
                          {modulePermissions.map((permission) => {
                            const isGranted = activeRole.permissions.includes(permission.id)
                            return (
                              <div
                                key={permission.id}
                                className={`flex items-start gap-2.5 p-3 rounded-xl border text-xs leading-relaxed transition-colors ${
                                  isGranted
                                    ? "border-primary/20 bg-primary/2"
                                    : "border-border/40 bg-muted/10 opacity-60"
                                }`}
                              >
                                <div
                                  className={`h-5 w-5 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${
                                    isGranted
                                      ? "bg-emerald-500 border-emerald-500 text-white"
                                      : "border-border text-transparent"
                                  }`}
                                >
                                  <HugeiconsIcon icon={Tick02Icon} className="h-3.5 w-3.5" strokeWidth={3} />
                                </div>
                                <div className="space-y-0.5">
                                  <span className={`font-semibold ${isGranted ? "text-foreground" : "text-muted-foreground"}`}>
                                    {permission.name}
                                  </span>
                                  <p className="text-[11px] text-muted-foreground">{permission.description}</p>
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )
                  })
                )}
              </CardContent>
            </Card>
          ) : (
            <Card className="border border-border bg-card shadow-sm">
              <CardContent className="py-16 text-center text-muted-foreground">
                <HugeiconsIcon icon={Shield01Icon} className="h-10 w-10 mx-auto mb-3 opacity-30" />
                <p className="text-sm">Selecciona un rol para ver sus permisos.</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* ── Delete Confirmation Modal ────────────────────────────────────── */}
      {isDeleteOpen && roleToDelete && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in-0 duration-150">
          <div className="bg-popover border border-border rounded-2xl shadow-xl w-full max-w-md p-6 space-y-6 text-popover-foreground">
            <div className="flex items-start gap-4">
              <div className="h-10 w-10 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0">
                <HugeiconsIcon icon={Delete02Icon} className="h-5 w-5" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-foreground">¿Eliminar rol de seguridad?</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Estás por eliminar permanentemente el rol{" "}
                  <span className="font-semibold text-foreground">&quot;{roleToDelete.name}&quot;</span>. Los
                  usuarios asignados a este rol perderán sus capacidades de acceso.
                </p>
              </div>
            </div>

            {deleteError && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-400 text-xs">
                <HugeiconsIcon icon={AlertCircleIcon} className="h-4 w-4 shrink-0" />
                {deleteError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="ghost"
                className="rounded-xl h-10 px-4"
                onClick={() => {
                  setIsDeleteOpen(false)
                  setRoleToDelete(null)
                  setDeleteError(null)
                }}
                disabled={isDeleting}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                variant="destructive"
                className="rounded-xl h-10 px-5 bg-rose-600 hover:bg-rose-700 text-white border-0"
                onClick={confirmDeleteRole}
                disabled={isDeleting}
              >
                {isDeleting ? (
                  <span className="flex items-center gap-2">
                    <span className="h-3.5 w-3.5 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                    Eliminando...
                  </span>
                ) : (
                  "Eliminar Permanentemente"
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
    </PermissionGuard>
  )
}