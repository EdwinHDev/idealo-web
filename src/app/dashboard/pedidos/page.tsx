"use client"

import React, { useState, useMemo, useEffect } from "react"
import { toast } from "sonner"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  PackageIcon,
  Add01Icon,
  Search01Icon,
  AlertCircleIcon,
  Coins01Icon,
  ArrowDown01Icon,
  MoreHorizontalIcon,
  Tick02Icon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  TaskDaily02Icon,
  Calendar01Icon,
  Edit02Icon,
} from "@hugeicons/core-free-icons"

import { Button } from "@/components/ui/button"
import { usePermissions } from "@/hooks/usePermissions"
import { PaginationControl } from "@/components/ui/pagination-control"
import { PermissionGuard } from "@/components/permission-guard"
import { Input } from "@/components/ui/input"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { mediaDB } from "@/lib/media-db"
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
  id: string;
  articleId: string;
  sku: string;
  name: string;
  description: string;
  category: string;
  sellingPrice: number;
  productionCost: number;
  usesRawMaterial: boolean;
  rawMaterials: ArticleRawMaterial[];
  imageUrl?: string;
  status: "active" | "inactive";
  currentStock: number;
  partialUnitsRemaining?: number;
  createdAt: string;
  requiredArticles?: { articleId: string; requiredQuantity: number }[];
}

interface PedidoItem {
  articleId: string
  sku: string
  articleName: string
  quantity: number
  unitPrice: number
  subtotal: number
  articleType?: "PRODUCT" | "SERVICE" | "RAW_MATERIAL"
  articleUnitOfMeasure?: string  // e.g. "metros", "hojas" - for RAW_MATERIAL display
}

interface Pedido {
  uuid: string
  id: string
  cliente: string
  telefono?: string
  cedula?: string
  customerId?: string
  fecha: string
  estado: "pendiente" | "completado" | "cancelado"
  items: PedidoItem[]
  total: number
  metodoPago: "efectivo" | "transferencia" | "pago_movil" | "divisa" | "otros"
  notas?: string
  montoAdelantado: number
  paymentStatus: "paid" | "debt"
  media?: PedidoMedia[]
  exchangeRate?: number
  totalVES?: number
}

interface PedidoMedia {
  id: string
  nombre: string
  tipo: string
  thumbnailUrl?: string
  url?: string
}

import { api } from "@/lib/api"
import { getContainerUnit } from "@/lib/utils"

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

