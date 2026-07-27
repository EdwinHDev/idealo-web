"use client"

import React, { useState, useMemo, useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  DeliveryReturnIcon,
  Add01Icon,
  AlertCircleIcon,
  ArrowDown01Icon,
  Tick02Icon,
  Cancel01Icon,
  Delete02Icon,
  ArrowLeft01Icon,
} from "@hugeicons/core-free-icons"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { SearchableSelect } from "@/components/ui/searchable-select"

// Interfaces
interface InternalConsumptionItem {
  id: string
  sku: string
  name: string
  quantity: number
}

interface Article {
  id: string
  articleId: string
  sku: string
  name: string
  currentStock: number
  sellingPrice: number
  type: "PRODUCT" | "SERVICE" | "RAW_MATERIAL"
  status: "active" | "inactive"
}

import { api } from "@/lib/api"

export default function NuevoConsumoPage() {
  const router = useRouter()
  // selectedArticlesMap caches article details by row index
  const [selectedArticlesMap, setSelectedArticlesMap] = useState<Record<number, Article | null>>({})
  const [isLoaded, setIsLoaded] = useState(false)
  const [formError, setFormError] = useState("")

  // Form Fields
  const [formReason, setFormReason] = useState<"test" | "sample" | "shrinkage" | "internal_use" | "other">("test")
  const [formNotas, setFormNotas] = useState("")
  const [formItems, setFormItems] = useState<{ id: string; quantity: string }[]>([
    { id: "", quantity: "" }
  ])

  const formType = "article"

  // Load catalogs from API (no-op now, components fetch lazily)
  useEffect(() => {
    if (typeof window !== "undefined") {
      setIsLoaded(true)
    }
  }, [])

  // Clear errors on change
  useEffect(() => {
    setFormError("")
  }, [formReason, formItems, formNotas])

  // Add Item Row
  const handleAddItemRow = () => {
    setFormItems([...formItems, { id: "", quantity: "" }])
  }

  // Remove Item Row
  const handleRemoveItemRow = (index: number) => {
    if (formItems.length === 1) {
      setFormItems([{ id: "", quantity: "" }])
      setSelectedArticlesMap({ 0: null })
    } else {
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
  }

  // Update Item Row
  const handleUpdateItemRow = (index: number, field: "id" | "quantity", value: string, articleData?: Article) => {
    const updated = [...formItems]
    updated[index][field] = value
    if (field === "id") {
      if (articleData) {
        setSelectedArticlesMap((prev) => ({ ...prev, [index]: articleData }))
      } else if (!value) {
        setSelectedArticlesMap((prev) => ({ ...prev, [index]: null }))
      }
    }
    setFormItems(updated)
  }

  // Submit Handler
  const handleRegisterConsumo = async (e: React.FormEvent) => {
    e.preventDefault()

    if (formItems.some(item => !item.id || !item.quantity)) {
      setFormError("Por favor completa todos los campos del listado de ítems.")
      return
    }

    const payloadItems = []
    const selectedIds = new Set<string>()

    // Validate stock and collect items
    for (let i = 0; i < formItems.length; i++) {
      const row = formItems[i]
      const qty = parseInt(row.quantity) || 0

      if (qty <= 0) {
        setFormError(`La cantidad en el renglón #${i + 1} debe ser mayor a cero.`)
        return
      }

      if (selectedIds.has(row.id)) {
        setFormError("No puedes duplicar el mismo artículo. Agrupa las cantidades.")
        return
      }
      selectedIds.add(row.id)

      const art = selectedArticlesMap[i]
      if (!art) {
        setFormError(`No se encontró el artículo seleccionado en el renglón #${i + 1}.`)
        return
      }
      // Check stock limit for products (skip for service lots as stock is unlimited)
      if (art.type === "PRODUCT" && qty > (art.currentStock || 0)) {
        setFormError(`Stock insuficiente para "${art.name}". Disponible: ${art.currentStock} und, Solicitado: ${qty} und.`)
        return
      }

      payloadItems.push({
        itemId: art.articleId,
        quantity: qty
      })
    }

    const payload = {
      reason: formReason,
      type: formType,
      notes: formNotas.trim() || undefined,
      items: payloadItems,
    }

    try {
      await api.post("/internal-consumption", payload)
      router.push("/dashboard/consumo-interno")
    } catch (err: any) {
      console.log("Error saving consumption log:", err)
      setFormError(
        err.response?.data?.message || 
        "Error al intentar registrar el consumo en el servidor."
      )
    }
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
      {/* Header */}
      <div>
        <Link
          href="/dashboard/consumo-interno"
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground font-bold transition-colors mb-2"
        >
          <HugeiconsIcon icon={ArrowLeft01Icon} className="h-4 w-4" />
          Volver a Consumo Interno
        </Link>
        <h1 className="text-3xl font-extrabold tracking-tight text-foreground flex items-center gap-2">
          <HugeiconsIcon icon={DeliveryReturnIcon} className="h-8 w-8 text-primary" />
          Registrar Consumo Interno
        </h1>
        <p className="text-muted-foreground mt-1">
          Crea una nueva baja de stock especificando los renglones y el motivo de consumo correspondiente.
        </p>
      </div>

      {/* Main Form Card */}
      <Card className="border border-border bg-card shadow-sm">
        <CardHeader className="border-b border-border/60">
          <CardTitle className="text-base font-bold text-foreground">Formulario de Baja de Stock</CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <form onSubmit={handleRegisterConsumo} className="space-y-6">
            {formError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-400 text-xs font-bold flex items-center gap-2">
                <HugeiconsIcon icon={AlertCircleIcon} className="h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                  Motivo *
                </label>
                <div className="relative">
                  <select
                    className="appearance-none w-full h-11 rounded-xl border border-border bg-background pl-3 pr-10 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-primary/40 text-foreground cursor-pointer"
                    value={formReason}
                    onChange={(e) => setFormReason(e.target.value as any)}
                  >
                    <option value="test">Pruebas de Calidad</option>
                    <option value="sample">Muestras de Cliente</option>
                    <option value="shrinkage">Desperdicio / Merma</option>
                    <option value="internal_use">Uso Interno</option>
                    <option value="other">Otros Motivos</option>
                  </select>
                  <HugeiconsIcon icon={ArrowDown01Icon} className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                </div>
              </div>
            </div>

            {/* List of Items */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-foreground block">
                  Renglones de Baja ({formItems.length})
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddItemRow}
                  className="rounded-lg h-7 px-2.5 font-bold text-[10px] gap-1"
                >
                  <HugeiconsIcon icon={Add01Icon} className="h-3 w-3" />
                  Agregar renglón
                </Button>
              </div>

              <div className="space-y-3">
                {formItems.map((item, idx) => {
                  const match = selectedArticlesMap[idx]
                  const availableStock = match ? match.currentStock : 0

                  return (
                    <div key={idx} className="flex gap-2 items-end bg-muted/20 border border-border/40 rounded-xl p-3.5 relative group">
                      <div className="flex-1 space-y-1">
                        <label className="text-[10px] text-muted-foreground font-semibold block">Seleccionar Elemento</label>
                        <SearchableSelect
                          fetchUrl="/inventory/stocks"
                          placeholder="Buscar artículo en inventario..."
                          valueKey="id"
                          labelKey="name"
                          value={item.id}
                          onChange={(val, articleData) => handleUpdateItemRow(idx, "id", val, articleData as any)}
                          renderOption={(opt) => (
                            <span className="flex justify-between w-full">
                              <span>{opt.name} ({opt.sku})</span>
                              <span className="text-xs text-muted-foreground ml-2">Stock: {opt.currentStock}</span>
                            </span>
                          )}
                        />
                      </div>

                      <div className="w-28 shrink-0 space-y-1">
                        <label className="text-[10px] text-muted-foreground font-semibold block">Cantidad de Baja</label>
                        <Input
                          type="number"
                          placeholder="Cant."
                          className="h-10 rounded-lg border-border bg-background text-xs font-bold"
                          value={item.quantity}
                          onChange={(e) => handleUpdateItemRow(idx, "quantity", e.target.value)}
                        />
                      </div>

                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => handleRemoveItemRow(idx)}
                        className="h-10 w-9 p-0 rounded-lg text-rose-600 hover:bg-rose-500/10 shrink-0"
                      >
                        <HugeiconsIcon icon={Delete02Icon} className="h-4 w-4" />
                      </Button>

                      {/* Stock availability indicator */}
                      {item.id && (
                        <div className="absolute top-1 right-3.5 text-[9px] font-bold text-muted-foreground">
                          Disponible: <span className="text-foreground">{availableStock}</span>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="space-y-1.5 pt-2">
              <label htmlFor="notas" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                Notas / Explicación Detallada del Consumo
              </label>
              <textarea
                id="notas"
                placeholder="Indica el motivo detallado de esta baja..."
                className="w-full min-h-[90px] p-3 text-sm rounded-xl border border-border bg-background focus:outline-none resize-y"
                value={formNotas}
                onChange={(e) => setFormNotas(e.target.value)}
              />
            </div>

            <div className="flex gap-3 pt-4 border-t border-border/40">
              <Link href="/dashboard/consumo-interno" className="flex-1">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full rounded-xl h-11 font-semibold text-xs text-muted-foreground"
                >
                  <HugeiconsIcon icon={Cancel01Icon} className="mr-1.5 h-4 w-4" />
                  Cancelar
                </Button>
              </Link>
              <Button
                type="submit"
                className="flex-1 rounded-xl h-11 font-bold text-xs gap-1.5"
              >
                <HugeiconsIcon icon={Tick02Icon} className="h-4 w-4" />
                Registrar y Descontar Stock
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
