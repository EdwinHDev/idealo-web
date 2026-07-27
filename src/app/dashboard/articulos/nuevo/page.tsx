"use client"

import React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  PackageIcon,
  ArrowLeft01Icon,
} from "@hugeicons/core-free-icons"

import { PermissionGuard } from "@/components/permission-guard"
import { ArticleForm } from "@/components/ArticleForm"

export default function NuevoArticuloPage() {
  const router = useRouter()

  const handleSuccess = () => {
    router.push("/dashboard/articulos")
  }

  const handleCancel = () => {
    router.push("/dashboard/articulos")
  }

  return (
    <PermissionGuard permission="articles:create">
      <div className="flex-1 space-y-6 pb-12 animate-in fade-in duration-300">
        {/* Back button & Title */}
        <div>
          <Link
            href="/dashboard/articulos"
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground font-bold transition-colors mb-2"
          >
            <HugeiconsIcon icon={ArrowLeft01Icon} className="h-4 w-4" />
            Volver a Catálogo
          </Link>
          <h1 className="text-3xl font-extrabold tracking-tight text-foreground flex items-center gap-2">
            <HugeiconsIcon icon={PackageIcon} className="h-8 w-8 text-primary" />
            Crear Nuevo Artículo
          </h1>
          <p className="text-muted-foreground mt-1">
            Define el SKU, nombre, categoría y la receta/insumos de fabricación si es un producto.
          </p>
        </div>

        <ArticleForm
          onSuccess={handleSuccess}
          onCancel={handleCancel}
        />
      </div>
    </PermissionGuard>
  )
}
