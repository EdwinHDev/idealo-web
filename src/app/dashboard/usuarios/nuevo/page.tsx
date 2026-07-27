"use client"

import React from "react"
import { useRouter } from "next/navigation"
import { UserForm } from "@/components/UserForm"
import { PermissionGuard } from "@/components/permission-guard"
import { HugeiconsIcon } from "@hugeicons/react"
import { UserIcon } from "@hugeicons/core-free-icons"

export default function NuevoUsuarioPage() {
  const router = useRouter()

  const handleSuccess = () => {
    router.push("/dashboard/usuarios")
  }

  const handleCancel = () => {
    router.push("/dashboard/usuarios")
  }

  return (
    <PermissionGuard permission="users:create">
      <div className="flex-1 space-y-6 pb-12">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <HugeiconsIcon icon={UserIcon} className="h-8 w-8 text-primary" />
            Nuevo Colaborador
          </h1>
          <p className="text-muted-foreground mt-1">
            Registra un nuevo usuario en la organización y asígnale un rol de acceso.
          </p>
        </div>

        <UserForm onSuccess={handleSuccess} onCancel={handleCancel} />
      </div>
    </PermissionGuard>
  )
}
