"use client"

import React, { useState, useEffect } from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  AlertCircleIcon,
  ArrowDown01Icon,
  Tick02Icon,
  Add01Icon,
  Edit02Icon,
} from "@hugeicons/core-free-icons"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { api } from "@/lib/api"
import { ImageUploadOptimizer } from "@/components/ImageUploadOptimizer"

export interface User {
  id: string
  cedula: string
  identityType: "V" | "E"
  nombres: string
  apellidos: string
  telefono: string
  direccion: string
  roleId: string
  role: "USER" | "ADMIN" | "SELLER"
  status: "active" | "inactive"
  createdAt: string
  avatar?: string
}

interface Role {
  id: string
  name: string
  color: string
}

function getRoleBadgeClasses(name: string): string {
  const cleanName = name.toLowerCase()
  if (cleanName.includes("admin")) {
    return "bg-purple-500/10 text-purple-700 dark:text-purple-400 border-purple-500/20"
  }
  if (cleanName.includes("editor") || cleanName.includes("catálogo")) {
    return "bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20"
  }
  if (cleanName.includes("vendedor") || cleanName.includes("operario") || cleanName.includes("venta")) {
    return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20"
  }
  if (cleanName.includes("inventario") || cleanName.includes("almacén")) {
    return "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20"
  }
  const colors = [
    "bg-pink-500/10 text-pink-700 dark:text-pink-400 border-pink-500/20",
    "bg-teal-500/10 text-teal-700 dark:text-teal-400 border-teal-500/20",
    "bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border-indigo-500/20",
    "bg-cyan-500/10 text-cyan-700 dark:text-cyan-400 border-cyan-500/20",
  ]
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash)
  }
  const index = Math.abs(hash) % colors.length
  return colors[index]
}

interface UserFormProps {
  initialData?: User | null
  onSuccess?: () => void
  onCancel?: () => void
}

