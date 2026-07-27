"use client"

import React, { useState, useMemo, useEffect } from "react"
import { toast } from "sonner"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  PackageIcon,
  Add01Icon,
  Edit02Icon,
  Delete02Icon,
  MoreHorizontalIcon,
  Tick02Icon,
  Cancel01Icon,
  Search01Icon,
  AlertCircleIcon,
  Calendar01Icon,
  ArrowDown01Icon,
  ImageAdd01Icon,
} from "@hugeicons/core-free-icons"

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
import { TableColumnToggle } from "@/components/ui/table-column-toggle"
import { api, getAvatarUrl } from "@/lib/api"
import { ImageUploadOptimizer } from "@/components/ImageUploadOptimizer"

// Interfaces
interface ArticleRawMaterial {
  id?: string
  rawMaterialId: string
  quantity: number
  rawMaterial?: {
    id: string
    name: string
    unitOfMeasure: string
  }
}

interface ArticleComponent {
  id?: string
  componentId: string
  quantity: number
  component?: {
    id: string
    sku: string
    name: string
  }
}

interface Article {
  id: string
  sku: string
  name: string
  description?: string | null
  type: "PRODUCT" | "SERVICE" | "RAW_MATERIAL"
  status: "active" | "inactive"
  imageUrl?: string | null
  categoryId: string
  category?: {
    id: string
    name: string
  }
  rawMaterials?: ArticleRawMaterial[]
  components?: ArticleComponent[]
  createdBy?: {
    id: string
    firstName: string
    lastName: string
  }
  createdAt: string
  updatedAt: string
}

interface Category {
  id: string
  name: string
  status: "active" | "inactive"
}

interface RawMaterial {
  id: string
  sku: string
  name: string
  unitOfMeasure: string
}

const UNIT_SUFFIXES: Record<string, string> = {
  unidad: "und",
  centimetros: "cm",
  metros: "m",
  mililitros: "ml",
  litros: "l",
  gramos: "g",
  kilogramos: "kg",
}

