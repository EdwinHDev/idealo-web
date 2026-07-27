"use client"

import React, { Suspense, useState, useMemo, useEffect, useCallback } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  UserLock01Icon,
  Shield01Icon,
  Add01Icon,
  Edit02Icon,
  Tick02Icon,
  Cancel01Icon,
  ArrowLeft01Icon,
  AlertCircleIcon,
  LockIcon,
} from "@hugeicons/core-free-icons"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { api } from "@/lib/api"
import { PermissionGuard } from "@/components/permission-guard"

// ─── Interfaces ────────────────────────────────────────────────────────────
interface Permission {
  id: string
  name: string
  description: string
  module: string
}

interface RoleDetail {
  id: string
  name: string
  description: string
  permissions: string[]
  isSystem?: boolean
}

// ─── Inner Form (needs Suspense for useSearchParams) ────────────────────────
function NuevoRolForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const editId = searchParams.get("edit")

  // Data
  const [allPermissions, setAllPermissions] = useState<Permission[]>([])
  const [selectedRole, setSelectedRole] = useState<RoleDetail | null>(null)
  const [isLoaded, setIsLoaded] = useState(false)

  // Form fields
  const [formName, setFormName] = useState("")
  const [formDescription, setFormDescription] = useState("")
  const [formPermissions, setFormPermissions] = useState<string[]>([])

  // Submit state
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // ─── Load data ──────────────────────────────────────────────────────────
  const loadData = useCallback(async () => {
    try {
      const permsRes = await api.get("/roles/permissions")
      setAllPermissions(permsRes.data)

      if (editId) {
        const roleRes = await api.get(`/roles/${editId}`)
        const roleData = roleRes.data as {
          id: string
          name: string
          description: string
          isSystem?: boolean
          permissions: { id: string }[]
        }
        const permIds = roleData.permissions.map((p) => p.id)
        setSelectedRole({
          id: roleData.id,
          name: roleData.name,
          description: roleData.description,
          isSystem: roleData.isSystem,
          permissions: permIds,
        })
        setFormName(roleData.name)
        setFormDescription(roleData.description)
        setFormPermissions(permIds)
      }
    } catch (error) {
      console.log("Error al cargar datos", error)
    } finally {
      setIsLoaded(true)
    }
  }, [editId])

  useEffect(() => {
    loadData()
  }, [loadData])

  // ─── Derived values ─────────────────────────────────────────────────────
  const totalSystemPermissions = allPermissions.length

  const permissionsByModule = useMemo(() => {
    const map: Record<string, Permission[]> = {}
    allPermissions.forEach((p) => {
      if (!map[p.module]) map[p.module] = []
      map[p.module].push(p)
    })
    return map
  }, [allPermissions])

  // ─── Permission toggles ─────────────────────────────────────────────────
  const handleTogglePermission = (permissionId: string) => {
    setFormPermissions((prev) =>
      prev.includes(permissionId)
        ? prev.filter((id) => id !== permissionId)
        : [...prev, permissionId]
    )
  }

  const handleToggleModule = (modulePermissions: Permission[]) => {
    const ids = modulePermissions.map((p) => p.id)
    const hasAll = ids.every((id) => formPermissions.includes(id))
    if (hasAll) {
      setFormPermissions((prev) => prev.filter((id) => !ids.includes(id)))
    } else {
      setFormPermissions((prev) => [...prev.filter((id) => !ids.includes(id)), ...ids])
    }
  }

  const handleSelectAll = () => {
    const allIds = allPermissions.map((p) => p.id)
    const hasAll = allIds.every((id) => formPermissions.includes(id))
    setFormPermissions(hasAll ? [] : allIds)
  }

  // ─── Submit ─────────────────────────────────────────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formName.trim()) {
      setErrorMsg("El nombre del rol es obligatorio.")
      return
    }
    if (!formDescription.trim()) {
      setErrorMsg("La descripción del rol es obligatoria.")
      return
    }

    setIsSubmitting(true)
    setErrorMsg(null)

    try {
      if (editId && selectedRole) {
        await api.patch(`/roles/${editId}`, {
          name: formName.trim(),
          description: formDescription.trim(),
          permissions: formPermissions,
        })
      } else {
        await api.post("/roles", {
          name: formName.trim(),
          description: formDescription.trim(),
          permissions: formPermissions,
        })
      }
      router.push("/dashboard/roles-permisos")
    } catch (error: unknown) {
      const msg =
        (error as { response?: { data?: { message?: string | string[] } } })?.response?.data
          ?.message ?? "Ocurrió un error al guardar el rol. Intente de nuevo."
      setErrorMsg(Array.isArray(msg) ? msg.join(", ") : msg)
    } finally {
      setIsSubmitting(false)
    }
  }

  // ─── Loading ────────────────────────────────────────────────────────────
  if (!isLoaded) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  const isSystemRole = selectedRole?.isSystem === true

  return (
    <div className="flex-1 space-y-6 pb-12 animate-in fade-in duration-300">
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div>
        <Link
          href="/dashboard/roles-permisos"
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground font-bold transition-colors mb-2"
        >
          <HugeiconsIcon icon={ArrowLeft01Icon} className="h-4 w-4" />
          Volver a Roles y Permisos
        </Link>
        <h1 className="text-3xl font-extrabold tracking-tight text-foreground flex items-center gap-2">
          <HugeiconsIcon
            icon={editId ? Edit02Icon : Add01Icon}
            className="h-8 w-8 text-primary"
          />
          {editId ? "Editar Rol de Seguridad" : "Crear Nuevo Rol"}
        </h1>
        <p className="text-muted-foreground mt-1">
          {editId
            ? "Modifica los privilegios del perfil. Los usuarios asignados verán reflejado el cambio inmediatamente."
            : "Define un nuevo perfil de privilegios asignando accesos granulares por módulo."}
        </p>
        {isSystemRole && (
          <div className="mt-3 flex items-center gap-2 text-xs font-semibold text-amber-700 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-xl px-4 py-2.5 w-fit">
            <HugeiconsIcon icon={LockIcon} className="h-4 w-4 shrink-0" />
            Este es un rol de sistema. El nombre no puede modificarse, pero sí puedes ajustar los permisos.
          </div>
        )}
      </div>

      {/* ── Error Banner ─────────────────────────────────────────────────── */}
      {errorMsg && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-400 text-sm">
          <HugeiconsIcon icon={AlertCircleIcon} className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* ── Form ────────────────────────────────────────────────────────── */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* General data */}
        <Card className="border border-border bg-card shadow-sm">
          <CardHeader className="border-b border-border/60">
            <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
              <HugeiconsIcon icon={UserLock01Icon} className="h-5 w-5 text-primary" />
              Datos Generales del Rol
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="space-y-2 md:col-span-1">
              <label
                htmlFor="roleName"
                className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block"
              >
                Nombre del Rol *
              </label>
              <Input
                id="roleName"
                placeholder="Ej. Supervisor, Operario de Producción"
                className="h-11 rounded-xl border-border bg-background font-bold text-sm"
                value={formName}
                onChange={(e) => {
                  setFormName(e.target.value)
                  setErrorMsg(null)
                }}
                required
                disabled={isSystemRole || isSubmitting}
              />
              {isSystemRole && (
                <span className="text-[10px] text-amber-600 font-semibold block mt-1">
                  Los nombres de roles del sistema no pueden modificarse.
                </span>
              )}
            </div>

            <div className="space-y-2 md:col-span-2">
              <label
                htmlFor="roleDesc"
                className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block"
              >
                Descripción del Rol *
              </label>
              <textarea
                id="roleDesc"
                placeholder="Describe qué funciones administrativas realiza este perfil..."
                className="w-full min-h-[44px] h-11 p-3 text-xs rounded-xl border border-border bg-background focus:outline-none focus:ring-1 focus:ring-primary/40 focus:border-primary resize-y font-semibold disabled:opacity-60"
                value={formDescription}
                onChange={(e) => {
                  setFormDescription(e.target.value)
                  setErrorMsg(null)
                }}
                required
                disabled={isSubmitting}
              />
            </div>
          </CardContent>
        </Card>

        {/* Permission matrix */}
        <Card className="border border-border bg-card shadow-sm">
          <CardHeader className="border-b border-border/60 flex flex-row items-center justify-between py-4">
            <div>
              <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                <HugeiconsIcon icon={Shield01Icon} className="h-5 w-5 text-primary" />
                Matriz de Permisos del Sistema
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-1">
                {formPermissions.length} de {totalSystemPermissions} permisos seleccionados
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 text-[10px] rounded-xl border-border font-bold gap-1 shrink-0"
              onClick={handleSelectAll}
              disabled={isSubmitting}
            >
              {formPermissions.length === totalSystemPermissions ? "Desmarcar Todos" : "Seleccionar Todos"}
            </Button>
          </CardHeader>
          <CardContent className="p-6 space-y-6">
            {allPermissions.length === 0 ? (
              <div className="flex items-center justify-center py-12">
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {Object.entries(permissionsByModule).map(([moduleName, modulePermissions]) => {
                  const moduleIds = modulePermissions.map((p) => p.id)
                  const hasAll = moduleIds.every((id) => formPermissions.includes(id))
                  const hasSome = moduleIds.some((id) => formPermissions.includes(id))

                  return (
                    <div key={moduleName} className="p-5 rounded-2xl border border-border/60 bg-muted/10 space-y-4">
                      <div className="flex items-center justify-between pb-2 border-b border-border/40">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black text-foreground uppercase tracking-wider">
                            {moduleName}
                          </span>
                          {hasSome && !hasAll && (
                            <span className="text-[9px] bg-amber-500/10 text-amber-700 dark:text-amber-400 px-1.5 py-0.5 rounded-full font-bold">
                              Parcial
                            </span>
                          )}
                          {hasAll && (
                            <span className="text-[9px] bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 px-1.5 py-0.5 rounded-full font-bold">
                              Completo
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleModule(modulePermissions)}
                          className={`text-[10px] font-bold hover:underline ${
                            hasAll ? "text-rose-500" : "text-primary"
                          }`}
                          disabled={isSubmitting}
                        >
                          {hasAll ? "Desmarcar" : "Seleccionar"}
                        </button>
                      </div>

                      <div className="space-y-2.5">
                        {modulePermissions.map((permission) => {
                          const checked = formPermissions.includes(permission.id)
                          return (
                            <div
                              key={permission.id}
                              onClick={() => !isSubmitting && handleTogglePermission(permission.id)}
                              className={`flex items-start gap-3 p-3 rounded-xl border text-xs cursor-pointer select-none transition-all ${
                                isSubmitting ? "opacity-60 pointer-events-none" : ""
                              } ${
                                checked
                                  ? "border-primary bg-primary/2 shadow-2xs"
                                  : "border-border bg-background hover:bg-muted/30"
                              }`}
                            >
                              <div
                                className={`h-5 w-5 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                                  checked
                                    ? "bg-emerald-500 border-emerald-500 text-white"
                                    : "border-border text-transparent"
                                }`}
                              >
                                <HugeiconsIcon icon={Tick02Icon} className="h-3.5 w-3.5" strokeWidth={3} />
                              </div>
                              <div className="space-y-0.5">
                                <span className="font-bold text-foreground block">{permission.name}</span>
                                <p className="text-[10px] text-muted-foreground leading-relaxed">
                                  {permission.description}
                                </p>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Action Buttons */}
        <div className="flex gap-4">
          <Link href="/dashboard/roles-permisos" className="flex-1">
            <Button
              type="button"
              variant="outline"
              className="w-full rounded-xl h-11 font-semibold text-xs text-muted-foreground"
              disabled={isSubmitting}
            >
              <HugeiconsIcon icon={Cancel01Icon} className="mr-1.5 h-4 w-4" />
              Cancelar
            </Button>
          </Link>
          <Button
            type="submit"
            className="flex-1 rounded-xl h-11 font-bold text-xs gap-1.5"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <span className="flex items-center gap-2">
                <span className="h-3.5 w-3.5 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                {editId ? "Guardando..." : "Creando..."}
              </span>
            ) : (
              <>
                <HugeiconsIcon icon={Tick02Icon} className="h-4 w-4" />
                {editId ? "Guardar Cambios del Rol" : "Crear y Guardar Rol"}
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  )
}

// ─── Page wrapper with Suspense ─────────────────────────────────────────────
export default function NuevoRolPage() {
  return (
    <PermissionGuard permission="users:read">
      <Suspense
        fallback={
          <div className="flex h-[50vh] items-center justify-center">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          </div>
        }
      >
        <NuevoRolForm />
      </Suspense>
    </PermissionGuard>
  )
}
