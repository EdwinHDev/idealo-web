"use client"

import { useState, useEffect } from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { PrinterIcon, Cancel01Icon, AlertCircleIcon, PackageIcon } from "@hugeicons/core-free-icons"
import { api } from "@/lib/api"

interface CriticalArticle {
  id: string
  articleId: string
  sku: string
  name: string
  category: string
  currentStock: number
  partialUnitsRemaining?: number
  type: string
  warning: boolean
  batch?: {
    id: string
    name: string
    status: string
  }
}

interface CriticalRawMaterial {
  id: string
  name: string
  description: string | null
  unitOfMeasure: string
  minQuantity: number
  stockAvailable: number
  warning: boolean
}

export default function ReporteCriticosPage() {
  const [criticalArticles, setCriticalArticles] = useState<CriticalArticle[]>([])
  const [criticalMaterials, setCriticalMaterials] = useState<CriticalRawMaterial[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [generatedAt] = useState(() => new Date().toLocaleString("es-VE"))

  useEffect(() => {
    async function loadData() {
      try {
        setIsLoading(true)
        setError(null)

        const [stocksRes, materialsRes] = await Promise.all([
          api.get("/inventory/stocks"),
          api.get("/raw-materials"),
        ])

        // stocks can be paginated or raw array
        const allStocks: CriticalArticle[] = Array.isArray(stocksRes.data)
          ? stocksRes.data
          : stocksRes.data?.data ?? []

        // raw-materials can be paginated or raw array
        const allMaterials: CriticalRawMaterial[] = Array.isArray(materialsRes.data)
          ? materialsRes.data
          : materialsRes.data?.data ?? []

        setCriticalArticles(allStocks.filter((a) => a.warning === true))
        setCriticalMaterials(allMaterials.filter((m) => m.warning === true))
      } catch (err) {
        console.error(err)
        setError("Error al cargar los datos del reporte. Verifique la conexión con el servidor.")
      } finally {
        setIsLoading(false)
      }
    }

    loadData()
  }, [])

  // Auto print once loaded and data is ready
  useEffect(() => {
    if (!isLoading && !error) {
      const timer = setTimeout(() => {
        window.print()
      }, 600)
      return () => clearTimeout(timer)
    }
  }, [isLoading, error])

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
          <p className="text-sm font-medium">Cargando reporte crítico…</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-background">
        <div className="h-12 w-12 rounded-full bg-destructive/10 text-destructive flex items-center justify-center">
          <HugeiconsIcon icon={AlertCircleIcon} className="h-6 w-6" />
        </div>
        <p className="font-bold text-foreground">Fallo al generar reporte</p>
        <p className="text-sm text-muted-foreground max-w-sm text-center">{error}</p>
        <button
          onClick={() => window.close()}
          className="mt-2 px-4 py-2 bg-foreground text-background rounded-lg text-sm font-semibold"
        >
          Cerrar pestaña
        </button>
      </div>
    )
  }

  const totalCritical = criticalArticles.length + criticalMaterials.length

  return (
    <div className="min-h-screen bg-neutral-100 print:bg-white">
      {/* Print CSS */}
      <style dangerouslySetInnerHTML={{ __html: `
        @media print {
          body { background-color: white !important; color: black !important; margin: 0 !important; padding: 0 !important; }
          .no-print { display: none !important; }
          @page { size: A4 portrait; margin: 1.5cm; }
          table { page-break-inside: auto; }
          tr { page-break-inside: avoid; }
        }
      ` }} />

      {/* Action Bar (hidden on print) */}
      <div className="no-print sticky top-0 z-50 bg-neutral-900 text-white px-6 py-3 flex items-center justify-between shadow-lg">
        <div className="flex items-center gap-2">
          <HugeiconsIcon icon={AlertCircleIcon} className="h-5 w-5 text-amber-400" />
          <span className="font-bold text-sm tracking-wide">REPORTE DE STOCK CRÍTICO</span>
          <span className="ml-2 px-2 py-0.5 rounded-full bg-amber-500 text-neutral-900 text-xs font-black">
            {totalCritical} críticos
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => window.print()}
            className="flex items-center gap-2 px-4 py-2 bg-white text-neutral-900 rounded-lg text-sm font-semibold hover:bg-neutral-200 transition-colors"
          >
            <HugeiconsIcon icon={PrinterIcon} className="h-4 w-4" />
            Imprimir (PDF)
          </button>
          <button
            onClick={() => window.close()}
            className="flex items-center gap-2 px-3 py-2 border border-white/20 rounded-lg text-sm font-semibold hover:bg-white/10 transition-colors"
          >
            <HugeiconsIcon icon={Cancel01Icon} className="h-4 w-4" />
            Cerrar
          </button>
        </div>
      </div>

      {/* Report Content */}
      <div className="max-w-4xl mx-auto p-8 print:p-0">
        <div className="bg-white print:bg-white rounded-2xl shadow-xl print:shadow-none border border-neutral-200 print:border-none p-8 flex flex-col gap-8">

          {/* Company Header */}
          <div className="border-b border-neutral-200 pb-6 flex items-start justify-between">
            <div className="flex items-center gap-4">
              <img src="/images/logo.png" alt="Idealo Studio Logo" className="h-14 w-auto object-contain" />
              <div>
                <h1 className="text-xl font-black tracking-tight text-neutral-900">Idealo Studio</h1>
                <p className="text-[10px] text-neutral-500 font-bold tracking-wider">RIF: J-508130650</p>
                <p className="text-[10px] text-neutral-500 font-bold tracking-widest uppercase mt-0.5">
                  Reporte de Stock Crítico
                </p>
              </div>
            </div>
            <div className="text-right text-xs">
              <h2 className="text-base font-extrabold tracking-tight text-neutral-900 flex items-center justify-end gap-1.5">
                <span className="text-amber-500">⚠</span> REPORTE CRÍTICO
              </h2>
              <p className="text-neutral-500 mt-1">
                <span className="font-semibold text-neutral-800">Generado:</span> {generatedAt}
              </p>
              <p className="text-neutral-500 mt-0.5">
                <span className="font-semibold text-neutral-800">Artículos críticos:</span> {criticalArticles.length}
              </p>
              <p className="text-neutral-500 mt-0.5">
                <span className="font-semibold text-neutral-800">MP crítica:</span> {criticalMaterials.length}
              </p>
            </div>
          </div>

          {/* Section 1: Critical Articles */}
          <div>
            <h2 className="text-sm font-black uppercase tracking-widest text-neutral-700 border-b border-neutral-200 pb-2 mb-4 flex items-center gap-2">
              <HugeiconsIcon icon={PackageIcon} className="h-4 w-4 text-amber-500 no-print" />
              ⚠ Artículos con Materia Prima en Estado Crítico
            </h2>

            {criticalArticles.length === 0 ? (
              <div className="text-center py-6 text-neutral-400 text-sm border border-dashed border-neutral-200 rounded-xl">
                No hay artículos con stock crítico en este momento.
              </div>
            ) : (
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-amber-50 text-neutral-700">
                    <th className="text-left px-3 py-2 font-bold border border-neutral-200 rounded-tl-lg">SKU</th>
                    <th className="text-left px-3 py-2 font-bold border border-neutral-200">Artículo</th>
                    <th className="text-left px-3 py-2 font-bold border border-neutral-200">Categoría</th>
                    <th className="text-right px-3 py-2 font-bold border border-neutral-200">Stock Actual</th>
                    <th className="text-left px-3 py-2 font-bold border border-neutral-200 rounded-tr-lg">Lote</th>
                  </tr>
                </thead>
                <tbody>
                  {criticalArticles.map((article, i) => (
                    <tr key={article.id} className={i % 2 === 0 ? "bg-white" : "bg-neutral-50"}>
                      <td className="px-3 py-2 border border-neutral-200 font-mono text-neutral-500">{article.sku}</td>
                      <td className="px-3 py-2 border border-neutral-200 font-semibold text-neutral-900">{article.name}</td>
                      <td className="px-3 py-2 border border-neutral-200 text-neutral-600">{article.category || "—"}</td>
                      <td className="px-3 py-2 border border-neutral-200 text-right font-bold text-amber-700">
                        {article.currentStock}
                        {article.partialUnitsRemaining != null && article.partialUnitsRemaining > 0
                          ? ` (+${article.partialUnitsRemaining} parc.)`
                          : ""}
                      </td>
                      <td className="px-3 py-2 border border-neutral-200 text-neutral-500">{article.batch?.name ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Section 2: Critical Raw Materials */}
          <div>
            <h2 className="text-sm font-black uppercase tracking-widest text-neutral-700 border-b border-neutral-200 pb-2 mb-4 flex items-center gap-2">
              <HugeiconsIcon icon={AlertCircleIcon} className="h-4 w-4 text-red-500 no-print" />
              ⚠ Materia Prima en Estado Crítico
            </h2>

            {criticalMaterials.length === 0 ? (
              <div className="text-center py-6 text-neutral-400 text-sm border border-dashed border-neutral-200 rounded-xl">
                No hay materias primas en estado crítico en este momento.
              </div>
            ) : (
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-red-50 text-neutral-700">
                    <th className="text-left px-3 py-2 font-bold border border-neutral-200 rounded-tl-lg">Materia Prima</th>
                    <th className="text-left px-3 py-2 font-bold border border-neutral-200">Unidad</th>
                    <th className="text-right px-3 py-2 font-bold border border-neutral-200">Stock Disponible</th>
                    <th className="text-right px-3 py-2 font-bold border border-neutral-200 rounded-tr-lg">Mínimo Requerido</th>
                  </tr>
                </thead>
                <tbody>
                  {criticalMaterials.map((mat, i) => (
                    <tr key={mat.id} className={i % 2 === 0 ? "bg-white" : "bg-neutral-50"}>
                      <td className="px-3 py-2 border border-neutral-200 font-semibold text-neutral-900">{mat.name}</td>
                      <td className="px-3 py-2 border border-neutral-200 text-neutral-500 capitalize">{mat.unitOfMeasure}</td>
                      <td className="px-3 py-2 border border-neutral-200 text-right font-bold text-red-700">
                        {mat.stockAvailable.toFixed(2)}
                      </td>
                      <td className="px-3 py-2 border border-neutral-200 text-right text-neutral-600">
                        {mat.minQuantity.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Footer */}
          <div className="border-t border-neutral-200 pt-4 flex justify-between items-center text-[10px] text-neutral-400">
            <span>Idealo Studio · RIF: J-508130650 · Tel: 04128390419</span>
            <span>Generado el {generatedAt}</span>
          </div>

        </div>
      </div>
    </div>
  )
}
