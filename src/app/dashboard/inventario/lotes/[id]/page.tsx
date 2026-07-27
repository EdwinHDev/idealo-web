"use client"

import React, { useState, useEffect, useCallback } from "react"
import { toast } from "sonner"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  PackageIcon,
  ArrowLeft01Icon,
  Coins01Icon,
  ChartLineData02Icon,
  Calendar01Icon,
  UserIcon,
  CheckmarkCircle02Icon,
  PauseIcon,
  PlayIcon,
  AlertCircleIcon,
} from "@hugeicons/core-free-icons"

import { Button } from "@/components/ui/button"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { PermissionGuard } from "@/components/permission-guard"
import { api, getAvatarUrl } from "@/lib/api"
import { getContainerUnit } from "@/lib/utils"

// ─── Interfaces ─────────────────────────────────────────────────────────────

interface BatchItem {
  id: string
  articleId: string
  sku: string
  articleName: string
  quantity: number
  remainingQuantity: number
  partialUnitsRemaining?: number
  usesRawMaterial?: boolean
  soldQuantity: number
  internalConsumptionQuantity: number
  realizedRevenue?: number
  unitCost: number
  sellingPrice: number
  imageUrl?: string
  rawMaterials?: Array<{
    id: string
    quantity: number
    rawMaterialId: string
    rawMaterial?: {
      id: string
      name: string
      unitOfMeasure: string
    }
  }>
}

const UNIT_SUFFIXES: Record<string, string> = {
  unidad: "und",
  centimetros: "cm",
  metros: "m",
  mililitros: "ml",
  litros: "l",
  gramos: "g",
  kilogramos: "kg",
  hojas: "hojas",
  paquetes: "paq",
}

interface BatchDetail {
  id: string
  name: string
  type: "PHYSICAL" | "SERVICE"
  status: "DRAFT" | "PUBLISHED" | "PAUSED" | "DEPLETED" | "ARCHIVED"
  createdAt: string
  responsible: string
  items: BatchItem[]
}

// ─── Helper: format currency ─────────────────────────────────────────────────

function formatCurrency(val: number) {
  return new Intl.NumberFormat("es-US", { style: "currency", currency: "USD" }).format(val)
}

