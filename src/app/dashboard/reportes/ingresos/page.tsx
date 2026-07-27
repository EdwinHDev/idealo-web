"use client"

import { useState, useEffect, Suspense } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  PrinterIcon,
  Cancel01Icon,
  Coins01Icon,
  TaskDaily02Icon,
  AlertCircleIcon
} from "@hugeicons/core-free-icons"
import { api } from "@/lib/api"
import { useExchangeRate } from "@/hooks/useExchangeRate"

interface Payment {
  id: string
  method: string
  amount: string
  reference: string | null
}

interface OrderItem {
  id: string
  article: {
    name: string
  }
  quantity: number
  unitPrice: number
  subtotal: number
}

interface Order {
  id: string
  idShort: string
  clientName: string
  clientCedula: string | null
  phone: string | null
  status: string
  paymentMethod: string
  total: number
  advancePayment: number
  createdAt: string
  exchangeRate: number | null
  totalVES: number | null
  payments: Payment[]
  items: OrderItem[]
}

interface PeriodFinancialData {
  total: string
  breakdown: {
    efectivo: { amount: string; percentage: number }
    divisa: { amount: string; percentage: number }
    pago_movil: { amount: string; percentage: number }
    transferencia: { amount: string; percentage: number }
    otros: { amount: string; percentage: number }
  }
}

interface DashboardStats {
  sales: string
  orders: string
  financialBreakdown: PeriodFinancialData
}

function getDatesForRange(range: string, start?: string | null, end?: string | null) {
  const now = new Date()
  let startDate = ""
  let endDate = now.toISOString().split("T")[0]

  if (range === "custom" && start && end) {
    startDate = start
    endDate = end
  } else if (range === "1d") {
    const d = new Date()
    startDate = d.toISOString().split("T")[0]
  } else if (range === "7d") {
    const d = new Date()
    d.setDate(now.getDate() - 7)
    startDate = d.toISOString().split("T")[0]
  } else if (range === "15d") {
    const d = new Date()
    d.setDate(now.getDate() - 15)
    startDate = d.toISOString().split("T")[0]
  } else if (range === "12m") {
    const d = new Date()
    d.setFullYear(now.getFullYear() - 1)
    startDate = d.toISOString().split("T")[0]
  } else {
    // Default: 30d
    const d = new Date()
    d.setDate(now.getDate() - 30)
    startDate = d.toISOString().split("T")[0]
  }
  return { startDate, endDate }
}

function IncomeReportContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  
  const range = searchParams.get("range") || "30d"
  const paramStart = searchParams.get("startDate")
  const paramEnd = searchParams.get("endDate")
  
  const { startDate, endDate } = getDatesForRange(range, paramStart, paramEnd)

  const { rate } = useExchangeRate()
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [orders, setOrders] = useState<Order[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function fetchReportData() {
      try {
        setIsLoading(true)
        setError(null)

        // Concurrent API requests
        const statsUrl = `/dashboard/stats?range=${range}${paramStart && paramEnd ? `&startDate=${paramStart}&endDate=${paramEnd}` : ""}`
        const ordersUrl = `/orders?startDate=${startDate}&endDate=${endDate}`

        const [statsRes, ordersRes] = await Promise.all([
          api.get(statsUrl),
          api.get(ordersUrl)
        ])

        setStats(statsRes.data)
        
        // Ensure orders array structure
        const ordersList = Array.isArray(ordersRes.data) 
          ? ordersRes.data 
          : (ordersRes.data?.data || [])
        
        // Filter only completed and pending orders (which reflect the revenue figures)
        const relevantOrders = ordersList.filter((o: Order) => o.status === "completado" || o.status === "pendiente")
        setOrders(relevantOrders)

      } catch (err: any) {
        setError("Error al cargar los datos del reporte. Verifique la conexión con el servidor.")
      } finally {
        setIsLoading(false)
      }
    }

    fetchReportData()
  }, [range, startDate, endDate, paramStart, paramEnd])

  const formatVES = (usdVal: number, orderRate?: number | null) => {
    const activeRate = orderRate || rate || 1
    return new Intl.NumberFormat("es-VE", {
      style: "currency",
      currency: "VES",
    }).format(usdVal * activeRate)
  }

  const formatUSD = (val: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(val)
  }

  const formatDate = (isoString: string) => {
    try {
      const d = new Date(isoString)
      return d.toLocaleDateString("es-ES", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      })
    } catch {
      return isoString
    }
  }

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary" />
        <p className="text-sm font-medium text-muted-foreground">Generando reporte de ingresos...</p>
      </div>
    )
  }

  if (error || !stats) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4 text-center p-6">
        <div className="h-12 w-12 rounded-2xl bg-rose-500/10 text-rose-600 flex items-center justify-center">
          <HugeiconsIcon icon={AlertCircleIcon} className="h-6 w-6" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-foreground">Fallo al generar reporte</h2>
          <p className="text-sm text-muted-foreground max-w-md mt-1">{error || "Los datos recibidos son inválidos."}</p>
          <button 
            onClick={() => window.close()} 
            className="mt-6 px-4 py-2 bg-primary text-primary-foreground font-semibold rounded-xl text-xs"
          >
            Cerrar pestaña
          </button>
        </div>
      </div>
    )
  }

  const totalNumOrders = orders.length
  const totalSalesVal = orders.reduce((sum, o) => sum + (o.status === "completado" ? Number(o.total) : Number(o.advancePayment)), 0)
  const averageTicket = totalNumOrders > 0 ? totalSalesVal / totalNumOrders : 0

  const paymentMethodsList = [
    { key: "efectivo", name: "Efectivo" },
    { key: "divisa", name: "Divisa ($)" },
    { key: "pago_movil", name: "Pago Móvil" },
    { key: "transferencia", name: "Transferencia" },
    { key: "otros", name: "Otros" }
  ]

  return (
    <div className="min-h-screen bg-neutral-100 dark:bg-neutral-900 print:bg-white text-foreground print:text-black">
      {/* Print Controls Ribbon */}
      <div className="sticky top-0 z-50 flex items-center justify-between px-6 py-3 bg-neutral-900/90 text-neutral-100 backdrop-blur-md print:hidden w-full border-b border-white/10">
        <div className="flex items-center gap-2">
          <HugeiconsIcon icon={PrinterIcon} className="h-4.5 w-4.5 text-primary" />
          <span className="text-xs font-bold uppercase tracking-wider">Reporte de Ingresos y Facturación</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground font-bold rounded-xl text-xs shadow-md transition-all active:scale-95"
          >
            <HugeiconsIcon icon={PrinterIcon} className="h-3.5 w-3.5" />
            Imprimir Reporte (PDF)
          </button>
          <button
            onClick={() => window.close()}
            className="flex items-center gap-1.5 px-3 py-2 bg-white/10 hover:bg-white/15 text-neutral-200 font-bold rounded-xl text-xs transition-all active:scale-95"
          >
            <HugeiconsIcon icon={Cancel01Icon} className="h-3.5 w-3.5" />
            Cerrar
          </button>
        </div>
      </div>

      {/* Printable Sheet */}
      <div className="max-w-4xl mx-auto my-6 print:my-0 p-8 bg-card print:bg-white border border-border/80 print:border-none shadow-xl print:shadow-none rounded-2xl print:rounded-none min-h-screen flex flex-col gap-6">
        
        {/* Style tag for print layout controls */}
        <style dangerouslySetInnerHTML={{ __html: `
          @media print {
            body {
              background-color: white !important;
              color: black !important;
            }
            .print-no-break {
              page-break-inside: avoid;
              break-inside: avoid;
            }
            @page {
              size: portrait;
              margin: 1.6cm;
            }
          }
        ` }} />

        {/* Report Header Banner */}
        <div className="border-b border-neutral-300 pb-5 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <img src="/images/logo.png" alt="Idealo Studio Logo" className="h-12 w-auto object-contain" />
            <div>
              <h1 className="text-xl font-black tracking-tight text-primary print:text-black">Idealo Studio</h1>
              <p className="text-[9px] text-muted-foreground font-bold tracking-wider">RIF: J-508130650</p>
              <p className="text-[9px] text-muted-foreground uppercase font-bold tracking-widest mt-0.5">Reporte de Caja e Ingresos</p>
            </div>
          </div>
          <div className="text-right text-xs">
            <h2 className="text-base font-extrabold tracking-tight">REPORTE CONCILIADO</h2>
            <p className="text-muted-foreground mt-1">
              <span className="font-semibold text-foreground print:text-black">Periodo:</span> {startDate} al {endDate}
            </p>
            <p className="text-muted-foreground text-[10px] mt-0.5">
              Generado: {new Date().toLocaleString("es-ES")}
            </p>
          </div>
        </div>

        {/* Summary Metrics (KPI cards) */}
        <div className="grid grid-cols-3 gap-4 print-no-break">
          <div className="border border-neutral-300 p-4 rounded-xl flex flex-col justify-center bg-neutral-50/50 print:bg-white">
            <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider">Ingreso Total</span>
            <span className="text-xl font-extrabold text-foreground print:text-black mt-1 leading-none">
              {formatUSD(totalSalesVal)}
            </span>
            <span className="text-[10px] font-semibold text-muted-foreground mt-1">
              {formatVES(totalSalesVal)}
            </span>
          </div>

          <div className="border border-neutral-300 p-4 rounded-xl flex flex-col justify-center bg-neutral-50/50 print:bg-white">
            <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider">Pedidos Procesados</span>
            <span className="text-xl font-extrabold text-foreground print:text-black mt-1 leading-none">
              {totalNumOrders}
            </span>
            <span className="text-[10px] font-semibold text-muted-foreground mt-1">
              órdenes facturadas
            </span>
          </div>

          <div className="border border-neutral-300 p-4 rounded-xl flex flex-col justify-center bg-neutral-50/50 print:bg-white">
            <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider">Promedio por Pedido</span>
            <span className="text-xl font-extrabold text-foreground print:text-black mt-1 leading-none">
              {formatUSD(averageTicket)}
            </span>
            <span className="text-[10px] font-semibold text-muted-foreground mt-1">
              {formatVES(averageTicket)}
            </span>
          </div>
        </div>

        {/* Financial Distribution (Payment Methods breakdown) */}
        <div className="flex flex-col gap-3 print-no-break">
          <h3 className="text-sm font-extrabold text-foreground print:text-black uppercase tracking-wider border-b border-neutral-200 pb-1">
            Distribución por Forma de Pago
          </h3>
          <div className="border border-neutral-300 rounded-xl overflow-hidden">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-neutral-50 print:bg-neutral-100 border-b border-neutral-300 font-bold">
                  <th className="p-3">Forma de Pago</th>
                  <th className="p-3 text-right">Porcentaje</th>
                  <th className="p-3 text-right">Monto USD</th>
                  <th className="p-3 text-right">Equivalente VES</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {paymentMethodsList.map((m) => {
                  const data = stats.financialBreakdown.breakdown[m.key as keyof typeof stats.financialBreakdown.breakdown];
                  if (!data) return null;
                  
                  const rawAmount = Number(data.amount.replace(/[^0-9.-]+/g, "")) || 0;
                  
                  return (
                    <tr key={m.key} className="hover:bg-neutral-50/40">
                      <td className="p-3 font-semibold text-foreground print:text-black">{m.name}</td>
                      <td className="p-3 text-right font-medium">{data.percentage}%</td>
                      <td className="p-3 text-right font-bold">{data.amount}</td>
                      <td className="p-3 text-right text-muted-foreground">{formatVES(rawAmount)}</td>
                    </tr>
                  )
                })}
                <tr className="bg-neutral-50/80 font-bold border-t border-neutral-300">
                  <td className="p-3">Total Facturado</td>
                  <td className="p-3 text-right">100%</td>
                  <td className="p-3 text-right text-primary print:text-black">{stats.financialBreakdown.total}</td>
                  <td className="p-3 text-right text-muted-foreground">{formatVES(Number(stats.financialBreakdown.total.replace(/[^0-9.-]+/g, "")) || 0)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Detailed Transactions List */}
        <div className="flex flex-col gap-3 flex-1">
          <h3 className="text-sm font-extrabold text-foreground print:text-black uppercase tracking-wider border-b border-neutral-200 pb-1">
            Detalle de Ventas del Período
          </h3>
          {orders.length === 0 ? (
            <div className="text-center py-8 text-xs text-muted-foreground border border-dashed border-neutral-300 rounded-xl">
              No se registraron transacciones completadas o pendientes en el período seleccionado.
            </div>
          ) : (
            <div className="border border-neutral-300 rounded-xl overflow-hidden">
              <table className="w-full text-[10px] text-left border-collapse">
                <thead>
                  <tr className="bg-neutral-50 print:bg-neutral-100 border-b border-neutral-300 font-bold">
                    <th className="p-2.5">Código</th>
                    <th className="p-2.5">Fecha</th>
                    <th className="p-2.5">Cliente</th>
                    <th className="p-2.5">Cédula</th>
                    <th className="p-2.5">Métodos de Pago</th>
                    <th className="p-2.5 text-right">Total USD</th>
                    <th className="p-2.5 text-right">Equivalente VES</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200">
                  {orders.map((o) => {
                    const paymentsDesc = o.payments && o.payments.length > 0
                      ? o.payments.map((p) => {
                          const methodName = paymentMethodsList.find(i => i.key === p.method)?.name || p.method
                          return `${methodName} (${formatUSD(Number(p.amount))})`
                        }).join(", ")
                      : paymentMethodsList.find(i => i.key === o.paymentMethod)?.name || o.paymentMethod;

                    const effectiveRate = o.exchangeRate || rate || 1;

                    return (
                      <tr key={o.id} className="hover:bg-neutral-50/40 print-no-break">
                        <td className="p-2.5 font-bold text-foreground print:text-black">{o.idShort}</td>
                        <td className="p-2.5 text-muted-foreground">{formatDate(o.createdAt)}</td>
                        <td className="p-2.5 font-medium text-foreground print:text-black">{o.clientName}</td>
                        <td className="p-2.5 text-muted-foreground">{o.clientCedula || "-"}</td>
                        <td className="p-2.5 text-muted-foreground truncate max-w-[200px]" title={paymentsDesc}>
                          {paymentsDesc}
                        </td>
                        <td className="p-2.5 text-right font-bold">{formatUSD(o.total)}</td>
                        <td className="p-2.5 text-right text-muted-foreground">
                          {formatVES(o.total, effectiveRate)}
                          <span className="block text-[8px] text-neutral-400 font-semibold mt-0.5">
                            Tasa: {effectiveRate.toFixed(2)}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer info (Print only) */}
        <div className="hidden print:flex items-center justify-between border-t border-neutral-300 pt-3 text-[8px] text-neutral-400 font-medium">
          <span>IdealO ERP - Módulo de Reportes de Caja</span>
          <span>Página 1 de 1</span>
        </div>
      </div>
    </div>
  )
}

export default function IncomeReportPage() {
  return (
    <Suspense fallback={
      <div className="flex flex-col items-center justify-center min-h-screen gap-4">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary" />
        <p className="text-sm font-medium text-muted-foreground">Inicializando reporte...</p>
      </div>
    }>
      <IncomeReportContent />
    </Suspense>
  )
}
