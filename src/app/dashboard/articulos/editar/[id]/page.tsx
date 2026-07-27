"use client"

import React, { useState, useEffect } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  PackageIcon,
  AlertCircleIcon,
  ArrowLeft01Icon,
} from "@hugeicons/core-free-icons"

import { api } from "@/lib/api"
import { PermissionGuard } from "@/components/permission-guard"
import { ArticleForm, Article } from "@/components/ArticleForm"

export default function EditarArticuloPage() {
  const params = useParams()
  const router = useRouter()
  const articleId = params?.id as string

  const [article, setArticle] = useState<Article | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState("")

  // Fetch article data on mount
  useEffect(() => {
    if (!articleId) return

    const fetchArticle = async () => {
      setIsLoading(true)
      try {
        const res = await api.get(`/articles/${articleId}`)
        setArticle(res.data)
      } catch (err: any) {
        console.log("Error al obtener el artículo:", err)
        setErrorMsg("No se pudo cargar la información del artículo desde el servidor.")
      } finally {
        setIsLoading(false)
      }
    }

    fetchArticle()
  }, [articleId])

  const handleSuccess = () => {
    router.push("/dashboard/articulos")
  }

  const handleCancel = () => {
    router.push("/dashboard/articulos")
  }

  return (
    <PermissionGuard permission="articles:write">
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
            Editar Artículo
          </h1>
          <p className="text-muted-foreground mt-1">
            Modifica la información básica, imágenes y la receta/composición del artículo.
          </p>
        </div>

        {errorMsg && (
          <div className="p-4 bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-400 rounded-xl text-sm flex items-start gap-2.5 max-w-4xl">
            <HugeiconsIcon icon={AlertCircleIcon} className="h-5 w-5 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {isLoading ? (
          <div className="py-12 text-center text-muted-foreground">Cargando datos del artículo...</div>
        ) : article ? (
          <ArticleForm
            initialData={article}
            onSuccess={handleSuccess}
            onCancel={handleCancel}
          />
        ) : (
          <div className="py-12 text-center text-muted-foreground">
            No se encontró el artículo solicitado.
          </div>
        )}
      </div>
    </PermissionGuard>
  )
}