// ─── Status badge ─────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: BatchDetail["status"] }) {
  const map: Record<BatchDetail["status"], { label: string; cls: string }> = {
    PUBLISHED: { label: "Publicado", cls: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" },
    DRAFT:     { label: "Borrador", cls: "bg-muted text-muted-foreground" },
    PAUSED:    { label: "Pausado", cls: "bg-amber-500/10 text-amber-700 dark:text-amber-400" },
    DEPLETED:  { label: "Agotado", cls: "bg-rose-500/10 text-rose-700 dark:text-rose-400" },
    ARCHIVED:  { label: "Archivado", cls: "bg-zinc-500/10 text-zinc-500" },
  }
  const { label, cls } = map[status]
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold select-none ${cls}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {label}
    </span>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function BatchDetailPage() {
  const params = useParams()
  const router = useRouter()
  const id = params?.id as string

  const [batch, setBatch] = useState<BatchDetail | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionLoading, setActionLoading] = useState(false)
  const [activeTab, setActiveTab] = useState<"quantities" | "financials">("quantities")
  const [showFormulaGuide, setShowFormulaGuide] = useState(false)

  const fetchBatch = useCallback(async () => {
    try {
      setIsLoading(true)
      setError(null)
      const res = await api.get(`/inventory/batches/${id}`)
      const b = res.data

      const responsible = b.createdBy
        ? `${b.createdBy.firstName || b.createdBy.nombres || ""} ${b.createdBy.lastName || b.createdBy.apellidos || ""}`.trim()
        : "Usuario"

      const items: BatchItem[] = (b.items || []).map((item: any) => ({
        id: item.id,
        articleId: item.articleId,
        sku: item.article?.sku ?? "",
        articleName: item.article?.name ?? "",
        quantity: item.initialQuantity ?? 0,
        remainingQuantity: item.remainingQuantity ?? 0,
        partialUnitsRemaining: item.partialUnitsRemaining !== undefined && item.partialUnitsRemaining !== null ? Number(item.partialUnitsRemaining) : 0,
        usesRawMaterial: !!(item.article?.rawMaterials && item.article.rawMaterials.length > 0),
        soldQuantity: item.soldQuantity ?? 0,
        internalConsumptionQuantity: item.internalConsumptionQuantity ?? 0,
        realizedRevenue: item.realizedRevenue !== undefined && item.realizedRevenue !== null ? Number(item.realizedRevenue) : undefined,
        unitCost: item.costPrice ?? 0,
        sellingPrice: item.sellingPrice ?? 0,
        imageUrl: item.article?.imageUrl ?? undefined,
        rawMaterials: item.article?.rawMaterials ?? [],
      }))

      setBatch({
        id: b.id,
        name: b.name,
        type: b.type,
        status: b.status,
        createdAt: b.createdAt
          ? new Date(b.createdAt).toLocaleDateString("es-ES", {
              day: "2-digit", month: "short", year: "numeric",
              hour: "2-digit", minute: "2-digit",
            })
          : "",
        responsible: responsible || "Administrador",
        items,
      })
    } catch (err: any) {
      setError(err.response?.data?.message || "Error al cargar los detalles del lote.")
    } finally {
      setIsLoading(false)
    }
  }, [id])

  useEffect(() => {
    if (id) fetchBatch()
  }, [id, fetchBatch])

  // ─── Actions ────────────────────────────────────────────────────────────────

  const handlePublish = async () => {
    try {
      setActionLoading(true)
      await api.patch(`/inventory/batches/${id}/publish`)
      toast.success("Lote publicado correctamente")
      await fetchBatch()
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Error al publicar el lote.")
    } finally {
      setActionLoading(false)
    }
  }

  const handleTogglePause = async () => {
    if (!batch) return
    const newStatus = batch.status === "PUBLISHED" ? "PAUSED" : "PUBLISHED"
    try {
      setActionLoading(true)
      await api.patch(`/inventory/batches/${id}/status`, { status: newStatus })
      toast.success(newStatus === "PAUSED" ? "Lote pausado correctamente" : "Lote reanudado correctamente")
      await fetchBatch()
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Error al cambiar el estado del lote.")
    } finally {
      setActionLoading(false)
    }
  }

  // ─── Financials ─────────────────────────────────────────────────────────────

  const financials = batch && batch.type === "PHYSICAL"
    ? (() => {
        const totalCost = batch.items.reduce((s, i) => {
          const factor = i.rawMaterials?.[0]?.quantity ?? 1
          return s + i.unitCost * factor * i.quantity
        }, 0)
        const realizedRevenue = batch.items.reduce((s, i) => {
          if (i.realizedRevenue !== undefined) {
            return s + i.realizedRevenue
          }
          const factor = i.rawMaterials?.[0]?.quantity ?? 1
          return s + i.sellingPrice * factor * i.soldQuantity
        }, 0)
        const remainingPotential = batch.items.reduce((s, i) => {
          const factor = i.rawMaterials?.[0]?.quantity ?? 1
          const totalUnits = i.remainingQuantity * factor + (i.partialUnitsRemaining ?? 0)
          return s + i.sellingPrice * totalUnits
        }, 0)
        const projectedProfit = (realizedRevenue + remainingPotential) - totalCost
        const projectedMargin = totalCost > 0 ? (projectedProfit / totalCost) * 100 : 0
        return { totalCost, realizedRevenue, remainingPotential, projectedProfit, projectedMargin }
      })()
    : null

  // ─── Loading / Error states ──────────────────────────────────────────────────

  if (isLoading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  if (error || !batch) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] gap-4 text-center">
        <div className="h-12 w-12 rounded-2xl bg-rose-500/10 text-rose-600 flex items-center justify-center">
          <HugeiconsIcon icon={AlertCircleIcon} className="h-6 w-6" />
        </div>
        <div>
          <p className="text-foreground font-bold">{error || "Lote no encontrado"}</p>
          <Link href="/dashboard/inventario?tab=batches" className="text-sm text-primary underline underline-offset-2 mt-1 block">
            ← Volver a lotes
          </Link>
        </div>
      </div>
    )
  }

  // ─── Render ──────────────────────────────────────────────────────────────────

  const isPhysical = batch.type === "PHYSICAL"

  const itemsWithRaw = batch.items.filter(i => i.usesRawMaterial && i.rawMaterials && i.rawMaterials.length > 0)
  const shareSameUnit = itemsWithRaw.length > 0 && itemsWithRaw.every(i => {
    return i.rawMaterials?.[0]?.rawMaterial?.unitOfMeasure === itemsWithRaw[0].rawMaterials?.[0]?.rawMaterial?.unitOfMeasure
  })
  const commonUnit = shareSameUnit && itemsWithRaw[0].rawMaterials?.[0]?.rawMaterial?.unitOfMeasure
    ? (UNIT_SUFFIXES[itemsWithRaw[0].rawMaterials[0].rawMaterial.unitOfMeasure] || itemsWithRaw[0].rawMaterials[0].rawMaterial.unitOfMeasure)
    : "und"

  const totalRawInitial = shareSameUnit
    ? itemsWithRaw.reduce((sum, item) => sum + item.quantity * (item.rawMaterials?.[0]?.quantity ?? 1), 0)
    : 0

  const totalRawSold = shareSameUnit
    ? itemsWithRaw.reduce((sum, item) => sum + item.soldQuantity * (item.rawMaterials?.[0]?.quantity ?? 1), 0)
    : 0

  const totalRawConsumed = shareSameUnit
    ? itemsWithRaw.reduce((sum, item) => sum + item.internalConsumptionQuantity * (item.rawMaterials?.[0]?.quantity ?? 1), 0)
    : 0

  const totalRawRemaining = shareSameUnit
    ? itemsWithRaw.reduce((sum, item) => sum + item.remainingQuantity * (item.rawMaterials?.[0]?.quantity ?? 1) + (item.partialUnitsRemaining ?? 0), 0)
    : 0

  const shareSameContainer = itemsWithRaw.length > 0 && itemsWithRaw.every(i => {
    return getContainerUnit(i.articleName, 1) === getContainerUnit(itemsWithRaw[0].articleName, 1)
  })
  const getCommonContainer = (qty: number) => {
    return shareSameContainer && itemsWithRaw.length > 0
      ? getContainerUnit(itemsWithRaw[0].articleName, qty)
      : (qty === 1 ? "artículo" : "artículos");
  }

  return (
    <PermissionGuard permission="inventory:read">
      <div className="flex-1 space-y-6 pb-12 animate-in fade-in duration-300">

        {/* Breadcrumb + Back */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <Link
              href="/dashboard/inventario?tab=batches"
              className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors font-medium mb-2"
            >
              <HugeiconsIcon icon={ArrowLeft01Icon} className="h-4 w-4" />
              Lotes de Entrada
            </Link>
            <h1 className="text-3xl font-black tracking-tight text-foreground flex items-center gap-2.5">
              <HugeiconsIcon icon={PackageIcon} className="h-8 w-8 text-primary" />
              {batch.name}
            </h1>
            <p className="text-muted-foreground mt-1 text-sm">
              Detalle completo del lote de inventario
            </p>
          </div>

          {/* Contextual Actions */}
          <PermissionGuard permission="inventory:write" fallback={null}>
            <div className="flex items-center gap-2 shrink-0">
              {batch.status === "DRAFT" && (
                <Button
                  onClick={handlePublish}
                  disabled={actionLoading}
                  className="gap-2 rounded-xl h-10 px-4 shadow-sm"
                >
                  <HugeiconsIcon icon={CheckmarkCircle02Icon} className="h-4.5 w-4.5" />
                  Publicar Lote
                </Button>
              )}
              {(batch.status === "PUBLISHED" || batch.status === "PAUSED") && (
                <Button
                  variant={batch.status === "PUBLISHED" ? "outline" : "default"}
                  onClick={handleTogglePause}
                  disabled={actionLoading}
                  className="gap-2 rounded-xl h-10 px-4 shadow-sm"
                >
                  <HugeiconsIcon
                    icon={batch.status === "PUBLISHED" ? PauseIcon : PlayIcon}
                    className="h-4.5 w-4.5"
                  />
                  {batch.status === "PUBLISHED" ? "Pausar Lote" : "Reactivar Lote"}
                </Button>
              )}
            </div>
          </PermissionGuard>
        </div>

        {/* Metadata Card */}
        <Card className="border border-border bg-card shadow-sm">
          <CardContent className="pt-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
              <div>
                <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider block">ID del Lote</span>
                <span className="font-mono text-xs text-foreground font-semibold mt-0.5 block truncate">{batch.id}</span>
              </div>
              <div>
                <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider block">Tipo</span>
                <span className={`inline-flex items-center mt-1 rounded-full px-2 py-0.5 text-xs font-bold ${
                  isPhysical ? "bg-blue-500/10 text-blue-700 dark:text-blue-400" : "bg-purple-500/10 text-purple-700 dark:text-purple-400"
                }`}>
                  {isPhysical ? "Físico" : "Servicio"}
                </span>
              </div>
              <div>
                <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider block">Estado</span>
                <div className="mt-1">
                  <StatusBadge status={batch.status} />
                </div>
              </div>
              <div>
                <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider block">Responsable</span>
                <span className="font-semibold text-foreground text-sm mt-0.5 block flex items-center gap-1">
                  <HugeiconsIcon icon={UserIcon} className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  {batch.responsible}
                </span>
              </div>
            </div>
            <div className="mt-4 pt-4 border-t border-border/50 flex items-center gap-1.5 text-xs text-muted-foreground">
              <HugeiconsIcon icon={Calendar01Icon} className="h-3.5 w-3.5" />
              Registrado el {batch.createdAt}
            </div>
          </CardContent>
        </Card>

        {/* Financial Grid (Physical only) */}
        {isPhysical && financials && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {/* Inversión Total */}
            <Card className="border border-border bg-card shadow-sm hover:shadow transition-all duration-300">
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <CardTitle className="text-xs font-medium text-muted-foreground">Inversión Total</CardTitle>
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-500/5 text-rose-600">
                  <HugeiconsIcon icon={Coins01Icon} className="h-4.5 w-4.5" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-xl font-black tracking-tight text-foreground">{formatCurrency(financials.totalCost)}</div>
                <p className="text-xs text-muted-foreground mt-1">Costo total del lote</p>
              </CardContent>
            </Card>

            {/* Ingresos Realizados */}
            <Card className="border border-border bg-card shadow-sm hover:shadow transition-all duration-300">
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <CardTitle className="text-xs font-medium text-muted-foreground">Ingresos Realizados</CardTitle>
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/5 text-amber-600">
                  <HugeiconsIcon icon={ChartLineData02Icon} className="h-4.5 w-4.5" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-xl font-black tracking-tight text-foreground">{formatCurrency(financials.realizedRevenue)}</div>
                <p className="text-xs text-muted-foreground mt-1">Solo por ventas reales</p>
              </CardContent>
            </Card>

            {/* Potencial Restante */}
            <Card className="border border-border bg-card shadow-sm hover:shadow transition-all duration-300">
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <CardTitle className="text-xs font-medium text-muted-foreground">Potencial Restante</CardTitle>
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-500/5 text-blue-600">
                  <HugeiconsIcon icon={ChartLineData02Icon} className="h-4.5 w-4.5" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-xl font-black tracking-tight text-foreground">{formatCurrency(financials.remainingPotential)}</div>
                <p className="text-xs text-muted-foreground mt-1">Si se vende el stock restante</p>
              </CardContent>
            </Card>

            {/* Ganancia / Pérdida Neta */}
            <Card className={`shadow-sm hover:shadow transition-all duration-300 ${
              financials.projectedProfit >= 0
                ? "border-emerald-500/20 bg-emerald-500/5"
                : "border-rose-500/20 bg-rose-500/5"
            }`}>
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <CardTitle className={`text-xs font-medium ${
                  financials.projectedProfit >= 0
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-rose-700 dark:text-rose-400"
                }`}>
                  Utilidad Proyectada
                </CardTitle>
                <div className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                  financials.projectedProfit >= 0
                    ? "bg-emerald-500/10 text-emerald-600"
                    : "bg-rose-500/10 text-rose-600"
                }`}>
                  <HugeiconsIcon icon={Coins01Icon} className="h-4.5 w-4.5" />
                </div>
              </CardHeader>
              <CardContent>
                <div className={`text-xl font-black tracking-tight ${
                  financials.projectedProfit >= 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-rose-600 dark:text-rose-400"
                }`}>
                  {formatCurrency(financials.projectedProfit)}
                  <span className="text-sm font-bold ml-1.5">({financials.projectedMargin.toFixed(1)}%)</span>
                </div>
                <p className={`text-xs mt-1 ${
                  financials.projectedProfit >= 0
                    ? "text-emerald-600/70 dark:text-emerald-400/70"
                    : "text-rose-600/70 dark:text-rose-400/70"
                }`}>Si se vende todo el stock disponible</p>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Service Banner */}
        {!isPhysical && (
          <div className="p-4 bg-purple-500/5 rounded-2xl border border-purple-500/20 flex items-center justify-between">
            <div>
              <span className="font-bold text-purple-700 dark:text-purple-400 block text-sm">Lote de Servicios</span>
              <p className="text-muted-foreground text-xs mt-0.5 leading-relaxed">
                Este lote administra servicios comerciales con stock ilimitado y no calcula costos o existencias físicas finitas.
              </p>
            </div>
            <span className="text-2xl font-black text-purple-600 dark:text-purple-400 pr-2">∞</span>
          </div>
        )}

        {/* Items Table */}
        <Card className="border border-border bg-card shadow-sm">
          <CardHeader className="pb-3 border-b border-border/50">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <CardTitle className="text-base font-bold text-foreground">
                  Artículos del Lote
                </CardTitle>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {batch.items.length} {batch.items.length === 1 ? "artículo" : "artículos"} registrados
                  {isPhysical && ` · ${batch.items.reduce((s, i) => s + i.quantity, 0)} unidades totales`}
                </p>
              </div>
              {isPhysical && batch.items.length > 0 && (
                <div className="flex bg-muted/60 p-1 rounded-xl border border-border/40 shrink-0 select-none">
                  <button
                    onClick={() => setActiveTab("quantities")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all duration-200 cursor-pointer ${
                      activeTab === "quantities"
                        ? "bg-card text-foreground shadow-xs border border-border/10"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Cantidades
                  </button>
                  <button
                    onClick={() => setActiveTab("financials")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all duration-200 cursor-pointer ${
                      activeTab === "financials"
                        ? "bg-card text-foreground shadow-xs border border-border/10"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Métricas Financieras
                  </button>
                </div>
              )}
            </div>
          </CardHeader>
          <CardContent className="pt-0 px-0">
            <div className="overflow-x-auto">
              {batch.items.length === 0 ? (
                <div className="py-16 text-center text-muted-foreground text-sm">
                  Este lote no tiene artículos registrados.
                </div>
              ) : (
                <table className="w-full text-sm text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border bg-muted/30 text-muted-foreground text-[10px] uppercase font-bold tracking-wider">
                      <th className="py-3 pl-6 w-14">Imagen</th>
                      <th className="py-3 pl-2">SKU</th>
                      <th className="py-3 pl-2">Artículo</th>
                      {isPhysical && (
                        activeTab === "quantities" ? (
                          <>
                            <th className="py-3 text-center">Costo Unit.</th>
                            <th className="py-3 text-center">Precio Venta</th>
                            <th className="py-3 text-center">Inicial</th>
                            <th className="py-3 text-center">Vendido</th>
                            <th className="py-3 text-center">Consumo Int.</th>
                            <th className="py-3 text-center pr-6">Restante</th>
                          </>
                        ) : (
                          <>
                            <th className="py-3 text-center">Inversión</th>
                            <th className="py-3 text-center">Ingr. Realizados</th>
                            <th className="py-3 text-center">Consumo Int. (Costo)</th>
                            <th className="py-3 text-center">Potencial Restante</th>
                            <th className="py-3 text-center pr-6">Utilidad Proyectada</th>
                          </>
                        )
                      )}
                      {!isPhysical && (
                        <th className="py-3 text-center pr-6">Precio Venta</th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {batch.items.map((item) => {
                      const factor = item.rawMaterials?.[0]?.quantity ?? 1
                      const itemInvestment = item.unitCost * factor * item.quantity
                      const itemRealized = item.realizedRevenue !== undefined
                        ? item.realizedRevenue
                        : item.sellingPrice * factor * item.soldQuantity
                      const itemConsumedCost = item.unitCost * factor * item.internalConsumptionQuantity
                      const totalRemainingUnits = item.remainingQuantity * factor + (item.partialUnitsRemaining ?? 0)
                      const itemPotential = item.sellingPrice * totalRemainingUnits
                      const itemProjectedProfit = (itemRealized + itemPotential) - itemInvestment
                      const itemProjectedMargin = itemInvestment > 0 ? (itemProjectedProfit / itemInvestment) * 100 : 0

                      return (
                        <tr
                          key={item.id}
                          className="border-b border-border/40 hover:bg-muted/30 transition-colors"
                        >
                          {/* Image */}
                          <td className="py-3.5 pl-6">
                            {item.imageUrl ? (
                              <img
                                src={getAvatarUrl(item.imageUrl)}
                                alt={item.articleName}
                                className="h-10 w-10 rounded-xl object-cover border border-border/50 bg-background shadow-2xs"
                              />
                            ) : (
                              <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-500/10 to-purple-500/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shadow-2xs">
                                <HugeiconsIcon icon={PackageIcon} className="h-5 w-5" />
                              </div>
                            )}
                          </td>

                          {/* SKU */}
                          <td className="py-3.5 pl-2 font-mono font-bold text-xs uppercase tracking-wider text-foreground">
                            {item.sku}
                          </td>

                          {/* Name */}
                          <td className="py-3.5 pl-2 font-semibold text-foreground">
                            {item.articleName}
                          </td>

                          {isPhysical && (
                            activeTab === "quantities" ? (
                              <>
                                {/* Cost */}
                                <td className="py-3.5 text-center text-muted-foreground font-semibold text-xs">
                                  {formatCurrency(item.unitCost)}
                                </td>

                                {/* Selling Price */}
                                <td className="py-3.5 text-center font-semibold text-foreground text-xs">
                                  {formatCurrency(item.sellingPrice)}
                                </td>

                                {/* Initial */}
                                <td className="py-3.5 text-center font-bold text-foreground">
                                  <div className="flex flex-col items-center justify-center gap-0.5">
                                    <span>
                                      {item.usesRawMaterial ? (
                                        `${item.quantity} ${getContainerUnit(item.articleName, item.quantity)}`
                                      ) : (
                                        <>
                                          {item.quantity} <span className="text-[10px] text-muted-foreground font-normal">{getContainerUnit(item.articleName, item.quantity)}</span>
                                        </>
                                      )}
                                    </span>
                                    {item.usesRawMaterial && item.rawMaterials && item.rawMaterials.map((rm) => {
                                      const factor = Number(rm.quantity) || 1;
                                      const totalRaw = item.quantity * factor;
                                      const unitName = rm.rawMaterial?.unitOfMeasure
                                        ? (UNIT_SUFFIXES[rm.rawMaterial.unitOfMeasure] || rm.rawMaterial.unitOfMeasure)
                                        : "und";
                                      return (
                                        <span key={rm.id || rm.rawMaterialId} className="text-[10px] text-muted-foreground font-medium whitespace-nowrap">
                                          ({totalRaw} {unitName})
                                        </span>
                                      );
                                    })}
                                  </div>
                                </td>

                                {/* Sold */}
                                <td className="py-3.5 text-center font-bold">
                                  <div className="flex flex-col items-center justify-center gap-0.5">
                                    <span className={item.soldQuantity > 0 ? "text-amber-600" : "text-muted-foreground"}>
                                      {item.usesRawMaterial ? (
                                        (() => {
                                          const factor = Number(item.rawMaterials?.[0]?.quantity) || 1;
                                          const totalRaw = Math.round(item.soldQuantity * factor);
                                          const packs = Math.floor(totalRaw / factor);
                                          const loose = totalRaw % factor;
                                          const containerUnit = getContainerUnit(item.articleName, packs);
                                          const unitName = item.rawMaterials?.[0]?.rawMaterial?.unitOfMeasure
                                            ? (UNIT_SUFFIXES[item.rawMaterials[0].rawMaterial.unitOfMeasure] || item.rawMaterials[0].rawMaterial.unitOfMeasure)
                                            : "und";
                                          return loose > 0 ? `${packs} ${containerUnit} y ${loose} ${unitName}` : `${packs} ${containerUnit}`;
                                        })()
                                      ) : (
                                        <>
                                          {item.soldQuantity}
                                          <span className="text-[10px] font-normal ml-0.5">{getContainerUnit(item.articleName, item.soldQuantity)}</span>
                                        </>
                                      )}
                                    </span>
                                    {item.usesRawMaterial && item.rawMaterials && item.rawMaterials.map((rm) => {
                                      const factor = Number(rm.quantity) || 1;
                                      const totalRaw = Math.round(item.soldQuantity * factor);
                                      const unitName = rm.rawMaterial?.unitOfMeasure
                                        ? (UNIT_SUFFIXES[rm.rawMaterial.unitOfMeasure] || rm.rawMaterial.unitOfMeasure)
                                        : "und";
                                      return (
                                        <span key={rm.id || rm.rawMaterialId} className="text-[10px] text-muted-foreground font-medium whitespace-nowrap">
                                          ({totalRaw} {unitName})
                                        </span>
                                      );
                                    })}
                                  </div>
                                </td>

                                {/* Internal Consumption */}
                                <td className="py-3.5 text-center font-bold">
                                  <div className="flex flex-col items-center justify-center gap-0.5">
                                    <span className={item.internalConsumptionQuantity > 0 ? "text-violet-600 dark:text-violet-400" : "text-muted-foreground"}>
                                      {item.usesRawMaterial ? (
                                        (() => {
                                          const factor = Number(item.rawMaterials?.[0]?.quantity) || 1;
                                          const totalRaw = Math.round(item.internalConsumptionQuantity * factor);
                                          const packs = Math.floor(totalRaw / factor);
                                          const loose = totalRaw % factor;
                                          const containerUnit = getContainerUnit(item.articleName, packs);
                                          const unitName = item.rawMaterials?.[0]?.rawMaterial?.unitOfMeasure
                                            ? (UNIT_SUFFIXES[item.rawMaterials[0].rawMaterial.unitOfMeasure] || item.rawMaterials[0].rawMaterial.unitOfMeasure)
                                            : "und";
                                          return loose > 0 ? `${packs} ${containerUnit} y ${loose} ${unitName}` : `${packs} ${containerUnit}`;
                                        })()
                                      ) : (
                                        <>
                                          {item.internalConsumptionQuantity}
                                          <span className="text-[10px] font-normal ml-0.5">{getContainerUnit(item.articleName, item.internalConsumptionQuantity)}</span>
                                        </>
                                      )}
                                    </span>
                                    {item.usesRawMaterial && item.rawMaterials && item.rawMaterials.map((rm) => {
                                      const factor = Number(rm.quantity) || 1;
                                      const totalRaw = Math.round(item.internalConsumptionQuantity * factor);
                                      const unitName = rm.rawMaterial?.unitOfMeasure
                                        ? (UNIT_SUFFIXES[rm.rawMaterial.unitOfMeasure] || rm.rawMaterial.unitOfMeasure)
                                        : "und";
                                      return (
                                        <span key={rm.id || rm.rawMaterialId} className="text-[10px] text-muted-foreground font-medium whitespace-nowrap">
                                          ({totalRaw} {unitName})
                                        </span>
                                      );
                                    })}
                                  </div>
                                </td>

                                {/* Remaining */}
                                <td className="py-3.5 text-center pr-6 font-bold">
                                  <div className="flex flex-col items-center gap-0.5 justify-center">
                                    <div>
                                      {(() => {
                                        const partial = Number(item.partialUnitsRemaining ?? 0);
                                        const totalRemainingDisplay = item.remainingQuantity + (partial > 0 ? 1 : 0);
                                        const badgeClass = totalRemainingDisplay === 0
                                          ? "bg-rose-500/10 text-rose-700 dark:text-rose-400"
                                          : totalRemainingDisplay <= 5
                                          ? "bg-amber-500/10 text-amber-700 dark:text-amber-400"
                                          : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400";
                                        
                                        const labelText = item.usesRawMaterial && item.rawMaterials && item.rawMaterials.length > 0
                                          ? (() => {
                                              const factor = Number(item.rawMaterials[0].quantity) || 1;
                                              const packs = Number(item.remainingQuantity);
                                              const containerUnit = getContainerUnit(item.articleName, packs);
                                              const unitName = item.rawMaterials[0].rawMaterial?.unitOfMeasure
                                                ? (UNIT_SUFFIXES[item.rawMaterials[0].rawMaterial.unitOfMeasure] || item.rawMaterials[0].rawMaterial.unitOfMeasure)
                                                : "und";
                                              return partial > 0 ? `${packs} ${containerUnit} y ${partial} ${unitName}` : `${packs} ${containerUnit}`;
                                            })()
                                          : `${item.remainingQuantity} ${getContainerUnit(item.articleName, item.remainingQuantity)}`;

                                        return (
                                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold ${badgeClass}`}>
                                            {labelText}
                                          </span>
                                        );
                                      })()}
                                    </div>
                                    {item.usesRawMaterial && item.rawMaterials && item.rawMaterials.length > 0 && (
                                      <div className="flex flex-col gap-0.5 mt-0.5 items-center">
                                        {item.rawMaterials.map((rm) => {
                                          const factor = Number(rm.quantity) || 1;
                                          const partial = Number(item.partialUnitsRemaining ?? 0);
                                          const totalRawUnits = Number(item.remainingQuantity) * factor + partial;
                                          const unitName = rm.rawMaterial?.unitOfMeasure
                                            ? (UNIT_SUFFIXES[rm.rawMaterial.unitOfMeasure] || rm.rawMaterial.unitOfMeasure)
                                            : "und";

                                          return (
                                            <React.Fragment key={rm.id || rm.rawMaterialId}>
                                              {partial > 0 && (
                                                <span className="text-[10px] text-muted-foreground font-medium leading-none whitespace-nowrap">
                                                  {item.remainingQuantity} cerrados + 1 abierto ({partial} {unitName})
                                                </span>
                                              )}
                                              <span className="text-[10px] text-muted-foreground font-medium leading-normal whitespace-nowrap">
                                                Equivale a: <strong className="text-foreground">{totalRawUnits}</strong> {unitName} ({rm.rawMaterial?.name})
                                              </span>
                                            </React.Fragment>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </div>
                                </td>
                              </>
                            ) : (
                              <>
                                {/* Inversión */}
                                <td className="py-3.5 text-center text-muted-foreground font-semibold text-xs">
                                  {formatCurrency(itemInvestment)}
                                </td>

                                {/* Ingresos Realizados */}
                                <td className="py-3.5 text-center font-semibold text-foreground text-xs">
                                  {formatCurrency(itemRealized)}
                                </td>

                                {/* Costo Consumo Interno */}
                                <td className="py-3.5 text-center text-rose-600/80 dark:text-rose-400/80 font-bold text-xs">
                                  {itemConsumedCost > 0 ? `-${formatCurrency(itemConsumedCost)}` : formatCurrency(0)}
                                </td>

                                {/* Potencial Restante */}
                                <td className="py-3.5 text-center font-semibold text-blue-600 text-xs">
                                  {formatCurrency(itemPotential)}
                                </td>

                                {/* Utilidad Proyectada */}
                                <td className="py-3.5 text-center pr-6 font-bold">
                                  <span className={`inline-flex flex-col items-center px-2 py-0.5 rounded-lg text-xs ${
                                    itemProjectedProfit >= 0
                                      ? "text-emerald-700 dark:text-emerald-400 bg-emerald-500/5 border border-emerald-500/10"
                                      : "text-rose-700 dark:text-rose-400 bg-rose-500/5 border border-rose-500/10"
                                  }`}>
                                    <span>{formatCurrency(itemProjectedProfit)}</span>
                                    <span className="text-[9px] font-bold opacity-85">({itemProjectedMargin.toFixed(1)}%)</span>
                                  </span>
                                </td>
                              </>
                            )
                          )}

                          {!isPhysical && (
                            <td className="py-3.5 text-center pr-6 font-semibold text-foreground">
                              {formatCurrency(item.sellingPrice)}
                            </td>
                          )}
                        </tr>
                      )
                    })}
                  </tbody>
                  {isPhysical && batch.items.length > 0 && (
                    <tfoot>
                      <tr className="border-t border-border/80 bg-muted/20 font-bold text-foreground">
                        <td className="py-3.5 pl-6" />
                        <td className="py-3.5 pl-2" />
                        <td className="py-3.5 pl-2 text-left font-black text-xs uppercase tracking-wider">Total Lote</td>
                        {activeTab === "quantities" ? (
                          <>
                            <td className="py-3.5 text-center text-xs text-muted-foreground font-normal">-</td>
                            <td className="py-3.5 text-center text-xs text-muted-foreground font-normal">-</td>
                            <td className="py-3.5 text-center text-sm font-black text-foreground">
                              <div className="flex flex-col items-center justify-center">
                                <span>
                                  {shareSameUnit ? (
                                    (() => {
                                      const factor = Number(itemsWithRaw[0].rawMaterials?.[0]?.quantity) || 1;
                                      const packs = Math.floor(totalRawInitial / factor);
                                      const loose = totalRawInitial % factor;
                                      const container = getCommonContainer(packs);
                                      return loose > 0 ? `${packs} ${container} y ${loose} ${commonUnit}` : `${packs} ${container}`;
                                    })()
                                  ) : (
                                    <>
                                      {batch.items.reduce((s, i) => s + i.quantity, 0)}{" "}
                                      <span className="text-[10px] text-muted-foreground font-normal">
                                        {getCommonContainer(batch.items.reduce((s, i) => s + i.quantity, 0))}
                                      </span>
                                    </>
                                  )}
                                </span>
                                {shareSameUnit && (
                                  <span className="text-[10px] text-muted-foreground font-medium whitespace-nowrap">
                                    ({totalRawInitial} {commonUnit})
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3.5 text-center text-sm font-black text-amber-600">
                              <div className="flex flex-col items-center justify-center">
                                <span>
                                  {shareSameUnit ? (
                                    (() => {
                                      const factor = Number(itemsWithRaw[0].rawMaterials?.[0]?.quantity) || 1;
                                      const roundedSold = Math.round(totalRawSold);
                                      const packs = Math.floor(roundedSold / factor);
                                      const loose = roundedSold % factor;
                                      const container = getCommonContainer(packs);
                                      return loose > 0 ? `${packs} ${container} y ${loose} ${commonUnit}` : `${packs} ${container}`;
                                    })()
                                  ) : (
                                    <>
                                      {batch.items.reduce((s, i) => s + i.soldQuantity, 0)}{" "}
                                      <span className="text-[10px] text-muted-foreground font-normal">
                                        {getCommonContainer(batch.items.reduce((s, i) => s + i.soldQuantity, 0))}
                                      </span>
                                    </>
                                  )}
                                </span>
                                {shareSameUnit && (
                                  <span className="text-[10px] text-muted-foreground font-medium whitespace-nowrap">
                                    ({totalRawSold} {commonUnit})
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3.5 text-center text-sm font-black text-violet-600 dark:text-violet-400">
                              <div className="flex flex-col items-center justify-center">
                                <span>
                                  {shareSameUnit ? (
                                    (() => {
                                      const factor = Number(itemsWithRaw[0].rawMaterials?.[0]?.quantity) || 1;
                                      const roundedConsumed = Math.round(totalRawConsumed);
                                      const packs = Math.floor(roundedConsumed / factor);
                                      const loose = roundedConsumed % factor;
                                      const container = getCommonContainer(packs);
                                      return loose > 0 ? `${packs} ${container} y ${loose} ${commonUnit}` : `${packs} ${container}`;
                                    })()
                                  ) : (
                                    <>
                                      {batch.items.reduce((s, i) => s + i.internalConsumptionQuantity, 0)}{" "}
                                      <span className="text-[10px] text-muted-foreground font-normal">
                                        {getCommonContainer(batch.items.reduce((s, i) => s + i.internalConsumptionQuantity, 0))}
                                      </span>
                                    </>
                                  )}
                                </span>
                                {shareSameUnit && (
                                  <span className="text-[10px] text-muted-foreground font-medium whitespace-nowrap">
                                    ({totalRawConsumed} {commonUnit})
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3.5 text-center pr-6 text-sm font-black text-emerald-600 dark:text-emerald-400">
                              <div className="flex flex-col items-center justify-center">
                                <span>
                                  {shareSameUnit ? (
                                    (() => {
                                      const factor = Number(itemsWithRaw[0].rawMaterials?.[0]?.quantity) || 1;
                                      const packs = Math.floor(totalRawRemaining / factor);
                                      const loose = totalRawRemaining % factor;
                                      const container = getCommonContainer(packs);
                                      return loose > 0 ? `${packs} ${container} y ${loose} ${commonUnit}` : `${packs} ${container}`;
                                    })()
                                  ) : (
                                    <>
                                      {batch.items.reduce((s, i) => s + i.remainingQuantity + (Number(i.partialUnitsRemaining ?? 0) > 0 ? 1 : 0), 0)}{" "}
                                      <span className="text-[10px] text-muted-foreground font-normal">
                                        {getCommonContainer(batch.items.reduce((s, i) => s + i.remainingQuantity + (Number(i.partialUnitsRemaining ?? 0) > 0 ? 1 : 0), 0))}
                                      </span>
                                    </>
                                  )}
                                </span>
                                {shareSameUnit && (
                                  <span className="text-[10px] text-muted-foreground font-medium whitespace-nowrap">
                                    ({totalRawRemaining} {commonUnit})
                                  </span>
                                )}
                              </div>
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="py-3.5 text-center text-sm font-black text-foreground">
                              {formatCurrency(financials?.totalCost || 0)}
                            </td>
                            <td className="py-3.5 text-center text-sm font-black text-amber-600">
                              {formatCurrency(financials?.realizedRevenue || 0)}
                            </td>
                            <td className="py-3.5 text-center text-sm font-black text-rose-600 dark:text-rose-400">
                              {formatCurrency(batch.items.reduce((s, i) => {
                                const factor = i.rawMaterials?.[0]?.quantity ?? 1
                                return s + i.unitCost * factor * i.internalConsumptionQuantity
                              }, 0))}
                            </td>
                            <td className="py-3.5 text-center text-sm font-black text-blue-600">
                              {formatCurrency(financials?.remainingPotential || 0)}
                            </td>
                            <td className="py-3.5 text-center pr-6 font-black text-sm">
                              <span className={`inline-flex flex-col items-center ${
                                (financials?.projectedProfit || 0) >= 0
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-rose-600 dark:text-rose-400"
                              }`}>
                                <span>{formatCurrency(financials?.projectedProfit || 0)}</span>
                                <span className="text-[9px] font-bold">({financials?.projectedMargin.toFixed(1) || "0.0"}%)</span>
                              </span>
                            </td>
                          </>
                        )}
                      </tr>
                    </tfoot>
                  )}
                </table>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Summary Row (Physical only) */}
        {isPhysical && batch.items.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {activeTab === "quantities" ? (
              [
                { 
                  label: "Total Inicial", 
                  value: shareSameUnit ? (() => {
                    const factor = Number(itemsWithRaw[0].rawMaterials?.[0]?.quantity) || 1;
                    const packs = Math.floor(totalRawInitial / factor);
                    const loose = totalRawInitial % factor;
                    const container = getCommonContainer(packs);
                    return loose > 0 ? `${packs} ${container} y ${loose} ${commonUnit}` : `${packs} ${container}`;
                  })() : `${batch.items.reduce((s, i) => s + i.quantity, 0)} ${getCommonContainer(batch.items.reduce((s, i) => s + i.quantity, 0))}`, 
                  subvalue: shareSameUnit ? `${totalRawInitial} ${commonUnit}` : undefined,
                  color: "text-foreground" 
                },
                { 
                  label: "Total Vendido", 
                  value: shareSameUnit ? (() => {
                    const factor = Number(itemsWithRaw[0].rawMaterials?.[0]?.quantity) || 1;
                    const roundedSold = Math.round(totalRawSold);
                    const packs = Math.floor(roundedSold / factor);
                    const loose = roundedSold % factor;
                    const container = getCommonContainer(packs);
                    return loose > 0 ? `${packs} ${container} y ${loose} ${commonUnit}` : `${packs} ${container}`;
                  })() : `${batch.items.reduce((s, i) => s + i.soldQuantity, 0)} ${getCommonContainer(batch.items.reduce((s, i) => s + i.soldQuantity, 0))}`, 
                  subvalue: shareSameUnit ? `${totalRawSold} ${commonUnit}` : undefined,
                  color: "text-amber-600" 
                },
                { 
                  label: "Total Consumo Int.", 
                  value: shareSameUnit ? (() => {
                    const factor = Number(itemsWithRaw[0].rawMaterials?.[0]?.quantity) || 1;
                    const roundedConsumed = Math.round(totalRawConsumed);
                    const packs = Math.floor(roundedConsumed / factor);
                    const loose = roundedConsumed % factor;
                    const container = getCommonContainer(packs);
                    return loose > 0 ? `${packs} ${container} y ${loose} ${commonUnit}` : `${packs} ${container}`;
                  })() : `${batch.items.reduce((s, i) => s + i.internalConsumptionQuantity, 0)} ${getCommonContainer(batch.items.reduce((s, i) => s + i.internalConsumptionQuantity, 0))}`, 
                  subvalue: shareSameUnit ? `${totalRawConsumed} ${commonUnit}` : undefined,
                  color: "text-violet-600 dark:text-violet-400" 
                },
                { 
                  label: "Total Restante", 
                  value: shareSameUnit ? (() => {
                    const factor = Number(itemsWithRaw[0].rawMaterials?.[0]?.quantity) || 1;
                    const packs = Math.floor(totalRawRemaining / factor);
                    const loose = totalRawRemaining % factor;
                    const container = getCommonContainer(packs);
                    return loose > 0 ? `${packs} ${container} y ${loose} ${commonUnit}` : `${packs} ${container}`;
                  })() : `${batch.items.reduce((s, i) => s + i.remainingQuantity + (Number(i.partialUnitsRemaining ?? 0) > 0 ? 1 : 0), 0)} ${getCommonContainer(batch.items.reduce((s, i) => s + i.remainingQuantity + (Number(i.partialUnitsRemaining ?? 0) > 0 ? 1 : 0), 0))}`, 
                  subvalue: shareSameUnit ? `${totalRawRemaining} ${commonUnit}` : undefined,
                  color: "text-emerald-600 dark:text-emerald-400" 
                },
              ].map((stat) => (
                <div key={stat.label} className="p-4 bg-muted/40 rounded-xl border border-border/40 shadow-2xs">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">{stat.label}</span>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className={`text-2xl font-black tracking-tight ${stat.color}`}>
                      {stat.value}
                    </span>
                    {stat.subvalue && (
                      <span className="text-xs text-muted-foreground font-medium">
                        ({stat.subvalue})
                      </span>
                    )}
                  </div>
                </div>
              ))
            ) : (
              [
                { label: "Total Inversión", value: formatCurrency(financials?.totalCost || 0), color: "text-foreground" },
                { label: "Ingresos Realizados", value: formatCurrency(financials?.realizedRevenue || 0), color: "text-amber-600" },
                { label: "Pérdida Consumo Int.", value: `-${formatCurrency(batch.items.reduce((s, i) => {
                  const factor = i.rawMaterials?.[0]?.quantity ?? 1
                  return s + i.unitCost * factor * i.internalConsumptionQuantity
                }, 0))}`, color: "text-rose-600 dark:text-rose-400" },
                { label: "Potencial Restante", value: formatCurrency(financials?.remainingPotential || 0), color: "text-blue-600" },
              ].map((stat) => (
                <div key={stat.label} className="p-4 bg-muted/40 rounded-xl border border-border/40 shadow-2xs">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">{stat.label}</span>
                  <span className={`text-2xl font-black tracking-tight mt-0.5 block ${stat.color}`}>
                    {stat.value}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
        {/* Help guide for calculations */}
        {isPhysical && (
          <Card className="border border-border bg-card shadow-2xs overflow-hidden transition-all duration-300">
            <CardHeader
              className="p-4 bg-muted/20 border-b border-border/40 flex flex-row items-center justify-between cursor-pointer select-none"
              onClick={() => setShowFormulaGuide(!showFormulaGuide)}
            >
              <div className="flex items-center gap-2">
                <div className="h-7 w-7 rounded-lg bg-primary/5 text-primary flex items-center justify-center">
                  <HugeiconsIcon icon={AlertCircleIcon} className="h-4 w-4" />
                </div>
                <div>
                  <CardTitle className="text-sm font-bold text-foreground">Guía de Fórmulas y Auditoría de Cálculos</CardTitle>
                  <p className="text-[11px] text-muted-foreground">Entiende el desglose matemático detrás de cada métrica consolidada e individual</p>
                </div>
              </div>
              <button
                type="button"
                className="text-xs font-bold text-primary hover:underline underline-offset-2 focus:outline-none"
              >
                {showFormulaGuide ? "Ocultar guía" : "Ver guía de fórmulas"}
              </button>
            </CardHeader>
            {showFormulaGuide && (
              <CardContent className="p-5 space-y-4 text-xs leading-relaxed animate-in slide-in-from-top-2 duration-300">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-3">
                    <h3 className="font-bold text-foreground uppercase tracking-wider text-[10px]">Cálculos de la Fila del Artículo (Auditoría Individual)</h3>
                    <ul className="space-y-2">
                      <li className="p-3 bg-muted/30 rounded-xl border border-border/30">
                        <span className="font-bold text-foreground block mb-0.5">💸 Inversión por Artículo</span>
                        <div className="flex flex-col gap-1.5">
                          <div className="flex flex-col gap-0.5">
                            <span className="text-[10px] text-muted-foreground">Estándar:</span>
                            <code className="text-primary font-bold text-[10px] bg-primary/5 px-1.5 py-0.5 rounded w-max">Costo Unitario × Cantidad Inicial</code>
                          </div>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-[10px] text-muted-foreground">Con Materia Prima:</span>
                            <code className="text-primary font-bold text-[10px] bg-primary/5 px-1.5 py-0.5 rounded w-max">Costo Unitario × Factor × Cantidad Inicial</code>
                          </div>
                        </div>
                        <p className="text-muted-foreground text-[10px] mt-2">Representa el capital total invertido para adquirir las unidades ingresadas de este producto en particular.</p>
                      </li>
                      <li className="p-3 bg-muted/30 rounded-xl border border-border/30">
                        <span className="font-bold text-foreground block mb-0.5">✅ Ingresos Realizados por Artículo</span>
                        <div className="flex flex-col gap-1.5">
                          <div className="flex flex-col gap-0.5">
                            <span className="text-[10px] text-muted-foreground">Estándar:</span>
                            <code className="text-primary font-bold text-[10px] bg-primary/5 px-1.5 py-0.5 rounded w-max">Precio de Venta × Cantidad Vendida</code>
                          </div>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-[10px] text-muted-foreground">Con Materia Prima:</span>
                            <code className="text-primary font-bold text-[10px] bg-primary/5 px-1.5 py-0.5 rounded w-max">Precio de Venta × Factor × Cantidad Vendida</code>
                          </div>
                        </div>
                        <p className="text-muted-foreground text-[10px] mt-2">Los ingresos reales facturados por la venta directa de unidades a clientes finales (excluye cualquier consumo interno).</p>
                      </li>
                      <li className="p-3 bg-muted/30 rounded-xl border border-border/30">
                        <span className="font-bold text-foreground block mb-0.5">💜 Costo de Consumo Interno por Artículo</span>
                        <div className="flex flex-col gap-1.5">
                          <div className="flex flex-col gap-0.5">
                            <span className="text-[10px] text-muted-foreground">Estándar:</span>
                            <code className="text-primary font-bold text-[10px] bg-primary/5 px-1.5 py-0.5 rounded w-max">Costo Unitario × Cantidad Consumo Interno</code>
                          </div>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-[10px] text-muted-foreground">Con Materia Prima:</span>
                            <code className="text-primary font-bold text-[10px] bg-primary/5 px-1.5 py-0.5 rounded w-max">Costo Unitario × Factor × Cantidad Consumo Interno</code>
                          </div>
                        </div>
                        <p className="text-muted-foreground text-[10px] mt-2">El valor monetario de costo absorbido por la empresa debido al autoconsumo. Representa una pérdida neta directa de inversión de capital que no generará ingresos.</p>
                      </li>
                    </ul>
                  </div>
                  <div className="space-y-3">
                    <h3 className="font-bold text-foreground uppercase tracking-wider text-[10px]">&nbsp;</h3>
                    <ul className="space-y-2">
                      <li className="p-3 bg-muted/30 rounded-xl border border-border/30">
                        <span className="font-bold text-foreground block mb-0.5">🔮 Potencial Restante por Artículo</span>
                        <div className="flex flex-col gap-1.5">
                          <div className="flex flex-col gap-0.5">
                            <span className="text-[10px] text-muted-foreground">Estándar:</span>
                            <code className="text-primary font-bold text-[10px] bg-primary/5 px-1.5 py-0.5 rounded w-max">Precio de Venta × Cantidad Restante</code>
                          </div>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-[10px] text-muted-foreground">Con Materia Prima:</span>
                            <code className="text-primary font-bold text-[10px] bg-primary/5 px-1.5 py-0.5 rounded w-max">Precio de Venta × (Cantidad Restante × Factor + Unidades Sueltas)</code>
                          </div>
                        </div>
                        <p className="text-muted-foreground text-[10px] mt-2">El ingreso bruto remanente esperado si todas las unidades activas en almacén se venden al precio actual.</p>
                      </li>
                      <li className="p-3 bg-muted/30 rounded-xl border border-border/30">
                        <span className="font-bold text-foreground block mb-0.5">📊 Utilidad y Margen Proyectados por Artículo</span>
                        <div className="space-y-1 mt-0.5">
                          <div>
                            <span className="text-[10px] text-muted-foreground mr-1">Utilidad:</span>
                            <code className="text-primary font-bold text-[10px] bg-primary/5 px-1.5 py-0.5 rounded">(Ingresos Realizados + Potencial Restante) − Inversión Total</code>
                          </div>
                          <div>
                            <span className="text-[10px] text-muted-foreground mr-1">Margen %:</span>
                            <code className="text-primary font-bold text-[10px] bg-primary/5 px-1.5 py-0.5 rounded">(Utilidad Proyectada / Inversión Total) × 100</code>
                          </div>
                        </div>
                        <p className="text-muted-foreground text-[10px] mt-1">La rentabilidad neta esperada que el producto reportará una vez se agote el stock disponible, midiendo de manera justa la ganancia comercial frente al costo.</p>
                      </li>
                    </ul>
                  </div>
                </div>
                <div className="p-3 bg-indigo-500/5 rounded-xl border border-indigo-500/10 text-[11px] text-indigo-700 dark:text-indigo-400 font-medium">
                  💡 <strong>¿Cómo auditar la consistencia matemática?</strong> La fila de <strong>Total Lote</strong> al final de la tabla financiera suma exactamente los valores de todas las filas. A su vez, estos totales acumulados de la tabla coinciden al 100% con los valores que ves en la grilla superior de 4 tarjetas del lote. Esto garantiza la total transparencia y veracidad de cada centavo reportado.
                </div>
              </CardContent>
            )}
          </Card>
        )}

      </div>
    </PermissionGuard>
  )
}
