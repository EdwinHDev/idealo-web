"use client"

import React, { useState, useMemo, useEffect } from "react"
import Link from "next/link"
import { useRouter, useParams } from "next/navigation"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  PackageIcon,
  AlertCircleIcon,
  ArrowDown01Icon,
  Delete02Icon,
  Tick02Icon,
  Cancel01Icon,
  ArrowLeft01Icon,
  Add01Icon,
} from "@hugeicons/core-free-icons"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { SearchableSelect } from "@/components/ui/searchable-select"

import { api, getAvatarUrl } from "@/lib/api"

interface Article {
  id: string
  sku: string
  name: string
  description?: string | null
  type: "PRODUCT" | "SERVICE" | "RAW_MATERIAL"
  status: "active" | "inactive"
  imageUrl?: string | null
  categoryId: string
  category?: string
  currentStock: number
  sellingPrice: number
  productionCost: number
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

interface FormBatchItemRow {
  articleId: string
  quantity: string
  unitCost: string
  sellingPrice: string
}

export default function EditarInventarioPage() {
  const router = useRouter()
  const params = useParams()
  const id = params.id as string

  const [selectedArticlesMap, setSelectedArticlesMap] = useState<Record<number, Article | null>>({})
  const [isLoaded, setIsLoaded] = useState(false)
  const [activeUser, setActiveUser] = useState("Usuario Autenticado")
  const [hasSales, setHasSales] = useState(false)

  // Form general metadata
  const [formName, setFormName] = useState("")
  const [formType, setFormType] = useState<"PHYSICAL" | "SERVICE">("PHYSICAL")
  const [formStatus, setFormStatus] = useState<"DRAFT" | "PUBLISHED" | "PAUSED" | "DEPLETED" | "ARCHIVED">("PUBLISHED")
  const [formError, setFormError] = useState("")
  const [formSuccess, setFormSuccess] = useState("")

  // Form rows state
  const [formItems, setFormItems] = useState<FormBatchItemRow[]>([])

  // Load active user and existing batch details on mount
  useEffect(() => {
    const loadData = async () => {
      try {
        // 1. Fetch existing batch details
        const batchRes = await api.get(`/inventory/batches/${id}`)
        const batch = batchRes.data

        if (batch) {
          setFormName(batch.name)
          setFormType(batch.type)
          setFormStatus(batch.status)

          const initialMap: Record<number, Article | null> = {}
          
          // Map items to Form Rows and load details for each in parallel
          const mappedItems = await Promise.all(
            (batch.items || []).map(async (item: any, idx: number) => {
              const hasConsumption = item.initialQuantity !== item.remainingQuantity
              if (hasConsumption) {
                setHasSales(true)
              }

              // Fetch detailed article specs (including name, SKU, components) for selectedArticlesMap
              try {
                const detailsRes = await api.get(`/articles/${item.articleId}`)
                initialMap[idx] = {
                  ...item.article,
                  ...detailsRes.data,
                }
              } catch (err) {
                initialMap[idx] = item.article || null
              }

              return {
                articleId: item.articleId,
                quantity: (item.initialQuantity || 0).toString(),
                unitCost: (item.costPrice || 0).toString(),
                sellingPrice: (item.sellingPrice || 0).toString(),
              }
            })
          )

          setSelectedArticlesMap(initialMap)
          setFormItems(mappedItems)
        }

        // Try to read active user
        try {
          const storedUser = localStorage.getItem("idealo_user") || localStorage.getItem("user")
          if (storedUser) {
            const parsed = JSON.parse(storedUser)
            if (parsed && parsed.firstName) {
              setActiveUser(`${parsed.firstName} ${parsed.lastName || ""}`.trim())
            } else if (parsed && parsed.nombres) {
              setActiveUser(`${parsed.nombres} ${parsed.apellidos || ""}`.trim())
            }
          }
        } catch (err) {
          // Fallback
        }

        setIsLoaded(true)
      } catch (err: any) {
        console.log("Error loading edit batch details:", err)
        setFormError(
          err.response?.data?.message || "Error al cargar la información del lote para edición."
        )
        setIsLoaded(true)
      }
    }

    if (id && typeof window !== "undefined") {
      loadData()
    }
  }, [id])

  // Add row
  const addRow = () => {
    if (hasSales) return
    setFormItems([
      ...formItems,
      { articleId: "", quantity: "", unitCost: "", sellingPrice: "" },
    ])
  }

  // Remove row
  const removeRow = (index: number) => {
    if (hasSales) return
    if (formItems.length === 1) {
      setFormError("Debes registrar al menos un artículo en el lote.")
      return
    }
    setFormItems(formItems.filter((_, i) => i !== index))
    setSelectedArticlesMap((prev) => {
      const copy = { ...prev }
      delete copy[index]
      const reindexed: Record<number, Article | null> = {}
      Object.entries(copy).forEach(([k, v]) => {
        const ki = parseInt(k)
        reindexed[ki > index ? ki - 1 : ki] = v
      })
      return reindexed
    })
  }

  // Update row helper
  const updateRowField = async (index: number, field: keyof FormBatchItemRow, value: string, articleData?: any) => {
    if (hasSales) return
    const updated = [...formItems]
    updated[index][field] = value

    // If changing the article, fetch its latest catalog selling price and recipe details
    if (field === "articleId" && value) {
      if (articleData) {
        setSelectedArticlesMap((prev) => ({ ...prev, [index]: articleData }))
      }
      try {
        const [priceRes, detailsRes] = await Promise.all([
          api.get(`/inventory/stocks/${value}/price`),
          api.get(`/articles/${value}`)
        ])
        if (priceRes.data !== undefined) {
          updated[index].sellingPrice = priceRes.data.toString()
        }
        setSelectedArticlesMap((prev) => ({ ...prev, [index]: { ...articleData, ...detailsRes.data } }))
      } catch (err) {
        // Fallback silently
      }
    } else if (field === "articleId" && !value) {
      setSelectedArticlesMap((prev) => ({ ...prev, [index]: null }))
    }
    setFormItems(updated)
  }

  // Reset errors on edit
  useEffect(() => {
    setFormError("")
  }, [formName, formItems])

  // Total summary calculations
  const summary = useMemo(() => {
    let distinctItems = 0
    let totalUnits = 0
    let totalCost = 0
    let totalSalesValuation = 0

    formItems.forEach((row, idx) => {
      if (row.articleId) {
        distinctItems++
        const qty = formType === "PHYSICAL" ? (parseInt(row.quantity) || 0) : 1
        const cost = parseFloat(row.unitCost) || 0
        const price = parseFloat(row.sellingPrice) || 0

        const matchedArt = selectedArticlesMap[idx]
        const factor = matchedArt?.rawMaterials?.[0]?.quantity ?? 1

        totalUnits += qty
        totalCost += qty * factor * cost
        totalSalesValuation += qty * factor * price
      }
    })

    const totalProfit = totalSalesValuation - totalCost
    const projectMargin = totalSalesValuation > 0 ? (totalProfit / totalSalesValuation) * 100 : 0

    return {
      distinctItems,
      totalUnits,
      totalCost,
      totalSalesValuation,
      projectMargin,
    }
  }, [formItems, formType, selectedArticlesMap])

  // Save changes handler
  const handleSaveChanges = async (e: React.FormEvent) => {
    e.preventDefault()

    if (hasSales) {
      setFormError("Este lote tiene consumos o ventas y no puede ser editado.")
      return
    }

    if (!formName.trim()) {
      setFormError("El nombre identificador del lote es obligatorio.")
      return
    }

    const payloadItems = []
    const selectedIds = new Set<string>()

    // Validate rows
    for (let i = 0; i < formItems.length; i++) {
      const row = formItems[i]
      if (!row.articleId) {
        setFormError(`Por favor, selecciona un artículo válido en la sección #${i + 1}.`)
        return
      }

      const matchedArt = selectedArticlesMap[i]
      const articleName = matchedArt?.name || 'Artículo'

      let qty: number | undefined = undefined
      if (formType === "PHYSICAL") {
        qty = parseInt(row.quantity)
        if (isNaN(qty) || qty <= 0) {
          setFormError(`La cantidad en la sección #${i + 1} ("${articleName}") debe ser un número entero mayor a cero.`)
          return
        }
      }

      const cost = parseFloat(row.unitCost)
      if (isNaN(cost) || cost < 0) {
        setFormError(`El costo unitario en la sección #${i + 1} debe ser un número positivo.`)
        return
      }

      const price = parseFloat(row.sellingPrice)
      if (isNaN(price) || price < 0) {
        setFormError(`El precio de venta en la sección #${i + 1} debe ser un número positivo.`)
        return
      }

      if (price < cost) {
        setFormError(`Alerta en sección #${i + 1}: El precio de venta ($${price}) es menor que el costo unitario ($${cost}) para "${articleName}". Esto causará pérdidas.`)
        return
      }

      if (selectedIds.has(row.articleId)) {
        setFormError(`El artículo "${articleName}" está duplicado en el lote. Agrúpalo en una sola fila.`)
        return
      }

      selectedIds.add(row.articleId)

      payloadItems.push({
        articleId: row.articleId,
        initialQuantity: qty,
        costPrice: cost,
        sellingPrice: price,
      })
    }

    if (payloadItems.length === 0) {
      setFormError("Debes agregar al menos un artículo al lote.")
      return
    }

    const payload = {
      name: formName.trim(),
      type: formType,
      status: formStatus as any,
      items: payloadItems,
    }

    try {
      await api.patch(`/inventory/batches/${id}`, payload)
      setFormSuccess("Lote de inventario actualizado exitosamente.")
      setTimeout(() => {
        router.push("/dashboard/inventario")
      }, 1500)
    } catch (err: any) {
      console.log("Error updating inventory batch:", err)
      setFormError(
        err.response?.data?.message || "Error al intentar guardar los cambios del lote en el servidor."
      )
    }
  }

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("es-US", {
      style: "currency",
      currency: "USD",
    }).format(val)
  }

