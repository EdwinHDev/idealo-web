"use client"

import React, { Suspense, useState, useMemo, useEffect } from "react"
import { toast } from "sonner"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  PackageIcon,
  Add01Icon,
  Search01Icon,
  AlertCircleIcon,
  Calendar01Icon,
  Coins01Icon,
  ArrowDown01Icon,
  Delete02Icon,
  Tick02Icon,
  Cancel01Icon,
  MoreHorizontalIcon,
} from "@hugeicons/core-free-icons"

import { Button } from "@/components/ui/button"
import { PaginationControl } from "@/components/ui/pagination-control"
import { PermissionGuard } from "@/components/permission-guard"
import { usePermissions } from "@/hooks/usePermissions"
import { Input } from "@/components/ui/input"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { TableColumnToggle } from "@/components/ui/table-column-toggle"

import { api, getAvatarUrl } from "@/lib/api"
import { getContainerUnit } from "@/lib/utils"
import { useExchangeRate } from "@/hooks/useExchangeRate"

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

interface Article {
  id: string // BatchItem ID from consolidated stocks
  articleId: string // Original article ID
  sku: string
  name: string
  description: string
  category: string
  sellingPrice: number // Max PVP
  batchPrice?: number // Specific batch selling price
  productionCost: number // Specific batch cost price
  type: "PRODUCT" | "SERVICE" | "RAW_MATERIAL"
  usesRawMaterial: boolean
  rawMaterials?: ArticleRawMaterial[]
  imageUrl?: string
  status: "active" | "inactive"
  currentStock: number
  partialUnitsRemaining?: number
  warning?: boolean
  createdAt: string
  requiredArticles?: { articleId: string; requiredQuantity: number }[]
  batch?: {
    id: string
    name: string
    status: "DRAFT" | "PUBLISHED" | "PAUSED" | "DEPLETED" | "ARCHIVED"
  }
}

interface BatchItem {
  articleId: string
  sku: string
  articleName: string
  quantity: number
  remainingQuantity: number
  soldQuantity: number
  internalConsumptionQuantity: number
  unitCost: number
  sellingPrice: number
  imageUrl?: string
}

interface InventoryBatch {
  id: string
  name: string
  date: string
  responsible: string
  items: BatchItem[]
  totalItems: number // Number of distinct articles
  totalUnits: number // Sum of quantities
  type: "PHYSICAL" | "SERVICE"
  status: "DRAFT" | "PUBLISHED" | "PAUSED" | "DEPLETED" | "ARCHIVED"
}