export default function ArticulosPage() {
  const router = useRouter()
  const [articles, setArticles] = useState<Article[]>([])
  const [articlesMeta, setArticlesMeta] = useState<any>(null)
  const [categories, setCategories] = useState<Category[]>([])
  const [rawMaterials, setRawMaterials] = useState<RawMaterial[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [apiError, setApiError] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState("")

  // Filter and search states
  const [searchTerm, setSearchTerm] = useState("")
  const [categoryFilter, setCategoryFilter] = useState("all")
  const [typeFilter, setTypeFilter] = useState<"all" | "PRODUCT" | "SERVICE" | "RAW_MATERIAL">("all")
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all")

  // Columns visibility state
  const [columns, setColumns] = useState([
    { id: "imagen", label: "Imagen", visible: true },
    { id: "sku", label: "SKU / Código", visible: true },
    { id: "nombre", label: "Nombre Artículo", visible: true },
    { id: "categoria", label: "Categoría", visible: true },
    { id: "tipo", label: "Tipo", visible: true },
    { id: "composicion", label: "Composición", visible: true },
    { id: "estado", label: "Estado", visible: true },
  ])

  // Pagination
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 8

  // Sheet modals control
  const [isDetailOpen, setIsDetailOpen] = useState(false)
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null)

  // Delete modal control
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [articleToDelete, setArticleToDelete] = useState<Article | null>(null)

  // Fetch helper APIs
  const fetchCategories = async () => {
    try {
      const res = await api.get("/categories")
      setCategories(res.data.filter((c: Category) => c.status === "active"))
    } catch (err) {
      console.log("Error al obtener categorías:", err)
    }
  }

  const fetchRawMaterials = async () => {
    try {
      const res = await api.get("/raw-materials")
      setRawMaterials(res.data)
    } catch (err) {
      console.log("Error al obtener materias primas:", err)
    }
  }

  const fetchArticles = async (page: number, search: string, categoryId: string, type: string, status: string) => {
    setIsLoading(true)
    try {
      const params: any = {
        page,
        limit: itemsPerPage,
        search: search.trim() || undefined,
      }
      if (categoryId !== "all") params.categoryId = categoryId
      if (type !== "all") params.type = type
      if (status !== "all") params.status = status

      const res = await api.get("/articles", { params })
      if (res.data && res.data.meta) {
        setArticles(res.data.data || [])
        setArticlesMeta(res.data.meta)
      } else {
        setArticles(res.data || [])
        setArticlesMeta(null)
      }
      setApiError(null)
    } catch (err: any) {
      console.log("Error al obtener artículos:", err)
      setApiError("No se pudieron cargar los artículos desde el servidor.")
    } finally {
      setIsLoading(false)
    }
  }

  // Load catalogs on mount
  useEffect(() => {
    fetchCategories()
    fetchRawMaterials()
  }, [])

  // Debounced/Filtered articles fetch
  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      fetchArticles(currentPage, searchTerm, categoryFilter, typeFilter, statusFilter)
    }, 300)

    return () => clearTimeout(delayDebounceFn)
  }, [currentPage, searchTerm, categoryFilter, typeFilter, statusFilter])

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, categoryFilter, typeFilter, statusFilter])

  // Metrics calculations
  const metrics = useMemo(() => {
    const total = articlesMeta?.total ?? articles.length
    const products = articles.filter((a) => a.type === "PRODUCT").length
    const services = articles.filter((a) => a.type === "SERVICE").length
    const rawMaterials = articles.filter((a) => a.type === "RAW_MATERIAL").length
    return { total, products, services, rawMaterials }
  }, [articles, articlesMeta])

  const totalPages = articlesMeta?.totalPages ?? 1

  // Column helpers
  const handleToggleColumn = (id: string) => {
    setColumns(columns.map((col) => (col.id === id ? { ...col, visible: !col.visible } : col)))
  }

  const isColVisible = (id: string) => columns.find((col) => col.id === id)?.visible ?? true

  const openDetailSheet = (article: Article) => {
    setSelectedArticle(article)
    setIsDetailOpen(true)
  }

  // Toggle status
  const handleToggleStatus = async (article: Article) => {
    try {
      const newStatus = article.status === "active" ? "inactive" : "active"
      await api.patch(`/articles/${article.id}`, { status: newStatus })
      fetchArticles(currentPage, searchTerm, categoryFilter, typeFilter, statusFilter)
    } catch (err: any) {
      console.log("Error al cambiar estado:", err)
    }
  }

  // Delete modal actions
  const openDeleteModal = (article: Article) => {
    setArticleToDelete(article)
    setIsDeleteOpen(true)
  }

  const confirmDeleteArticle = async () => {
    if (articleToDelete) {
      try {
        await api.delete(`/articles/${articleToDelete.id}`)
        setIsDeleteOpen(false)
        setArticleToDelete(null)
        toast.success("Artículo eliminado exitosamente")
        fetchArticles(currentPage, searchTerm, categoryFilter, typeFilter, statusFilter)
      } catch (err: any) {
        console.log("Error al eliminar artículo:", err)
        toast.error(
          err.response?.data?.message ||
            "No se pudo eliminar el artículo. Es posible que esté siendo utilizado como componente."
        )
      }
    }
  }

  return (
    <PermissionGuard permission="articles:read">
      <div className="flex-1 space-y-6 pb-12">
        {/* Header Panel */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground flex items-center gap-2">
              <HugeiconsIcon icon={PackageIcon} className="h-8 w-8 text-primary" />
              Catálogo de Artículos
            </h1>
            <p className="text-muted-foreground mt-1">
              Administra el catálogo de productos y servicios terminados, sus componentes de fabricación y recetas.
            </p>
          </div>
          <PermissionGuard permission="articles:create" fallback={null}>
            <Link href="/dashboard/articulos/nuevo">
              <Button className="gap-2 rounded-xl h-10 px-4">
                <HugeiconsIcon icon={Add01Icon} className="h-5 w-5" />
                Crear Artículo
              </Button>
            </Link>
          </PermissionGuard>
        </div>

        {/* Metrics Row */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="border border-border bg-card shadow-sm hover:shadow transition-all duration-300">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium text-muted-foreground">Artículos Totales</CardTitle>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/5 text-primary">
                <HugeiconsIcon icon={PackageIcon} className="h-5 w-5" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tracking-tight text-foreground">
                {isLoading ? "..." : metrics.total}
              </div>
              <p className="text-xs text-muted-foreground mt-1">Productos y servicios registrados</p>
            </CardContent>
          </Card>

          <Card className="border border-border bg-card shadow-sm hover:shadow transition-all duration-300">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium text-muted-foreground">Productos Físicos</CardTitle>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/5 text-emerald-600">
                <HugeiconsIcon icon={PackageIcon} className="h-5 w-5" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tracking-tight text-emerald-600">
                {isLoading ? "..." : metrics.products}
              </div>
              <p className="text-xs text-muted-foreground mt-1">Requieren componentes o insumos físicos</p>
            </CardContent>
          </Card>

          <Card className="border border-border bg-card shadow-sm hover:shadow transition-all duration-300">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium text-muted-foreground">Servicios</CardTitle>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/5 text-indigo-600">
                <HugeiconsIcon icon={PackageIcon} className="h-5 w-5" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tracking-tight text-indigo-600">
                {isLoading ? "..." : metrics.services}
              </div>
              <p className="text-xs text-muted-foreground mt-1">Intangibles sin consumo físico</p>
            </CardContent>
          </Card>

          <Card className="border border-border bg-card shadow-sm hover:shadow transition-all duration-300">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium text-muted-foreground">Materias Primas</CardTitle>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-500/5 text-teal-600">
                <HugeiconsIcon icon={PackageIcon} className="h-5 w-5" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tracking-tight text-teal-600">
                {isLoading ? "..." : metrics.rawMaterials}
              </div>
              <p className="text-xs text-muted-foreground mt-1">Empaques e insumos en catálogo</p>
            </CardContent>
          </Card>
        </div>

        {/* Main Container */}
        <Card className="border border-border bg-card shadow-sm">
          <CardHeader className="pb-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex flex-1 flex-col sm:flex-row gap-3 max-w-3xl">
                {/* Search */}
                <div className="relative flex-1">
                  <HugeiconsIcon
                    icon={Search01Icon}
                    className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
                  />
                  <Input
                    placeholder="Buscar por SKU, nombre, descripción..."
                    className="pl-9 h-10 rounded-xl bg-background border-border"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>

                {/* Category selector */}
                <div className="relative sm:w-44">
                  <select
                    className="appearance-none w-full h-10 rounded-xl border border-border bg-background pl-3 pr-10 text-sm focus:outline-none focus:ring-1 focus:ring-primary/40 text-muted-foreground cursor-pointer"
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                  >
                    <option value="all">Categorías</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <HugeiconsIcon
                    icon={ArrowDown01Icon}
                    className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none"
                  />
                </div>

                {/* Type selector */}
                <div className="relative sm:w-44">
                  <select
                    className="appearance-none w-full h-10 rounded-xl border border-border bg-background pl-3 pr-10 text-sm focus:outline-none focus:ring-1 focus:ring-primary/40 text-muted-foreground cursor-pointer"
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value as any)}
                  >
                    <option value="all">Tipos</option>
                    <option value="PRODUCT">PRODUCTO</option>
                    <option value="SERVICE">SERVICIO</option>
                    <option value="RAW_MATERIAL">MATERIA PRIMA</option>
                  </select>
                  <HugeiconsIcon
                    icon={ArrowDown01Icon}
                    className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none"
                  />
                </div>
              </div>

              {/* Actions & Status toggles */}
              <div className="flex items-center gap-2 wrap shrink-0">
                <TableColumnToggle columns={columns} onToggle={handleToggleColumn} />

                <div className="h-6 w-px bg-border/80 hidden sm:block mx-1" />

                <div className="flex items-center gap-1">
                  <Button
                    variant={statusFilter === "all" ? "secondary" : "ghost"}
                    size="sm"
                    className="rounded-lg text-xs"
                    onClick={() => setStatusFilter("all")}
                  >
                    Todos
                  </Button>
                  <Button
                    variant={statusFilter === "active" ? "secondary" : "ghost"}
                    size="sm"
                    className="rounded-lg text-xs"
                    onClick={() => setStatusFilter("active")}
                  >
                    Activos
                  </Button>
                  <Button
                    variant={statusFilter === "inactive" ? "secondary" : "ghost"}
                    size="sm"
                    className="rounded-lg text-xs"
                    onClick={() => setStatusFilter("inactive")}
                  >
                    Inactivos
                  </Button>
                </div>
              </div>
            </div>
          </CardHeader>

          <CardContent className="pt-0">
            {apiError ? (
              <div className="py-12 text-center text-rose-500 flex flex-col items-center gap-2">
                <HugeiconsIcon icon={AlertCircleIcon} className="h-8 w-8" />
                <p className="font-semibold">{apiError}</p>
              </div>
            ) : isLoading ? (
              <div className="py-12 text-center text-muted-foreground">Cargando catálogo...</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground text-xs uppercase font-medium">
                      {isColVisible("imagen") && <th scope="col" className="pb-3 pl-4 w-14">Imagen</th>}
                      {isColVisible("sku") && <th scope="col" className="pb-3 pl-2">SKU</th>}
                      {isColVisible("nombre") && <th scope="col" className="pb-3 pl-2">Artículo</th>}
                      {isColVisible("categoria") && <th scope="col" className="pb-3">Categoría</th>}
                      {isColVisible("tipo") && <th scope="col" className="pb-3">Tipo</th>}
                      {isColVisible("composicion") && <th scope="col" className="pb-3">Composición</th>}
                      {isColVisible("estado") && <th scope="col" className="pb-3 pr-6">Estado</th>}
                      <th scope="col" className="pb-3 text-right pr-4">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {articles.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-12 text-center text-muted-foreground">
                          No se encontraron artículos catalogados.
                        </td>
                      </tr>
                    ) : (
                      articles.map((article) => {
                        const matCount = article.rawMaterials?.length || 0
                        const compCount = article.components?.length || 0

                        return (
                          <tr
                            key={article.id}
                            className="border-b border-border/60 hover:bg-muted/40 transition-colors group"
                          >
                            {isColVisible("imagen") && (
                              <td className="py-3 pl-4">
                                {article.imageUrl ? (
                                  <img
                                    src={getAvatarUrl(article.imageUrl)}
                                    alt={article.name}
                                    className="h-10 w-10 rounded-xl object-cover border border-border/50 bg-background shadow-2xs"
                                  />
                                ) : (
                                  <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-500/10 to-purple-500/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shadow-2xs">
                                    <HugeiconsIcon icon={PackageIcon} className="h-5 w-5" />
                                  </div>
                                )}
                              </td>
                            )}

                            {isColVisible("sku") && (
                              <td className="py-3 pl-2 font-mono font-bold text-xs uppercase tracking-wider text-foreground">
                                {article.sku}
                              </td>
                            )}

                            {isColVisible("nombre") && (
                              <td className="py-3 pl-2">
                                <div className="flex flex-col">
                                  <span className="font-semibold text-foreground text-sm leading-normal">
                                    {article.name}
                                  </span>
                                  {article.description && (
                                    <span className="text-[11px] text-muted-foreground font-normal line-clamp-1 max-w-[220px]">
                                      {article.description}
                                    </span>
                                  )}
                                </div>
                              </td>
                            )}

                            {isColVisible("categoria") && (
                              <td className="py-3">
                                <span className="inline-flex items-center rounded-full bg-muted/65 border border-border/50 px-2 py-0.5 text-xs font-semibold text-muted-foreground select-none">
                                  {article.category?.name || "Sin Categoría"}
                                </span>
                              </td>
                            )}

                            {isColVisible("tipo") && (
                              <td className="py-3">
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase select-none ${
                                    article.type === "PRODUCT"
                                      ? "bg-amber-500/10 text-amber-700 dark:text-amber-400"
                                      : article.type === "SERVICE"
                                      ? "bg-indigo-500/10 text-indigo-700 dark:text-indigo-400"
                                      : "bg-teal-500/10 text-teal-700 dark:text-teal-400"
                                  }`}
                                >
                                  {article.type === "PRODUCT"
                                    ? "Producto"
                                    : article.type === "SERVICE"
                                    ? "Servicio"
                                    : "Materia Prima"}
                                </span>
                              </td>
                            )}

                            {isColVisible("composicion") && (
                              <td className="py-3 text-xs font-semibold text-muted-foreground">
                                {article.type === "PRODUCT" ? (
                                  matCount > 0 || compCount > 0 ? (
                                    <div className="flex flex-col gap-0.5">
                                      {matCount > 0 && <span>{matCount} insumos</span>}
                                      {compCount > 0 && <span>{compCount} componentes</span>}
                                    </div>
                                  ) : (
                                    <span className="text-muted-foreground/60 italic font-normal">Sin receta</span>
                                  )
                                ) : (
                                  <span className="text-muted-foreground/60 font-normal">No aplica</span>
                                )}
                              </td>
                            )}

                            {isColVisible("estado") && (
                              <td className="py-3 pr-6">
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold select-none ${
                                    article.status === "active"
                                      ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                                      : "bg-muted text-muted-foreground"
                                  }`}
                                >
                                  <span
                                    className={`h-1.5 w-1.5 rounded-full ${
                                      article.status === "active" ? "bg-emerald-500" : "bg-muted-foreground/60"
                                    }`}
                                  />
                                  {article.status === "active" ? "Activo" : "Inactivo"}
                                </span>
                              </td>
                            )}

                            <td className="py-3 text-right pr-4">
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" className="h-8 w-8 p-0 hover:bg-muted rounded-lg">
                                    <HugeiconsIcon icon={MoreHorizontalIcon} className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent
                                  align="end"
                                  className="w-44 border border-border bg-popover rounded-xl shadow-md p-1"
                                >
                                  <DropdownMenuItem
                                    onClick={() => openDetailSheet(article)}
                                    className="flex items-center gap-2 px-2.5 py-2 text-xs rounded-lg cursor-pointer hover:bg-muted"
                                  >
                                    <HugeiconsIcon icon={PackageIcon} className="h-4 w-4 text-muted-foreground" />
                                    Ver Detalle
                                  </DropdownMenuItem>
                                  <PermissionGuard permission="articles:update" fallback={null}>
                                    <DropdownMenuItem
                                      onClick={() => router.push(`/dashboard/articulos/editar/${article.id}`)}
                                      className="flex items-center gap-2 px-2.5 py-2 text-xs rounded-lg cursor-pointer hover:bg-muted"
                                    >
                                      <HugeiconsIcon icon={Edit02Icon} className="h-4 w-4 text-muted-foreground" />
                                      Editar Artículo
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      onClick={() => handleToggleStatus(article)}
                                      className="flex items-center gap-2 px-2.5 py-2 text-xs rounded-lg cursor-pointer hover:bg-muted"
                                    >
                                      <HugeiconsIcon
                                        icon={article.status === "active" ? Cancel01Icon : Tick02Icon}
                                        className="h-4 w-4 text-muted-foreground"
                                      />
                                      {article.status === "active" ? "Desactivar" : "Activar"}
                                    </DropdownMenuItem>
                                  </PermissionGuard>
                                  <PermissionGuard permission="articles:delete" fallback={null}>
                                    <DropdownMenuItem
                                      onClick={() => openDeleteModal(article)}
                                      className="flex items-center gap-2 px-2.5 py-2 text-xs text-rose-600 rounded-lg cursor-pointer hover:bg-rose-500/10 focus:text-rose-600"
                                    >
                                      <HugeiconsIcon icon={Delete02Icon} className="h-4 w-4" />
                                      Eliminar
                                    </DropdownMenuItem>
                                  </PermissionGuard>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </td>
                          </tr>
                          )
                        })
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination bar */}
            {!isLoading && totalPages > 1 && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-6 pt-4 border-t border-border/60">
                <span className="text-xs text-muted-foreground">
                  Mostrando{" "}
                  <span className="font-medium text-foreground">
                    {((currentPage - 1) * itemsPerPage + 1)}
                  </span>{" "}
                  a{" "}
                  <span className="font-medium text-foreground">
                    {Math.min(articlesMeta?.total ?? articles.length, currentPage * itemsPerPage)}
                  </span>{" "}
                  de <span className="font-medium text-foreground">{articlesMeta?.total ?? articles.length}</span> artículos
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



        {/* Sheet Detail View (Ficha Técnica de Artículo) */}
        <Sheet open={isDetailOpen} onOpenChange={setIsDetailOpen}>
          <SheetContent
            side="right"
            className="w-full sm:max-w-md border-l border-border bg-popover text-popover-foreground flex flex-col h-full p-0"
          >
            <SheetHeader className="pb-4 pt-6 px-6 border-b border-border/60 shrink-0">
              <SheetTitle className="text-lg font-bold flex items-center gap-2">
                <HugeiconsIcon icon={PackageIcon} className="text-primary h-5 w-5" />
                Detalle del Artículo
              </SheetTitle>
              <SheetDescription>Ficha descriptiva y relaciones del artículo en catálogo.</SheetDescription>
            </SheetHeader>

            {selectedArticle && (
              <div className="flex-1 overflow-y-auto py-6 px-6 space-y-6">
                {/* Product Header profile */}
                <div className="flex flex-col items-center text-center space-y-3 bg-muted/20 border border-border/50 rounded-2xl p-6 shadow-xs">
                  {selectedArticle.imageUrl ? (
                    <img
                      src={getAvatarUrl(selectedArticle.imageUrl)}
                      alt={selectedArticle.name}
                      className="h-20 w-20 rounded-2xl object-cover border border-border shadow-xs"
                    />
                  ) : (
                    <div className="h-20 w-20 rounded-2xl bg-gradient-to-br from-indigo-500/10 to-purple-500/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shadow-xs">
                      <HugeiconsIcon icon={PackageIcon} className="h-10 w-10" />
                    </div>
                  )}
                  <div>
                    <h3 className="text-lg font-bold text-foreground">{selectedArticle.name}</h3>
                    <span className="text-xs font-mono font-bold tracking-wider text-muted-foreground block mt-0.5 uppercase">
                      SKU: {selectedArticle.sku}
                    </span>
                    <div className="flex gap-1.5 justify-center mt-2">
                      <span className="inline-flex items-center rounded-full bg-muted border border-border/50 px-2.5 py-0.5 text-xs font-semibold select-none">
                        {selectedArticle.category?.name || "Sin Categoría"}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase select-none ${
                          selectedArticle.type === "PRODUCT"
                            ? "bg-amber-500/10 border-amber-500/20 text-amber-700 dark:text-amber-400"
                            : selectedArticle.type === "SERVICE"
                            ? "bg-indigo-500/10 border-indigo-500/20 text-indigo-700 dark:text-indigo-400"
                            : "bg-teal-500/10 border-teal-500/20 text-teal-700 dark:text-teal-400"
                        }`}
                      >
                        {selectedArticle.type === "PRODUCT"
                          ? "Producto"
                          : selectedArticle.type === "SERVICE"
                          ? "Servicio"
                          : "Materia Prima"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="space-y-3 text-sm">
                  {/* Description */}
                  <div className="p-3.5 rounded-xl border border-border/50 bg-background/50">
                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                      Descripción Comercial
                    </span>
                    <p className="text-foreground font-medium mt-0.5 leading-relaxed">
                      {selectedArticle.description || "Sin descripción proporcionada."}
                    </p>
                  </div>

                  {/* Status */}
                  <div className="p-3.5 rounded-xl border border-border/50 bg-background/50 flex flex-col justify-center">
                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                      Estado
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-bold mt-1.5 ${
                        selectedArticle.status === "active" ? "text-emerald-600" : "text-muted-foreground"
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          selectedArticle.status === "active" ? "bg-emerald-500" : "bg-muted-foreground/60"
                        }`}
                      />
                      {selectedArticle.status === "active" ? "Habilitado" : "Desactivado"}
                    </span>
                  </div>

                  {/* Associated raw materials table */}
                  {selectedArticle.type === "PRODUCT" &&
                    selectedArticle.rawMaterials &&
                    selectedArticle.rawMaterials.length > 0 && (
                      <div className="p-4 rounded-xl border border-border bg-background/50 space-y-2">
                        <span className="text-xs font-bold text-foreground block">
                          Insumos de Materia Prima Requeridos
                        </span>
                        <div className="space-y-1.5">
                          {selectedArticle.rawMaterials.map((item, index) => (
                            <div
                              key={index}
                              className="flex justify-between items-center text-xs border-b border-border/40 pb-1.5 last:border-b-0 last:pb-0"
                            >
                              <div className="flex flex-col">
                                <span className="font-semibold text-foreground">
                                  {item.rawMaterial?.name || "Materia Prima"}
                                </span>
                              </div>
                              <div className="text-right">
                                <span className="text-foreground font-medium block">
                                  {item.quantity}{" "}
                                  {item.rawMaterial?.unitOfMeasure
                                    ? UNIT_SUFFIXES[item.rawMaterial.unitOfMeasure] ||
                                      item.rawMaterial.unitOfMeasure
                                    : "und"}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                  {/* Associated article components table */}
                  {selectedArticle.type === "PRODUCT" &&
                    selectedArticle.components &&
                    selectedArticle.components.length > 0 && (
                      <div className="p-4 rounded-xl border border-border bg-background/50 space-y-2">
                        <span className="text-xs font-bold text-foreground block">
                          Artículos Componentes Requeridos
                        </span>
                        <div className="space-y-1.5">
                          {selectedArticle.components.map((item, index) => (
                            <div
                              key={index}
                              className="flex justify-between items-center text-xs border-b border-border/40 pb-1.5 last:border-b-0 last:pb-0"
                            >
                              <div className="flex flex-col">
                                <span className="font-semibold text-foreground font-semibold">
                                  {item.component?.name || "Artículo Componente"}
                                </span>
                                <span className="text-[10px] text-muted-foreground font-mono uppercase">
                                  SKU: {item.component?.sku || "—"}
                                </span>
                              </div>
                              <div className="text-right">
                                <span className="text-foreground font-medium block">
                                  {item.quantity} und
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                  {/* Date */}
                  <div className="p-3.5 rounded-xl border border-border/50 bg-background/50 flex items-center gap-2">
                    <HugeiconsIcon icon={Calendar01Icon} className="h-5 w-5 text-muted-foreground" />
                    <div className="space-y-0.5">
                      <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                        Fecha de Catalogación
                      </span>
                      <span className="text-foreground font-medium">
                        {selectedArticle.createdAt
                          ? new Date(selectedArticle.createdAt).toLocaleDateString("es-ES", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            })
                          : "—"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Details Footer */}
            <div className="p-6 border-t border-border/60 flex items-center justify-end gap-2 shrink-0 bg-popover">
              <Button
                variant="outline"
                className="rounded-xl h-10 px-4 border-border"
                onClick={() => setIsDetailOpen(false)}
              >
                Cerrar
              </Button>
              <PermissionGuard permission="articles:update" fallback={null}>
                <Button
                  className="rounded-xl h-10 px-5 gap-2"
                  onClick={() => {
                    setIsDetailOpen(false)
                    if (selectedArticle) {
                      router.push(`/dashboard/articulos/editar/${selectedArticle.id}`)
                    }
                  }}
                >
                  <HugeiconsIcon icon={Edit02Icon} className="h-4 w-4" />
                  Editar Artículo
                </Button>
              </PermissionGuard>
            </div>
          </SheetContent>
        </Sheet>

        {/* Delete Article Confirmation Dialog */}
        {isDeleteOpen && articleToDelete && (
          <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in-0 duration-150">
            <div className="bg-popover border border-border rounded-2xl shadow-xl w-full max-w-md p-6 space-y-6 text-popover-foreground scale-in animate-in duration-200">
              <div className="flex items-start gap-4">
                <div className="h-10 w-10 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0">
                  <HugeiconsIcon icon={Delete02Icon} className="h-5 w-5" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-base font-bold text-foreground">¿Eliminar artículo del catálogo?</h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Estás a punto de eliminar permanentemente el artículo{" "}
                    <span className="font-semibold text-foreground font-semibold">
                      "{articleToDelete.name}" ({articleToDelete.sku})
                    </span>
                    . Esta acción no se puede deshacer y puede afectar la integridad si el artículo es usado
                    como componente.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  className="rounded-xl h-10 px-4"
                  onClick={() => {
                    setIsDeleteOpen(false)
                    setArticleToDelete(null)
                  }}
                >
                  Cancelar
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  className="rounded-xl h-10 px-5 bg-rose-600 hover:bg-rose-700 text-white border-0"
                  onClick={confirmDeleteArticle}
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