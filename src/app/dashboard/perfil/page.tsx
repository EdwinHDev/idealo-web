"use client"

import React, { useState, useEffect } from "react"
import { useAuthStore } from "@/features/auth/store/useAuthStore"
import { HugeiconsIcon } from "@hugeicons/react"
import { api, getAvatarUrl } from "@/lib/api"
import {
  UserIcon,
  Shield01Icon,
  Calendar01Icon,
  Edit02Icon,
  CheckmarkCircle02Icon,
  LockedIcon,
  Tick02Icon,
  Cancel01Icon,
} from "@hugeicons/core-free-icons"
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { ImageUploadOptimizer } from "@/components/ImageUploadOptimizer"

export default function PerfilPage() {
  const user = useAuthStore((state) => state.user)
  const setUser = useAuthStore((state) => state.setUser)
  const [isHydrated, setIsHydrated] = useState(false)

  // Edit form states
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [formFirstName, setFormFirstName] = useState("")
  const [formLastName, setFormLastName] = useState("")
  const [formDocType, setFormDocType] = useState<"V" | "E">("V")
  const [formCedula, setFormCedula] = useState("")
  const [formPhone, setFormPhone] = useState("")
  const [formAddress, setFormAddress] = useState("")
  const [formAvatar, setFormAvatar] = useState("")
  const [selectedAvatarBlob, setSelectedAvatarBlob] = useState<Blob | null>(null)
  const [selectedAvatarPreview, setSelectedAvatarPreview] = useState<string | null>(null)
  const [isAvatarCleared, setIsAvatarCleared] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [apiError, setApiError] = useState<string | null>(null)
  const [showSuccessToast, setShowSuccessToast] = useState(false)

  useEffect(() => {
    setIsHydrated(true)
    
    // Fetch latest user details from backend
    const getFreshProfile = async () => {
      try {
        const res = await api.get("/auth/profile")
        setUser(res.data)
      } catch (error) {
        console.log("Error al obtener los datos de perfil desde el servidor:", error)
      }
    }
    
    getFreshProfile()
  }, [setUser])

  if (!isHydrated) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <svg className="animate-spin h-8 w-8 text-primary" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          <span className="text-xs text-muted-foreground font-medium animate-pulse">Cargando perfil...</span>
        </div>
      </div>
    )
  }

  // Real user details mapped
  const profileData = {
    firstName: user?.firstName || "",
    lastName: user?.lastName || "",
    cedula: user ? `${user.identityType}-${user.identity}` : "—",
    role: user?.role || "USER",
    phone: user?.phone ? `${user.phone}` : "",
    address: user?.address || "",
    joinedDate: user?.createdAt
      ? new Date(user.createdAt).toLocaleDateString("es-ES", {
          day: "2-digit",
          month: "long",
          year: "numeric",
        })
      : "—",
  }

  // Handle opening edit sheet and initializing fields
  const handleOpenEdit = () => {
    setFormFirstName(user?.firstName || "")
    setFormLastName(user?.lastName || "")
    setFormDocType(user?.identityType || "V")
    setFormCedula(user?.identity ? String(user.identity) : "")
    setFormPhone(user?.phone ? String(user.phone) : "")
    setFormAddress(user?.address || "")
    setFormAvatar(user?.avatar || "")
    setSelectedAvatarBlob(null)
    setSelectedAvatarPreview(null)
    setIsAvatarCleared(false)
    setApiError(null)
    setIsEditOpen(true)
  }

  // Check if form values differ from original values in user store, or if a new avatar was chosen
  const hasChanges =
    formFirstName.trim() !== (user?.firstName || "") ||
    formLastName.trim() !== (user?.lastName || "") ||
    formDocType !== (user?.identityType || "V") ||
    formCedula.trim() !== (user?.identity ? String(user.identity) : "") ||
    formPhone.trim() !== (user?.phone ? String(user.phone) : "") ||
    formAddress.trim() !== (user?.address || "") ||
    selectedAvatarBlob !== null ||
    isAvatarCleared;

  // Handle saving changes
  const handleSaveChanges = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user?.id) return
    if (!formFirstName.trim() || !formLastName.trim() || !formCedula.trim()) return

    setIsLoading(true)
    setApiError(null)

    let uploadedAvatarId: string | null = null
    let avatarUrl = formAvatar.trim() || null

    if (isAvatarCleared) {
      avatarUrl = null
    }

    try {
      // 1. If user selected a new avatar, upload it first
      if (selectedAvatarBlob) {
        const formData = new FormData()
        formData.append("file", selectedAvatarBlob, "avatar.jpg")

        const uploadRes = await api.post("/upload/single", formData, {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        })

        avatarUrl = "/" + uploadRes.data.path
        uploadedAvatarId = uploadRes.data.id
      }

      // 2. Build profile update payload
      const payload = {
        firstName: formFirstName.trim(),
        lastName: formLastName.trim(),
        identityType: formDocType,
        identity: parseInt(formCedula.replace(/\D/g, ""), 10),
        phone: formPhone ? parseInt(formPhone.replace(/\D/g, ""), 10) : null,
        address: formAddress.trim() || null,
        avatar: avatarUrl,
      }

      // 3. Update user profile on backend
      await api.patch(`/users/${user.id}`, payload)
      
      // 4. Fetch fresh profile details and sync client store
      const profileResponse = await api.get("/auth/profile")
      setUser(profileResponse.data)
      
      setIsEditOpen(false)
      setSelectedAvatarBlob(null)
      setSelectedAvatarPreview(null)
      setIsAvatarCleared(false)
      
      // Trigger success alert toast
      setShowSuccessToast(true)
      setTimeout(() => {
        setShowSuccessToast(false)
      }, 4000)
    } catch (err: any) {
      console.log("Error al guardar cambios de perfil:", err)
      
      // ROLLBACK: If we uploaded a new image, delete it from the server to prevent garbage
      if (uploadedAvatarId) {
        try {
          await api.delete(`/upload/${uploadedAvatarId}`)
          console.log(`Rollback exitoso: se eliminó el avatar huérfano con ID ${uploadedAvatarId}`)
        } catch (cleanupErr) {
          console.log("Error al realizar rollback del avatar huérfano:", cleanupErr)
        }
      }

      const errMsg = Array.isArray(err.response?.data?.message)
        ? err.response.data.message[0]
        : err.response?.data?.message || "Error al intentar guardar los cambios en el servidor."
      setApiError(errMsg)
    } finally {
      setIsLoading(false)
    }
  }

  // Role permissions breakdown (ADMIN has all, USER has restricted)
  const isAdmin = profileData.role === "ADMIN"

  const permissions = [
    { name: "Ver catálogo de artículos", desc: "Listado y detalles de artículos", active: true },
    { name: "Crear y modificar pedidos", desc: "Gestión de pedidos empresariales", active: true },
    { name: "Consultar inventario", desc: "Visualización de niveles de stock", active: true },
    { name: "Crear nuevos usuarios", desc: "Registro de cuentas de empleados", active: isAdmin },
    { name: "Editar roles y permisos", desc: "Modificación de privilegios del sistema", active: isAdmin },
    { name: "Eliminar registros de inventario", desc: "Remoción física de materia prima y stock", active: isAdmin },
    { name: "Visualizar métricas generales", desc: "Estadísticas del panel de administración", active: true },
  ]

  // Calculate user initials
  const initials = `${profileData.firstName.trim()[0] || ""}${profileData.lastName.trim()[0] || ""}`.toUpperCase() || "U"

  return (
    <div className="flex-1 space-y-6 pb-12">
      {/* Dynamic Toast Alert */}
      {showSuccessToast && (
        <div className="fixed top-4 right-4 z-50 p-4 rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-800 dark:text-emerald-400 backdrop-blur-md shadow-lg flex items-center gap-3 animate-in fade-in slide-in-from-top-4 duration-300">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500 text-white shadow-sm">
            <HugeiconsIcon icon={CheckmarkCircle02Icon} className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold">Perfil Actualizado</p>
            <p className="text-xs text-emerald-700/80 dark:text-emerald-400/80">Los cambios se guardaron y sincronizaron con el servidor exitosamente.</p>
          </div>
        </div>
      )}

      {/* Header title */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <HugeiconsIcon icon={UserIcon} className="h-8 w-8 text-primary" />
            Mi Perfil
          </h1>
          <p className="text-muted-foreground mt-1">
            Visualiza los datos de tu cuenta, tu rol en el sistema y tus permisos activos.
          </p>
        </div>
        <Button onClick={handleOpenEdit} className="gap-2 rounded-xl h-10 px-4">
          <HugeiconsIcon icon={Edit02Icon} className="h-5 w-5" />
          Editar Perfil
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* Left Card - Summary Card */}
        <div className="space-y-6">
          <Card className="border border-border bg-card shadow-sm overflow-hidden">
            {/* Ambient decorative gradient header */}
            <div className="h-24 bg-gradient-to-r from-primary/10 via-primary/5 to-transparent relative" />
            
            <CardContent className="pt-0 relative flex flex-col items-center text-center px-6 pb-6">
              {/* Profile Avatar overlay */}
              <div className="relative -mt-12 mb-4">
                {user?.avatar && user.avatar.trim() ? (
                  <img
                    src={getAvatarUrl(user.avatar.trim())}
                    alt={`${profileData.firstName} ${profileData.lastName}`}
                    className="h-24 w-24 rounded-2xl object-cover shadow-lg border-4 border-card select-none"
                  />
                ) : (
                  <div className="h-24 w-24 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center font-bold text-2xl shadow-lg border-4 border-card select-none">
                    {initials}
                  </div>
                )}
              </div>

              <h2 className="text-xl font-bold text-foreground leading-tight">
                {profileData.firstName} {profileData.lastName}
              </h2>
              <span className="text-xs font-medium text-muted-foreground mt-1">
                Cédula: {profileData.cedula}
              </span>

              <div className="mt-4 flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-purple-500/10 px-3 py-1 text-xs font-semibold text-purple-700 dark:text-purple-400 border border-purple-500/20">
                  <HugeiconsIcon icon={Shield01Icon} className="h-3.5 w-3.5" />
                  {profileData.role === "ADMIN" ? "Administrador" : "Usuario Estándar"}
                </span>
              </div>

              <div className="w-full border-t border-border/80 my-5" />

              {/* Quick details */}
              <div className="w-full space-y-3 text-left">
                <div className="flex items-center gap-3 text-sm">
                  <HugeiconsIcon icon={Calendar01Icon} className="h-4.5 w-4.5 text-muted-foreground shrink-0" />
                  <div>
                    <p className="text-[10px] uppercase font-semibold text-muted-foreground/80 leading-none">Miembro desde</p>
                    <p className="text-foreground font-medium mt-0.5">{profileData.joinedDate}</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Cards - Profile Details & Tabs */}
        <div className="md:col-span-2 space-y-6">
          {/* Card - Profile Details */}
          <Card className="border border-border bg-card shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg font-bold">Información de la Cuenta</CardTitle>
              <CardDescription>Detalles registrados sobre tu perfil administrativo.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <span className="text-xs font-semibold text-muted-foreground/80 uppercase tracking-wider">Nombre</span>
                  <p className="text-sm font-medium text-foreground py-2 px-3 bg-muted/30 rounded-xl border border-border/40">
                    {profileData.firstName}
                  </p>
                </div>
                <div className="space-y-1">
                  <span className="text-xs font-semibold text-muted-foreground/80 uppercase tracking-wider">Apellido</span>
                  <p className="text-sm font-medium text-foreground py-2 px-3 bg-muted/30 rounded-xl border border-border/40">
                    {profileData.lastName}
                  </p>
                </div>
                <div className="space-y-1">
                  <span className="text-xs font-semibold text-muted-foreground/80 uppercase tracking-wider">Cédula de Identidad</span>
                  <p className="text-sm font-medium text-foreground py-2 px-3 bg-muted/30 rounded-xl border border-border/40">
                    {profileData.cedula}
                  </p>
                </div>
                <div className="space-y-1">
                  <span className="text-xs font-semibold text-muted-foreground/80 uppercase tracking-wider">Teléfono de Contacto</span>
                  <p className="text-sm font-medium text-foreground py-2 px-3 bg-muted/30 rounded-xl border border-border/40">
                    {profileData.phone ? `+58 ${profileData.phone.replace(/(\d{3})(\d{7})/, "$1-$2")}` : "—"}
                  </p>
                </div>
                <div className="space-y-1">
                  <span className="text-xs font-semibold text-muted-foreground/80 uppercase tracking-wider">Rol del Sistema</span>
                  <p className="text-sm font-medium text-foreground py-2 px-3 bg-muted/30 rounded-xl border border-border/40">
                    {profileData.role === "ADMIN" ? "Administrador (Completo)" : "Usuario Estándar"}
                  </p>
                </div>
                <div className="space-y-1">
                  <span className="text-xs font-semibold text-muted-foreground/80 uppercase tracking-wider">Miembro desde</span>
                  <p className="text-sm font-medium text-foreground py-2 px-3 bg-muted/30 rounded-xl border border-border/40">
                    {profileData.joinedDate}
                  </p>
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <span className="text-xs font-semibold text-muted-foreground/80 uppercase tracking-wider">Dirección Habitación</span>
                  <p className="text-sm font-medium text-foreground py-2.5 px-3 bg-muted/30 rounded-xl border border-border/40">
                    {profileData.address || "—"}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Card - Role Permissions */}
          <Card className="border border-border bg-card shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg font-bold flex items-center gap-2">
                <HugeiconsIcon icon={LockedIcon} className="h-5 w-5 text-primary" />
                Permisos del Rol Activo
              </CardTitle>
              <CardDescription>
                Acciones del sistema habilitadas o restringidas según tu rol de **{profileData.role}**.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3.5">
                {permissions.map((perm, idx) => (
                  <div
                    key={idx}
                    className="flex items-start justify-between p-3 rounded-xl border border-border/40 bg-muted/10 hover:bg-muted/20 transition-colors"
                  >
                    <div className="space-y-0.5">
                      <p className="text-sm font-semibold text-foreground">{perm.name}</p>
                      <p className="text-xs text-muted-foreground">{perm.desc}</p>
                    </div>
                    <div>
                      {perm.active ? (
                        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 shadow-xs">
                          <HugeiconsIcon icon={Tick02Icon} className="h-4 w-4" strokeWidth={2.5} />
                        </span>
                      ) : (
                        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-red-500/10 text-rose-500 border border-red-500/20 shadow-xs">
                          <HugeiconsIcon icon={Cancel01Icon} className="h-4 w-4" strokeWidth={2.5} />
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Edit Profile Sheet */}
      <Sheet open={isEditOpen} onOpenChange={setIsEditOpen}>
        <SheetContent side="right" className="w-full sm:max-w-md border-l border-border bg-popover text-popover-foreground">
          <SheetHeader className="pb-4 border-b border-border/60">
            <SheetTitle className="text-lg font-bold flex items-center gap-2">
              <HugeiconsIcon icon={Edit02Icon} className="text-primary h-5 w-5" />
              Editar Perfil
            </SheetTitle>
            <SheetDescription>
              Modifica tus datos de perfil. Los cambios se sincronizarán directamente con el servidor.
            </SheetDescription>
          </SheetHeader>

          <form onSubmit={handleSaveChanges} className="space-y-4 py-6 px-6 -mx-6 overflow-y-auto max-h-[calc(100vh-180px)]">
            {apiError && (
              <div className="px-6 mb-2">
                <div className="p-3 text-xs bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 rounded-lg flex items-center gap-2 animate-in fade-in slide-in-from-top-1">
                  <svg className="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                  <span>{apiError}</span>
                </div>
              </div>
            )}

            <div className="space-y-2 px-6">
              <label htmlFor="formFirstName" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Nombre *
              </label>
              <Input
                id="formFirstName"
                placeholder="Nombre"
                className="h-10 rounded-xl border-border bg-background"
                value={formFirstName}
                onChange={(e) => setFormFirstName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2 px-6">
              <label htmlFor="formLastName" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Apellido *
              </label>
              <Input
                id="formLastName"
                placeholder="Apellido"
                className="h-10 rounded-xl border-border bg-background"
                value={formLastName}
                onChange={(e) => setFormLastName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2 px-6">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Cédula de Identidad *
              </label>
              <div className="flex gap-2 items-center">
                <select
                  value={formDocType}
                  onChange={(e) => setFormDocType(e.target.value as "V" | "E")}
                  className="h-10 w-16 rounded-xl border border-border bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-primary/40 text-foreground cursor-pointer"
                >
                  <option value="V">V</option>
                  <option value="E">E</option>
                </select>
                <div className="flex-1">
                  <Input
                    placeholder="Número de cédula"
                    className="h-10 rounded-xl border-border bg-background"
                    value={formCedula}
                    onChange={(e) => setFormCedula(e.target.value.replace(/\D/g, ""))}
                    required
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2 px-6">
              <label htmlFor="formPhone" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Teléfono de Contacto
              </label>
              <Input
                id="formPhone"
                placeholder="Ej. 4121234567"
                className="h-10 rounded-xl border-border bg-background"
                value={formPhone}
                onChange={(e) => setFormPhone(e.target.value.replace(/\D/g, ""))}
              />
            </div>

            <div className="space-y-2 px-6">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                Foto de Perfil (Opcional)
              </label>
              <ImageUploadOptimizer
                width={1024}
                height={1024}
                quality={0.85}
                value={isAvatarCleared ? null : formAvatar}
                onChange={(blob, preview, cleared) => {
                  setSelectedAvatarBlob(blob)
                  setSelectedAvatarPreview(preview)
                  setIsAvatarCleared(cleared)
                }}
                className="max-w-[160px] mx-auto"
              />
            </div>

            <div className="space-y-2 px-6">
              <label htmlFor="formAddress" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Dirección
              </label>
              <textarea
                id="formAddress"
                placeholder="Dirección de habitación"
                rows={3}
                className="flex w-full rounded-xl border border-border bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                value={formAddress}
                onChange={(e) => setFormAddress(e.target.value)}
              />
            </div>

            <div className="pt-6 px-6 border-t border-border/60 flex items-center justify-end gap-3 mt-6">
              <Button
                type="button"
                variant="outline"
                className="rounded-xl border-border hover:bg-muted"
                onClick={() => setIsEditOpen(false)}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                className="rounded-xl px-5"
                disabled={isLoading || !hasChanges}
              >
                {isLoading ? (
                  <span className="flex items-center gap-2">
                    <svg className="animate-spin h-4 w-4 text-primary-foreground" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    Guardando...
                  </span>
                ) : (
                  "Guardar Cambios"
                )}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  )
}