export default function PedidosPage() {
  const router = useRouter()
  const { can } = usePermissions()
  const [pedidos, setPedidos] = useState<Pedido[]>([])
  const [ordersMeta, setOrdersMeta] = useState<any>(null)
  const [isLoaded, setIsLoaded] = useState(false)

  // Filters state
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState<"all" | "pendiente" | "completado" | "cancelado">("all")

  // Confirmation modal states
  const [isCancelConfirmOpen, setIsCancelConfirmOpen] = useState(false)
  const [pedidoToCancel, setPedidoToCancel] = useState<Pedido | null>(null)

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 5

  // Load state from backend APIs
  const fetchOrdersData = async (page: number, search: string, status: string) => {
    try {
      const params: any = {
        page,
        limit: itemsPerPage,
        search: search.trim() || undefined,
      }
      if (status && status !== "all") {
        params.status = status
      }
      const ordersRes = await api.get("/orders", { params })

      const rawData = ordersRes.data.data || ordersRes.data || []
      const mappedPedidos = rawData.map((o: any) => {
        const items = (o.items || []).map((item: any) => ({
          articleId: item.articleId,
          sku: item.article ? item.article.sku : "",
          articleName: item.article ? item.article.name : "",
          quantity: Number(item.quantity),
          unitPrice: Number(item.unitPrice),
          subtotal: Number(item.subtotal),
          articleType: item.article?.type as "PRODUCT" | "SERVICE" | "RAW_MATERIAL" | undefined,
          articleUnitOfMeasure: item.article?.rawMaterials?.[0]?.rawMaterial?.unitOfMeasure as string | undefined,
        }))

        const fechaFormatted = o.createdAt
          ? new Date(o.createdAt).toLocaleDateString("es-ES", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          })
          : ""

        return {
          uuid: o.id,
          id: o.idShort,
          cliente: o.clientName,
          telefono: o.phone || "",
          cedula: o.clientCedula || "",
          customerId: o.customerId || "",
          fecha: fechaFormatted,
          estado: o.status,
          items,
          total: Number(o.total),
          metodoPago: o.paymentMethod,
          notas: o.notes || "",
          montoAdelantado: Number(o.advancePayment),
          paymentStatus: (o.paymentStatus as "paid" | "debt") ?? "debt",
          media: [], // Filled dynamically from localStorage/IndexedDB relations
          exchangeRate: o.exchangeRate ? Number(o.exchangeRate) : undefined,
          totalVES: o.totalVES ? Number(o.totalVES) : undefined,
        }
      })

      setPedidos(mappedPedidos)
      if (ordersRes.data && ordersRes.data.meta) {
        setOrdersMeta(ordersRes.data.meta)
      } else {
        setOrdersMeta({
          total: mappedPedidos.length,
          totalPages: Math.ceil(mappedPedidos.length / itemsPerPage),
          page,
          limit: itemsPerPage,
        })
      }
      setIsLoaded(true)
    } catch (err) {
      console.log("Error loading orders data from API:", err)
    }
  }

  // Debounced load
  useEffect(() => {
    const delayDebounce = setTimeout(() => {
      fetchOrdersData(currentPage, searchTerm, statusFilter)
    }, 300)
    return () => clearTimeout(delayDebounce)
  }, [currentPage, searchTerm, statusFilter])

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, statusFilter])



  // Summary Metrics calculations
  const metrics = useMemo(() => {
    let salesTotal = 0
    let totalCount = pedidos.length
    let pendingCount = 0

    pedidos.forEach((p) => {
      const total = p.total || 0
      const abono = p.montoAdelantado || 0
      if (p.estado === "completado") {
        salesTotal += total
      } else if (p.estado === "pendiente") {
        salesTotal += abono
        pendingCount++
      }
    })

    return {
      salesTotal,
      totalCount,
      pendingCount,
    }
  }, [pedidos])

  const totalPages = ordersMeta?.totalPages ?? 1

  // Complete Pending Order handler
  const handleCompletePedido = async (pedido: Pedido) => {
    try {
      await api.patch(`/orders/${pedido.uuid}/complete`)
      toast.success("Pedido completado correctamente")
      await fetchOrdersData(currentPage, searchTerm, statusFilter)
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Error al completar el pedido.")
    }
  }

  // Cancel Order and restore Stock handler
  const triggerCancelConfirm = (pedido: Pedido) => {
    setPedidoToCancel(pedido)
    setIsCancelConfirmOpen(true)
  }

  const handleConfirmCancelPedido = async () => {
    if (!pedidoToCancel) return

    try {
      await api.patch(`/orders/${pedidoToCancel.uuid}/cancel`)
      setIsCancelConfirmOpen(false)
      setPedidoToCancel(null)
      toast.success("Pedido cancelado exitosamente")
      await fetchOrdersData(currentPage, searchTerm, statusFilter)
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Error al cancelar el pedido.")
      setIsCancelConfirmOpen(false)
      setPedidoToCancel(null)
    }
  }

  // Format Helpers
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("es-US", {
      style: "currency",
      currency: "USD",
    }).format(val)
  }

  const getStatusBadgeClass = (status: "pendiente" | "completado" | "cancelado") => {
    switch (status) {
      case "completado":
        return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20"
      case "pendiente":
        return "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20"
      case "cancelado":
        return "bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20"
      default:
        return "bg-muted text-muted-foreground border-border"
    }
  }

  const getStatusText = (status: "pendiente" | "completado" | "cancelado") => {
    switch (status) {
      case "completado":
        return "Completado"
      case "pendiente":
        return "Pendiente"
      case "cancelado":
        return "Cancelado"
      default:
        return status
    }
  }

  const getPaymentMethodText = (method: string) => {
    switch (method) {
      case "efectivo":
        return "Efectivo (Bs)"
      case "transferencia":
        return "Transferencia Bancaria"
      case "pago_movil":
        return "Pago Móvil"
      case "divisa":
        return "Divisa (USD)"
      case "otros":
        return "Otro"
      case "tarjeta":
        return "Tarjeta de Crédito"
      default:
        return method
    }
  }

  const getPaymentStatusBadgeClass = (status: "paid" | "debt") => {
    return status === "paid"
      ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20"
      : "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20"
  }

  return (
    <PermissionGuard permission="orders:read">
      <div className="flex-1 space-y-6 pb-12 animate-in fade-in duration-300">
        {/* Top Title Section */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground flex items-center gap-2">
              <HugeiconsIcon icon={TaskDaily02Icon} className="h-8 w-8 text-primary" />
              Pedidos y Ventas
            </h1>
            <p className="text-muted-foreground mt-1">
              Registra y gestiona los pedidos de clientes. Factura, cambia estados y reversa stock automáticamente.
            </p>
          </div>
          <PermissionGuard permission="orders:create" fallback={null}>
            <Link href="/dashboard/pedidos/nuevo">
              <Button className="gap-2 rounded-xl h-10 px-4 font-bold">
                <HugeiconsIcon icon={Add01Icon} className="h-5 w-5" />
                Nuevo Pedido
              </Button>
            </Link>
          </PermissionGuard>
        </div>

        {/* Metrics Row */}
        <div className="grid gap-4 sm:grid-cols-3">
          <Card className="border border-border bg-card shadow-sm hover:shadow transition-all duration-300">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                Facturación Completada
              </CardTitle>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/5 text-emerald-600">
                <HugeiconsIcon icon={Coins01Icon} className="h-5 w-5" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-black tracking-tight text-emerald-600">
                {formatCurrency(metrics.salesTotal)}
              </div>
              <p className="text-xs text-muted-foreground mt-1">Ingresos brutos liquidados</p>
            </CardContent>
          </Card>

          <Card className="border border-border bg-card shadow-sm hover:shadow transition-all duration-300">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                Pedidos Totales
              </CardTitle>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/5 text-primary">
                <HugeiconsIcon icon={TaskDaily02Icon} className="h-5 w-5" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-black tracking-tight text-foreground">{metrics.totalCount}</div>
              <p className="text-xs text-muted-foreground mt-1">Pedidos registrados en sistema</p>
            </CardContent>
          </Card>

          <Card className="border border-border bg-card shadow-sm hover:shadow transition-all duration-300">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                Pedidos Pendientes
              </CardTitle>
              <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${metrics.pendingCount > 0 ? "bg-amber-500/10 text-amber-600 animate-pulse" : "bg-muted text-muted-foreground"}`}>
                <HugeiconsIcon icon={AlertCircleIcon} className="h-5 w-5" />
              </div>
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-black tracking-tight ${metrics.pendingCount > 0 ? "text-amber-600" : "text-foreground"}`}>
                {metrics.pendingCount}
              </div>
              <p className="text-xs text-muted-foreground mt-1">Por entregar o facturar</p>
            </CardContent>
          </Card>
        </div>

        {/* Main Container */}
        <Card className="border border-border bg-card shadow-sm">
          <CardHeader className="pb-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex flex-1 flex-col sm:flex-row gap-3 max-w-2xl">
                {/* Search */}
                <div className="relative flex-1">
                  <HugeiconsIcon
                    icon={Search01Icon}
                    className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
                  />
                  <Input
                    placeholder="Buscar por ID, nombre del cliente..."
                    className="pl-9 h-10 rounded-xl bg-background border-border"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>

                {/* Status filter dropdown */}
                <div className="relative sm:w-44">
                  <select
                    className="appearance-none w-full h-10 rounded-xl border border-border bg-background pl-3 pr-10 text-sm focus:outline-none focus:ring-1 focus:ring-primary/40 text-muted-foreground cursor-pointer font-semibold"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as any)}
                  >
                    <option value="all">Todos los Estados</option>
                    <option value="completado">Completados</option>
                    <option value="pendiente">Pendientes</option>
                    <option value="cancelado">Cancelados</option>
                  </select>
                  <HugeiconsIcon
                    icon={ArrowDown01Icon}
                    className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none"
                  />
                </div>
              </div>
            </div>
          </CardHeader>

          {/* Orders Table */}
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-y border-border/60 bg-muted/20 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    <th className="p-4 w-28">ID Pedido</th>
                    <th className="p-4">Cliente</th>
                    <th className="p-4">Fecha</th>
                    <th className="p-4">Método de Pago</th>
                    <th className="p-4 text-center">Ítems Venta</th>
                    <th className="p-4 text-right">Monto Total</th>
                    <th className="p-4 text-center">Estado</th>
                    <th className="p-4 text-center">Pago</th>
                    <th className="p-4 w-12 text-center">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40">
                  {pedidos.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="p-12 text-center text-muted-foreground">
                        No se encontraron pedidos con los filtros seleccionados.
                      </td>
                    </tr>
                  ) : (
                    pedidos.map((pedido) => {
                      const totalQty = pedido.items.reduce((sum, item) => sum + item.quantity, 0);
                      const qtyString = `${totalQty} ${totalQty === 1 ? 'unidad' : 'unidades'}`;

                      return (
                        <tr key={pedido.id} className="hover:bg-muted/10 transition-colors">
                          <td className="p-4 font-mono font-bold text-foreground">{pedido.id}</td>
                          <td className="p-4">
                            <div className="font-bold text-foreground">{pedido.cliente}</div>
                            {pedido.telefono && (
                              <span className="text-[11px] text-muted-foreground font-semibold">{pedido.telefono}</span>
                            )}
                          </td>
                          <td className="p-4 text-muted-foreground">{pedido.fecha}</td>
                          <td className="p-4 text-xs font-bold text-foreground">
                            {getPaymentMethodText(pedido.metodoPago)}
                          </td>
                          <td className="p-4 text-center font-bold text-foreground">
                            <div className="flex flex-col items-center justify-center">
                              <span>{qtyString}</span>
                            </div>
                          </td>
                          <td className="p-4 text-right">
                            <div className="font-black text-foreground">{formatCurrency(pedido.total)}</div>
                            {pedido.totalVES !== undefined && pedido.totalVES !== null && (
                              <div className="text-[11px] text-muted-foreground font-semibold">
                                {new Intl.NumberFormat("es-VE", {
                                  style: "currency",
                                  currency: "VES",
                                }).format(pedido.totalVES)}
                              </div>
                            )}
                            {pedido.exchangeRate !== undefined && pedido.exchangeRate !== null && (
                              <div className="text-[10px] text-muted-foreground/80 font-medium mt-0.5">
                                Tasa: {pedido.exchangeRate.toFixed(2)} Bs
                              </div>
                            )}
                            {pedido.estado !== "cancelado" && (pedido.montoAdelantado || 0) < pedido.total ? (
                              <div className="text-[10px] leading-tight mt-1 font-semibold">
                                <span className="text-emerald-600 dark:text-emerald-400">Abono: {formatCurrency(pedido.montoAdelantado || 0)}</span>
                                <span className="mx-1 text-muted-foreground">|</span>
                                <span className="text-amber-600 dark:text-amber-400">Debe: {formatCurrency(pedido.total - (pedido.montoAdelantado || 0))}</span>
                              </div>
                            ) : pedido.estado !== "cancelado" && (pedido.montoAdelantado || 0) >= pedido.total && pedido.total > 0 ? (
                              <div className="text-[10px] leading-tight mt-1 text-emerald-600 dark:text-emerald-400 font-bold">
                                Liquidado
                              </div>
                            ) : null}
                          </td>
                          <td className="p-4 text-center">
                            <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold border ${getStatusBadgeClass(pedido.estado)}`}>
                              {getStatusText(pedido.estado)}
                            </span>
                          </td>
                          <td className="p-4 text-center">
                            {pedido.estado !== "cancelado" ? (
                              <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold border ${getPaymentStatusBadgeClass(pedido.paymentStatus)}`}>
                                {pedido.paymentStatus === "paid" ? "Pagado" : "Con Deuda"}
                              </span>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="p-4 text-center">
                            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" className="h-8 w-8 p-0 rounded-lg hover:bg-muted">
                                  <HugeiconsIcon icon={MoreHorizontalIcon} className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-48 rounded-xl bg-popover text-popover-foreground border-border">
                                <DropdownMenuItem
                                  onClick={() => {
                                    router.push(`/dashboard/pedidos/${pedido.uuid}`)
                                  }}
                                  className="cursor-pointer font-semibold text-xs py-2"
                                >
                                  Ver Ficha Detalle
                                </DropdownMenuItem>

                                {pedido.estado === "pendiente" && (
                                  <DropdownMenuItem
                                    onClick={() => handleCompletePedido(pedido)}
                                    className="cursor-pointer text-emerald-600 dark:text-emerald-400 font-semibold text-xs py-2 gap-1.5"
                                  >
                                    <HugeiconsIcon icon={CheckmarkCircle02Icon} className="h-3.5 w-3.5" />
                                    Completar Venta
                                  </DropdownMenuItem>
                                )}

                                {pedido.estado !== "cancelado" && (
                                  <DropdownMenuItem
                                    onClick={() => triggerCancelConfirm(pedido)}
                                    className="cursor-pointer text-rose-600 dark:text-rose-400 font-semibold text-xs py-2 gap-1.5"
                                  >
                                    <HugeiconsIcon icon={Cancel01Icon} className="h-3.5 w-3.5" />
                                    Cancelar Pedido
                                  </DropdownMenuItem>
                                )}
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

            {/* Pagination bar */}
            {isLoaded && ordersMeta && ordersMeta.totalPages > 1 && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-6 pt-4 border-t border-border/60">
                <span className="text-xs text-muted-foreground">
                  Mostrando{" "}
                  <span className="font-medium text-foreground">
                    {((currentPage - 1) * itemsPerPage + 1)}
                  </span>{" "}
                  a{" "}
                  <span className="font-medium text-foreground">
                    {Math.min(ordersMeta.total, currentPage * itemsPerPage)}
                  </span>{" "}
                  de <span className="font-medium text-foreground">{ordersMeta.total}</span> pedidos
                </span>

                <PaginationControl
                  currentPage={currentPage}
                  totalPages={ordersMeta.totalPages}
                  onPageChange={setCurrentPage}
                />
              </div>
            )}
          </CardContent>
        </Card>

        {/* Confirmation Modal: Cancel Order */}
        {isCancelConfirmOpen && pedidoToCancel && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
            <Card className="w-full max-w-sm border-border bg-popover text-popover-foreground shadow-lg animate-in zoom-in-95 duration-200">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-bold text-rose-600 flex items-center gap-2">
                  <HugeiconsIcon icon={AlertCircleIcon} className="h-5 w-5" />
                  ¿Confirmar Cancelación?
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Estás a punto de cancelar el pedido <span className="font-mono font-bold text-foreground">{pedidoToCancel.id}</span> del cliente <span className="font-bold text-foreground">"{pedidoToCancel.cliente}"</span>.
                </p>
                <div className="p-3 bg-muted/40 border border-border/50 rounded-xl text-[11px] text-muted-foreground leading-relaxed">
                  ⚠️ **Esta acción es irreversible y devolverá el stock de forma automática**:
                  <ul className="list-disc pl-4 mt-1.5 space-y-1">
                    {pedidoToCancel.items.map((item, idx) => (
                      <li key={idx}>
                        <span className="font-bold text-foreground">{item.quantity} unidades</span> de {item.articleName}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="flex gap-2 justify-end pt-2">
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setIsCancelConfirmOpen(false)
                      setPedidoToCancel(null)
                    }}
                    className="rounded-xl h-9 text-xs font-semibold"
                  >
                    Mantener Activo
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={handleConfirmCancelPedido}
                    className="rounded-xl h-9 text-xs font-bold"
                  >
                    Sí, Cancelar Pedido
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </PermissionGuard>
  )
}