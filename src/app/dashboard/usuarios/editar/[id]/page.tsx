"use client"

import React, { useState, useEffect } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  UserIcon,
  AlertCircleIcon,
  ArrowLeft01Icon,
} from "@hugeicons/core-free-icons"

import { api } from "@/lib/api"
import { PermissionGuard } from "@/components/permission-guard"
import { UserForm, User } from "@/components/UserForm"

export default function EditarUsuarioPage() {
  const params = useParams()
  const router = useRouter()
  const userId = params?.id as string

  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState("")

  useEffect(() => {
    if (!userId) return

    const fetchUser = async () => {
      setIsLoading(true)
      try {
        const res = await api.get(`/users/${userId}`)
        const u = res.data
        const mappedUser: User = {
          id: u.id,
          cedula: String(u.identity),
          identityType: u.identityType === "E" ? "E" : "V",
          nombres: u.firstName,
          apellidos: u.lastName,
          telefono: u.phone ? String(u.phone) : "",
          direccion: u.address || "",
          roleId: u.roleId || "",
          role: u.role || "USER",
          status: u.isActive ? "active" : "inactive",
          avatar: u.avatar || undefined,
          createdAt: new Date(u.createdAt).toLocaleDateString("es-ES", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          }).replace(".", ""),
        }
        setUser(mappedUser)
      } catch (err: any) {
        console.log("Error al obtener el colaborador:", err)
        setErrorMsg("No se pudo cargar la información del colaborador desde el servidor.")
      } finally {
        setIsLoading(false)
      }
    }

    fetchUser()
  }, [userId])

  const handleSuccess = () => {
    router.push("/dashboard/usuarios")
  }

  const handleCancel = () => {
    router.push("/dashboard/usuarios")
  }

  return (
    <PermissionGuard permission="users:write">
      <div className="flex-1 space-y-6 pb-12 animate-in fade-in duration-300">
        {/* Back button & Title */}
        <div>
          <Link
            href="/dashboard/usuarios"
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground font-bold transition-colors mb-2"
          >
            <HugeiconsIcon icon={ArrowLeft01Icon} className="h-4 w-4" />
            Volver a Usuarios
          </Link>
          <h1 className="text-3xl font-extrabold tracking-tight text-foreground flex items-center gap-2">
            <HugeiconsIcon icon={UserIcon} className="h-8 w-8 text-primary" />
            Editar Colaborador
          </h1>
          <p className="text-muted-foreground mt-1">
            Modifica la información personal, fotografía, rol de acceso y estado del colaborador.
          </p>
        </div>

        {errorMsg && (
          <div className="p-4 bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-400 rounded-xl text-sm flex items-start gap-2.5 max-w-4xl">
            <HugeiconsIcon icon={AlertCircleIcon} className="h-5 w-5 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {isLoading ? (
          <div className="py-12 text-center text-muted-foreground">Cargando datos del colaborador...</div>
        ) : user ? (
          <UserForm
            initialData={user}
            onSuccess={handleSuccess}
            onCancel={handleCancel}
          />
        ) : (
          <div className="py-12 text-center text-muted-foreground">
            No se encontró el colaborador solicitado.
          </div>
        )}
      </div>
    </PermissionGuard>
  )
}
