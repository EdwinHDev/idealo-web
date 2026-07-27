"use client"

import React, { useState, useEffect } from "react"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { useCalculatorStore } from "../store/useCalculatorStore"
import { useExchangeRate } from "@/hooks/useExchangeRate"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Cancel01Icon,
  CopyIcon,
  Tick02Icon,
  Add01Icon,
  RefreshIcon,
  Coins01Icon,
} from "@hugeicons/core-free-icons"

type UnitType = "unidad" | "centimetros" | "metros" | "mililitros" | "litros" | "gramos" | "kilogramos"

const UNIT_LABELS: Record<UnitType, string> = {
  unidad: "Unidad (und)",
  centimetros: "Centímetros (cm)",
  metros: "Metros (m)",
  mililitros: "Mililitros (ml)",
  litros: "Litros (l)",
  gramos: "Gramos (g)",
  kilogramos: "Kilogramos (kg)",
}

const UNIT_SUFFIXES: Record<UnitType, string> = {
  unidad: "und",
  centimetros: "cm",
  metros: "m",
  mililitros: "ml",
  litros: "l",
  gramos: "g",
  kilogramos: "kg",
}

const UNIT_FAMILIES: Record<UnitType, string> = {
  unidad: "unidad",
  centimetros: "longitud",
  metros: "longitud",
  mililitros: "volumen",
  litros: "volumen",
  gramos: "peso",
  kilogramos: "peso",
}

const CONVERSION_FACTORS: Record<string, number> = {
  "metros->centimetros": 100,
  "centimetros->metros": 0.01,
  "litros->mililitros": 1000,
  "mililitros->litros": 0.001,
  "kilogramos->gramos": 1000,
  "gramos->kilogramos": 0.001,
}

