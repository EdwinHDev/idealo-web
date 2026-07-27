"use client"

import { useState, useEffect, useRef } from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Coins01Icon,
  TaskDaily02Icon,
  PackageIcon,
  Users,
  ArrowUp01Icon,
  ArrowDown01Icon,
  AlertCircleIcon,
  RefreshIcon,
  PrinterIcon
} from "@hugeicons/core-free-icons"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { api } from "@/lib/api"

import { useExchangeRate } from "@/hooks/useExchangeRate"
import { Input } from "@/components/ui/input"

type TimeRange = "1d" | "7d" | "15d" | "30d" | "12m" | "custom"

interface ChartPoint {
  label: string
  value: number
  orders: number
}

interface CategoryShare {
  name: string
  percentage: number
  color: string
  bg: string
  stroke: string
}

interface RecentOrder {
  id: string
  client: string
  avatar: string
  email: string
  date: string
  amount: string
  status: string
  statusClass: string
}

interface PaymentBreakdownItem {
  raw: number
  amount: string
  percentage: number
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

interface Debtor {
  clientName: string
  phone: string
  avatar: string
  debt: string
  ordersCount: number
}

interface DashboardStats {
  sales: string
  salesChange: string
  salesUp: boolean
  orders: string
  ordersChange: string
  ordersUp: boolean
  items: string
  itemsAlert: string
  users: string
  usersChange: string
  receivables: string
  inventoryValue: string
  recentActivities: {
    id: string
    user: string
    action: string
    module: string
    description: string
    time: string
  }[]
  chartData: ChartPoint[]
  categories: CategoryShare[]
  recentOrders: RecentOrder[]
  financialBreakdown: PeriodFinancialData
  debtors: Debtor[]
}

export default function DashboardPage() {
  const { rate, setRate, fetchRate, convertToVES, isLoading: isRateLoading } = useExchangeRate()

  useEffect(() => {
    fetchRate()
  }, [fetchRate])

  const parseUSDString = (val: string): number => {
    if (!val) return 0
    const clean = val.replace(/[^0-9.-]+/g, "")
    return parseFloat(clean) || 0
  }

  const formatVES = (val: number | string) => {
    const num = typeof val === "number" ? val : parseUSDString(val)
    return new Intl.NumberFormat("es-VE", {
      style: "currency",
      currency: "VES",
    }).format(convertToVES(num))
  }

  const [timeRange, setTimeRange] = useState<TimeRange>("30d")
  const [startDate, setStartDate] = useState<string>("")
  const [endDate, setEndDate] = useState<string>("")
  const [hoveredChartIndex, setHoveredChartIndex] = useState<number | null>(null)

  const [dashboardData, setDashboardData] = useState<DashboardStats | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isFetching, setIsFetching] = useState(false)
  const [isFirstLoad, setIsFirstLoad] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function loadStats() {
      try {
        if (timeRange === "custom" && startDate && endDate && startDate > endDate) {
          setError("La fecha inicial ('Desde') no puede ser posterior a la fecha final ('Hasta').")
          setIsLoading(false)
          setIsFetching(false)
          return
        }
        if (isFirstLoad) {
          setIsLoading(true)
        } else {
          setIsFetching(true)
        }
        setError(null)
        let url = `/dashboard/stats?range=${timeRange}`
        if (timeRange === "custom" && startDate && endDate) {
          url += `&startDate=${startDate}&endDate=${endDate}`
        }
        const res = await api.get(url)
        setDashboardData(res.data)
      } catch (err: any) {
        setError(err.response?.data?.message || "Error al conectar con la base de datos de idealo.")
      } finally {
        setIsLoading(false)
        setIsFetching(false)
        setIsFirstLoad(false)
      }
    }
    if (timeRange !== "custom" || (startDate && endDate)) {
      loadStats()
    }
  }, [timeRange, startDate, endDate])


  // SVG Area Chart calculations & responsiveness
  const chartContainerRef = useRef<HTMLDivElement>(null)
  const [chartWidth, setChartWidth] = useState(500)

  useEffect(() => {
    if (!chartContainerRef.current) return

    const observer = new ResizeObserver((entries) => {
      if (!entries || entries.length === 0) return
      const { width } = entries[0].contentRect
      if (width > 0) {
        setChartWidth(width)
      }
    })

    observer.observe(chartContainerRef.current)
    return () => observer.disconnect()
  }, [isLoading, dashboardData])

  const chartHeight = 200
  const paddingLeft = 50
  const paddingRight = 20
  const paddingTop = 20
  const paddingBottom = 30

  const activeWidth = chartWidth - paddingLeft - paddingRight
  const activeHeight = chartHeight - paddingTop - paddingBottom

  // Shimmer Skeleton Loader for beautiful glassmorphic experience
  if (isLoading || !dashboardData) {
    return (
      <div className="flex flex-col gap-6 py-4 animate-pulse select-none">
        {/* Title & Filter Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <div className="h-8 w-64 bg-muted rounded-xl" />
            <div className="h-4 w-96 bg-muted rounded-xl" />
          </div>
          <div className="h-9 w-64 bg-muted rounded-xl" />
        </div>

        {/* Financial Stats Premium Skeleton */}
        <Card className="relative bg-card/70 backdrop-blur-xl border border-white/[0.08] dark:border-white/[0.05] shadow-2xl rounded-2xl p-6">
          <div className="flex flex-col lg:flex-row items-start lg:items-center gap-6 justify-between">
            {/* Total Block Skeleton */}
            <div className="shrink-0 p-5 rounded-2xl bg-muted/60 h-28 w-[240px]" />
            {/* Grid Breakdown Skeleton */}
            <div className="flex-1 w-full grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="border border-border/40 bg-muted/20 p-5 rounded-2xl space-y-4">
                  <div className="flex justify-between items-center">
                    <div className="h-3 w-16 bg-muted rounded animate-pulse" />
                    <div className="h-3 w-8 bg-muted rounded animate-pulse" />
                  </div>
                  <div className="h-6 w-24 bg-muted rounded animate-pulse" />
                  <div className="h-2 w-full bg-muted rounded-full animate-pulse" />
                </div>
              ))}
            </div>
          </div>
        </Card>

        {/* KPI Cards Grid */}
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Card key={i} className="border border-border bg-card">
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <div className="h-4 w-24 bg-muted rounded" />
                <div className="h-9 w-9 bg-muted rounded-xl" />
              </CardHeader>
              <CardContent className="space-y-3 pt-1 pb-8">
                <div className="h-8 w-32 bg-muted rounded" />
                <div className="h-4 w-48 bg-muted rounded" />
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Main Charts & Distribution Section */}
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Chart Skeleton */}
          <Card className="lg:col-span-2 border border-border bg-card">
            <CardHeader className="space-y-2">
              <div className="h-5 w-48 bg-muted rounded" />
              <div className="h-3 w-64 bg-muted rounded" />
            </CardHeader>
            <CardContent className="h-[220px] flex items-end justify-between px-6 pb-6 pt-2">
              {[1, 2, 3, 4, 5, 6, 7].map((i) => (
                <div key={i} className="w-10 bg-muted/60 rounded-t-lg" style={{ height: `${20 + i * 10}%` }} />
              ))}
            </CardContent>
          </Card>

          {/* Donut Skeleton */}
          <Card className="border border-border bg-card">
            <CardHeader className="space-y-2">
              <div className="h-5 w-36 bg-muted rounded" />
              <div className="h-3 w-48 bg-muted rounded" />
            </CardHeader>
            <CardContent className="flex flex-col items-center justify-center gap-6">
              <div className="h-[130px] w-[130px] rounded-full border-12 border-muted/50 flex items-center justify-center" />
              <div className="w-full space-y-2.5">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex justify-between items-center">
                    <div className="h-3.5 w-24 bg-muted rounded" />
                    <div className="h-3.5 w-10 bg-muted rounded" />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Recent Orders & System Activity Skeletons */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Recent Orders Skeleton */}
          <Card className="border border-border bg-card">
            <CardHeader className="space-y-2">
              <div className="h-5 w-48 bg-muted rounded" />
              <div className="h-3 w-64 bg-muted rounded" />
            </CardHeader>
            <CardContent className="pt-0">
              <div className="space-y-3">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="flex items-center justify-between py-2 border-b border-border/40">
                    <div className="h-4 w-28 bg-muted rounded" />
                    <div className="h-4 w-40 bg-muted rounded" />
                    <div className="h-4 w-20 bg-muted rounded" />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* System Activity Skeleton */}
          <Card className="border border-border bg-card">
            <CardHeader className="space-y-2">
              <div className="h-5 w-48 bg-muted rounded" />
              <div className="h-3 w-64 bg-muted rounded" />
            </CardHeader>
            <CardContent className="pt-0">
              <div className="space-y-3">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="flex items-center justify-between py-2 border-b border-border/40">
                    <div className="h-4 w-28 bg-muted rounded" />
                    <div className="h-4 w-40 bg-muted rounded" />
                    <div className="h-4 w-20 bg-muted rounded" />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] gap-4 text-center">
        <div className="h-12 w-12 rounded-2xl bg-rose-500/10 text-rose-600 flex items-center justify-center">
          <HugeiconsIcon icon={AlertCircleIcon} className="h-6 w-6" />
        </div>
        <div>
          <p className="text-foreground font-bold">{error}</p>
          <Button onClick={() => setTimeRange(timeRange)} className="mt-4 rounded-xl">
            Reintentar Cargar
          </Button>
        </div>
      </div>
    )
  }

  // Division by zero prevention guard
  const maxVal = Math.max(...dashboardData.chartData.map(d => d.value), 100) * 1.15
  const minVal = 0

  const points = dashboardData.chartData.map((d, index) => {
    const x = dashboardData.chartData.length > 1
      ? paddingLeft + (index / (dashboardData.chartData.length - 1)) * activeWidth
      : paddingLeft + activeWidth / 2
    const y = paddingTop + activeHeight - ((d.value - minVal) / (maxVal - minVal)) * activeHeight
    return { x, y, label: d.label, value: d.value, orders: d.orders }
  })

  // Area path: starts at (firstX, bottom), goes through points, ends at (lastX, bottom)
  const pathD = points.length > 0 
    ? `M ${points[0].x} ${paddingTop + activeHeight} ` + 
      points.map(p => `L ${p.x} ${p.y}`).join(" ") + 
      ` L ${points[points.length - 1].x} ${paddingTop + activeHeight} Z`
    : ""

  // Line path: just the top border of the area
  const lineD = points.length > 0
    ? `M ${points[0].x} ${points[0].y} ` + points.map(p => `L ${p.x} ${p.y}`).join(" ")
    : ""

  return (
    <div className="flex flex-col gap-6 py-4">
      {/* Title & Filter Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-border/40 pb-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Resumen Estadístico</h1>
          <p className="text-muted-foreground text-sm">Visualización del rendimiento comercial e inventario en tiempo real.</p>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          {/* Global Date Range Selector */}
          <div className="flex flex-col xs:flex-row items-stretch xs:items-center gap-2 bg-card border border-border rounded-xl p-1.5 shadow-sm">
            <div className="flex items-center gap-1 bg-muted/60 border border-border/50 p-1 rounded-lg">
              {(["1d", "7d", "15d", "30d", "12m", "custom"] as const).map((r) => {
                const labelMap = {
                  "1d": "Hoy",
                  "7d": "7d",
                  "15d": "15d",
                  "30d": "30d",
                  "12m": "12m",
                  "custom": "Personalizado",
                }
                return (
                  <Button
                    key={r}
                    type="button"
                    variant={timeRange === r ? "secondary" : "ghost"}
                    size="sm"
                    className={`rounded-md text-xs h-7 px-2.5 transition-all ${timeRange === r ? "shadow-sm bg-background font-semibold text-foreground" : "text-muted-foreground"}`}
                    onClick={() => {
                      setTimeRange(r)
                      if (r !== "custom") {
                        setStartDate("")
                        setEndDate("")
                      }
                    }}
                  >
                    {labelMap[r]}
                  </Button>
                )
              })}
            </div>

            {timeRange === "custom" && (
              <div className="flex items-center gap-1.5 animate-in fade-in slide-in-from-top-1 duration-200">
                <span className="text-[10px] font-bold text-muted-foreground uppercase ml-1">Desde:</span>
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="h-7 text-xs px-2 rounded-lg w-28 bg-background border-border/80 focus-visible:ring-1"
                />
                <span className="text-[10px] font-bold text-muted-foreground uppercase">Hasta:</span>
                <Input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="h-7 text-xs px-2 rounded-lg w-28 bg-background border-border/80 focus-visible:ring-1"
                />
              </div>
            )}
          </div>

          {/* Print Report Button */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="flex items-center gap-1.5 h-[46px] rounded-xl px-4 bg-card border border-border shadow-sm text-xs font-semibold text-muted-foreground hover:text-foreground shrink-0"
            onClick={() => {
              let url = `/dashboard/reportes/ingresos?range=${timeRange}`
              if (timeRange === "custom" && startDate && endDate) {
                url += `&startDate=${startDate}&endDate=${endDate}`
              }
              window.open(url, "_blank")
            }}
          >
            <HugeiconsIcon icon={PrinterIcon} className="h-4 w-4" />
            <span>Reporte</span>
          </Button>

          {/* Exchange Rate Input */}
          <div className="flex items-center gap-2 bg-card border border-border rounded-xl px-3 py-1.5 shadow-sm self-start sm:self-auto h-[46px]">
            <span className="text-xs font-semibold text-muted-foreground whitespace-nowrap">Tasa Euro BCV (VES):</span>
            <div className="flex items-center gap-1.5">
              <Input
                type="number"
                step="0.01"
                value={rate}
                onChange={(e) => setRate(Number(e.target.value) || 0)}
                className="w-20 h-7 text-xs font-bold text-center px-1 rounded-lg"
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => fetchRate(true)}
                disabled={isRateLoading}
                className="h-7 w-7 p-0 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground shrink-0"
                title="Refrescar tasa oficial de la API"
              >
                <HugeiconsIcon
                  icon={RefreshIcon}
                  className={`h-3.5 w-3.5 ${isRateLoading ? "animate-spin" : ""}`}
                />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Análisis Financiero de Ventas */}
      <Card className="relative bg-gradient-to-tr from-card/90 via-card/75 to-primary/[0.03] dark:to-primary/[0.01] backdrop-blur-xl border border-white/[0.08] dark:border-white/[0.05] shadow-2xl rounded-2xl overflow-hidden transition-all duration-300 hover:shadow-primary/5 hover:border-primary/20">
        <CardHeader className="pb-4 border-b border-border/40">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base font-semibold text-foreground flex items-center gap-2">
                Análisis Financiero de Ventas
              </CardTitle>
              <CardDescription className="text-xs">Distribución de facturación e ingresos por formas de pago y periodos.</CardDescription>
            </div>
            
            {/* Period Selector Indicator */}
            <div className="text-[10px] font-bold text-muted-foreground uppercase bg-muted/60 border border-border px-2.5 py-1 rounded-lg self-start sm:self-center">
              Periodo: {timeRange === "custom" && startDate && endDate ? `${startDate} al ${endDate}` : (timeRange === "custom" ? "Personalizado" : (timeRange === "1d" ? "Hoy" : timeRange === "15d" ? "15 días" : timeRange))}
            </div>
          </div>
        </CardHeader>
        
        <CardContent className="pt-6">
          <div className="flex flex-col lg:flex-row items-start lg:items-center gap-6 justify-between">
            {(() => {
              const activeFinancial = dashboardData.financialBreakdown;
              const methodsMap = [
                { 
                  key: "efectivo", 
                  name: "Efectivo", 
                  icon: Coins01Icon,
                  iconBg: "bg-emerald-500/10 dark:bg-emerald-500/20",
                  iconColor: "text-emerald-500",
                  bgGradient: "from-emerald-400 to-emerald-600" 
                },
                { 
                  key: "divisa", 
                  name: "Divisa ($)", 
                  icon: Coins01Icon,
                  iconBg: "bg-blue-500/10 dark:bg-blue-500/20",
                  iconColor: "text-blue-500",
                  bgGradient: "from-blue-400 to-blue-600" 
                },
                { 
                  key: "pago_movil", 
                  name: "Pago Móvil", 
                  icon: TaskDaily02Icon,
                  iconBg: "bg-purple-500/10 dark:bg-purple-500/20",
                  iconColor: "text-purple-500",
                  bgGradient: "from-purple-400 to-purple-600" 
                },
                { 
                  key: "transferencia", 
                  name: "Transferencia", 
                  icon: PackageIcon,
                  iconBg: "bg-indigo-500/10 dark:bg-indigo-500/20",
                  iconColor: "text-indigo-500",
                  bgGradient: "from-indigo-400 to-indigo-600" 
                },
                { 
                  key: "otros", 
                  name: "Otros", 
                  icon: AlertCircleIcon,
                  iconBg: "bg-neutral-500/10 dark:bg-neutral-500/20",
                  iconColor: "text-neutral-500 dark:text-neutral-400",
                  bgGradient: "from-neutral-400 to-neutral-600" 
                },
              ] as const;

              return (
                <>
                  {/* Total Block */}
                  <div className="relative overflow-hidden p-6 rounded-2xl bg-gradient-to-br from-primary via-primary/95 to-primary/80 border border-primary/20 shadow-lg flex flex-col justify-center min-w-[240px] text-white group hover:shadow-primary/25 hover:scale-[1.01] transition-all duration-300">
                    <div className="bg-white/10 blur-xl h-24 w-24 rounded-full absolute -top-8 -right-8" />
                    <span className="text-[10px] font-bold text-white/70 uppercase tracking-widest">Ingreso Total</span>
                    <span className="text-4xl font-extrabold tracking-tight text-white mt-1.5 leading-none">
                      {activeFinancial.total}
                    </span>
                    <span className="text-xs font-semibold text-white/80 mt-1 leading-none">
                      {formatVES(activeFinancial.total)}
                    </span>
                    <span className="text-[10px] text-white/50 mt-2 font-medium">Facturado en el periodo seleccionado</span>
                  </div>

                  {/* Payment Methods Breakdown Grid */}
                  <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 w-full flex-1">
                    {methodsMap.map((method) => {
                      const data = activeFinancial.breakdown[method.key];
                      return (
                        <div
                          key={method.key}
                          className="relative overflow-hidden border border-white/[0.08] dark:border-white/[0.04] bg-white/[0.03] dark:bg-black/[0.15] hover:bg-white/[0.06] dark:hover:bg-black/[0.25] p-5 rounded-2xl shadow-xs transition-all duration-300 hover:scale-[1.02] hover:shadow-md hover:border-primary/20 group cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2">
                              <div className={`h-8 w-8 rounded-xl flex items-center justify-center ${method.iconBg} ${method.iconColor} shadow-inner`}>
                                <HugeiconsIcon icon={method.icon} className="h-4.5 w-4.5" />
                              </div>
                              <span className="text-muted-foreground group-hover:text-foreground font-bold transition-colors">
                                {method.name}
                              </span>
                            </div>
                            <span className="font-extrabold text-foreground">{data.percentage}%</span>
                          </div>
                          <p className="text-xl font-black tracking-tight text-foreground mt-3 leading-none">
                            {data.amount}
                          </p>
                          <p className="text-[10px] text-muted-foreground/80 mt-1 font-semibold leading-none">
                            {formatVES(data.amount)}
                          </p>
                          
                          {/* Animated Progress Bar */}
                          <div className="w-full h-2 bg-muted/40 rounded-full mt-4 overflow-hidden border border-border/10">
                            <div
                              className={`h-full rounded-full transition-all duration-1000 ease-out bg-gradient-to-r ${method.bgGradient}`}
                              style={{ width: `${data.percentage}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              );
            })()}
          </div>
        </CardContent>
      </Card>

      {/* KPI Cards Grid */}
      <div className={`grid gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 transition-all duration-300 ${isFetching ? "opacity-60 animate-pulse pointer-events-none" : ""}`}>
        {/* Card 1: Sales */}
        <Card className="relative overflow-hidden group border border-border bg-card hover:shadow-md hover:border-foreground/20 transition-all duration-300">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-semibold text-muted-foreground">Ingresos Totales</CardTitle>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/5 text-primary">
              <HugeiconsIcon icon={Coins01Icon} className="h-4.5 w-4.5" />
            </div>
          </CardHeader>
          <CardContent className="pt-1 pb-10">
            <div className="text-xl font-bold tracking-tight text-foreground">{dashboardData.sales}</div>
            <div className="text-[10px] text-muted-foreground/80 font-medium leading-none mt-0.5">{formatVES(dashboardData.sales)}</div>
            <div className="flex items-center gap-1 mt-1 text-[10px]">
              <span className={`flex items-center font-semibold px-1 py-0.5 rounded-md ${
                dashboardData.salesUp ? "text-emerald-600 bg-emerald-500/10" : "text-rose-600 bg-rose-500/10"
              }`}>
                <HugeiconsIcon icon={dashboardData.salesUp ? ArrowUp01Icon : ArrowDown01Icon} className="h-2.5 w-2.5 inline mr-0.5" />
                {dashboardData.salesChange}
              </span>
              <span className="text-muted-foreground">vs anterior</span>
            </div>
            {/* Sparkline visualization */}
            <div className="absolute bottom-0 left-0 right-0 h-8 w-full overflow-hidden">
              <svg className={`w-full h-full ${dashboardData.salesUp ? "text-emerald-500" : "text-rose-500"}`} viewBox="0 0 100 30" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="sparkGrad-sales" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="currentColor" stopOpacity="0.15" />
                    <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path
                  d="M 0 20 C 10 15, 25 22, 35 18 C 45 12, 55 6, 70 10 C 80 12, 90 5, 100 6 L 100 30 L 0 30 Z"
                  fill="url(#sparkGrad-sales)"
                />
                <path
                  d="M 0 20 C 10 15, 25 22, 35 18 C 45 12, 55 6, 70 10 C 80 12, 90 5, 100 6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
              </svg>
            </div>
          </CardContent>
        </Card>

        {/* Card 2: Receivables (Cuentas por Cobrar) */}
        <Card className="relative overflow-hidden group border border-border bg-card hover:shadow-md hover:border-foreground/20 transition-all duration-300">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-semibold text-muted-foreground">Cuentas por Cobrar</CardTitle>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-500/5 text-rose-500">
              <HugeiconsIcon icon={Coins01Icon} className="h-4.5 w-4.5" />
            </div>
          </CardHeader>
          <CardContent className="pt-1 pb-10">
            <div className="text-xl font-bold tracking-tight text-foreground">{dashboardData.receivables}</div>
            <div className="text-[10px] text-muted-foreground/80 font-medium leading-none mt-0.5">{formatVES(dashboardData.receivables)}</div>
            <div className="flex items-center gap-1 mt-1 text-[10px]">
              <span className="flex items-center font-semibold text-rose-600 bg-rose-500/10 px-1 py-0.5 rounded-md">
                Deuda pendiente
              </span>
              <span className="text-muted-foreground">clientes</span>
            </div>
            {/* Sparkline visualization */}
            <div className="absolute bottom-0 left-0 right-0 h-8 w-full overflow-hidden">
              <svg className="text-rose-500 w-full h-full" viewBox="0 0 100 30" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="sparkGrad-receivables" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="currentColor" stopOpacity="0.15" />
                    <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path
                  d="M 0 15 C 20 18, 40 10, 60 12 C 80 14, 90 20, 100 22 L 100 30 L 0 30 Z"
                  fill="url(#sparkGrad-receivables)"
                />
                <path
                  d="M 0 15 C 20 18, 40 10, 60 12 C 80 14, 90 20, 100 22"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
              </svg>
            </div>
          </CardContent>
        </Card>

        {/* Card 3: Inventory Value (Capital Inmovilizado) */}
        <Card className="relative overflow-hidden group border border-border bg-card hover:shadow-md hover:border-foreground/20 transition-all duration-300">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-semibold text-muted-foreground">Capital Inmovilizado</CardTitle>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/5 text-emerald-500">
              <HugeiconsIcon icon={PackageIcon} className="h-4.5 w-4.5" />
            </div>
          </CardHeader>
          <CardContent className="pt-1 pb-10">
            <div className="text-xl font-bold tracking-tight text-foreground">{dashboardData.inventoryValue}</div>
            <div className="text-[10px] text-muted-foreground/80 font-medium leading-none mt-0.5">{formatVES(dashboardData.inventoryValue)}</div>
            <div className="flex items-center gap-1 mt-1 text-[10px]">
              <span className="flex items-center font-semibold text-emerald-600 bg-emerald-500/10 px-1 py-0.5 rounded-md">
                Valoración stock
              </span>
              <span className="text-muted-foreground">costo</span>
            </div>
            {/* Sparkline visualization */}
            <div className="absolute bottom-0 left-0 right-0 h-8 w-full overflow-hidden">
              <svg className="text-emerald-500 w-full h-full" viewBox="0 0 100 30" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="sparkGrad-invValue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="currentColor" stopOpacity="0.15" />
                    <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path
                  d="M 0 10 C 20 8, 40 18, 60 15 C 80 12, 90 22, 100 20 L 100 30 L 0 30 Z"
                  fill="url(#sparkGrad-invValue)"
                />
                <path
                  d="M 0 10 C 20 8, 40 18, 60 15 C 80 12, 90 22, 100 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
              </svg>
            </div>
          </CardContent>
        </Card>

        {/* Card 4: Orders */}
        <Card className="relative overflow-hidden group border border-border bg-card hover:shadow-md hover:border-foreground/20 transition-all duration-300">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-semibold text-muted-foreground">Pedidos Procesados</CardTitle>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/5 text-primary">
              <HugeiconsIcon icon={TaskDaily02Icon} className="h-4.5 w-4.5" />
            </div>
          </CardHeader>
          <CardContent className="pt-1 pb-10">
            <div className="text-xl font-bold tracking-tight text-foreground">{dashboardData.orders}</div>
            <div className="flex items-center gap-1 mt-1 text-[10px]">
              <span className={`flex items-center font-semibold px-1 py-0.5 rounded-md ${
                dashboardData.ordersUp ? "text-emerald-600 bg-emerald-500/10" : "text-rose-600 bg-rose-500/10"
              }`}>
                <HugeiconsIcon icon={dashboardData.ordersUp ? ArrowUp01Icon : ArrowDown01Icon} className="h-2.5 w-2.5 inline mr-0.5" />
                {dashboardData.ordersChange}
              </span>
              <span className="text-muted-foreground">vs anterior</span>
            </div>
            {/* Sparkline visualization */}
            <div className="absolute bottom-0 left-0 right-0 h-8 w-full overflow-hidden">
              <svg className="text-primary w-full h-full" viewBox="0 0 100 30" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="sparkGrad-orders" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="currentColor" stopOpacity="0.15" />
                    <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path
                  d="M 0 22 C 15 26, 25 12, 40 16 C 55 20, 65 8, 75 14 C 85 16, 95 6, 100 8 L 100 30 L 0 30 Z"
                  fill="url(#sparkGrad-orders)"
                />
                <path
                  d="M 0 22 C 15 26, 25 12, 40 16 C 55 20, 65 8, 75 14 C 85 16, 95 6, 100 8"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
              </svg>
            </div>
          </CardContent>
        </Card>

        {/* Card 5: Inventory */}
        <Card className="relative overflow-hidden group border border-border bg-card hover:shadow-md hover:border-foreground/20 transition-all duration-300">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-semibold text-muted-foreground">Artículos Inventario</CardTitle>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/5 text-primary">
              <HugeiconsIcon icon={PackageIcon} className="h-4.5 w-4.5" />
            </div>
          </CardHeader>
          <CardContent className="pt-1 pb-10">
            <div className="text-xl font-bold tracking-tight text-foreground">{dashboardData.items}</div>
            <div className="flex items-center gap-1 mt-1 text-[10px]">
              <span className="flex items-center font-semibold text-amber-600 bg-amber-500/10 px-1 py-0.5 rounded-md">
                {dashboardData.itemsAlert}
              </span>
            </div>
            {/* Sparkline visualization */}
            <div className="absolute bottom-0 left-0 right-0 h-8 w-full overflow-hidden">
              <svg className="text-amber-500 w-full h-full" viewBox="0 0 100 30" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="sparkGrad-inventory" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="currentColor" stopOpacity="0.15" />
                    <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path
                  d="M 0 16 C 25 18, 50 14, 75 16 C 85 17, 95 15, 100 16 L 100 30 L 0 30 Z"
                  fill="url(#sparkGrad-inventory)"
                />
                <path
                  d="M 0 16 C 25 18, 50 14, 75 16 C 85 17, 95 15, 100 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
              </svg>
            </div>
          </CardContent>
        </Card>

        {/* Card 6: Active Users */}
        <Card className="relative overflow-hidden group border border-border bg-card hover:shadow-md hover:border-foreground/20 transition-all duration-300">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-xs font-semibold text-muted-foreground">Colaboradores</CardTitle>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/5 text-primary">
              <HugeiconsIcon icon={Users} className="h-4.5 w-4.5" />
            </div>
          </CardHeader>
          <CardContent className="pt-1 pb-10">
            <div className="text-xl font-bold tracking-tight text-foreground">{dashboardData.users}</div>
            <div className="flex items-center gap-1 mt-1 text-[10px]">
              <span className="flex items-center font-semibold text-blue-600 bg-blue-500/10 px-1 py-0.5 rounded-md">
                {dashboardData.usersChange}
              </span>
            </div>
            {/* Sparkline visualization */}
            <div className="absolute bottom-0 left-0 right-0 h-8 w-full overflow-hidden">
              <svg className="text-blue-500 w-full h-full" viewBox="0 0 100 30" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="sparkGrad-users" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="currentColor" stopOpacity="0.15" />
                    <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path
                  d="M 0 24 C 20 24, 35 12, 50 18 C 65 24, 80 6, 100 8 L 100 30 L 0 30 Z"
                  fill="url(#sparkGrad-users)"
                />
                <path
                  d="M 0 24 C 20 24, 35 12, 50 18 C 65 24, 80 6, 100 8"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
              </svg>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Charts & Distribution Section */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Sales Performance Area Chart */}
        <Card className={`lg:col-span-2 border border-border bg-card transition-all duration-300 ${isFetching ? "opacity-60 animate-pulse pointer-events-none" : ""}`}>
          <CardHeader className="pb-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between w-full">
              <div>
                <CardTitle className="text-base font-semibold text-foreground">Rendimiento de Ingresos</CardTitle>
                <CardDescription className="text-xs">Tendencia de ventas facturadas e ingresos recurrentes.</CardDescription>
              </div>
              <div className="flex items-center gap-3.5 flex-wrap">
                <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                  <div className="h-2.5 w-2.5 rounded bg-primary"></div>
                  <span>Ingresos</span>
                </div>
                
                {/* Contextual Time Range Indicator */}
                <div className="text-[10px] font-bold text-muted-foreground uppercase bg-muted/60 border border-border px-2.5 py-1 rounded-lg">
                  Periodo: {timeRange === "custom" && startDate && endDate ? `${startDate} al ${endDate}` : (timeRange === "custom" ? "Personalizado" : (timeRange === "1d" ? "Hoy" : timeRange === "15d" ? "15 días" : timeRange))}
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            {/* Interactive SVG Area Chart */}
            <div ref={chartContainerRef} className="relative w-full h-[220px] mt-2">
              <svg width={chartWidth} height={chartHeight} className="overflow-visible">
                <defs>
                  <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-primary, #000)" stopOpacity="0.18" />
                    <stop offset="100%" stopColor="var(--color-primary, #000)" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {/* X Axis Grid Lines */}
                {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
                  const yVal = paddingTop + ratio * activeHeight
                  return (
                    <line
                      key={idx}
                      x1={paddingLeft}
                      y1={yVal}
                      x2={chartWidth - paddingRight}
                      y2={yVal}
                      stroke="currentColor"
                      className="text-border/50"
                      strokeDasharray="4 4"
                      strokeWidth="1"
                    />
                  )
                })}

                {/* Area under the path */}
                <path d={pathD} fill="url(#areaGrad)" />

                {/* Chart Line */}
                <path d={lineD} fill="none" stroke="var(--color-primary, #000)" strokeWidth="2.5" />

                {/* Data Points & Interactive hover zones */}
                {points.map((p, idx) => (
                  <g key={idx}>
                    {/* Circle Indicator */}
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={hoveredChartIndex === idx ? 5.5 : 3.5}
                      fill="var(--background)"
                      stroke="var(--color-primary, #000)"
                      strokeWidth={hoveredChartIndex === idx ? 3.5 : 2}
                      className="transition-all duration-150"
                    />
                  </g>
                ))}

                {/* Hover Guide Line */}
                {hoveredChartIndex !== null && points[hoveredChartIndex] && (
                  <line
                    x1={points[hoveredChartIndex].x}
                    y1={paddingTop}
                    x2={points[hoveredChartIndex].x}
                    y2={paddingTop + activeHeight}
                    stroke="var(--color-primary, #000)"
                    strokeWidth="1.2"
                    strokeDasharray="3 3"
                    className="opacity-60"
                  />
                )}

                {/* Bottom X Labels */}
                {points.map((p, idx) => {
                  // Only display labels for subsets to avoid overcrowding on 12m view
                  const interval = timeRange === "12m" ? 2 : 1
                  if (idx % interval !== 0 && idx !== points.length - 1) return null

                  return (
                    <text
                      key={idx}
                      x={p.x}
                      y={chartHeight - 8}
                      textAnchor="middle"
                      className="text-[10px] fill-muted-foreground font-medium"
                    >
                      {p.label}
                    </text>
                  )
                })}

                {/* Left Y Labels */}
                {[0, 0.5, 1].map((ratio, idx) => {
                  const yVal = paddingTop + (1 - ratio) * activeHeight
                  const gridValue = minVal + ratio * (maxVal - minVal)
                  const formattedValue = gridValue >= 1000 
                    ? `$${(gridValue / 1000).toFixed(0)}k` 
                    : `$${gridValue.toFixed(0)}`

                  return (
                    <text
                      key={idx}
                      x={paddingLeft - 8}
                      y={yVal + 3}
                      textAnchor="end"
                      className="text-[9px] fill-muted-foreground font-medium"
                    >
                      {formattedValue}
                    </text>
                  )
                })}
              </svg>

              {/* Invisible interactive hover grids over the chart */}
              <div className="absolute inset-0 flex justify-between" style={{ paddingLeft: `${paddingLeft}px`, paddingRight: `${paddingRight}px`, paddingTop: `${paddingTop}px`, height: `${activeHeight}px` }}>
                {points.map((p, idx) => (
                  <div
                    key={idx}
                    className="h-full flex-1 cursor-pointer"
                    onMouseEnter={() => setHoveredChartIndex(idx)}
                    onMouseLeave={() => setHoveredChartIndex(null)}
                  />
                ))}
              </div>

              {/* Tooltip Overlay */}
              {hoveredChartIndex !== null && points[hoveredChartIndex] && (
                <div
                  className="absolute z-20 bg-popover text-popover-foreground border border-border/80 shadow-lg p-2.5 rounded-xl text-xs flex flex-col gap-1 transition-all duration-200 pointer-events-none"
                  style={{
                    left: `${points[hoveredChartIndex].x + 10}px`,
                    top: `${points[hoveredChartIndex].y - 45}px`,
                    transform: points[hoveredChartIndex].x > chartWidth - 120 ? "translateX(-115%)" : "none"
                  }}
                >
                  <p className="font-semibold text-muted-foreground text-[10px] uppercase tracking-wider">{points[hoveredChartIndex].label}</p>
                  <p className="font-bold text-foreground text-sm leading-none">
                    {points[hoveredChartIndex].value >= 1000
                      ? `$${points[hoveredChartIndex].value.toLocaleString("es-ES")}`
                      : `$${points[hoveredChartIndex].value.toFixed(2)}`}
                  </p>
                  <p className="text-[10px] text-muted-foreground/80 font-semibold leading-none mt-1">
                    {formatVES(points[hoveredChartIndex].value)}
                  </p>
                  <p className="text-muted-foreground text-[10px]">{points[hoveredChartIndex].orders} pedidos recibidos</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Category Sales Donut Chart */}
        <Card className="border border-border bg-card">
          <CardHeader>
            <CardTitle className="text-base font-semibold text-foreground">Ventas por Categoría</CardTitle>
            <CardDescription className="text-xs">Distribución de ingresos por tipo de producto.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-center gap-6 pt-0">
            {/* SVG Donut Chart */}
            <div className="relative h-[130px] w-[130px]">
              <svg className="w-full h-full" viewBox="0 0 36 36">
                {/* Background track */}
                <circle
                  cx="18"
                  cy="18"
                  r="15.915"
                  fill="transparent"
                  stroke="currentColor"
                  strokeWidth="3.8"
                  className="text-muted/40"
                />

                {/* Donut Segments */}
                {(() => {
                  let accumulatedPercent = 0
                  return dashboardData.categories.map((cat, idx) => {
                    const strokeDasharray = `${cat.percentage} ${100 - cat.percentage}`
                    const strokeDashoffset = 100 - accumulatedPercent + 25 // 25 to start from 12 o'clock
                    accumulatedPercent += cat.percentage

                    return (
                      <circle
                        key={idx}
                        cx="18"
                        cy="18"
                        r="15.915"
                        fill="transparent"
                        stroke={cat.stroke}
                        strokeWidth="4"
                        strokeDasharray={strokeDasharray}
                        strokeDashoffset={strokeDashoffset}
                        className="transition-all duration-300 hover:stroke-[5px] cursor-pointer"
                      />
                    )
                  })
                })()}
              </svg>

              {/* Center text overlay */}
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Top</span>
                <span className="text-lg font-bold text-foreground">
                  {dashboardData.categories[0] ? `${dashboardData.categories[0].percentage}%` : "0%"}
                </span>
              </div>
            </div>

            {/* Legends list */}
            <div className="w-full flex flex-col gap-2.5">
              {dashboardData.categories.map((cat, idx) => (
                <div key={idx} className="flex items-center justify-between text-xs group cursor-pointer hover:bg-muted/40 p-1 rounded-lg transition-colors">
                  <div className="flex items-center gap-2">
                    <div className={`h-2.5 w-2.5 rounded-full ${cat.bg}`} />
                    <span className="text-muted-foreground group-hover:text-foreground font-medium transition-colors">{cat.name}</span>
                  </div>
                  <span className="font-bold text-foreground">{cat.percentage}%</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>


      {/* Bottom Section: Recent Orders & Recent Activities */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent Orders */}
        <Card className="border border-border bg-card">
          <CardHeader className="pb-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base font-semibold text-foreground">Últimos Pedidos</CardTitle>
                <CardDescription className="text-xs">Lista de transacciones en tiempo real.</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-0 px-0 sm:px-6">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border/80 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    <th className="py-3 px-4">Pedido ID</th>
                    <th className="py-3 px-4">Cliente</th>
                    <th className="py-3 px-4 text-right">Monto</th>
                    <th className="py-3 px-4 text-center">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {dashboardData.recentOrders.map((order, idx) => (
                    <tr key={idx} className="group hover:bg-muted/30 transition-colors">
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-foreground">{order.id}</td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold font-heading">
                            {order.avatar}
                          </div>
                          <div className="flex flex-col">
                            <span className="font-semibold text-foreground text-xs leading-none">{order.client}</span>
                            <span className="text-[10px] text-muted-foreground mt-0.5">{order.email}</span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="font-bold text-foreground text-xs">{order.amount}</div>
                        <div className="text-[10px] text-muted-foreground/80 font-medium mt-0.5">{formatVES(order.amount)}</div>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold leading-none ${order.statusClass}`}>
                          {order.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Recent System Activity Log */}
        <Card className="border border-border bg-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold text-foreground">Actividad del Sistema</CardTitle>
            <CardDescription className="text-xs">Registro en vivo de operaciones y auditorías de colaboradores.</CardDescription>
          </CardHeader>
          <CardContent className="pt-0 sm:px-6">
            <div className="space-y-4">
              {dashboardData.recentActivities.length === 0 ? (
                <div className="text-center py-6 text-xs text-muted-foreground">
                  No hay actividades registradas en el sistema aún.
                </div>
              ) : (
                dashboardData.recentActivities.map((act) => (
                  <div key={act.id} className="flex items-start justify-between p-2.5 rounded-xl hover:bg-muted/40 transition-colors">
                    <div className="flex items-start gap-3">
                      <div className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold flex-shrink-0 ${
                        act.action === 'CREATE' ? 'bg-emerald-500/10 text-emerald-600' :
                        act.action === 'UPDATE' ? 'bg-blue-500/10 text-blue-600' :
                        act.action === 'DELETE' ? 'bg-rose-500/10 text-rose-600' :
                        'bg-muted text-muted-foreground'
                      }`}>
                        {act.action[0]}
                      </div>
                      <div className="flex flex-col">
                        <span className="text-xs text-foreground font-medium leading-normal">{act.description}</span>
                        <span className="text-[9px] text-muted-foreground mt-0.5">Módulo: {act.module}</span>
                      </div>
                    </div>
                    <span className="text-[10px] text-muted-foreground self-start pt-1 font-medium whitespace-nowrap">{act.time}</span>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Debtors List Section */}
      <Card className="border border-border bg-card mt-6">
        <CardHeader className="pb-3">
          <div>
            <CardTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <HugeiconsIcon icon={Users} className="h-5 w-5 text-rose-500" />
              Clientes Deudores (Cuentas por Cobrar)
            </CardTitle>
            <CardDescription className="text-xs">Clientes con deudas activas o pendientes por cobrar en sus pedidos.</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="pt-0 px-0 sm:px-6">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border/80 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  <th className="py-3 px-4">Cliente</th>
                  <th className="py-3 px-4">Teléfono</th>
                  <th className="py-3 px-4 text-center">Pedidos con Deuda</th>
                  <th className="py-3 px-4 text-right">Monto Total Adeudado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {!dashboardData.debtors || dashboardData.debtors.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-xs text-muted-foreground">
                      No hay clientes con deudas activas registrados.
                    </td>
                  </tr>
                ) : (
                  dashboardData.debtors.map((debtor, idx) => (
                    <tr key={idx} className="group hover:bg-muted/30 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-500/10 text-rose-600 text-xs font-bold font-heading">
                            {debtor.avatar}
                          </div>
                          <span className="font-semibold text-foreground text-xs leading-none">{debtor.clientName}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs font-medium text-muted-foreground">{debtor.phone}</td>
                      <td className="py-3 px-4 text-center font-bold text-foreground text-xs">{debtor.ordersCount}</td>
                      <td className="py-3 px-4 text-right">
                        <div className="font-bold text-rose-600 text-xs">{debtor.debt}</div>
                        <div className="text-[10px] text-muted-foreground/80 font-medium mt-0.5">{formatVES(debtor.debt)}</div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}