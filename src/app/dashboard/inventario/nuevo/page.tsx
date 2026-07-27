"use client"

import React, { useState, useMemo, useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  PackageIcon,
  Add01Icon,
  AlertCircleIcon,
  ArrowDown01Icon,
  Delete02Icon,
  Tick02Icon,
  Cancel01Icon,
  ArrowLeft01Icon,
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
  components?: any[]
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
  id: string
  articleId: string
  quantity: string
  unitCost: string
  sellingPrice: string
}

export default function NuevoInventarioPage() {
  const router = useRouter()
  const [selectedArticlesMap, setSelectedArticlesMap] = useState<Record<number, Article | null>>({})
  const [allStocks, setAllStocks] = useState<any[]>([])
  const [isLoaded, setIsLoaded] = useState(false)
  const [activeUser, setActiveUser] = useState("Usuario Autenticado")

  // Form general metadata
  const [formName, setFormName] = useState("")
  const [formType, setFormType] = useState<"PHYSICAL" | "SERVICE">("PHYSICAL")
  const [formStatus, setFormStatus] = useState<"DRAFT" | "PUBLISHED">("PUBLISHED")
  const [formError, setFormError] = useState("")

  // Dynamic card state
  const [formItems, setFormItems] = useState<FormBatchItemRow[]>([
    { id: "row-1", articleId: "", quantity: "", unitCost: "", sellingPrice: "" },
  ])

  // Load active user metadata on mount
  useEffect(() => {
    if (typeof window !== "undefined") {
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
        // Fallback silently
      }
      setIsLoaded(true)
    }
  }, [])

  useEffect(() => {
    setFormItems([{ id: `row-${Date.now()}-${Math.random()}`, articleId: "", quantity: "", unitCost: "", sellingPrice: "" }])
    setSelectedArticlesMap({})
  }, [formType])

  // Lazy-load stocks consolidates under-demand for recipe validation
  const ensureStocksLoaded = async () => {
    if (allStocks.length === 0) {
      try {
        const stocksRes = await api.get("/inventory/stocks")
        setAllStocks(stocksRes.data || [])
      } catch (err) {
        console.log("Error loading stocks for BOM checks:", err)
      }
    }
  }

  // Check if any composite article in the form is missing its required ingredients
  const hasMissingIngredients = useMemo(() => {
    return formItems.some((row, idx) => {
      if (!row.articleId) return false
      const qty = parseInt(row.quantity) || 0
      if (qty <= 0) return false

      const matchedArt = selectedArticlesMap[idx]
      const isComposite = matchedArt && matchedArt.components && matchedArt.components.length > 0
      if (!isComposite) return false

      let missing = false
      matchedArt.components?.forEach((comp: any) => {
        const requiredQty = qty * comp.quantity
        const matchingStock = allStocks.find(s => s.articleId === comp.componentId)
        const factor = matchingStock?.rawMaterials?.[0]?.quantity ?? 1
        const availableQty = matchingStock ? (matchingStock.currentStock * factor) : 0
        if (availableQty < requiredQty) {
          missing = true
        }
      })
      return missing
    })
  }, [formItems, selectedArticlesMap, allStocks])

  const addRow = () => {
    setFormItems([
      ...formItems,
      { id: `row-${Date.now()}-${Math.random()}`, articleId: "", quantity: "", unitCost: "", sellingPrice: "" },
    ])
  }

  // Remove row/card
  const removeRow = (index: number) => {
    if (formItems.length === 1) {
      setFormItems([{
        id: formItems[0].id,
        articleId: "",
        quantity: "",
        unitCost: "",
        sellingPrice: ""
      }])
      setSelectedArticlesMap({ 0: null })
      setFormError("")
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
    const updated = [...formItems]
    updated[index][field] = value

    // If changing the article, try to fetch its latest active price as a template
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
        const fullDetails = detailsRes.data
        setSelectedArticlesMap((prev) => ({ ...prev, [index]: { ...articleData, ...fullDetails } }))
        
        // If it's a composite article, load stocks consolidates under-demand for warnings
        if (fullDetails.components && fullDetails.components.length > 0) {
          ensureStocksLoaded()
        }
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

  // Save handler
  const handleSaveBatch = async (e: React.FormEvent) => {
    e.preventDefault()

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
        setFormError(`El artículo "${articleName}" está duplicado. Reagrúpalo en un solo bloque.`)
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
      status: formStatus,
      items: payloadItems,
    }

    try {
      await api.post("/inventory/batches", payload)
      router.push("/dashboard/inventario")
    } catch (err: any) {
      console.log("Error saving inventory batch:", err)
      setFormError(
        err.response?.data?.message || 
        "Error al intentar guardar el lote de inventario en el servidor."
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
      <div className="flex h-[50vh] items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  return (
    <div className="flex-1 space-y-6 pb-12 animate-in fade-in duration-300">
      {/* Back link & Title Header */}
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
          Registrar Lote de Entrada
        </h1>
        <p className="text-muted-foreground mt-1">
          Da entrada a mercancías físicas o servicios al inventario. El sistema actualizará costos y precios de catálogo.
        </p>
      </div>

      {formError && (
        <div className="p-4 bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-400 rounded-xl text-sm flex items-start gap-2.5 max-w-4xl">
          <HugeiconsIcon icon={AlertCircleIcon} className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{formError}</span>
        </div>
      )}

      {/* Nota Informativa sobre Catálogo Comercial */}
      <div className="p-4 bg-indigo-500/10 border border-indigo-500/20 text-indigo-700 dark:text-indigo-300 rounded-xl text-xs flex items-start gap-2.5 max-w-4xl">
        <HugeiconsIcon icon={AlertCircleIcon} className="h-5 w-5 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold block mb-0.5">Asignación Exclusiva al Catálogo Comercial</span>
          <span>
            El stock del inventario se asigna exclusivamente a los **artículos** del catálogo comercial comercializable.
            Las materias primas **no** se cargan directamente en este módulo; en su lugar, se administran como recetas (BOM)
            dentro de los artículos compuestos y se deducen de forma consolidada al venderlos.
          </span>
        </div>
      </div>

      {/* Main Grid: Forms on left, summaries on right */}
      <form onSubmit={handleSaveBatch} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Side: General Fields & Items list */}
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
                  required
                />
              </div>

              {/* Type Select */}
              <div className="space-y-1.5">
                <label htmlFor="batchType" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                  Tipo de Lote *
                </label>
                <div className="relative">
                  <select
                    id="batchType"
                    className="appearance-none w-full h-11 rounded-xl border border-border bg-background pl-3 pr-10 text-sm font-bold focus:outline-none focus:ring-1 focus:ring-primary/40 text-foreground cursor-pointer"
                    value={formType}
                    onChange={(e) => setFormType(e.target.value as "PHYSICAL" | "SERVICE")}
                    required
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
                  Estado Inicial *
                </label>
                <div className="relative">
                  <select
                    id="batchStatus"
                    className="appearance-none w-full h-11 rounded-xl border border-border bg-background pl-3 pr-10 text-sm font-bold focus:outline-none focus:ring-1 focus:ring-primary/40 text-foreground cursor-pointer"
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as "DRAFT" | "PUBLISHED")}
                    required
                  >
                    <option value="PUBLISHED">Publicado (Inicia existencias y precios)</option>
                    <option value="DRAFT">Borrador (No afecta stock/precios hasta publicar)</option>
                  </select>
                  <HugeiconsIcon icon={ArrowDown01Icon} className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                </div>
              </div>

              {/* Automatic Metadata Info boxes */}
              <div className="p-3 bg-muted/40 rounded-xl border border-border/50 text-xs">
                <span className="text-muted-foreground font-semibold block uppercase tracking-wider text-[9px]">Fecha y Hora de Creación</span>
                <span className="font-bold text-foreground mt-0.5 block">Automática al guardar el lote</span>
              </div>
              <div className="p-3 bg-muted/40 rounded-xl border border-border/50 text-xs">
                <span className="text-muted-foreground font-semibold block uppercase tracking-wider text-[9px]">Responsable / Creador</span>
                <span className="font-bold text-foreground mt-0.5 block">{activeUser} (Tu usuario)</span>
              </div>
            </CardContent>
          </Card>

          {/* Section: Dynamic Card List */}
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">Artículos a Registrar en el Lote</h3>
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

              // Validar ingredientes faltantes si el artículo es compuesto
              const isComposite = matchedArt && matchedArt.components && matchedArt.components.length > 0
              const missingIngredients: { name: string; required: number; available: number; uom: string }[] = []

              if (isComposite && qty > 0) {
                matchedArt.components?.forEach((comp: any) => {
                  const requiredQty = qty * comp.quantity
                  const matchingStock = allStocks.find(s => s.articleId === comp.componentId)
                  const compFactor = matchingStock?.rawMaterials?.[0]?.quantity ?? 1
                  const availableQty = matchingStock ? (matchingStock.currentStock * compFactor) : 0
                  const uom = matchingStock?.rawMaterials?.[0]?.rawMaterial?.unitOfMeasure || "und"
                  if (availableQty < requiredQty) {
                    missingIngredients.push({
                      name: comp.component?.name || matchingStock?.name || "Ingrediente",
                      required: requiredQty,
                      available: availableQty,
                      uom: uom,
                    })
                  }
                })
              }

              return (
                <Card key={row.id} className="border border-border bg-card shadow-xs relative !overflow-visible transition-all duration-200 hover:border-primary/20">
                  {/* Card Header Toolbar with select and delete */}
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
                          extraParams={
                            formType === "PHYSICAL"
                              ? { excludeType: "SERVICE", status: "active" }
                              : { type: "SERVICE", status: "active" }
                          }
                          value={row.articleId}
                          onChange={(val, articleData) => updateRowField(index, "articleId", val, articleData)}
                          renderOption={(opt) => (
                            <span className="flex justify-between w-full">
                              <span>{opt.name} ({opt.sku})</span>
                            </span>
                          )}
                        />
                      </div>
                    </div>

                    {/* Metadata summary badges */}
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

                    {/* Close / Remove row */}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => removeRow(index)}
                      className="absolute top-3 right-3 sm:relative sm:top-auto sm:right-auto h-8 w-8 p-0 rounded-lg hover:bg-rose-500/10 text-muted-foreground hover:text-rose-600"
                    >
                      <HugeiconsIcon icon={Cancel01Icon} className="h-4.5 w-4.5" />
                    </Button>
                  </div>

                  {/* Card Body: Large Spacious Fields */}
                  <CardContent className="p-5 space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {/* Cantidad Input (Only physical lot needs stock quantity) */}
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
                            required
                          />
                          {matchedArt && (
                            <div className="flex flex-col gap-0.5 pl-0.5 mt-0.5">
                              <p className="text-[10px] text-muted-foreground">
                                Stock actual: <span className="font-semibold text-foreground">{matchedArt.currentStock} und</span>
                              </p>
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
                          {matchedArt && (
                            <p className="text-[10px] text-muted-foreground pl-0.5">
                              Tipo: <span className="font-semibold text-foreground">Servicio</span>
                            </p>
                          )}
                        </div>
                      )}

                      {/* Costo Unitario Input */}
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
                          required
                        />
                        {matchedArt && matchedArt.productionCost > 0 && (
                          <p className="text-[10px] text-muted-foreground pl-0.5">
                            Costo de catálogo: <span className="font-semibold text-foreground">{formatCurrency(matchedArt.productionCost)}</span>
                          </p>
                        )}
                      </div>

                      {/* Precio de Venta Input */}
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
                          required
                        />
                        {matchedArt && matchedArt.sellingPrice > 0 && (
                          <p className="text-[10px] text-muted-foreground pl-0.5">
                            Precio de catálogo: <span className="font-semibold text-foreground">{formatCurrency(matchedArt.sellingPrice)}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Alertas Visuales para Artículos Compuestos con Componentes Faltantes */}
                    {isComposite && missingIngredients.length > 0 && (
                      <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-400 text-xs font-bold space-y-1">
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <HugeiconsIcon icon={AlertCircleIcon} className="h-4 w-4 shrink-0" />
                          <span>⚠️ Alerta de Ingredientes Insuficientes para la Producción</span>
                        </div>
                        <ul className="list-disc pl-4 space-y-0.5 font-normal">
                          {missingIngredients.map((ing, i) => (
                            <li key={i}>
                              Ingrediente **{ing.name}**: Requerido: **{ing.required} {ing.uom}**, Disponible en stock: <span className="font-bold text-rose-600">{ing.available} {ing.uom}</span>.
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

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

        {/* Right Side: Financial summaries & actions */}
        <div className="space-y-6 lg:col-span-1">
          <Card className="border border-border bg-card shadow-sm sticky top-6">
            <CardHeader className="pb-3 border-b border-border/50">
              <CardTitle className="text-sm font-bold text-foreground uppercase tracking-wider">
                Resumen de Costos del Lote
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-5 space-y-5">
              {/* Financial calculations list */}
              <div className="space-y-3.5 text-sm">
                <div className="flex justify-between items-center text-muted-foreground">
                  <span>Artículos seleccionados:</span>
                  <span className="font-bold text-foreground">{summary.distinctItems}</span>
                </div>

                {formType === "PHYSICAL" && (
                  <div className="flex justify-between items-center text-muted-foreground">
                    <span>Total unidades a ingresar:</span>
                    <span className="font-bold text-foreground">{summary.totalUnits} und</span>
                  </div>
                )}

                <div className="border-t border-border/50 my-2" />

                {formType === "PHYSICAL" ? (
                  <div className="flex justify-between items-center text-muted-foreground">
                    <span>Inversión del Lote (Costo):</span>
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
                  <span className="text-muted-foreground">Margen Promedio Lote:</span>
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
                  disabled={formItems.some((i) => !i.articleId || (formType === "PHYSICAL" && !i.quantity)) || hasMissingIngredients}
                >
                  <HugeiconsIcon icon={Tick02Icon} className="h-4.5 w-4.5" />
                  Guardar Lote de Inventario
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