interface FormBatchItem {
  articleId: string
  quantity: string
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

function InventarioDashboard() {
  const { can } = usePermissions()
  const searchParams = useSearchParams()
  const tabParam = searchParams.get("tab")
  const { rate, setRate, fetchRate, convertToVES } = useExchangeRate()

  useEffect(() => {
    fetchRate()
  }, [fetchRate])

  const [articles, setArticles] = useState<Article[]>([])
  const [batches, setBatches] = useState<InventoryBatch[]>([])
  const [stocksMeta, setStocksMeta] = useState<any>(null)
  const [batchesMeta, setBatchesMeta] = useState<any>(null)
  const [categoriesList, setCategoriesList] = useState<any[]>([])
  const [hasCatalogArticles, setHasCatalogArticles] = useState(true)
  const [isLoaded, setIsLoaded] = useState(false)

  const fetchInventoryData = () => {
    if (activeTab === "stocks") {
      fetchStocksData(currentPage, searchTerm, categoryFilter)
    } else {
      fetchBatchesData(currentPage, searchTerm)
    }
  }

  // Active view tab: "stocks" (Existencias) or "batches" (Lotes de Entrada)
  const [activeTab, setActiveTab] = useState<"stocks" | "batches">("stocks")

  // Sync activeTab with URL parameter ?tab=
  useEffect(() => {
    if (tabParam === "batches" || tabParam === "stocks") {
      setActiveTab(tabParam)
    }
  }, [tabParam])

  // Filters
  const [searchTerm, setSearchTerm] = useState("")
  const [categoryFilter, setCategoryFilter] = useState("all")

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 5

  // Load stocks data (Existencias) with pagination, search and category
  const fetchStocksData = async (page: number, search: string, category: string) => {
    try {
      const params: any = {
        page,
        limit: itemsPerPage,
        search: search.trim() || undefined,
      }
      if (category && category !== "all") {
        params.categoryId = category
      }
      const stocksRes = await api.get("/inventory/stocks", { params })
      if (stocksRes.data && stocksRes.data.meta) {
        setArticles(stocksRes.data.data || [])
        setStocksMeta(stocksRes.data.meta)
      } else {
        setArticles(stocksRes.data || [])
        setStocksMeta(null)
      }
    } catch (err) {
      console.log("Error loading inventory stocks:", err)
    }
  }

  // Load batches data (Lotes de Entrada) with pagination and search
  const fetchBatchesData = async (page: number, search: string) => {
    try {
      const params = {
        page,
        limit: itemsPerPage,
        search: search.trim() || undefined,
      }
      const batchesRes = await api.get("/inventory/batches", { params })
      const rawData = batchesRes.data.data || batchesRes.data || []
      const meta = batchesRes.data && batchesRes.data.meta ? batchesRes.data.meta : null
      
      const mappedBatches = rawData.map((b: any) => {
        const items = (b.items || []).map((item: any) => ({
          articleId: item.articleId,
          sku: item.article ? item.article.sku : "",
          articleName: item.article ? item.article.name : "",
          quantity: item.initialQuantity || 0,
          remainingQuantity: item.remainingQuantity !== undefined ? item.remainingQuantity : (item.initialQuantity || 0),
          soldQuantity: item.soldQuantity ?? 0,
          internalConsumptionQuantity: item.internalConsumptionQuantity ?? 0,
          unitCost: item.costPrice || 0,
          sellingPrice: item.sellingPrice || 0,
          imageUrl: item.article ? item.article.imageUrl : "",
        }))

        // Calculate total units (for PHYSICAL batches only)
        const totalUnits = b.type === "PHYSICAL" 
          ? items.reduce((sum: number, i: any) => sum + i.quantity, 0)
          : 0

        const responsibleName = b.createdBy 
          ? `${b.createdBy.firstName || b.createdBy.nombres || ""} ${b.createdBy.lastName || b.createdBy.apellidos || ""}`.trim()
          : "Usuario"

        const dateFormatted = b.createdAt
          ? new Date(b.createdAt).toLocaleDateString("es-ES", {
              day: "2-digit",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })
          : ""

        return {
          id: b.id,
          name: b.name,
          date: dateFormatted,
          responsible: responsibleName || "Administrador",
          items,
          totalItems: items.length,
          totalUnits,
          type: b.type,
          status: b.status,
        }
      })

      setBatches(mappedBatches)
      setBatchesMeta(meta)
    } catch (err) {
      console.log("Error loading inventory batches:", err)
    }
  }

  // Load categories and initial load on mount
  useEffect(() => {
    const loadInitData = async () => {
      try {
        const [catsRes, articlesCheckRes] = await Promise.all([
          api.get("/categories"),
          api.get("/articles", { params: { limit: 1 } })
        ])
        setCategoriesList((catsRes.data || []).filter((c: any) => c.status === "active"))
        const articlesData = articlesCheckRes.data.data || articlesCheckRes.data || []
        setHasCatalogArticles(articlesData.length > 0)
      } catch (err) {
        console.log("Error loading categories or checking catalog:", err)
      }
      setIsLoaded(true)
    }
    loadInitData()
  }, [])

  // Debounced effect for active tab loading
  useEffect(() => {
    if (!isLoaded) return
    const delayDebounce = setTimeout(() => {
      if (activeTab === "stocks") {
        fetchStocksData(currentPage, searchTerm, categoryFilter)
      } else {
        fetchBatchesData(currentPage, searchTerm)
      }
    }, 300)
    return () => clearTimeout(delayDebounce)
  }, [activeTab, currentPage, searchTerm, categoryFilter, isLoaded])

  // Columns configurations
  const [stocksColumns, setStocksColumns] = useState([
    { id: "image", label: "Imagen", visible: true },
    { id: "sku", label: "SKU", visible: true },
    { id: "name", label: "Artículo", visible: true },
    { id: "category", label: "Categoría", visible: true },
    { id: "batch", label: "Lote de Origen", visible: true },
    { id: "currentStock", label: "Existencias", visible: true },
    { id: "batchPrice", label: "Precio Lote", visible: true },
    { id: "sellingPrice", label: "Precio PVP", visible: true },
    { id: "estimatedValue", label: "Valor del Stock", visible: true },
    { id: "status", label: "Estado", visible: true },
  ])

  const [batchesColumns, setBatchesColumns] = useState([
    { id: "name", label: "Nombre del Lote", visible: true },
    { id: "date", label: "Fecha de Creación", visible: true },
    { id: "responsible", label: "Responsable", visible: true },
    { id: "totalItems", label: "Items Diferentes", visible: true },
    { id: "totalUnits", label: "Unidades Ingresadas", visible: true },
  ])

  // Revert Batch Modal states
  const [isRevertOpen, setIsRevertOpen] = useState(false)
  const [batchToRevert, setBatchToRevert] = useState<InventoryBatch | null>(null)

  // Reset page when search or tab changes
  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, categoryFilter, activeTab])

  const totalPages = useMemo(() => {
    return activeTab === "stocks" ? (stocksMeta?.totalPages ?? 1) : (batchesMeta?.totalPages ?? 1)
  }, [stocksMeta, batchesMeta, activeTab])

  // KPIs (Calculated over current page or fallback)
  const metrics = useMemo(() => {
    const activeValuation = articles
      .filter((a) => a.type === "PRODUCT")
      .reduce((sum, a) => sum + (a.currentStock || 0) * (a.sellingPrice || 0), 0)

    const lowStockCount = articles.filter(
      (a) => a.type === "PRODUCT" && a.warning === true
    ).length

    const activeCount = articles.filter((a) => a.status === "active").length

    return {
      activeValuation,
      lowStockCount,
      activeCount,
    }
  }, [articles])

  // Currency helpers
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("es-US", {
      style: "currency",
      currency: "USD",
    }).format(val)
  }

  const formatVES = (val: number) => {
    return new Intl.NumberFormat("es-VE", {
      style: "currency",
      currency: "VES",
    }).format(convertToVES(val))
  }

