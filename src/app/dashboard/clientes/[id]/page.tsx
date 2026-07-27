"use client"

import React, { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  ArrowLeft01Icon,
  User03Icon,
  TaskDaily02Icon,
  Coins01Icon,
  AlertCircleIcon,
  Task01Icon,
  ActivityIcon
} from "@hugeicons/core-free-icons"
import { Button } from "@/components/ui/button"
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card"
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
  status: 'pendiente' | 'completado' | 'cancelado'
  total: number
  advancePayment: number
  createdAt: string
  exchangeRate: number | null
  totalVES: number | null
  payments: Payment[]
  items: OrderItem[]
}

interface Customer {
  id: string
  fullName: string
  cedula: string | null
  phone: string | null
  createdAt: string
}

export default function CustomerDetailPage() {
  const params = useParams()
  const router = useRouter()
  const customerId = params.id as string

  const { rate } = useExchangeRate()
  const [customer, setCustomer] = useState<Customer | null>(null)
  const [orders, setOrders] = useState<Order[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function loadCustomerData() {
      if (!customerId) return
      try {
        setIsLoading(true)
        setError(null)
        
        const [customerRes, ordersRes] = await Promise.all([
          api.get(`/customers/${customerId}`),
          api.get(`/customers/${customerId}/orders`)
        ])

        setCustomer(customerRes.data)
        setOrders(ordersRes.data)
      } catch (err: any) {
        setError("Error al cargar la información histórica del cliente.")
      } finally {
        setIsLoading(false)
      }
    }

    loadCustomerData()
  }, [customerId])

  const formatUSD = (val: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD"
    }).format(val)
  }

  const formatVES = (usdVal: number, orderRate?: number | null) => {
    const activeRate = orderRate || rate || 1
    return new Intl.NumberFormat("es-VE", {
      style: "currency",
      currency: "VES"
    }).format(usdVal * activeRate)
  }

  const formatDate = (isoString: string) => {
    try {
      return new Date(isoString).toLocaleDateString("es-ES", {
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
        <p className="text-sm font-medium text-muted-foreground">Cargando perfil e historial...</p>
      </div>
    )
  }

  if (error || !customer) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4 text-center p-6">
        <div className="h-12 w-12 rounded-2xl bg-rose-500/10 text-rose-600 flex items-center justify-center">
          <HugeiconsIcon icon={AlertCircleIcon} className="h-6 w-6" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-foreground">Fallo al cargar perfil</h2>
          <p className="text-sm text-muted-foreground max-w-md mt-1">{error || "Cliente no encontrado."}</p>
          <Button onClick={() => router.push("/dashboard/clientes")} className="mt-6 rounded-xl text-xs">
            Volver a Clientes
          </Button>
        </div>
      </div>
    )
  }

  // Calculate metrics
  const validOrders = orders.filter((o) => o.status !== "cancelado")
  const totalOrdersCount = validOrders.length

  // Total purchased: completed orders count full total; pending orders count only advanced payments
  const totalPurchased = validOrders.reduce((sum, o) => {
    if (o.status === "completado") {
      return sum + Number(o.total)
    }
    return sum + Number(o.advancePayment)
  }, 0)

  // Current outstanding debt: for pending orders it is total - advancePayment
  const totalDebt = validOrders.reduce((sum, o) => {
    if (o.status === "pendiente") {
      const pendingVal = Number(o.total) - Number(o.advancePayment)
      return sum + (pendingVal > 0 ? pendingVal : 0)
    }
    return sum
  }, 0)

  return (
    <div className="flex flex-col gap-6 py-4">
      {/* Header controls */}
      <div className="flex items-center gap-3">
        <Button
          variant="outline"
          size="icon"
          onClick={() => router.push("/dashboard/clientes")}
          className="h-10 w-10 rounded-xl bg-card border-border shadow-sm text-muted-foreground hover:text-foreground"
        >
          <HugeiconsIcon icon={ArrowLeft01Icon} className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-foreground">{customer.fullName}</h1>
          <p className="text-xs text-muted-foreground">Historial consolidado de ventas y estados de facturación.</p>
        </div>
      </div>

      {/* Profile & KPI Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        
        {/* Customer Contact Card */}
        <Card className="border border-border/80 shadow-sm md:col-span-1">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold flex items-center gap-1.5">
              <HugeiconsIcon icon={User03Icon} className="h-4.5 w-4.5 text-primary" />
              Contacto
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-xs">
            <div>
              <span className="text-[10px] font-bold text-muted-foreground uppercase block">Cédula / Rif</span>
              <span className="font-semibold text-foreground">{customer.cedula || "No registrada"}</span>
            </div>
            <div>
              <span className="text-[10px] font-bold text-muted-foreground uppercase block">Teléfono</span>
              <span className="font-semibold text-foreground">{customer.phone || "No registrado"}</span>
            </div>
            <div>
              <span className="text-[10px] font-bold text-muted-foreground uppercase block">Registro</span>
              <span className="font-semibold text-foreground">{formatDate(customer.createdAt)}</span>
            </div>
          </CardContent>
        </Card>

        {/* Total revenue Card */}
        <Card className="border border-border/80 shadow-sm">
          <CardContent className="flex flex-col justify-center h-full py-6">
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Compras Totales</span>
            <span className="text-2xl font-black text-foreground mt-2 leading-none">
              {formatUSD(totalPurchased)}
            </span>
            <span className="text-xs text-muted-foreground mt-1.5 font-medium">
              {formatVES(totalPurchased)}
            </span>
          </CardContent>
        </Card>

        {/* Debt Card */}
        <Card className="border border-border/80 shadow-sm">
          <CardContent className="flex flex-col justify-center h-full py-6">
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Deuda Pendiente</span>
            <span className={`text-2xl font-black mt-2 leading-none ${totalDebt > 0 ? "text-rose-600" : "text-emerald-600"}`}>
              {formatUSD(totalDebt)}
            </span>
            <span className="text-xs text-muted-foreground mt-1.5 font-medium">
              {formatVES(totalDebt)}
            </span>
          </CardContent>
        </Card>

        {/* Orders Count Card */}
        <Card className="border border-border/80 shadow-sm">
          <CardContent className="flex flex-col justify-center h-full py-6">
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Pedidos Totales</span>
            <span className="text-2xl font-black text-foreground mt-2 leading-none">
              {totalOrdersCount}
            </span>
            <span className="text-xs text-muted-foreground mt-1.5 font-medium">
              órdenes no canceladas
            </span>
          </CardContent>
        </Card>

      </div>

      {/* Purchase History Table Card */}
      <Card className="border border-border/80 shadow-sm">
        <CardHeader className="pb-3 border-b border-border/40">
          <CardTitle className="text-base font-bold flex items-center gap-1.5">
            <HugeiconsIcon icon={TaskDaily02Icon} className="h-5 w-5 text-primary" />
            Historial de Transacciones
          </CardTitle>
          <CardDescription className="text-xs">Detalle cronológico de los pedidos y sus respectivos estados de pago.</CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          {orders.length === 0 ? (
            <div className="text-center py-12 text-xs text-muted-foreground border border-dashed border-border rounded-xl">
              Este cliente no tiene ningún pedido registrado en la plataforma.
            </div>
          ) : (
            <div className="border border-border/70 rounded-xl overflow-hidden bg-card">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-muted/40 border-b border-border/80 font-bold text-muted-foreground text-[10px] uppercase tracking-wider">
                    <th className="p-3">Pedido</th>
                    <th className="p-3">Fecha</th>
                    <th className="p-3">Productos Adquiridos</th>
                    <th className="p-3">Métodos de Pago</th>
                    <th className="p-3">Estado</th>
                    <th className="p-3 text-right">Total Facturado</th>
                    <th className="p-3 text-right">Saldo Pendiente</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {orders.map((o) => {
                    const productsList = o.items && o.items.length > 0
                      ? o.items.map(i => `${i.quantity}x ${i.article?.name || "Artículo"}`).join(", ")
                      : "Sin productos"

                    const paymentsDesc = o.payments && o.payments.length > 0
                      ? o.payments.map((p) => {
                          const nameMap: Record<string, string> = {
                            efectivo: "Efectivo",
                            divisa: "Divisa",
                            pago_movil: "Pago Móvil",
                            transferencia: "Transferencia",
                            otros: "Otros"
                          }
                          return `${nameMap[p.method] || p.method} (${formatUSD(Number(p.amount))})`
                        }).join(", ")
                      : "Ninguno"

                    const debtValue = o.status === "pendiente"
                      ? Math.max(0, Number(o.total) - Number(o.advancePayment))
                      : 0

                    const orderRate = o.exchangeRate || rate || 1

                    return (
                      <tr key={o.id} className="hover:bg-muted/20 transition-all">
                        <td className="p-3">
                          <button
                            onClick={() => router.push(`/dashboard/pedidos/${o.id}`)}
                            className="font-bold text-primary hover:underline focus:outline-none"
                          >
                            {o.idShort}
                          </button>
                        </td>
                        <td className="p-3 text-muted-foreground">{formatDate(o.createdAt)}</td>
                        <td className="p-3 font-medium text-foreground truncate max-w-[220px]" title={productsList}>
                          {productsList}
                        </td>
                        <td className="p-3 text-muted-foreground max-w-[200px] truncate" title={paymentsDesc}>
                          {paymentsDesc}
                        </td>
                        <td className="p-3">
                          {o.status === "completado" ? (
                            <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                              Completado
                            </span>
                          ) : o.status === "pendiente" ? (
                            <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20">
                              Pendiente
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/20">
                              Cancelado
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-right">
                          <span className="font-bold block">{formatUSD(o.total)}</span>
                          <span className="text-[10px] text-muted-foreground block">{formatVES(o.total, orderRate)}</span>
                        </td>
                        <td className="p-3 text-right">
                          {debtValue > 0 ? (
                            <>
                              <span className="font-bold text-rose-600 block">{formatUSD(debtValue)}</span>
                              <span className="text-[10px] text-muted-foreground block">{formatVES(debtValue, orderRate)}</span>
                            </>
                          ) : (
                            <span className="text-emerald-600 font-semibold">-</span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
