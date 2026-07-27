"use client"

import React, { useState, useMemo, useEffect } from "react"
import { toast } from "sonner"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Folder01Icon,
  Search01Icon,
  Add01Icon,
  InformationCircleIcon,
  Edit02Icon,
  Delete02Icon,
  MoreHorizontalIcon,
  Tick02Icon,
  Cancel01Icon,
  ImageAdd01Icon,
  CheckmarkCircle02Icon,
  AlertCircleIcon,
  Tag01Icon,
  ArrowUp01Icon,
} from "@hugeicons/core-free-icons"

import { api, getAvatarUrl } from "@/lib/api"
import { ImageUploadOptimizer } from "@/components/ImageUploadOptimizer"

import { Button } from "@/components/ui/button"
import { PaginationControl } from "@/components/ui/pagination-control"
import { PermissionGuard } from "@/components/permission-guard"
import { Input } from "@/components/ui/input"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"

// Interface for Category
interface Category {
  id: string
  name: string
  description: string
  image: string
  status: "active" | "inactive"
  itemCount: number
  createdAt: string
}



export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [apiError, setApiError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showSuccessToast, setShowSuccessToast] = useState(false)
  const [successToastMsg, setSuccessToastMsg] = useState("")

  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all")

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 5

  // Sheet states
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [isDetailOpen, setIsDetailOpen] = useState(false)
  const [formMode, setFormMode] = useState<"create" | "edit">("create")
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null)

  // Form states
  const [formName, setFormName] = useState("")
  const [formDescription, setFormDescription] = useState("")
  const [formStatus, setFormStatus] = useState<"active" | "inactive">("active")
  const [formImageUrl, setFormImageUrl] = useState("")
  const [selectedImageBlob, setSelectedImageBlob] = useState<Blob | null>(null)
  const [isImageCleared, setIsImageCleared] = useState(false)

  // Delete modal state
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [categoryToDelete, setCategoryToDelete] = useState<Category | null>(null)

  // Fetch categories from backend
  const fetchCategories = async () => {
    try {
      const res = await api.get("/categories")
      setCategories(res.data)
    } catch (err: any) {
      console.log("Error al obtener las categorías:", err)
      setApiError("No se pudieron cargar las categorías desde el servidor.")
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchCategories()
  }, [])

  // Helper date formatter
  const formatDate = (dateStr: string) => {
    if (!dateStr) return "—"
    try {
      return new Date(dateStr).toLocaleDateString("es-ES", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }).replace(".", "")
    } catch (e) {
      return dateStr
    }
  }

  // Metrics (KPIs)
  const metrics = useMemo(() => {
    const total = categories.length
    const active = categories.filter((c) => c.status === "active").length
    const inactive = total - active
    const totalItems = categories.reduce((sum, c) => sum + (c.status === "active" ? (c.itemCount || 0) : 0), 0)
    return { total, active, inactive, totalItems }
  }, [categories])

  // Filtered & Searched Categories
  const filteredCategories = useMemo(() => {
    return categories.filter((category) => {
      const nameMatch = (category.name || "").toLowerCase().includes(searchTerm.toLowerCase())
      const descMatch = (category.description || "").toLowerCase().includes(searchTerm.toLowerCase())
      const matchesSearch = nameMatch || descMatch

      const matchesStatus =
        statusFilter === "all" || category.status === statusFilter

      return matchesSearch && matchesStatus
    })
  }, [categories, searchTerm, statusFilter])

  // Paged Categories
  const pagedCategories = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage
    return filteredCategories.slice(startIndex, startIndex + itemsPerPage)
  }, [filteredCategories, currentPage])

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, statusFilter])

  const totalPages = Math.ceil(filteredCategories.length / itemsPerPage)

  // Form actions
  const openCreateSheet = () => {
    setFormMode("create")
    setFormName("")
    setFormDescription("")
    setFormStatus("active")
    setFormImageUrl("")
    setSelectedImageBlob(null)
    setIsImageCleared(false)
    setSelectedCategory(null)
    setApiError(null)
    setIsFormOpen(true)
  }

  const openEditSheet = (category: Category) => {
    setFormMode("edit")
    setSelectedCategory(category)
    setFormName(category.name)
    setFormDescription(category.description || "")
    setFormStatus(category.status)
    setFormImageUrl(category.image || "")
    setSelectedImageBlob(null)
    setIsImageCleared(false)
    setApiError(null)
    setIsFormOpen(true)
  }

  const openDetailSheet = (category: Category) => {
    setSelectedCategory(category)
    setIsDetailOpen(true)
  }

  // Handle category submit
  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formName.trim()) return

    setIsSubmitting(true)
    setApiError(null)

    let uploadedImageId: string | null = null
    let imageUrl = formImageUrl.trim() || null

    if (isImageCleared) {
      imageUrl = null
    }

    try {
      // 1. If user selected a new image, upload it first
      if (selectedImageBlob) {
        const formData = new FormData()
        formData.append("file", selectedImageBlob, "category.jpg")

        const uploadRes = await api.post("/upload/single", formData, {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        })

        imageUrl = "/" + uploadRes.data.path
        uploadedImageId = uploadRes.data.id
      }

      // 2. Build payload
      const payload = {
        name: formName.trim(),
        description: formDescription.trim() || null,
        status: formStatus,
        image: imageUrl,
      }

      if (formMode === "create") {
        await api.post("/categories", payload)
        setSuccessToastMsg("Categoría creada exitosamente.")
      } else if (formMode === "edit" && selectedCategory) {
        await api.patch(`/categories/${selectedCategory.id}`, payload)
        setSuccessToastMsg("Categoría actualizada exitosamente.")
      }

      // 3. Sync client data and close sheet
      await fetchCategories()
      setIsFormOpen(false)

      setShowSuccessToast(true)
      setTimeout(() => {
        setShowSuccessToast(false)
      }, 4000)
    } catch (err: any) {
      console.log("Error al guardar la categoría:", err)
      
      // Rollback if we uploaded a file but category save failed
      if (uploadedImageId) {
        try {
          await api.delete(`/upload/${uploadedImageId}`)
        } catch (cleanupErr) {
          console.log("Error al limpiar imagen huérfana:", cleanupErr)
        }
      }

      const errMsg = Array.isArray(err.response?.data?.message)
        ? err.response.data.message[0]
        : err.response?.data?.message || "Error al intentar guardar los cambios."
      setApiError(errMsg)
    } finally {
      setIsSubmitting(false)
    }
  }

  // Toggle status quick action
  const handleToggleStatus = async (category: Category) => {
    try {
      const newStatus = category.status === "active" ? "inactive" : "active"
      await api.patch(`/categories/${category.id}`, { status: newStatus })
      await fetchCategories()
      setSuccessToastMsg(`Categoría ${newStatus === "active" ? "activada" : "desactivada"} correctamente.`)
      setShowSuccessToast(true)
      setTimeout(() => {
        setShowSuccessToast(false)
      }, 4000)
    } catch (err: any) {
      console.log("Error al cambiar estado de la categoría:", err)
      toast.error(err.response?.data?.message || "No se pudo cambiar el estado de la categoría.")
    }
  }

  // Delete actions
  const openDeleteModal = (category: Category) => {
    setCategoryToDelete(category)
    setIsDeleteOpen(true)
  }

  const confirmDeleteCategory = async () => {
    if (categoryToDelete) {
      try {
        await api.delete(`/categories/${categoryToDelete.id}`)
        await fetchCategories()
        setIsDeleteOpen(false)
        setCategoryToDelete(null)
        toast.success("Categoría eliminada permanentemente.")
      } catch (err: any) {
        console.log("Error al eliminar la categoría:", err)
        toast.error(err.response?.data?.message || "No se pudo eliminar la categoría del sistema.")
      }
    }
  }

  return (
    <PermissionGuard permission="categories:read">
    <div className="flex-1 space-y-6 pb-12">
      {apiError && !isFormOpen && (
        <div className="p-4 rounded-xl bg-destructive/10 text-destructive text-sm flex items-center gap-2">
          <HugeiconsIcon icon={AlertCircleIcon} className="h-5 w-5 shrink-0" />
          <span>{apiError}</span>
        </div>
      )}

      {/* Header Info */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <HugeiconsIcon icon={Folder01Icon} className="h-8 w-8 text-primary" />
            Gestión de Categorías
          </h1>
          <p className="text-muted-foreground mt-1">
            Organiza, crea, edita y gestiona las clasificaciones de artículos de tu catálogo.
          </p>
        </div>
        <PermissionGuard permission="categories:create" fallback={null}>
          <Button onClick={openCreateSheet} className="gap-2 rounded-xl h-10 px-4">
            <HugeiconsIcon icon={Add01Icon} className="h-5 w-5" />
            Crear Categoría
          </Button>
        </PermissionGuard>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border border-border bg-card shadow-sm hover:shadow transition-all duration-300">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Categorías</CardTitle>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/5 text-primary">
              <HugeiconsIcon icon={Folder01Icon} className="h-5 w-5" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-foreground">{metrics.total}</div>
            <p className="text-xs text-muted-foreground mt-1">Creadas en el sistema</p>
          </CardContent>
        </Card>

        <Card className="border border-border bg-card shadow-sm hover:shadow transition-all duration-300">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">Categorías Activas</CardTitle>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/5 text-emerald-600">
              <HugeiconsIcon icon={CheckmarkCircle02Icon} className="h-5 w-5" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-emerald-600">{metrics.active}</div>
            <p className="text-xs text-muted-foreground mt-1">Disponibles para catálogo</p>
          </CardContent>
        </Card>

        <Card className="border border-border bg-card shadow-sm hover:shadow transition-all duration-300">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">Categorías Inactivas</CardTitle>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-muted text-muted-foreground">
              <HugeiconsIcon icon={AlertCircleIcon} className="h-5 w-5" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-muted-foreground">{metrics.inactive}</div>
            <p className="text-xs text-muted-foreground mt-1">Ocultas temporalmente</p>
          </CardContent>
        </Card>

        <Card className="border border-border bg-card shadow-sm hover:shadow transition-all duration-300">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">Artículos Activos</CardTitle>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/5 text-primary">
              <HugeiconsIcon icon={Tag01Icon} className="h-5 w-5" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-foreground">{metrics.totalItems}</div>
            <div className="flex items-center gap-1 mt-1 text-xs text-emerald-600">
              <HugeiconsIcon icon={ArrowUp01Icon} className="h-3 w-3 inline" />
              <span>Vinculados a cat. activas</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Table & Filters Card */}
      <Card className="border border-border bg-card shadow-sm">
        <CardHeader className="pb-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="relative flex-1 max-w-sm">
              <HugeiconsIcon
                icon={Search01Icon}
                className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
              />
              <Input
                placeholder="Buscar categoría..."
                className="pl-9 h-10 rounded-xl bg-background border-border"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant={statusFilter === "all" ? "secondary" : "ghost"}
                size="sm"
                className="rounded-lg text-xs"
                onClick={() => setStatusFilter("all")}
              >
                Todas
              </Button>
              <Button
                variant={statusFilter === "active" ? "secondary" : "ghost"}
                size="sm"
                className="rounded-lg text-xs"
                onClick={() => setStatusFilter("active")}
              >
                Activas
              </Button>
              <Button
                variant={statusFilter === "inactive" ? "secondary" : "ghost"}
                size="sm"
                className="rounded-lg text-xs"
                onClick={() => setStatusFilter("inactive")}
              >
                Inactivas
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-border text-muted-foreground text-xs uppercase font-medium">
                  <th scope="col" className="pb-3 pl-4">Imagen</th>
                  <th scope="col" className="pb-3">Nombre</th>
                  <th scope="col" className="pb-3 hidden md:table-cell">Descripción</th>
                  <th scope="col" className="pb-3 text-center">Artículos</th>
                  <th scope="col" className="pb-3">Estado</th>
                  <th scope="col" className="pb-3 text-right pr-4">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-muted-foreground">
                      Cargando categorías...
                    </td>
                  </tr>
                ) : pagedCategories.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-muted-foreground">
                      No se encontraron categorías.
                    </td>
                  </tr>
                ) : (
                  pagedCategories.map((category) => (
                    <tr
                      key={category.id}
                      className="border-b border-border/60 hover:bg-muted/40 transition-colors group"
                    >
                      <td className="py-3 pl-4">
                        <div className="h-10 w-10 rounded-xl overflow-hidden border border-border/80 bg-muted flex items-center justify-center shrink-0 shadow-xs">
                          {category.image ? (
                            <img
                              src={getAvatarUrl(category.image)}
                              alt={category.name}
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                          ) : (
                            <HugeiconsIcon icon={Folder01Icon} className="h-5 w-5 text-muted-foreground" />
                          )}
                        </div>
                      </td>
                      <td className="py-3 font-semibold text-foreground">
                        <div>
                          {category.name}
                          <span className="md:hidden block text-xs font-normal text-muted-foreground mt-0.5 max-w-[180px] truncate">
                            {category.description}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 max-w-[280px] truncate text-muted-foreground hidden md:table-cell">
                        {category.description}
                      </td>
                      <td className="py-3 text-center font-medium">
                        {category.itemCount}
                      </td>
                      <td className="py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold select-none ${
                            category.status === "active"
                              ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              category.status === "active" ? "bg-emerald-500" : "bg-muted-foreground/60"
                            }`}
                          />
                          {category.status === "active" ? "Activa" : "Inactiva"}
                        </span>
                      </td>
                      <td className="py-3 text-right pr-4">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0 hover:bg-muted rounded-lg">
                              <HugeiconsIcon icon={MoreHorizontalIcon} className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-40 border border-border bg-popover rounded-xl shadow-md p-1">
                            <DropdownMenuItem
                              onClick={() => openDetailSheet(category)}
                              className="flex items-center gap-2 px-2.5 py-2 text-xs rounded-lg cursor-pointer hover:bg-muted"
                            >
                              <HugeiconsIcon icon={InformationCircleIcon} className="h-4 w-4 text-muted-foreground" />
                              Ver Detalle
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => openEditSheet(category)}
                              className="flex items-center gap-2 px-2.5 py-2 text-xs rounded-lg cursor-pointer hover:bg-muted"
                            >
                              <HugeiconsIcon icon={Edit02Icon} className="h-4 w-4 text-muted-foreground" />
                              Editar
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => handleToggleStatus(category)}
                              className="flex items-center gap-2 px-2.5 py-2 text-xs rounded-lg cursor-pointer hover:bg-muted"
                            >
                              <HugeiconsIcon
                                icon={category.status === "active" ? Cancel01Icon : Tick02Icon}
                                className="h-4 w-4 text-muted-foreground"
                              />
                              {category.status === "active" ? "Desactivar" : "Activar"}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => openDeleteModal(category)}
                              className="flex items-center gap-2 px-2.5 py-2 text-xs text-rose-600 rounded-lg cursor-pointer hover:bg-rose-500/10 focus:text-rose-600"
                            >
                              <HugeiconsIcon icon={Delete02Icon} className="h-4 w-4" />
                              Eliminar
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          {filteredCategories.length > itemsPerPage && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-6 pt-4 border-t border-border/60">
              <span className="text-xs text-muted-foreground">
                Mostrando{" "}
                <span className="font-medium text-foreground">
                  {Math.min(filteredCategories.length, (currentPage - 1) * itemsPerPage + 1)}
                </span>{" "}
                a{" "}
                <span className="font-medium text-foreground">
                  {Math.min(filteredCategories.length, currentPage * itemsPerPage)}
                </span>{" "}
                de <span className="font-medium text-foreground">{filteredCategories.length}</span>{" "}
                categorías
              </span>

              <PaginationControl
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={setCurrentPage}
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Sheet Form (Create / Edit) */}
      <Sheet open={isFormOpen} onOpenChange={setIsFormOpen}>
        <SheetContent side="right" className="w-full sm:max-w-md border-l border-border bg-popover text-popover-foreground">
          <SheetHeader className="pb-4 border-b border-border/60">
            <SheetTitle className="text-lg font-bold flex items-center gap-2">
              <HugeiconsIcon icon={formMode === "create" ? Add01Icon : Edit02Icon} className="text-primary h-5 w-5" />
              {formMode === "create" ? "Nueva Categoría" : "Editar Categoría"}
            </SheetTitle>
            <SheetDescription>
              {formMode === "create"
                ? "Completa la información para registrar una nueva clasificación."
                : "Edita los detalles de la categoría seleccionada."}
            </SheetDescription>
          </SheetHeader>

          <form onSubmit={handleSaveCategory} className="space-y-5 py-6 overflow-y-auto max-h-[calc(100vh-180px)] px-6 -mx-6">
            {apiError && (
              <div className="mx-6 p-3 rounded-xl bg-destructive/10 text-destructive text-xs flex items-center gap-2">
                <HugeiconsIcon icon={AlertCircleIcon} className="h-4 w-4 shrink-0" />
                <span>{apiError}</span>
              </div>
            )}

            <div className="space-y-2 px-6">
              <label htmlFor="catName" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Nombre de la Categoría *
              </label>
              <Input
                id="catName"
                placeholder="Ej. Electrodomésticos, Calzado, etc."
                className="h-10 rounded-xl border-border bg-background"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2 px-6">
              <label htmlFor="catDesc" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Descripción
              </label>
              <textarea
                id="catDesc"
                placeholder="Describe brevemente qué tipo de artículos pertenecen a esta categoría..."
                className="w-full min-h-[100px] p-3 text-sm rounded-xl border border-border bg-background focus:outline-none focus:ring-1 focus:ring-primary/40 focus:border-primary resize-y"
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
              />
            </div>

            <div className="space-y-3 px-6">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                Imagen de la Categoría
              </label>
              <ImageUploadOptimizer
                width={1024}
                height={1024}
                value={isImageCleared ? null : formImageUrl}
                onChange={(blob, preview, cleared) => {
                  setSelectedImageBlob(blob)
                  setFormImageUrl(preview || "")
                  setIsImageCleared(cleared)
                }}
              />
            </div>

            <div className="space-y-2 px-6">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                Estado Inicial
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
                  Activa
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
                  Inactiva
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-border/60 flex items-center justify-end gap-2 px-6">
              <Button
                type="button"
                variant="ghost"
                className="rounded-xl h-10 px-4"
                onClick={() => setIsFormOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" className="rounded-xl h-10 px-6">
                Guardar Cambios
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      {/* Sheet Detail View */}
      <Sheet open={isDetailOpen} onOpenChange={setIsDetailOpen}>
        <SheetContent side="right" className="w-full sm:max-w-md border-l border-border bg-popover text-popover-foreground">
          <SheetHeader className="pb-4 border-b border-border/60">
            <SheetTitle className="text-lg font-bold flex items-center gap-2">
              <HugeiconsIcon icon={InformationCircleIcon} className="text-primary h-5 w-5" />
              Detalle de Categoría
            </SheetTitle>
            <SheetDescription>
              Ficha informativa completa sobre la categoría y sus métricas asociadas.
            </SheetDescription>
          </SheetHeader>

          {selectedCategory && (
            <div className="py-6 space-y-6 px-6 -mx-6 overflow-y-auto max-h-[calc(100vh-140px)]">
              {/* Category Image Cover */}
              <div className="relative h-44 rounded-2xl overflow-hidden border border-border bg-muted shadow-sm mx-6">
                {selectedCategory.image ? (
                  <img
                    src={getAvatarUrl(selectedCategory.image)}
                    alt={selectedCategory.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="h-full w-full flex items-center justify-center text-muted-foreground">
                    <HugeiconsIcon icon={Folder01Icon} className="h-12 w-12" />
                  </div>
                )}
                {/* ID Badge overlay */}
                <div className="absolute top-3 left-3 bg-black/60 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded-md">
                  {selectedCategory.id}
                </div>
              </div>

              {/* Main Info */}
              <div className="space-y-4 px-6">
                <div>
                  <h3 className="text-xl font-bold text-foreground">{selectedCategory.name}</h3>
                  <div className="mt-2 flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold select-none ${
                        selectedCategory.status === "active"
                          ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          selectedCategory.status === "active" ? "bg-emerald-500" : "bg-muted-foreground/60"
                        }`}
                      />
                      {selectedCategory.status === "active" ? "Categoría Activa" : "Categoría Inactiva"}
                    </span>
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                    Descripción
                  </span>
                  <p className="text-sm text-foreground leading-relaxed bg-muted/30 p-3 rounded-xl border border-border/50">
                    {selectedCategory.description || "Sin descripción proporcionada para esta categoría."}
                  </p>
                </div>
              </div>

              {/* Statistics Grid */}
              <div className="grid grid-cols-2 gap-4 px-6">
                <div className="p-4 rounded-2xl border border-border bg-background text-center shadow-xs">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                    Artículos Vinculados
                  </span>
                  <span className="text-3xl font-black text-foreground block mt-1">
                    {selectedCategory.itemCount}
                  </span>
                  <span className="text-[10px] text-muted-foreground block mt-1">
                    registrados en catálogo
                  </span>
                </div>

                <div className="p-4 rounded-2xl border border-border bg-background text-center shadow-xs">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                    Fecha de Creación
                  </span>
                  <span className="text-lg font-bold text-foreground block mt-2">
                    {formatDate(selectedCategory.createdAt)}
                  </span>
                  <span className="text-[10px] text-muted-foreground block mt-2">
                    registro inicial
                  </span>
                </div>
              </div>

              {/* Footer Actions */}
              <div className="pt-6 border-t border-border/60 flex items-center justify-end gap-2 px-6">
                <Button
                  variant="outline"
                  className="rounded-xl h-10 px-4 border-border"
                  onClick={() => setIsDetailOpen(false)}
                >
                  Cerrar
                </Button>
                <Button
                  className="rounded-xl h-10 px-5 gap-2"
                  onClick={() => {
                    setIsDetailOpen(false)
                    openEditSheet(selectedCategory)
                  }}
                >
                  <HugeiconsIcon icon={Edit02Icon} className="h-4 w-4" />
                  Editar Categoría
                </Button>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Delete Confirmation Modal (Custom Overlay) */}
      {isDeleteOpen && categoryToDelete && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in-0 duration-150">
          <div className="bg-popover border border-border rounded-2xl shadow-xl w-full max-w-md p-6 space-y-6 text-popover-foreground scale-in animate-in duration-200">
            <div className="flex items-start gap-4">
              <div className="h-10 w-10 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0">
                <HugeiconsIcon icon={Delete02Icon} className="h-5 w-5" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-foreground">¿Eliminar categoría?</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Estás a punto de eliminar permanentemente la categoría{" "}
                  <span className="font-semibold text-foreground">"{categoryToDelete.name}"</span>. Esta acción no se puede deshacer y puede afectar a los artículos que pertenecen a ella.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                variant="ghost"
                className="rounded-xl h-10 px-4"
                onClick={() => {
                  setIsDeleteOpen(false)
                  setCategoryToDelete(null)
                }}
              >
                Cancelar
              </Button>
              <Button
                variant="destructive"
                className="rounded-xl h-10 px-5 bg-rose-600 hover:bg-rose-700 text-white border-0"
                onClick={confirmDeleteCategory}
              >
                Eliminar Permanentemente
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
    </PermissionGuard>
  )
}