  if (!isLoaded) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="text-center space-y-2">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent mx-auto"></div>
          <p className="text-xs text-muted-foreground font-semibold">Cargando detalles del lote...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex-1 space-y-6 pb-12 animate-in fade-in duration-300">
      {/* Back Link & Title Header */}
      <div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-2">
          <Link
            href="/dashboard/inventario"
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground font-bold transition-colors"
          >
            <HugeiconsIcon icon={ArrowLeft01Icon} className="h-4 w-4" />
            Volver a Inventario (Existencias)
          </Link>
          <span className="text-muted-foreground/30 text-xs hidden sm:inline">|</span>
          <Link
            href="/dashboard/inventario?tab=batches"
            className="inline-flex items-center gap-1 text-xs text-primary hover:underline font-bold transition-colors"
          >
            <HugeiconsIcon icon={PackageIcon} className="h-4 w-4" />
            Ver Lista de Lotes Creados
          </Link>
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-foreground flex items-center gap-2">
          <HugeiconsIcon icon={PackageIcon} className="h-8 w-8 text-primary" />
          Editar Lote de Entrada
        </h1>
        <p className="text-muted-foreground mt-1">
          Modifica los metadatos, artículos, cantidades o precios del lote de inventario seleccionado.
        </p>
      </div>