export function CalculatorSheet() {
  const { isOpen, initialPrice, initialUnit, activeRowIndex, onApply, close } = useCalculatorStore()
  const { rate, setRate, fetchRate, convertToVES, isLoading } = useExchangeRate()

  const [selectedArticleId, setSelectedArticleId] = useState<string>("")
  const [articleName, setArticleName] = useState<string>("")
  const [basePrice, setBasePrice] = useState<string>("")
  const [baseUnit, setBaseUnit] = useState<UnitType>("unidad")
  const [requestedQty, setRequestedQty] = useState<string>("")
  const [requestedUnit, setRequestedUnit] = useState<UnitType>("unidad")
  const [copied, setCopied] = useState<boolean>(false)

  // Reset or pre-fill state when sheet opens
  useEffect(() => {
    if (isOpen) {
      setBasePrice(initialPrice ? initialPrice.toString() : "")
      setBaseUnit((initialUnit as UnitType) || "unidad")
      setRequestedUnit((initialUnit as UnitType) || "unidad")
      setRequestedQty("")
      setSelectedArticleId("")
      setArticleName("")
      setCopied(false)
    }
  }, [isOpen, initialPrice, initialUnit])

  // Extract base unit from selected article raw materials
  const handleArticleChange = (val: string, item: any) => {
    setSelectedArticleId(val)
    if (item) {
      setArticleName(item.name)
      setBasePrice(item.sellingPrice ? item.sellingPrice.toString() : "")
      
      let derivedUnit: UnitType = "unidad"
      if (item.rawMaterials && item.rawMaterials.length > 0) {
        derivedUnit = (item.rawMaterials[0].rawMaterial?.unitOfMeasure as UnitType) || "unidad"
      }
      setBaseUnit(derivedUnit)
      setRequestedUnit(derivedUnit)
    } else {
      setArticleName("")
      setBasePrice("")
      setBaseUnit("unidad")
      setRequestedUnit("unidad")
    }
  }

  // Conversion calculations
  const basePriceNum = parseFloat(basePrice) || 0
  const requestedQtyNum = parseFloat(requestedQty) || 0

  let conversionFactor = 1
  let isCompatible = true
  let equivalentQty = requestedQtyNum
  let totalUSD = 0

  if (baseUnit === requestedUnit) {
    conversionFactor = 1
    equivalentQty = requestedQtyNum
    totalUSD = requestedQtyNum * basePriceNum
  } else {
    const baseFamily = UNIT_FAMILIES[baseUnit]
    const reqFamily = UNIT_FAMILIES[requestedUnit]

    if (baseFamily && reqFamily && baseFamily === reqFamily) {
      const key = `${requestedUnit}->${baseUnit}`
      const factor = CONVERSION_FACTORS[key]
      if (factor !== undefined) {
        conversionFactor = factor
        equivalentQty = requestedQtyNum * factor
        totalUSD = equivalentQty * basePriceNum
      } else {
        isCompatible = false
      }
    } else {
      isCompatible = false
    }
  }

  const totalVES = convertToVES(totalUSD)

  const handleCopyWhatsApp = () => {
    const formattedUSD = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(totalUSD)
    const formattedVES = new Intl.NumberFormat("es-VE", { style: "currency", currency: "VES" }).format(totalVES)
    const unitPriceFormatted = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(basePriceNum)

    const text = `🧮 *Detalle de Cotización:*
───
*Material:* ${articleName || "Insumo Personalizado"}
*Cantidad:* ${requestedQty} ${UNIT_SUFFIXES[requestedUnit] || requestedUnit} ${baseUnit !== requestedUnit ? `(Equivale a ${equivalentQty.toFixed(3).replace(/\.?0+$/, '')} ${UNIT_SUFFIXES[baseUnit] || baseUnit})` : ""}
*Precio Unitario:* ${unitPriceFormatted} / ${UNIT_SUFFIXES[baseUnit] || baseUnit}
───
💰 *Total:* *${formattedUSD} USD*
Ref. VES (Tasa: ${rate}): *${formattedVES}*`

    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleApply = () => {
    if (onApply && isCompatible) {
      onApply(equivalentQty, basePriceNum)
      close()
    }
  }

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && close()}>
      <SheetContent className="sm:max-w-md w-full border-l border-border bg-card p-6 flex flex-col h-full shadow-2xl animate-in slide-in-from-right duration-300">
        <SheetHeader className="pb-4 border-b border-border/50">
          <SheetTitle className="text-xl font-extrabold tracking-tight text-foreground flex items-center gap-2">
            <span className="flex items-center justify-center h-8 w-8 rounded-lg bg-primary/10 text-primary">🧮</span>
            Calculadora de Insumos
          </SheetTitle>
          <SheetDescription className="text-xs text-muted-foreground mt-1">
            Calcula cotizaciones rápidas para materias primas fraccionadas y obtén sus equivalentes en dólares y bolívares.
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto py-5 space-y-6 pr-1">
          {/* 1. Article Finder */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">
              Cargar desde Inventario
            </label>
            <SearchableSelect
              fetchUrl="/inventory/stocks"
              placeholder="Buscar material o artículo..."
              valueKey="articleId"
              labelKey="name"
              value={selectedArticleId}
              onChange={handleArticleChange}
              renderOption={(item) => (
                <span className="flex justify-between w-full items-center py-1">
                  <span className="font-semibold text-foreground text-xs">{item.name}</span>
                  <span className="text-[10px] bg-muted border border-border/40 px-2 py-0.5 rounded-md text-muted-foreground font-mono">
                    Stock: {item.currentStock}
                  </span>
                </span>
              )}
            />
          </div>

          {/* 2. Base Configuration */}
          <div className="p-4 border border-border/50 rounded-2xl bg-muted/20 space-y-4">
            <div className="text-[11px] font-bold text-foreground uppercase tracking-wider flex items-center gap-1">
              <HugeiconsIcon icon={Coins01Icon} className="h-4 w-4 text-primary" />
              Precios e Insumo Base
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                  Precio Base (USD)
                </label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  className="h-10 rounded-xl border-border bg-background text-xs font-bold text-foreground"
                  value={basePrice}
                  onChange={(e) => setBasePrice(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                  Por Unidad Base
                </label>
                <div className="relative">
                  <select
                    className="appearance-none w-full h-10 rounded-xl border border-border bg-background px-3 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-primary/40 text-foreground cursor-pointer"
                    value={baseUnit}
                    onChange={(e) => setBaseUnit(e.target.value as UnitType)}
                  >
                    {Object.entries(UNIT_LABELS).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* 3. Conversion Configuration */}
          <div className="p-4 border border-border/50 rounded-2xl bg-muted/20 space-y-4">
            <div className="text-[11px] font-bold text-foreground uppercase tracking-wider flex items-center gap-1">
              <span className="text-primary font-bold">⇄</span>
              Conversión Requerida
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                  Cantidad a Vender
                </label>
                <Input
                  type="number"
                  step="any"
                  min="0"
                  placeholder="Ej: 60"
                  className="h-10 rounded-xl border-border bg-background text-xs font-bold text-foreground"
                  value={requestedQty}
                  onChange={(e) => setRequestedQty(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                  Unidad Solicitada
                </label>
                <div className="relative">
                  <select
                    className="appearance-none w-full h-10 rounded-xl border border-border bg-background px-3 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-primary/40 text-foreground cursor-pointer"
                    value={requestedUnit}
                    onChange={(e) => setRequestedUnit(e.target.value as UnitType)}
                  >
                    {Object.entries(UNIT_LABELS).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* 4. Exchange Rate */}
          <div className="flex items-center justify-between p-3.5 border border-border/40 rounded-xl bg-card shadow-xs">
            <div className="flex flex-col">
              <span className="text-xs font-bold text-foreground">Tasa Euro BCV</span>
              <span className="text-[10px] text-muted-foreground">Utilizada para referencia en VES</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Input
                type="number"
                step="0.01"
                value={rate}
                onChange={(e) => setRate(Number(e.target.value) || 0)}
                className="w-20 h-8 text-xs font-bold text-center px-1 rounded-lg border-border"
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => fetchRate(true)}
                disabled={isLoading}
                className="h-8 w-8 p-0 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground shrink-0"
                title="Refrescar tasa oficial de la API"
              >
                <HugeiconsIcon
                  icon={RefreshIcon}
                  className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`}
                />
              </Button>
            </div>
          </div>

          {/* 5. Results Section */}
          <div className="space-y-3.5">
            <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
              Resultado de Cotización
            </div>

            {!isCompatible ? (
              <div className="p-4 bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-400 rounded-2xl text-xs font-semibold leading-relaxed">
                ⚠️ Las unidades de medida no son compatibles para conversión automática. Selecciona unidades de la misma familia (ej. metros y centímetros, o kilogramos y gramos).
              </div>
            ) : (
              <div className="p-4 border border-primary/20 rounded-2xl bg-primary/[0.02] shadow-xs space-y-3.5">
                {baseUnit !== requestedUnit && (
                  <div className="flex justify-between items-center text-xs font-bold text-muted-foreground border-b border-border/40 pb-2">
                    <span>Equivalente en Unidad Base:</span>
                    <span className="text-foreground font-mono">
                      {equivalentQty.toFixed(3).replace(/\.?0+$/, '')} {UNIT_SUFFIXES[baseUnit] || baseUnit}
                    </span>
                  </div>
                )}
                
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-muted-foreground">Monto Total Dólares (USD):</span>
                  <span className="text-base font-extrabold text-foreground font-mono">
                    {new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(totalUSD)}
                  </span>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-muted-foreground">Monto Referencia Bolívares (VES):</span>
                  <span className="text-sm font-bold text-primary font-mono">
                    {new Intl.NumberFormat("es-VE", { style: "currency", currency: "VES" }).format(totalVES)}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="pt-4 border-t border-border/50 grid grid-cols-1 gap-2.5">
          <Button
            type="button"
            variant="outline"
            className="h-11 rounded-xl text-xs font-bold gap-2 border-border shadow-xs hover:bg-muted/80 cursor-pointer"
            onClick={handleCopyWhatsApp}
            disabled={requestedQtyNum <= 0 || !isCompatible}
          >
            <HugeiconsIcon icon={copied ? Tick02Icon : CopyIcon} className={`h-4.5 w-4.5 ${copied ? "text-emerald-500" : "text-primary"}`} />
            {copied ? "¡Copiado con Éxito!" : "Copiar para WhatsApp"}
          </Button>

          {activeRowIndex !== null && onApply && (
            <Button
              type="button"
              className="h-11 rounded-xl text-xs font-bold gap-2 shadow-xs cursor-pointer"
              onClick={handleApply}
              disabled={requestedQtyNum <= 0 || !isCompatible}
            >
              <HugeiconsIcon icon={Add01Icon} className="h-4.5 w-4.5 text-white" />
              Aplicar al Pedido (Fila #{activeRowIndex + 1})
            </Button>
          )}

          <Button
            type="button"
            variant="ghost"
            className="h-10 rounded-xl text-xs font-bold text-muted-foreground hover:text-foreground cursor-pointer"
            onClick={close}
          >
            Cerrar Calculadora
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