export function UserForm({ initialData, onSuccess, onCancel }: UserFormProps) {
  const isEditMode = !!initialData

  const [roles, setRoles] = useState<Role[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // Form states
  const [formCedula, setFormCedula] = useState("")
  const [formIdentityType, setFormIdentityType] = useState<"V" | "E">("V")
  const [formNombres, setFormNombres] = useState("")
  const [formApellidos, setFormApellidos] = useState("")
  const [formTelefono, setFormTelefono] = useState("")
  const [formDireccion, setFormDireccion] = useState("")
  const [formRoleId, setFormRoleId] = useState<string>("")
  const [formRole, setFormRole] = useState<"USER" | "ADMIN" | "SELLER">("USER")
  const [formStatus, setFormStatus] = useState<"active" | "inactive">("active")
  const [formAvatar, setFormAvatar] = useState<string | undefined>(undefined)
  const [formPassword, setFormPassword] = useState("")
  const [avatarBlob, setAvatarBlob] = useState<Blob | null>(null)

  // Load roles on mount
  useEffect(() => {
    const fetchRoles = async () => {
      setIsLoading(true)
      try {
        const rolesRes = await api.get("/roles")
        const mappedRoles = rolesRes.data.map((r: any) => ({
          id: r.id,
          name: r.name,
          color: getRoleBadgeClasses(r.name),
        }))
        setRoles(mappedRoles)
        
        // If not editing, default role to the first one available
        if (!isEditMode && mappedRoles.length > 0) {
          setFormRoleId(mappedRoles[0].id)
        }
      } catch (err) {
        console.log("Error al cargar roles:", err)
        setErrorMsg("Error al obtener los roles desde el servidor.")
      } finally {
        setIsLoading(false)
      }
    }
    fetchRoles()
  }, [isEditMode])

  // Populate form if initialData is provided
  useEffect(() => {
    if (initialData) {
      setFormCedula(initialData.cedula)
      setFormIdentityType(initialData.identityType || "V")
      setFormNombres(initialData.nombres)
      setFormApellidos(initialData.apellidos)
      setFormTelefono(initialData.telefono)
      setFormDireccion(initialData.direccion)
      setFormRoleId(initialData.roleId)
      setFormRole(initialData.role || "USER")
      setFormStatus(initialData.status)
      setFormAvatar(initialData.avatar)
      setAvatarBlob(null)
      setFormPassword("")
    } else {
      setFormCedula("")
      setFormIdentityType("V")
      setFormNombres("")
      setFormApellidos("")
      setFormTelefono("")
      setFormDireccion("")
      if (roles.length > 0) {
        setFormRoleId(roles[0].id)
      }
      setFormRole("USER")
      setFormStatus("active")
      setFormAvatar(undefined)
      setAvatarBlob(null)
      setFormPassword("")
    }
    setErrorMsg(null)
  }, [initialData, roles])

  // Save handler
  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formNombres.trim() || !formApellidos.trim() || !formCedula.trim()) return

    setIsSubmitting(true)
    setErrorMsg(null)

    try {
      // 1. Upload avatar if selected
      let finalAvatarPath = initialData?.avatar || null
      
      if (avatarBlob) {
        const formData = new FormData()
        formData.append("file", avatarBlob, "avatar.jpg")
        const uploadResponse = await api.post("/upload/single", formData, {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        })
        finalAvatarPath = uploadResponse.data.url
      } else if (formAvatar === undefined) {
        finalAvatarPath = null
      }

      // 2. Prepare payload
      const payload: any = {
        firstName: formNombres.trim(),
        lastName: formApellidos.trim(),
        identityType: formIdentityType,
        identity: Number(formCedula.trim()),
        address: formDireccion.trim() || undefined,
        phone: formTelefono.trim() ? Number(formTelefono.trim()) : undefined,
        roleId: formRoleId || undefined,
        role: formRole,
        isActive: formStatus === "active",
        avatar: finalAvatarPath || undefined,
      }

      if (formPassword.trim()) {
        payload.password = formPassword
      }

      // 3. Save (POST or PATCH)
      if (isEditMode && initialData) {
        await api.patch(`/users/${initialData.id}`, payload)
      } else {
        if (!formPassword.trim()) {
          setErrorMsg("La contraseña es requerida al crear un usuario.")
          setIsSubmitting(false)
          return
        }
        await api.post("/users", payload)
      }

      // 4. Trigger success callback
      if (onSuccess) {
        onSuccess()
      }
    } catch (error: any) {
      console.log("Error al guardar usuario:", error)
      const message = error.response?.data?.message || "Ocurrió un error al procesar el usuario. Verifique los datos."
      setErrorMsg(Array.isArray(message) ? message.join(", ") : message)
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isLoading) {
    return <div className="py-12 text-center text-muted-foreground">Cargando datos del formulario...</div>
  }

  return (
    <form onSubmit={handleSaveUser} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Left column: main inputs */}
      <div className="lg:col-span-2 space-y-6">
        <Card className="border border-border bg-card shadow-sm animate-in fade-in-50 duration-300">
          <CardHeader className="pb-3 border-b border-border/50">
            <CardTitle className="text-sm font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
              <HugeiconsIcon icon={isEditMode ? Edit02Icon : Add01Icon} className="text-primary h-5 w-5" />
              Datos del Colaborador
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Identity Type & Cedula */}
              <div className="space-y-1.5">
                <label htmlFor="usrCedula" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                  Cédula de Identidad *
                </label>
                <div className="flex gap-2">
                  <select
                    id="usrIdentityType"
                    className="h-11 rounded-xl border border-border bg-background pl-3 pr-3 text-sm focus:outline-none focus:ring-1 focus:ring-primary/40 font-bold text-foreground cursor-pointer w-20 shrink-0"
                    value={formIdentityType}
                    onChange={(e) => setFormIdentityType(e.target.value as "V" | "E")}
                  >
                    <option value="V">V</option>
                    <option value="E">E</option>
                  </select>
                  <Input
                    id="usrCedula"
                    placeholder="Ej. 25123456"
                    className="h-11 rounded-xl border-border bg-background flex-1 text-sm font-bold text-foreground"
                    value={formCedula}
                    onChange={(e) => setFormCedula(e.target.value.replace(/[^0-9]/g, ""))}
                    required
                  />
                </div>
              </div>

              {/* Teléfono */}
              <div className="space-y-1.5">
                <label htmlFor="usrTelefono" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                  Teléfono de Contacto
                </label>
                <Input
                  id="usrTelefono"
                  placeholder="Ej. 4121234567"
                  className="h-11 rounded-xl border-border bg-background text-sm"
                  value={formTelefono}
                  onChange={(e) => setFormTelefono(e.target.value.replace(/[^0-9]/g, ""))}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Nombres */}
              <div className="space-y-1.5">
                <label htmlFor="usrNombres" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                  Nombres *
                </label>
                <Input
                  id="usrNombres"
                  placeholder="Ej. Carlos"
                  className="h-11 rounded-xl border-border bg-background text-sm font-semibold text-foreground"
                  value={formNombres}
                  onChange={(e) => setFormNombres(e.target.value)}
                  required
                />
              </div>

              {/* Apellidos */}
              <div className="space-y-1.5">
                <label htmlFor="usrApellidos" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                  Apellidos *
                </label>
                <Input
                  id="usrApellidos"
                  placeholder="Ej. Mendoza"
                  className="h-11 rounded-xl border-border bg-background text-sm font-semibold text-foreground"
                  value={formApellidos}
                  onChange={(e) => setFormApellidos(e.target.value)}
                  required
                />
              </div>
            </div>

            {/* Contraseña */}
            <div className="space-y-1.5">
              <label htmlFor="usrPassword" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                Contraseña {isEditMode ? "(Dejar en blanco para no cambiar)" : "*"}
              </label>
              <Input
                id="usrPassword"
                type="password"
                placeholder={isEditMode ? "••••••••" : "Mínimo 6 caracteres"}
                className="h-11 rounded-xl border-border bg-background text-sm"
                value={formPassword}
                onChange={(e) => setFormPassword(e.target.value)}
                required={!isEditMode}
                minLength={6}
              />
            </div>

            {/* Dirección */}
            <div className="space-y-1.5">
              <label htmlFor="usrDireccion" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                Dirección de Habitación
              </label>
              <textarea
                id="usrDireccion"
                placeholder="Ej. Calle 4 con Avenida Principal..."
                className="w-full min-h-[100px] p-3 text-sm rounded-xl border border-border bg-background focus:outline-none focus:ring-1 focus:ring-primary/40 focus:border-primary resize-y"
                value={formDireccion}
                onChange={(e) => setFormDireccion(e.target.value)}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Right column: Avatar, Role, Status & Save actions */}
      <div className="space-y-6 lg:col-span-1">
        <Card className="border border-border bg-card shadow-sm sticky top-6">
          <CardHeader className="pb-3 border-b border-border/50">
            <CardTitle className="text-sm font-bold text-foreground uppercase tracking-wider">
              Fotografía y Configuración
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-5 space-y-5">
            {/* Avatar Upload */}
            <div className="space-y-2 flex flex-col items-center">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block self-start">
                Fotografía de Perfil (Opcional)
              </span>
              <div className="w-32 h-32 mt-2">
                <ImageUploadOptimizer
                  width={1024}
                  height={1024}
                  quality={0.85}
                  value={formAvatar}
                  onChange={(fileBlob, previewUrl, isCleared) => {
                    if (isCleared) {
                      setFormAvatar(undefined)
                      setAvatarBlob(null)
                    } else if (fileBlob) {
                      setAvatarBlob(fileBlob)
                      setFormAvatar(previewUrl || undefined)
                    }
                  }}
                />
              </div>
            </div>

            {/* Rol Asignado */}
            <div className="space-y-1.5">
              <label htmlFor="usrRole" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                Rol Asignado *
              </label>
              <div className="relative">
                <select
                  id="usrRole"
                  className="appearance-none w-full h-11 rounded-xl border border-border bg-background pl-3 pr-10 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-primary/40 text-foreground cursor-pointer"
                  value={formRoleId}
                  onChange={(e) => setFormRoleId(e.target.value)}
                  required
                >
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
                <HugeiconsIcon
                  icon={ArrowDown01Icon}
                  className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none"
                />
              </div>
            </div>

            {/* Rol de Sistema */}
            <div className="space-y-1.5">
              <label htmlFor="usrSystemRole" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                Rol del Sistema *
              </label>
              <div className="relative">
                <select
                  id="usrSystemRole"
                  className="appearance-none w-full h-11 rounded-xl border border-border bg-background pl-3 pr-10 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-primary/40 text-foreground cursor-pointer"
                  value={formRole}
                  onChange={(e) => setFormRole(e.target.value as any)}
                  required
                >
                  <option value="USER">USER (Colaborador)</option>
                  <option value="ADMIN">ADMIN (Administrador)</option>
                  <option value="SELLER">SELLER (Vendedor Móvil)</option>
                </select>
                <HugeiconsIcon
                  icon={ArrowDown01Icon}
                  className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none"
                />
              </div>
            </div>

            {/* Estado de Acceso */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                Estado de Acceso
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setFormStatus("active")}
                  className={`flex-1 flex items-center justify-center gap-2 h-10 rounded-xl border text-xs font-semibold transition-all ${
                    formStatus === "active"
                      ? "border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 shadow-xs"
                      : "border-border bg-background hover:bg-muted text-muted-foreground"
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full bg-emerald-500 ${formStatus === "active" ? "animate-pulse" : ""}`} />
                  Activo
                </button>
                <button
                  type="button"
                  onClick={() => setFormStatus("inactive")}
                  className={`flex-1 flex items-center justify-center gap-2 h-10 rounded-xl border text-xs font-semibold transition-all ${
                    formStatus === "inactive"
                      ? "border-muted-foreground/60 bg-muted/20 text-foreground shadow-xs"
                      : "border-border bg-background hover:bg-muted text-muted-foreground"
                  }`}
                >
                  <span className="h-2 w-2 rounded-full bg-muted-foreground/60" />
                  Inactivo
                </button>
              </div>
            </div>

            {/* Error Message */}
            {errorMsg && (
              <div className="p-3 bg-destructive/10 border border-destructive/25 text-destructive text-xs flex items-start gap-2.5 rounded-xl">
                <HugeiconsIcon icon={AlertCircleIcon} className="h-4.5 w-4.5 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Action Buttons */}
            <div className="pt-2 space-y-2">
              <Button
                type="submit"
                className="w-full h-11 rounded-xl font-bold text-sm tracking-wide shadow-sm gap-2"
                disabled={isSubmitting}
              >
                <HugeiconsIcon icon={Tick02Icon} className="h-4.5 w-4.5" />
                {isSubmitting ? "Guardando..." : isEditMode ? "Guardar Cambios" : "Crear Usuario"}
              </Button>

              {onCancel && (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full h-11 rounded-xl border-border text-sm font-semibold"
                  onClick={onCancel}
                  disabled={isSubmitting}
                >
                  Cancelar
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </form>
  )
}