      {hasSales && (
        <div className="p-4 bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-400 rounded-xl text-sm flex items-start gap-2.5 max-w-4xl">
          <HugeiconsIcon icon={AlertCircleIcon} className="h-5 w-5 shrink-0 mt-0.5 animate-pulse" />
          <div>
            <span className="font-bold">Lote no editable: </span>
            <span>Este lote ya tiene parte de sus existencias vendidas o consumidas en órdenes. Por motivos de auditoría y consistencia FIFO, no se permite su modificación.</span>
          </div>
        </div>
      )}

      {formError && (
        <div className="p-4 bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-400 rounded-xl text-sm flex items-start gap-2.5 max-w-4xl">
          <HugeiconsIcon icon={AlertCircleIcon} className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{formError}</span>
        </div>
      )}

      {formSuccess && (
        <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-400 rounded-xl text-sm flex items-start gap-2.5 max-w-4xl">
          <HugeiconsIcon icon={Tick02Icon} className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{formSuccess}</span>
        </div>
      )}

      {/* Main Grid Forms */}
      <form onSubmit={handleSaveChanges} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Side fields */}
        <div className="lg:col-span-2 space-y-6">
          {/* Card 1: Batch Metadata */}
          <Card className="border border-border bg-card shadow-sm">
            <CardHeader className="pb-3 border-b border-border/50">
              <CardTitle className="text-sm font-bold text-foreground uppercase tracking-wider">
                Datos del Lote
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5 md:col-span-2">
                <label htmlFor="batchName" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                  Identificador o Nombre del Lote *
                </label>
                <Input
                  id="batchName"
                  placeholder="Ej. Entrada Proveedor - Lote Mayo B"
                  className="h-11 rounded-xl border-border bg-background text-sm font-bold text-foreground"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  disabled={hasSales}
                  required
                />
              </div>

              {/* Type Select (Always disabled when editing, as per backend rule) */}
              <div className="space-y-1.5">
                <label htmlFor="batchType" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                  Tipo de Lote (No modificable)
                </label>
                <div className="relative opacity-60">
                  <select
                    id="batchType"
                    className="appearance-none w-full h-11 rounded-xl border border-border bg-muted pl-3 pr-10 text-sm font-bold text-foreground cursor-not-allowed"
                    value={formType}
                    disabled
                  >
                    <option value="PHYSICAL">Productos Físicos (por Stock)</option>
                    <option value="SERVICE">Servicios (Stock Ilimitado)</option>
                  </select>
                  <HugeiconsIcon icon={ArrowDown01Icon} className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                </div>
              </div>

              {/* Status Select */}
              <div className="space-y-1.5">
                <label htmlFor="batchStatus" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                  Estado del Lote *
                </label>
                <div className="relative">
                  <select
                    id="batchStatus"
                    className="appearance-none w-full h-11 rounded-xl border border-border bg-background pl-3 pr-10 text-sm font-bold focus:outline-none focus:ring-1 focus:ring-primary/40 text-foreground cursor-pointer"
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as any)}
                    disabled={hasSales}
                    required
                  >
                    <option value="PUBLISHED">Publicado (Activo en ventas)</option>
                    <option value="PAUSED">Pausado (Existencias ocultas temporalmente)</option>
                    <option value="DRAFT">Borrador</option>
                    <option value="DEPLETED">Agotado</option>
                    <option value="ARCHIVED">Archivado</option>
                  </select>
                  <HugeiconsIcon icon={ArrowDown01Icon} className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                </div>
              </div>

              {/* Automatic Metadata Info */}
              <div className="p-3 bg-muted/40 rounded-xl border border-border/50 text-xs">
                <span className="text-muted-foreground font-semibold block uppercase tracking-wider text-[9px]">ID único del Lote</span>
                <span className="font-mono font-bold text-foreground mt-0.5 block text-xs">{id}</span>
              </div>
              <div className="p-3 bg-muted/40 rounded-xl border border-border/50 text-xs">
                <span className="text-muted-foreground font-semibold block uppercase tracking-wider text-[9px]">Editor de Lote</span>
                <span className="font-bold text-foreground mt-0.5 block">{activeUser}</span>
              </div>
            </CardContent>
          </Card>

          {/* Section: Dynamic Card List */}
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">Artículos Registrados en el Lote</h3>
              {!hasSales && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addRow}
                  className="h-9 rounded-xl text-xs font-bold gap-1 border-border bg-card hover:bg-muted"
                >
                  <HugeiconsIcon icon={Add01Icon} className="h-4 w-4" />
                  Agregar Artículo
                </Button>
              )}
            </div>

            {formItems.map((row, index) => {
              const matchedArt = selectedArticlesMap[index]
              const sku = matchedArt ? matchedArt.sku : ""
              const cat = matchedArt ? (typeof matchedArt.category === "object" && matchedArt.category ? (matchedArt.category as any).name : matchedArt.category) : ""
              const qty = formType === "PHYSICAL" ? (parseInt(row.quantity) || 0) : 1
              const cost = parseFloat(row.unitCost) || 0
              const price = parseFloat(row.sellingPrice) || 0
              
              const factor = matchedArt?.rawMaterials?.[0]?.quantity ?? 1
              const subtotal = qty * factor * cost
              const profit = factor * (price - cost)
              const margin = price > 0 ? ((price - cost) / price) * 100 : 0

              return (
                <Card key={index} className="border border-border bg-card shadow-xs relative !overflow-visible transition-all duration-200 hover:border-primary/20">
                  {/* Card Header */}
                  <div className="p-4 bg-muted/30 border-b border-border/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 flex-1 w-full sm:max-w-md">
                      {/* Live Image Preview or Placeholder */}
                      {matchedArt ? (
                        matchedArt.imageUrl ? (
                          <img
                            src={getAvatarUrl(matchedArt.imageUrl)}
                            alt={matchedArt.name}
                            className="h-10 w-10 rounded-lg object-cover border border-border bg-background shadow-2xs shrink-0"
                          />
                        ) : (
                          <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-indigo-500/10 to-purple-500/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shadow-2xs shrink-0">
                            <HugeiconsIcon icon={PackageIcon} className="h-5 w-5" />
                          </div>
                        )
                      ) : (
                        <div className="h-10 w-10 rounded-lg bg-muted/60 border border-border text-muted-foreground/40 flex items-center justify-center shadow-2xs shrink-0">
                          <HugeiconsIcon icon={PackageIcon} className="h-5 w-5 opacity-50" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">
                          Selecciona el Artículo #{index + 1} *
                        </label>
                        <SearchableSelect
                          fetchUrl="/articles"
                          placeholder="Buscar artículo en catálogo..."
                          valueKey="id"
                          labelKey="name"
                          extraParams={{ type: formType === "PHYSICAL" ? "PRODUCT" : "SERVICE", status: "active" }}
                          value={row.articleId}
                          initialValue={row.articleId || undefined}
                          initialLabel={matchedArt?.name || undefined}
                          onChange={(val, articleData) => updateRowField(index, "articleId", val, articleData)}
                          disabled={hasSales}
                        />
                      </div>
                    </div>

                    {/* Metadata badges */}
                    <div className="flex items-center gap-2">
                      {sku && (
                        <span className="inline-flex items-center rounded-full bg-primary/10 text-primary px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider font-mono">
                          {sku}
                        </span>
                      )}
                      {cat && (
                        <span className="inline-flex items-center rounded-full bg-muted border border-border/50 px-2.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                          {cat}
                        </span>
                      )}
                    </div>

                    {/* Close button */}
                    {!hasSales && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeRow(index)}
                        className="absolute top-3 right-3 sm:relative sm:top-auto sm:right-auto h-8 w-8 p-0 rounded-lg hover:bg-rose-500/10 text-muted-foreground hover:text-rose-600"
                      >
                        <HugeiconsIcon icon={Cancel01Icon} className="h-4.5 w-4.5" />
                      </Button>
                    )}
                  </div>

                  {/* Card Body */}
                  <CardContent className="p-5 space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {/* Cantidad Input */}
                      {formType === "PHYSICAL" ? (
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-foreground block">
                            Cantidad a Ingresar *
                          </label>
                          <Input
                            type="number"
                            placeholder="Ej. 100"
                            className="h-11 rounded-xl border-border bg-background text-sm font-bold text-foreground px-3"
                            value={row.quantity}
                            onChange={(e) => updateRowField(index, "quantity", e.target.value)}
                            disabled={hasSales}
                            required
                          />
                          {matchedArt && (
                            <div className="flex flex-col gap-0.5 pl-0.5 mt-0.5">
                              {matchedArt.rawMaterials && matchedArt.rawMaterials.length > 0 && qty > 0 && (
                                <p className="text-[10px] text-primary/95 font-semibold animate-in fade-in slide-in-from-top-1 duration-200">
                                  ✨ Equivale a <span className="font-bold text-primary dark:text-primary-foreground">{qty * Number(matchedArt.rawMaterials[0].quantity)}</span> {matchedArt.rawMaterials[0].rawMaterial?.unitOfMeasure || "unidades"} de <span className="font-bold">{matchedArt.rawMaterials[0].rawMaterial?.name}</span> en existencias.
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-1.5 opacity-60">
                          <label className="text-xs font-bold text-foreground block">
                            Cantidad
                          </label>
                          <div className="h-11 rounded-xl border border-border bg-muted/30 text-sm font-bold text-foreground px-3 flex items-center">
                            Ilimitado (Servicio)
                          </div>
                        </div>
                      )}

                      {/* Costo Unitario */}
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-foreground block">
                          Costo Unitario ($) *
                        </label>
                        <Input
                          type="number"
                          step="0.01"
                          placeholder="0.00"
                          className="h-11 rounded-xl border-border bg-background text-sm font-bold text-foreground px-3"
                          value={row.unitCost}
                          onChange={(e) => updateRowField(index, "unitCost", e.target.value)}
                          disabled={hasSales}
                          required
                        />
                      </div>

                      {/* Precio de Venta */}
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-foreground block">
                          Precio de Venta ($) *
                        </label>
                        <Input
                          type="number"
                          step="0.01"
                          placeholder="0.00"
                          className="h-11 rounded-xl border-border bg-background text-sm font-bold text-foreground px-3"
                          value={row.sellingPrice}
                          onChange={(e) => updateRowField(index, "sellingPrice", e.target.value)}
                          disabled={hasSales}
                          required
                        />
                      </div>
                    </div>

                    {/* Calculated row statistics */}
                    {row.articleId && (
                      <div className="pt-3 border-t border-border/40 flex items-center justify-between text-xs">
                        <div className="text-muted-foreground flex items-center gap-1">
                          {formType === "PHYSICAL" && (
                            <>
                              <span>Subtotal Inversión:</span>
                              <span className="font-bold text-foreground text-sm">{formatCurrency(subtotal)}</span>
                            </>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-muted-foreground">Margen unitario:</span>
                          <span className="font-semibold text-foreground">{formatCurrency(profit)}</span>
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-black ${
                              margin < 0
                                ? "bg-rose-500/10 text-rose-700 dark:text-rose-400"
                                : margin < 25
                                ? "bg-amber-500/10 text-amber-700 dark:text-amber-400"
                                : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                            }`}
                          >
                            {margin.toFixed(0)}% Margen
                          </span>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </div>

        {/* Right Side summary */}
        <div className="space-y-6 lg:col-span-1">
          <Card className="border border-border bg-card shadow-sm sticky top-6">
            <CardHeader className="pb-3 border-b border-border/50">
              <CardTitle className="text-sm font-bold text-foreground uppercase tracking-wider">
                Resumen de Costos del Lote
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-5 space-y-5">
              <div className="space-y-3.5 text-sm">
                <div className="flex justify-between items-center text-muted-foreground">
                  <span>Artículos en lote:</span>
                  <span className="font-bold text-foreground">{summary.distinctItems}</span>
                </div>

                {formType === "PHYSICAL" && (
                  <div className="flex justify-between items-center text-muted-foreground">
                     <span>Total unidades:</span>
                     <span className="font-bold text-foreground">{summary.totalUnits} und</span>
                  </div>
                )}

                <div className="border-t border-border/50 my-2" />

                {formType === "PHYSICAL" ? (
                  <div className="flex justify-between items-center text-muted-foreground">
                    <span>Inversión del Lote:</span>
                    <span className="font-bold text-foreground text-base text-primary font-black">{formatCurrency(summary.totalCost)}</span>
                  </div>
                ) : (
                  <div className="flex justify-between items-center text-muted-foreground">
                    <span>Costo total proyectado:</span>
                    <span className="font-bold text-foreground text-base text-primary font-black">{formatCurrency(summary.totalCost)}</span>
                  </div>
                )}

                {formType === "PHYSICAL" && (
                  <div className="flex justify-between items-center text-muted-foreground">
                    <span>Valor de Venta Proyectado:</span>
                    <span className="font-bold text-foreground">{formatCurrency(summary.totalSalesValuation)}</span>
                  </div>
                )}

                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Margen Promedio:</span>
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-black ${
                      summary.projectMargin < 0
                        ? "bg-rose-500/10 text-rose-700 dark:text-rose-400"
                        : summary.projectMargin < 25
                        ? "bg-amber-500/10 text-amber-700 dark:text-amber-400"
                        : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                    }`}
                  >
                    {summary.projectMargin.toFixed(1)}%
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-4 space-y-2.5">
                <Button
                  type="submit"
                  className="w-full h-11 rounded-xl font-bold text-sm tracking-wide shadow-sm gap-2"
                  disabled={hasSales || formItems.length === 0 || formItems.some((i) => !i.articleId || (formType === "PHYSICAL" && !i.quantity))}
                >
                  <HugeiconsIcon icon={Tick02Icon} className="h-4.5 w-4.5" />
                  Guardar Cambios del Lote
                </Button>

                <Link href="/dashboard/inventario" className="w-full block">
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full h-11 rounded-xl border-border text-sm font-semibold"
                  >
                    Cancelar
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </form>
    </div>
  )
}
