"use client"

import React, { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  PrinterIcon,
  Cancel01Icon,
  AlertCircleIcon
} from "@hugeicons/core-free-icons"
import { api } from "@/lib/api"
import { useExchangeRate } from "@/hooks/useExchangeRate"

interface Payment {
  id: string
  method: string
  amount: string
  reference: string | null
  createdAt: string
}

interface OrderItem {
  id: string
  articleName: string
  quantity: number
  unitPrice: number
  subtotal: number
}

interface Order {
  uuid: string
  idShort: string
  clientName: string
  clientCedula: string | null
  phone: string | null
  status: string
  total: number
  advancePayment: number
  createdAt: string
  exchangeRate: number | null
  totalVES: number | null
  payments: Payment[]
  items: OrderItem[]
}

export default function OrderReceiptPage() {
  const params = useParams()
  const router = useRouter()
  const orderId = params?.id as string

  const { rate } = useExchangeRate()
  const [pedido, setPedido] = useState<Order | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState("")

  useEffect(() => {
    async function fetchOrderDetail() {
      if (!orderId) return
      try {
        setIsLoading(true)
        setErrorMsg("")
        const res = await api.get(`/orders/${orderId}`)
        const o = res.data
        setPedido({
          uuid: o.id,
          idShort: o.idShort,
          clientName: o.clientName,
          phone: o.phone,
          clientCedula: o.clientCedula,
          status: o.status,
          total: Number(o.total),
          advancePayment: Number(o.advancePayment),
          createdAt: o.createdAt,
          exchangeRate: o.exchangeRate ? Number(o.exchangeRate) : null,
          totalVES: o.totalVES ? Number(o.totalVES) : null,
          payments: o.payments || [],
          items: (o.items || []).map((it: any) => ({
            id: it.id,
            articleName: it.article?.name || it.articleName || "Artículo",
            quantity: Number(it.quantity),
            unitPrice: Number(it.unitPrice),
            subtotal: Number(it.subtotal)
          }))
        })
      } catch (err: any) {
        setErrorMsg("Error al obtener los detalles de la venta para el recibo.")
      } finally {
        setIsLoading(false)
      }
    }

    fetchOrderDetail()
  }, [orderId])

  // Trigger print dialog automatically once loaded
  useEffect(() => {
    if (pedido) {
      const timer = setTimeout(() => {
        window.print()
      }, 1000)
      return () => clearTimeout(timer)
    }
  }, [pedido])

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

  const getPaymentMethodText = (method: string): string => {
    switch (method) {
      case "efectivo":
        return "Efectivo"
      case "divisa":
        return "Divisa ($)"
      case "transferencia":
        return "Transferencia"
      case "pago_movil":
        return "Pago Móvil"
      default:
        return method
    }
  }

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary" />
        <p className="text-sm font-medium text-muted-foreground">Generando recibo...</p>
      </div>
    )
  }

  if (errorMsg || !pedido) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4 text-center p-6 bg-background text-foreground">
        <div className="h-12 w-12 rounded-2xl bg-rose-500/10 text-rose-600 flex items-center justify-center">
          <HugeiconsIcon icon={AlertCircleIcon} className="h-6 w-6" />
        </div>
        <div>
          <h2 className="text-lg font-bold">Error</h2>
          <p className="text-sm text-muted-foreground mt-1">{errorMsg || "Recibo no encontrado."}</p>
          <button onClick={() => window.close()} className="mt-6 px-4 py-2 bg-primary text-primary-foreground font-semibold rounded-xl text-xs">
            Cerrar
          </button>
        </div>
      </div>
    )
  }

  const debtValue = pedido.total - pedido.advancePayment

  return (
    <div className="min-h-screen bg-neutral-100 dark:bg-neutral-900 print:bg-white text-black p-4 sm:p-8 flex flex-col items-center gap-6">
      
      {/* Control ribbon */}
      <div className="flex items-center justify-between w-full max-w-md px-4 py-2.5 bg-neutral-900 text-neutral-100 rounded-2xl print:hidden shadow-md">
        <span className="text-[10px] font-bold uppercase tracking-wider">Recibo {pedido.idShort}</span>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => window.print()}
            className="flex items-center gap-1 px-3 py-1.5 bg-primary text-primary-foreground font-bold rounded-lg text-[10px] hover:bg-primary/95 transition-all"
          >
            <HugeiconsIcon icon={PrinterIcon} className="h-3 w-3" />
            Imprimir (PDF)
          </button>
          <button
            onClick={() => window.close()}
            className="flex items-center gap-1 px-2.5 py-1.5 bg-white/10 text-neutral-200 font-bold rounded-lg text-[10px] hover:bg-white/15 transition-all"
          >
            <HugeiconsIcon icon={Cancel01Icon} className="h-3 w-3" />
            Cerrar
          </button>
        </div>
      </div>

      {/* Ticket Wrapper */}
      <div className="w-full max-w-md p-6 bg-card print:bg-white border border-neutral-300 print:border-none shadow-xl print:shadow-none rounded-2xl font-mono text-[10px] leading-relaxed flex flex-col gap-4">
        
        {/* CSS styles to force portrait layout and clear browsers elements */}
        <style dangerouslySetInnerHTML={{ __html: `
          @media print {
            body {
              background-color: white !important;
              color: black !important;
              margin: 0 !important;
              padding: 0 !important;
            }
            @page {
              size: portrait;
              margin: 0.8cm;
            }
          }
        ` }} />

        {/* Company Header */}
        <div className="text-center border-b border-dashed border-neutral-400 pb-3 flex flex-col items-center gap-1">
          <img src="/images/logo.png" alt="Idealo Studio Logo" className="h-10 w-auto object-contain mb-1" />
          <p className="text-[9px] uppercase tracking-wider text-muted-foreground font-bold">Idealo Studio</p>
          <p className="text-[8px] text-muted-foreground">RIF: J-508130650</p>
          <p className="text-[8px] text-muted-foreground">Teléfono: 04128390419</p>
        </div>

        {/* Invoice Metadata */}
        <div className="flex flex-col gap-0.5 border-b border-dashed border-neutral-400 pb-2">
          <div className="flex justify-between">
            <span>NRO RECIBO:</span>
            <span className="font-bold">{pedido.idShort}</span>
          </div>
          <div className="flex justify-between">
            <span>FECHA VENTA:</span>
            <span>{formatDate(pedido.createdAt)}</span>
          </div>
          <div className="flex justify-between">
            <span>ESTADO:</span>
            <span className="font-bold uppercase">{pedido.status === "completado" ? "Pagado ✓" : "Pendiente (Deuda)"}</span>
          </div>
        </div>

        {/* Customer Data */}
        <div className="flex flex-col gap-0.5 border-b border-dashed border-neutral-400 pb-2">
          <h3 className="font-bold uppercase tracking-wider">CLIENTE:</h3>
          <div className="flex justify-between mt-1">
            <span>Nombre:</span>
            <span className="font-semibold">{pedido.clientName}</span>
          </div>
          {pedido.clientCedula && (
            <div className="flex justify-between">
              <span>Cédula:</span>
              <span>{pedido.clientCedula}</span>
            </div>
          )}
          {pedido.phone && (
            <div className="flex justify-between">
              <span>Teléfono:</span>
              <span>{pedido.phone}</span>
            </div>
          )}
        </div>

        {/* Items Table */}
        <div className="flex flex-col gap-1.5 border-b border-dashed border-neutral-400 pb-3">
          <div className="grid grid-cols-12 font-bold border-b border-neutral-200 pb-1 text-[8px] uppercase">
            <span className="col-span-6">Concepto</span>
            <span className="col-span-2 text-center">Cant</span>
            <span className="col-span-2 text-right">P.Unit</span>
            <span className="col-span-2 text-right">Total</span>
          </div>
          {pedido.items.map((item, idx) => (
            <div key={idx} className="grid grid-cols-12 text-[9px] gap-y-0.5">
              <span className="col-span-6 font-medium truncate">{item.articleName}</span>
              <span className="col-span-2 text-center">{item.quantity}</span>
              <span className="col-span-2 text-right">{formatUSD(item.unitPrice)}</span>
              <span className="col-span-2 text-right font-semibold">{formatUSD(item.subtotal)}</span>
            </div>
          ))}
        </div>

        {/* Payments Ledger */}
        <div className="flex flex-col gap-1 border-b border-dashed border-neutral-400 pb-3">
          <h3 className="font-bold uppercase tracking-wider mb-1">DETALLE DE ABONOS:</h3>
          {pedido.payments && pedido.payments.length > 0 ? (
            <div className="space-y-1.5">
              {pedido.payments.map((p) => (
                <div key={p.id} className="flex justify-between text-[9px] leading-relaxed">
                  <div className="flex flex-col">
                    <span className="font-medium text-foreground print:text-black">
                      {getPaymentMethodText(p.method)}
                    </span>
                    {p.reference && (
                      <span className="text-[7px] text-muted-foreground leading-none font-mono">
                        Ref: {p.reference}
                      </span>
                    )}
                  </div>
                  <div className="text-right">
                    <span className="font-semibold">{formatUSD(Number(p.amount))}</span>
                    <span className="block text-[7px] text-neutral-400">
                      {formatVES(Number(p.amount), pedido.exchangeRate)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="italic text-muted-foreground text-[8px] py-1 text-center">
              No se han registrado abonos.
            </div>
          )}
        </div>

        {/* Balances Summary */}
        <div className="flex flex-col gap-1 pb-2">
          <div className="flex justify-between">
            <span>TOTAL COMPRA:</span>
            <div className="text-right">
              <span className="font-bold">{formatUSD(pedido.total)}</span>
              <span className="block text-[7px] text-neutral-500">
                {formatVES(pedido.total, pedido.exchangeRate)}
              </span>
            </div>
          </div>
          <div className="flex justify-between">
            <span>MONTO PAGADO:</span>
            <div className="text-right">
              <span className="font-bold text-emerald-600 print:text-black">{formatUSD(pedido.advancePayment)}</span>
              <span className="block text-[7px] text-neutral-500">
                {formatVES(pedido.advancePayment, pedido.exchangeRate)}
              </span>
            </div>
          </div>
          <div className="flex justify-between border-t border-double border-neutral-400 pt-2 text-xs font-black">
            <span>SALDO RESTANTE:</span>
            <div className="text-right">
              <span className={debtValue > 0 ? "text-rose-600 print:text-black" : "text-emerald-600 print:text-black"}>
                {formatUSD(debtValue)}
              </span>
              <span className="block text-[8px] text-neutral-500 font-bold">
                {formatVES(debtValue, pedido.exchangeRate)}
              </span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="text-center pt-4 border-t border-dashed border-neutral-300 mt-2 text-[8px] flex flex-col gap-0.5">
          <p className="font-bold">¡GRACIAS POR SU PREFERENCIA!</p>
          <p className="text-muted-foreground">Visítenos pronto.</p>
        </div>
      </div>
    </div>
  )
}