// Open Revert Batch Modal
  const openRevertModal = (batch: InventoryBatch) => {
    setBatchToRevert(batch)
    setIsRevertOpen(true)
  }

  // Confirm Revert Batch
  const confirmRevertBatch = async () => {
    if (batchToRevert) {
      try {
        await api.delete(`/inventory/batches/${batchToRevert.id}`)
        setIsRevertOpen(false)
        setBatchToRevert(null)
        toast.success("Lote revertido exitosamente")
        await fetchInventoryData()
      } catch (err: any) {
        toast.error(err.response?.data?.message || "Error al intentar revertir el lote.")
      }
    }
  }

  // Publish Batch
  const handlePublishBatch = async (id: string) => {
    try {
      await api.patch(`/inventory/batches/${id}/publish`)
      toast.success("Lote publicado correctamente")
      await fetchInventoryData()
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Error al intentar publicar el lote.")
    }
  }

  // Check if a batch has sales/consumptions
  const batchHasSales = (batch: InventoryBatch) => {
    if (batch.type === "SERVICE") return false
    return batch.items.some((item) => item.quantity !== item.remainingQuantity)
  }

  // Toggle Pause/Resume status of a batch
  const handleTogglePauseBatch = async (id: string, currentStatus: string) => {
    try {
      const newStatus = currentStatus === "PUBLISHED" ? "PAUSED" : "PUBLISHED"
      await api.patch(`/inventory/batches/${id}/status`, { status: newStatus })
      toast.success(newStatus === "PAUSED" ? "Lote pausado correctamente" : "Lote reanudado correctamente")
      await fetchInventoryData()
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Error al cambiar el estado del lote.")
    }
  }

  // Toggle column helper
  const handleToggleColumn = (id: string) => {
    if (activeTab === "stocks") {
      setStocksColumns(
        stocksColumns.map((col) => (col.id === id ? { ...col, visible: !col.visible } : col))
      )
    } else {
      setBatchesColumns(
        batchesColumns.map((col) => (col.id === id ? { ...col, visible: !col.visible } : col))
      )
    }
  }

  const isColVisible = (id: string) => {
    if (activeTab === "stocks") {
      return stocksColumns.find((c) => c.id === id)?.visible ?? true
    }
    return batchesColumns.find((c) => c.id === id)?.visible ?? true
  }

  return (
    <PermissionGuard permission="inventory:read">
    <div className="flex-1 space-y-6 pb-12 animate-in fade-in duration-300">
      {/* Title Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 w-full">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <HugeiconsIcon icon={PackageIcon} className="h-8 w-8 text-primary" />
            Control de Inventario
          </h1>
          <p className="text-muted-foreground mt-1">
            Gestiona las existencias físicas de la tienda registrando lotes de mercancía recibida.
          </p>
        </div>

        <div className="flex items-center gap-4 w-full md:w-auto self-stretch md:self-auto justify-between md:justify-end">
          <div className="flex items-center gap-2 bg-card border border-border rounded-xl px-3 py-1.5 shadow-sm">
            <span className="text-xs font-semibold text-muted-foreground whitespace-nowrap">Tasa Euro BCV (VES):</span>
            <Input
              type="number"
              step="0.01"
              value={rate}
              onChange={(e) => setRate(Number(e.target.value) || 0)}
              className="w-20 h-7 text-xs font-bold text-center px-1 rounded-lg"
            />
          </div>

          <button
            onClick={() => window.open("/dashboard/inventario/reporte-criticos", "_blank")}
            className="flex items-center gap-2 h-10 px-4 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400 text-sm font-semibold hover:bg-amber-500/20 transition-colors shadow-sm shrink-0"
          >
            <HugeiconsIcon icon={AlertCircleIcon} className="h-4 w-4" />
            Reporte Críticos
          </button>

          <PermissionGuard permission="inventory:write" fallback={null}>
            <Link href="/dashboard/inventario/nuevo">
              <Button
                disabled={!hasCatalogArticles}
                className="gap-2 rounded-xl h-10 px-4 shadow-sm shrink-0"
              >
                <HugeiconsIcon icon={Add01Icon} className="h-5 w-5" />
                Registrar Lote de Entrada
              </Button>
            </Link>
          </PermissionGuard>
        </div>
      </div>

      {/* Warning if no articles are registered in the Catalog (Blank Slate) */}
      {isLoaded && !hasCatalogArticles && (
        <div className="flex flex-col items-center justify-center p-8 bg-amber-500/5 border border-dashed border-amber-500/20 text-center rounded-2xl space-y-4 max-w-2xl mx-auto py-12">
          <div className="h-12 w-12 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
            <HugeiconsIcon icon={AlertCircleIcon} className="h-7 w-7 animate-pulse" />
          </div>
          <div className="space-y-1.5 px-6">
            <h3 className="text-lg font-bold text-foreground">Catálogo de Artículos Vacío</h3>
            <p className="text-xs text-muted-foreground leading-relaxed font-medium">
              El inventario administra las existencias físicas de los artículos creados en la tienda. Como no se ha creado ningún artículo, no se pueden registrar lotes de inventario.
            </p>
          </div>
          <Link href="/dashboard/articulos">
            <Button className="rounded-xl h-10 px-5 gap-2 font-bold">
              <HugeiconsIcon icon={Add01Icon} className="h-4.5 w-4.5" />
              Crear tu Primer Artículo
            </Button>
          </Link>
        </div>
      )}

      {/* Metrics Dashboard */}
      {articles.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-3">
          <Card className="border border-border bg-card shadow-sm hover:shadow transition-all duration-300">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium text-muted-foreground">Valor Estimado de Almacén</CardTitle>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/5 text-primary">
                <HugeiconsIcon icon={Coins01Icon} className="h-5 w-5" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-black tracking-tight text-foreground">
                {formatCurrency(metrics.activeValuation)}
              </div>
              <div className="text-xs text-muted-foreground font-semibold mt-0.5">
                {formatVES(metrics.activeValuation)}
              </div>
              <p className="text-xs text-muted-foreground mt-1">Suma del precio minorista en existencias</p>
            </CardContent>
          </Card>

          <Card className="border border-border bg-card shadow-sm hover:shadow transition-all duration-300">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium text-muted-foreground">Artículos con Stock Crítico</CardTitle>
              <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${metrics.lowStockCount > 0 ? "bg-amber-500/10 text-amber-600 animate-bounce" : "bg-emerald-500/5 text-emerald-600"}`}>
                <HugeiconsIcon icon={AlertCircleIcon} className="h-5 w-5" />
              </div>
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold tracking-tight ${metrics.lowStockCount > 0 ? "text-amber-600" : "text-emerald-600"}`}>
                {metrics.lowStockCount}
              </div>
              <p className="text-xs text-muted-foreground mt-1">Artículos con stock menor o igual a 15 und</p>
            </CardContent>
          </Card>

          <Card className="border border-border bg-card shadow-sm hover:shadow transition-all duration-300">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium text-muted-foreground">Artículos Habilitados</CardTitle>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/5 text-emerald-600">
                <HugeiconsIcon icon={Tick02Icon} className="h-5 w-5" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tracking-tight text-foreground">{metrics.activeCount}</div>
              <p className="text-xs text-muted-foreground mt-1">Productos listos para comercializarse</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Main Container Card */}
      {hasCatalogArticles && (
        <Card className="border border-border bg-card shadow-sm">
          {/* Card Header Toolbar */}
          <CardHeader className="pb-4 border-b border-border/50">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              {/* Tab Toggles */}
              <div className="flex items-center gap-1.5 p-1 bg-muted/40 rounded-xl w-fit">
                <Button
                  variant={activeTab === "stocks" ? "secondary" : "ghost"}
                  size="sm"
                  className="rounded-lg text-xs h-8 px-3 font-semibold"
                  onClick={() => setActiveTab("stocks")}
                >
                  Existencias de Artículos
                </Button>
                <Button
                  variant={activeTab === "batches" ? "secondary" : "ghost"}
                  size="sm"
                  className="rounded-lg text-xs h-8 px-3 font-semibold"
                  onClick={() => setActiveTab("batches")}
                >
                  Lotes de Entrada
                </Button>
              </div>

              {/* Filters Area */}
              <div className="flex flex-col sm:flex-row items-center gap-2 flex-1 justify-end max-w-xl">
                {/* Search text filter */}
                <div className="relative w-full sm:flex-1">
                  <HugeiconsIcon icon={Search01Icon} className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder={
                      activeTab === "stocks"
                        ? "Buscar artículo por SKU, nombre..."
                        : "Buscar lote por código, nombre, responsable..."
                    }
                    className="pl-9 h-9 rounded-xl bg-background border-border"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>

                {/* Conditional Select Filters */}
                {activeTab === "stocks" && (
                  <div className="relative w-full sm:w-40 shrink-0">
                    <select
                      className="appearance-none w-full h-9 rounded-xl border border-border bg-background pl-3 pr-10 text-xs focus:outline-none focus:ring-1 focus:ring-primary/40 text-muted-foreground cursor-pointer font-medium"
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                    >
                      <option value="all">Categorías</option>
                      {categoriesList.map((c: any) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <HugeiconsIcon icon={ArrowDown01Icon} className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                  </div>
                )}

                {/* Column Toggle */}
                <TableColumnToggle
                  columns={activeTab === "stocks" ? stocksColumns : batchesColumns}
                  onToggle={handleToggleColumn}
                />
              </div>
            </div>
          </CardHeader>

          {/* Table Data */}
          <CardContent className="pt-4">
            <div className="overflow-x-auto">
              {activeTab === "stocks" ? (
                articles.length === 0 ? (
                  <div className="flex flex-col items-center justify-center p-8 bg-indigo-500/5 border border-dashed border-indigo-500/20 text-center rounded-2xl space-y-4 max-w-2xl mx-auto py-12 my-6">
                    <div className="h-12 w-12 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                      <HugeiconsIcon icon={PackageIcon} className="h-7 w-7 animate-pulse" />
                    </div>
                    <div className="space-y-1.5 px-6">
                      <h3 className="text-lg font-bold text-foreground">No hay existencias registradas</h3>
                      <p className="text-xs text-muted-foreground leading-relaxed font-medium">
                        No hay inventario disponible en este momento. Es porque aún no se ha registrado ningún lote de entrada de artículos físicos o de servicios. Utiliza tus artículos creados en el catálogo como plantillas para darles entrada formal al inventario.
                      </p>
                    </div>
                    <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
                      <PermissionGuard permission="inventory:write" fallback={null}>
                        <Link href="/dashboard/inventario/nuevo">
                          <Button className="rounded-xl h-10 px-5 gap-2 font-bold shadow-md">
                            <HugeiconsIcon icon={Add01Icon} className="h-4.5 w-4.5" />
                            Registrar tu Primer Lote de Entrada
                          </Button>
                        </Link>
                      </PermissionGuard>
                      <Button
                        variant="outline"
                        onClick={() => setActiveTab("batches")}
                        className="rounded-xl h-10 px-5 font-bold border-border bg-card hover:bg-muted"
                      >
                        Ver Lista de Lotes de Entrada
                      </Button>
                    </div>
                  </div>
                ) : (
                  /* Tab 1: STOCKS LIST TABLE */
                  <table className="w-full text-sm text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border bg-muted/40 text-muted-foreground text-[10px] uppercase font-bold tracking-wider">
                        {isColVisible("image") && <th scope="col" className="py-3.5 pl-4 w-14">Imagen</th>}
                        {isColVisible("sku") && <th scope="col" className="py-3.5 pl-2">SKU</th>}
                        {isColVisible("name") && <th scope="col" className="py-3.5 pl-2">Artículo</th>}
                        {isColVisible("category") && <th scope="col" className="py-3.5">Categoría</th>}
                        {isColVisible("batch") && <th scope="col" className="py-3.5">Lote de Origen</th>}
                        {isColVisible("currentStock") && <th scope="col" className="py-3.5">Existencias</th>}
                        {isColVisible("batchPrice") && <th scope="col" className="py-3.5">Precio Lote</th>}
                        {isColVisible("sellingPrice") && <th scope="col" className="py-3.5">Precio PVP (Máx)</th>}
                        {isColVisible("estimatedValue") && <th scope="col" className="py-3.5">Valor de Stock</th>}
                        {isColVisible("status") && <th scope="col" className="py-3.5 pr-6">Estado</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {articles.length === 0 ? (
                        <tr>
                          <td colSpan={10} className="py-16 text-center text-muted-foreground font-semibold text-xs">
                            No se encontraron artículos en existencias.
                          </td>
                        </tr>
                      ) : (
                        articles.map((art) => {
                          const isService = art.type === "SERVICE"
                          const isLow = !isService && art.warning === true
                          const stockValue = isService ? 0 : art.currentStock * (art.batchPrice || art.sellingPrice)

                          return (
                            <tr
                              key={art.id}
                              className="border-b border-border/40 hover:bg-muted/20 transition-all duration-200 group"
                            >
                              {isColVisible("image") && (
                                <td className="py-4 pl-4">
                                  <div className="h-10 w-10 rounded-xl overflow-hidden border border-border/60 bg-background shadow-2xs shrink-0 transition-all duration-300 group-hover:border-primary/30 group-hover:shadow-xs">
                                    {art.imageUrl ? (
                                      <img
                                        src={getAvatarUrl(art.imageUrl)}
                                        alt={art.name}
                                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                      />
                                    ) : (
                                      <div className="h-full w-full bg-gradient-to-br from-indigo-500/5 to-purple-500/5 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                                        <HugeiconsIcon icon={PackageIcon} className="h-5 w-5 transition-transform duration-300 group-hover:scale-110" />
                                      </div>
                                    )}
                                  </div>
                                </td>
                              )}

                              {isColVisible("sku") && (
                                <td className="py-4 pl-2">
                                  <span className="inline-flex items-center rounded-lg bg-primary/5 text-primary px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider font-mono border border-primary/10 select-none">
                                    {art.sku}
                                  </span>
                                </td>
                              )}

                              {isColVisible("name") && (
                                <td className="py-4 pl-2">
                                  <div className="flex flex-col">
                                    <span className="font-bold text-foreground text-sm leading-normal group-hover:text-primary transition-colors">{art.name}</span>
                                    {art.description && (
                                      <span className="text-[11px] text-muted-foreground/80 font-normal line-clamp-1 max-w-[240px] mt-0.5">
                                        {art.description}
                                      </span>
                                    )}
                                  </div>
                                </td>
                              )}

                              {isColVisible("category") && (
                                <td className="py-4">
                                  <span className="inline-flex items-center rounded-full bg-muted/65 border border-border/50 px-2.5 py-0.5 text-xs font-semibold text-muted-foreground select-none">
                                    {art.category}
                                  </span>
                                </td>
                              )}

                              {isColVisible("batch") && (
                                <td className="py-4">
                                  {art.batch ? (
                                    <span className="inline-flex items-center rounded-full bg-indigo-500/5 border border-indigo-500/15 px-2.5 py-0.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 select-none">
                                      {art.batch.name}
                                    </span>
                                  ) : (
                                    <span className="text-muted-foreground text-xs font-semibold">-</span>
                                  )}
                                </td>
                              )}

                              {isColVisible("currentStock") && (
                                <td className="py-4">
                                  <div className="flex flex-col gap-1">
                                    <div className="flex items-center gap-1.5">
                                      {isService ? (
                                        <span className="inline-flex items-center rounded-xl bg-purple-500/10 text-purple-700 dark:text-purple-400 px-2.5 py-1 text-xs font-bold select-none border border-purple-500/15">
                                          Ilimitado
                                        </span>
                                      ) : (
                                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold border select-none ${
                                          isLow 
                                            ? "bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20" 
                                            : "bg-emerald-500/5 text-emerald-700 dark:text-emerald-400 border-emerald-500/10"
                                        }`}>
                                          <span className={`h-1.5 w-1.5 rounded-full ${isLow ? "bg-rose-600 animate-pulse" : "bg-emerald-500"}`} />
                                          {art.usesRawMaterial && art.rawMaterials && art.rawMaterials.length > 0 ? (
                                             (() => {
                                               const factor = Number(art.rawMaterials[0].quantity) || 1;
                                               const partial = Number(art.partialUnitsRemaining ?? 0);
                                               const packs = Number(art.currentStock);
                                               const containerUnit = getContainerUnit(art.name, packs);
                                               const unitName = art.rawMaterials[0].rawMaterial?.unitOfMeasure
                                                 ? (UNIT_SUFFIXES[art.rawMaterials[0].rawMaterial.unitOfMeasure] || art.rawMaterials[0].rawMaterial.unitOfMeasure)
                                                 : "und";
                                               return partial > 0 ? `${packs} ${containerUnit} y ${partial} ${unitName}` : `${packs} ${containerUnit}`;
                                             })()
                                           ) : (
                                             `${Number(art.currentStock)} ${getContainerUnit(art.name, Number(art.currentStock))}`
                                           )}
                                        </span>
                                      )}
                                    </div>

                                    {!isService && art.usesRawMaterial && art.rawMaterials && art.rawMaterials.length > 0 && (
                                      <div className="flex flex-col gap-0.5 mt-0.5">
                                        {art.rawMaterials.map((rm) => {
                                          const factor = Number(rm.quantity) || 1;
                                          const partial = Number(art.partialUnitsRemaining ?? 0);
                                          const totalRawUnits = Number(art.currentStock) * factor + partial;
                                          const unitName = rm.rawMaterial?.unitOfMeasure
                                            ? (UNIT_SUFFIXES[rm.rawMaterial.unitOfMeasure] || rm.rawMaterial.unitOfMeasure)
                                            : "und";

                                          return (
                                            <React.Fragment key={rm.id || rm.rawMaterialId}>
                                              {partial > 0 && (
                                                <span className="text-[10px] text-muted-foreground font-medium leading-none">
                                                  {art.currentStock} cerrados + 1 abierto ({partial} {unitName})
                                                </span>
                                              )}
                                              <span className="text-[10px] text-muted-foreground font-medium leading-normal">
                                                Equivale a: <strong className="text-foreground">{totalRawUnits}</strong> {unitName} ({rm.rawMaterial?.name})
                                              </span>
                                            </React.Fragment>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </div>
                                </td>
                              )}

                              {isColVisible("batchPrice") && (
                                <td className="py-4 font-bold text-muted-foreground text-xs font-mono">
                                  <div>{formatCurrency(art.batchPrice || 0)}</div>
                                  {art.batchPrice ? <div className="text-[10px] text-muted-foreground font-sans font-normal">{formatVES(art.batchPrice)}</div> : null}
                                </td>
                              )}

                              {isColVisible("sellingPrice") && (
                                <td className="py-4 font-black text-foreground font-mono">
                                  <div>{formatCurrency(art.sellingPrice)}</div>
                                  <div className="text-[10px] text-muted-foreground font-sans font-normal">{formatVES(art.sellingPrice)}</div>
                                </td>
                              )}

                              {isColVisible("estimatedValue") && (
                                <td className="py-4 font-black text-foreground font-mono">
                                  {isService ? (
                                    <span className="text-xs text-muted-foreground font-semibold font-sans">Servicio Digital</span>
                                  ) : (
                                    <>
                                      <div>{formatCurrency(stockValue)}</div>
                                      <div className="text-[10px] text-muted-foreground font-sans font-normal">{formatVES(stockValue)}</div>
                                    </>
                                  )}
                                </td>
                              )}

                              {isColVisible("status") && (
                                <td className="py-4 pr-6">
                                  <span
                                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold select-none border ${
                                      art.status === "active"
                                        ? "bg-emerald-500/5 text-emerald-700 dark:text-emerald-400 border-emerald-500/10"
                                        : "bg-muted text-muted-foreground border-border"
                                    }`}
                                  >
                                    <span
                                      className={`h-1.5 w-1.5 rounded-full ${
                                        art.status === "active" ? "bg-emerald-500" : "bg-muted-foreground/60"
                                      }`}
                                    />
                                    {art.status === "active" ? "Activo" : "Inactivo"}
                                  </span>
                                </td>
                              )}
                            </tr>
                          )
                        })
                      )}
                    </tbody>
                  </table>
                )
              ) : (
                /* Tab 2: BATCHES LIST TABLE */
                <table className="w-full text-sm text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border bg-muted/40 text-muted-foreground text-[10px] uppercase font-bold tracking-wider">
                      {isColVisible("name") && <th scope="col" className="py-3.5 pl-4">Nombre del Lote</th>}
                      {isColVisible("date") && <th scope="col" className="py-3.5">Fecha de Creación</th>}
                      {isColVisible("responsible") && <th scope="col" className="py-3.5">Responsable</th>}
                      {isColVisible("totalItems") && <th scope="col" className="py-3.5">Items Distintos</th>}
                      {isColVisible("totalUnits") && <th scope="col" className="py-3.5 pr-6">Total Unidades</th>}
                      <th scope="col" className="py-3.5">Tipo</th>
                      <th scope="col" className="py-3.5">Estado</th>
                      <th scope="col" className="py-3.5 text-right pr-4">Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {batches.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-16 text-center text-muted-foreground font-semibold text-xs">
                          No se encontraron lotes de entrada registrados.
                        </td>
                      </tr>
                    ) : (
                      batches.map((batch) => (
                        <tr
                          key={batch.id}
                          className="border-b border-border/40 hover:bg-muted/20 transition-all duration-200 group"
                        >
                          {isColVisible("name") && (
                            <td className="py-4 pl-4">
                              <span className="font-bold text-foreground text-sm leading-normal group-hover:text-primary transition-colors block">
                                {batch.name}
                              </span>
                            </td>
                          )}

                          {isColVisible("date") && (
                            <td className="py-4 text-muted-foreground font-semibold text-xs">
                              <div className="flex items-center gap-1.5">
                                <HugeiconsIcon icon={Calendar01Icon} className="h-3.5 w-3.5 text-muted-foreground/60 shrink-0" />
                                <span>{batch.date}</span>
                              </div>
                            </td>
                          )}

                          {isColVisible("responsible") && (
                            <td className="py-4 text-muted-foreground font-semibold text-xs">
                              {batch.responsible}
                            </td>
                          )}

                          {isColVisible("totalItems") && (
                            <td className="py-4 text-foreground font-bold text-xs">
                              {batch.totalItems} {batch.totalItems === 1 ? 'artículo' : 'artículos'}
                            </td>
                          )}

                          {isColVisible("totalUnits") && (
                            <td className="py-4 text-foreground font-black pr-6 text-xs font-mono">
                              {batch.type === "PHYSICAL" ? `+${batch.totalUnits} und` : "Ilimitado"}
                            </td>
                          )}

                          <td className="py-4">
                            <span className={`inline-flex items-center rounded-xl px-2.5 py-1 text-[10px] font-bold select-none border ${
                              batch.type === "PHYSICAL" 
                                ? "bg-blue-500/5 text-blue-700 dark:text-blue-400 border-blue-500/10" 
                                : "bg-purple-500/5 text-purple-700 dark:text-purple-400 border-purple-500/10"
                            }`}>
                              {batch.type === "PHYSICAL" ? "Físico" : "Servicio"}
                            </span>
                          </td>

                          <td className="py-4">
                            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold select-none border ${
                              batch.status === "PUBLISHED" 
                                ? "bg-emerald-500/5 text-emerald-700 dark:text-emerald-400 border-emerald-500/10" 
                                : batch.status === "DRAFT"
                                ? "bg-muted text-muted-foreground border-border"
                                : batch.status === "PAUSED"
                                ? "bg-amber-500/5 text-amber-700 dark:text-amber-400 border-amber-500/10"
                                : "bg-rose-500/5 text-rose-700 dark:text-rose-400 border-rose-500/10"
                            }`}>
                              <span className={`h-1.5 w-1.5 rounded-full ${
                                batch.status === "PUBLISHED" 
                                  ? "bg-emerald-500" 
                                  : batch.status === "DRAFT" 
                                  ? "bg-muted-foreground/60" 
                                  : batch.status === "PAUSED"
                                  ? "bg-amber-500 animate-pulse"
                                  : "bg-rose-500"
                              }`} />
                              {batch.status === "PUBLISHED"
                                ? "Publicado"
                                : batch.status === "DRAFT"
                                ? "Borrador"
                                : batch.status === "PAUSED"
                                ? "Pausado"
                                : "Agotado"}
                            </span>
                          </td>

                          <td className="py-4 text-right pr-4">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" className="h-8 w-8 p-0 hover:bg-muted rounded-lg">
                                  <HugeiconsIcon icon={MoreHorizontalIcon} className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-40 border border-border bg-popover rounded-xl shadow-md p-1">
                                <DropdownMenuItem asChild>
                                  <Link
                                    href={`/dashboard/inventario/lotes/${batch.id}`}
                                    className="flex items-center gap-2 px-2.5 py-2 text-xs text-foreground rounded-lg cursor-pointer hover:bg-muted"
                                  >
                                    Ver Detalle
                                  </Link>
                                </DropdownMenuItem>
                                {batch.status === "DRAFT" && can("inventory:write") && (
                                  <DropdownMenuItem
                                    onClick={() => handlePublishBatch(batch.id)}
                                    className="flex items-center gap-2 px-2.5 py-2 text-xs text-emerald-600 rounded-lg cursor-pointer hover:bg-emerald-500/10 focus:text-emerald-600 font-bold"
                                  >
                                    <HugeiconsIcon icon={Tick02Icon} className="h-4 w-4" />
                                    Publicar Lote
                                  </DropdownMenuItem>
                                )}
                                {batch.status !== "DRAFT" && batch.status !== "DEPLETED" && can("inventory:write") && (
                                  <DropdownMenuItem
                                    onClick={() => handleTogglePauseBatch(batch.id, batch.status)}
                                    className={`flex items-center gap-2 px-2.5 py-2 text-xs rounded-lg cursor-pointer ${
                                      batch.status === "PUBLISHED"
                                        ? "text-amber-600 hover:bg-amber-500/10 focus:text-amber-600"
                                        : "text-emerald-600 hover:bg-emerald-500/10 focus:text-emerald-600"
                                    }`}
                                  >
                                    {batch.status === "PUBLISHED" ? "Pausar Lote" : "Reanudar Lote"}
                                  </DropdownMenuItem>
                                )}
                                {can("inventory:write") && (
                                  <DropdownMenuItem
                                    disabled={batchHasSales(batch)}
                                    asChild
                                  >
                                    <Link
                                      href={batchHasSales(batch) ? "#" : `/dashboard/inventario/editar/${batch.id}`}
                                      className={`flex items-center gap-2 px-2.5 py-2 text-xs text-foreground rounded-lg cursor-pointer hover:bg-muted ${
                                        batchHasSales(batch) ? "opacity-40 pointer-events-none cursor-not-allowed text-muted-foreground" : ""
                                      }`}
                                    >
                                      Editar Lote
                                    </Link>
                                  </DropdownMenuItem>
                                )}
                                {can("inventory:write") && (
                                  <DropdownMenuItem
                                    disabled={batchHasSales(batch)}
                                    onClick={() => !batchHasSales(batch) && openRevertModal(batch)}
                                    className={`flex items-center gap-2 px-2.5 py-2 text-xs text-rose-600 rounded-lg cursor-pointer hover:bg-rose-500/10 focus:text-rose-600 ${
                                      batchHasSales(batch) ? "opacity-40 pointer-events-none cursor-not-allowed text-muted-foreground" : ""
                                    }`}
                                  >
                                    <HugeiconsIcon icon={Delete02Icon} className="h-4.5 w-4.5" />
                                    Eliminar Lote
                                  </DropdownMenuItem>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}
            </div>

            {/* Pagination bar */}
            {activeTab === "stocks" && stocksMeta && stocksMeta.totalPages > 1 && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-6 pt-4 border-t border-border/60">
                <span className="text-xs text-muted-foreground">
                  Mostrando{" "}
                  <span className="font-medium text-foreground">
                    {((currentPage - 1) * itemsPerPage + 1)}
                  </span>{" "}
                  a{" "}
                  <span className="font-medium text-foreground">
                    {Math.min(stocksMeta.total, currentPage * itemsPerPage)}
                  </span>{" "}
                  de <span className="font-medium text-foreground">{stocksMeta.total}</span> artículos en existencias
                </span>

                <PaginationControl
                  currentPage={currentPage}
                  totalPages={stocksMeta.totalPages}
                  onPageChange={setCurrentPage}
                />
              </div>
            )}

            {activeTab === "batches" && batchesMeta && batchesMeta.totalPages > 1 && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-6 pt-4 border-t border-border/60">
                <span className="text-xs text-muted-foreground">
                  Mostrando{" "}
                  <span className="font-medium text-foreground">
                    {((currentPage - 1) * itemsPerPage + 1)}
                  </span>{" "}
                  a{" "}
                  <span className="font-medium text-foreground">
                    {Math.min(batchesMeta.total, currentPage * itemsPerPage)}
                  </span>{" "}
                  de <span className="font-medium text-foreground">{batchesMeta.total}</span> lotes de entrada
                </span>

                <PaginationControl
                  currentPage={currentPage}
                  totalPages={batchesMeta.totalPages}
                  onPageChange={setCurrentPage}
                />
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Revert/Delete Lote Modal Dialog */}
      {isRevertOpen && batchToRevert && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in-0 duration-150">
          <div className="bg-popover border border-border rounded-2xl shadow-xl w-full max-w-md p-6 space-y-6 text-popover-foreground scale-in animate-in duration-200">
            <div className="flex items-start gap-4">
              <div className="h-10 w-10 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0">
                <HugeiconsIcon icon={Delete02Icon} className="h-5 w-5" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-foreground">¿Eliminar Lote de Entrada?</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Estás a punto de eliminar permanentemente el lote{" "}
                  <span className="font-semibold text-foreground">
                    "{batchToRevert.name}" ({batchToRevert.id})
                  </span>
                  . Esta acción **restará automáticamente** la cantidad de stock que ingresó cada uno de los{" "}
                  <span className="font-semibold text-foreground">{batchToRevert.totalItems} artículos</span> en sus respectivas existencias de tienda (deshaciendo un total de{" "}
                  <span className="font-semibold text-foreground">{batchToRevert.totalUnits} unidades</span>).
                  <br />
                  <span className="text-rose-500 font-bold block mt-1">Esta acción es irreversible y solo se permite si el lote no tiene ninguna venta.</span>
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="ghost"
                className="rounded-xl h-10 px-4"
                onClick={() => {
                  setIsRevertOpen(false)
                  setBatchToRevert(null)
                }}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                variant="destructive"
                className="rounded-xl h-10 px-5 bg-rose-600 hover:bg-rose-700 text-white border-0 font-bold"
                onClick={confirmRevertBatch}
              >
                Eliminar Lote
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
    </PermissionGuard>
  )
}

export default function InventarioPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-[50vh] items-center justify-center">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      }
    >
      <InventarioDashboard />
    </Suspense>
  )
}