"use client"

import React, { useState, useEffect } from "react"
import { toast } from "sonner"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  ArrowLeft01Icon,
  TaskDaily02Icon,
  UserIcon,
  SmartPhoneIcon,
  CreditCardIcon,
  Coins01Icon,
  CheckmarkCircle02Icon,
  Cancel01Icon,
  Edit02Icon,
  AlertCircleIcon,
  Add01Icon,
  AttachmentIcon,
  UserCheck01Icon,
  Calendar01Icon,
  PackageIcon,
  PrinterIcon
} from "@hugeicons/core-free-icons"
import { compressImage, extractVideoThumbnail, fileToBase64 } from "@/lib/media-optimizer"

import { api } from "@/lib/api"
import { usePermissions } from "@/hooks/usePermissions"
import { PermissionGuard } from "@/components/permission-guard"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { mediaDB } from "@/lib/media-db"

const formatCurrency = (val: number) => {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(val)
}

interface PedidoMedia {
  id: string
  nombre: string
  tipo: string
  thumbnailUrl?: string
  url: string
}

interface PedidoItem {
  id: string
  sku: string
  articleName: string
  articleType: "PHYSICAL" | "RAW_MATERIAL" | "SERVICE"
  articleUnitOfMeasure?: string
  quantity: number
  unitPrice: number
  subtotal: number
  consumptions?: Array<{
    quantity: number
    batchItem?: {
      batch?: {
        code: string
      }
    }
  }>
}

interface Pedido {
  uuid: string
  id: string
  cliente: string
  cedula: string
  telefono: string
  customerId?: string
  fecha: string
  estado: "pendiente" | "completado" | "cancelado"
  items: PedidoItem[]
  total: number
  metodoPago: string
  notas: string
  montoAdelantado: number
  paymentStatus: "paid" | "debt"
  media?: PedidoMedia[]
  exchangeRate?: number
  totalVES?: number
  createdBy?: {
    firstName: string
    lastName: string
    username: string
  }
  payments?: Array<{
    id: string
    method: string
    amount: number
    reference?: string
    createdAt: string
  }>
}

const UNIT_SUFFIXES: Record<string, string> = {
  unidades: "und",
  gramos: "g",
  kilogramos: "kg",
  metros: "m",
  litros: "L",
  hojas: "hojas",
  paquetes: "paq",
}

const CONTAINER_UNITS: Record<string, string> = {
  paquetes: "paq",
}

function getContainerUnit(name: string, qty: number): string {
  const lowercaseName = name.toLowerCase()
  for (const [key, value] of Object.entries(CONTAINER_UNITS)) {
    if (lowercaseName.includes(key)) {
      return value
    }
  }
  return "und"
}

function getStatusText(status: string): string {
  switch (status) {
    case "pendiente":
      return "Pendiente de Entrega"
    case "completado":
      return "Completado"
    case "cancelado":
      return "Cancelado"
    default:
      return status
  }
}

function getStatusBadgeClass(status: string): string {
  switch (status) {
    case "pendiente":
      return "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20"
    case "completado":
      return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20"
    case "cancelado":
      return "bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20"
    default:
      return "bg-muted text-muted-foreground border-border"
  }
}

function getPaymentStatusBadgeClass(status: "paid" | "debt") {
  return status === "paid"
    ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20"
    : "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20"
}

function getPaymentMethodText(method: string): string {
  switch (method) {
    case "efectivo":
      return "Efectivo (Bs)"
    case "divisa":
      return "Divisa (USD)"
    case "transferencia":
      return "Transferencia Bancaria"
    case "pago_movil":
      return "Pago Móvil"
    case "tarjeta":
      return "Tarjeta de Crédito"
    default:
      return method
  }
}

export default function PedidoDetailPage() {
  const params = useParams()
  const router = useRouter()
  const orderId = params?.id as string
  const { can } = usePermissions()

  const [pedido, setPedido] = useState<Pedido | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState("")

  // Cancel order modal state
  const [isCancelConfirmOpen, setIsCancelConfirmOpen] = useState(false)

  // Register payment (abono) state
  const [isPaymentFormOpen, setIsPaymentFormOpen] = useState(false)
  const [paymentAmount, setPaymentAmount] = useState("")
  const [paymentMethod, setPaymentMethod] = useState("efectivo")
  const [paymentReference, setPaymentReference] = useState("")
  const [isRegisteringPayment, setIsRegisteringPayment] = useState(false)
  const [paymentFile, setPaymentFile] = useState<File | null>(null)
  const [isOptimizingPaymentFile, setIsOptimizingPaymentFile] = useState(false)

  // Lightbox state
  const [lightboxFile, setLightboxFile] = useState<PedidoMedia | null>(null)
  const [activeMedia, setActiveMedia] = useState<PedidoMedia[]>([])
  const [isLoadingMedia, setIsLoadingMedia] = useState(false)

  // Edit general info state
  const [isEditOrderOpen, setIsEditOrderOpen] = useState(false)
  const [isSavingEdit, setIsSavingEdit] = useState(false)
  const [editOrderError, setEditOrderError] = useState("")
  const [editOrderClientName, setEditOrderClientName] = useState("")
  const [editOrderClientCedula, setEditOrderClientCedula] = useState("")
  const [editOrderPhone, setEditOrderPhone] = useState("")
  const [editOrderNotes, setEditOrderNotes] = useState("")
  const [editOrderPayments, setEditOrderPayments] = useState<{ method: string; amount: string; reference: string }[]>([])

  const fetchOrderDetail = async () => {
    if (!orderId) return
    setIsLoading(true)
    try {
      const res = await api.get(`/orders/${orderId}`)
      const o = res.data

      const mappedOrder: Pedido = {
        uuid: o.id,
        id: o.idShort,
        cliente: o.clientName,
        telefono: o.phone || "",
        cedula: o.clientCedula || "",
        customerId: o.customerId || "",
        fecha: new Date(o.createdAt).toLocaleDateString("es-ES", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }),
        estado: o.status,
        items: (o.items || []).map((it: any) => ({
          id: it.id,
          sku: it.article?.sku || "",
          articleName: it.article?.name || it.articleName || "Artículo",
          articleType: it.article?.type || "PHYSICAL",
          articleUnitOfMeasure: it.article?.unitOfMeasure || "",
          quantity: Number(it.quantity),
          unitPrice: Number(it.unitPrice),
          subtotal: Number(it.subtotal),
          consumptions: it.consumptions || [],
        })),
        total: Number(o.total),
        metodoPago: o.paymentMethod,
        notas: o.notes || "",
        montoAdelantado: Number(o.advancePayment),
        paymentStatus: (o.paymentStatus as "paid" | "debt") ?? "debt",
        exchangeRate: o.exchangeRate ? Number(o.exchangeRate) : undefined,
        totalVES: o.totalVES ? Number(o.totalVES) : undefined,
        createdBy: o.createdBy ? {
          firstName: o.createdBy.firstName,
          lastName: o.createdBy.lastName,
          username: o.createdBy.username,
        } : undefined,
        payments: o.payments || [],
      }

      setPedido(mappedOrder)
    } catch (err: any) {
      console.log("Error cargando detalle del pedido:", err)
      setErrorMsg("No se pudo obtener la información del pedido. Verifique que exista.")
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchOrderDetail()
  }, [orderId])

  // Load IndexedDB media attachments when pedido is ready
  useEffect(() => {
    if (!pedido) {
      setActiveMedia([])
      return
    }

    const localMediaStored = localStorage.getItem(`pedido_media_${pedido.id}`)
    const mediaList = localMediaStored ? JSON.parse(localMediaStored) : []

    if (mediaList.length > 0) {
      setIsLoadingMedia(true)
      const loadAllFiles = async () => {
        try {
          const loaded = await Promise.all(
            mediaList.map(async (m: any) => {
              const fullItem = await mediaDB.getMedia(m.id)
              return {
                id: m.id,
                nombre: m.nombre,
                tipo: m.tipo,
                thumbnailUrl: fullItem?.thumbnailUrl || "",
                url: fullItem?.url || "",
              }
            })
          )
          setActiveMedia(loaded)
        } catch (err) {
          console.log("Error cargando muestras desde IndexedDB:", err)
        } finally {
          setIsLoadingMedia(false)
        }
      }
      loadAllFiles()
    } else {
      setActiveMedia([])
    }
  }, [pedido])

  const handleRegisterPayment = async () => {
    if (!pedido) return
    const amount = parseFloat(paymentAmount)
    if (isNaN(amount) || amount <= 0) return
    setIsRegisteringPayment(true)
    try {
      if (paymentFile) {
        setIsOptimizingPaymentFile(true)
        const mediaId = `media-${Math.floor(100000 + Math.random() * 900000)}`
        let processed: any

        if (paymentFile.type.startsWith("image/")) {
          const compressedUrl = await compressImage(paymentFile)
          processed = {
            id: mediaId,
            nombre: paymentFile.name,
            tipo: paymentFile.type,
            thumbnailUrl: compressedUrl,
            url: compressedUrl
          }
        } else if (paymentFile.type.startsWith("video/")) {
          const videoThumb = await extractVideoThumbnail(paymentFile)
          const fullBase64 = await fileToBase64(paymentFile)
          processed = {
            id: mediaId,
            nombre: paymentFile.name,
            tipo: paymentFile.type,
            thumbnailUrl: videoThumb,
            url: fullBase64
          }
        } else {
          const rawBase64 = await fileToBase64(paymentFile)
          processed = {
            id: mediaId,
            nombre: paymentFile.name,
            tipo: paymentFile.type,
            url: rawBase64
          }
        }

        // Save to IndexedDB
        await mediaDB.saveMedia({
          id: processed.id,
          nombre: processed.nombre,
          tipo: processed.tipo,
          url: processed.url || "",
          thumbnailUrl: processed.thumbnailUrl
        })

        // Append lightweight metadata to localStorage for this order (no base64)
        const localMediaStored = localStorage.getItem(`pedido_media_${pedido.id}`)
        const mediaList = localMediaStored ? JSON.parse(localMediaStored) : []
        mediaList.push({
          id: processed.id,
          nombre: processed.nombre,
          tipo: processed.tipo,
        })
        localStorage.setItem(`pedido_media_${pedido.id}`, JSON.stringify(mediaList))
      }

      const isReferenced = paymentMethod === "pago_movil" || paymentMethod === "transferencia" || paymentMethod === "otros"
      await api.patch(`/orders/${pedido.uuid}/pay`, {
        amount,
        method: paymentMethod,
        reference: isReferenced ? (paymentReference.trim() || null) : null
      })
      setPaymentAmount("")
      setPaymentMethod("efectivo")
      setPaymentReference("")
      setPaymentFile(null)
      setIsPaymentFormOpen(false)
      
      // Auto-open PDF receipt in new tab
      window.open(`/dashboard/pedidos/${pedido.uuid}/recibo`, "_blank")
      
      toast.success("Pago registrado exitosamente")
      await fetchOrderDetail()
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Error al registrar el pago.")
    } finally {
      setIsRegisteringPayment(false)
      setIsOptimizingPaymentFile(false)
    }
  }

  const handleCompletePedido = async () => {
    if (!pedido) return
    try {
      await api.patch(`/orders/${pedido.uuid}/complete`)
      toast.success("Venta completada exitosamente")
      await fetchOrderDetail()
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Error al completar la venta.")
    }
  }

  const handleConfirmCancelPedido = async () => {
    if (!pedido) return
    try {
      await api.patch(`/orders/${pedido.uuid}/cancel`)
      setIsCancelConfirmOpen(false)
      toast.success("Pedido cancelado exitosamente")
      await fetchOrderDetail()
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Error al cancelar el pedido.")
    }
  }

  const handleOpenEditOrder = () => {
    if (!pedido) return
    setEditOrderError("")

    setEditOrderClientName(pedido.cliente)
    setEditOrderClientCedula(pedido.cedula)
    setEditOrderPhone(pedido.telefono)
    setEditOrderNotes(pedido.notas)

    const mappedPayments = (pedido.payments || []).map((p: any) => ({
      method: p.method,
      amount: String(p.amount),
      reference: p.reference || "",
    }))

    if (mappedPayments.length === 0 && pedido.metodoPago) {
      mappedPayments.push({
        method: pedido.metodoPago,
        amount: String(pedido.montoAdelantado || 0),
        reference: "",
      })
    }

    setEditOrderPayments(mappedPayments)
    setIsEditOrderOpen(true)
  }

  const handleUpdateEditPaymentRow = (index: number, field: string, value: string) => {
    const updated = [...editOrderPayments]
    updated[index] = { ...updated[index], [field]: value }
    setEditOrderPayments(updated)
  }

  const handleAddEditPaymentRow = () => {
    setEditOrderPayments([...editOrderPayments, { method: "efectivo", amount: "", reference: "" }])
  }

  const handleRemoveEditPaymentRow = (index: number) => {
    if (editOrderPayments.length === 1) return
    setEditOrderPayments(editOrderPayments.filter((_, i) => i !== index))
  }

  const handleSaveEditOrder = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!pedido) return
    setIsSavingEdit(true)
    setEditOrderError("")
    try {
      const paymentsPayload = editOrderPayments.map((p) => {
        const amt = parseFloat(p.amount) || 0
        return {
          method: p.method,
          amount: amt,
          reference: p.reference?.trim() || null,
        }
      })

      const totalPaymentsAmount = paymentsPayload.reduce((sum, p) => sum + p.amount, 0)
      if (totalPaymentsAmount > pedido.total) {
        throw new Error(
          `El monto total abonado ($${totalPaymentsAmount.toFixed(2)}) supera el total del pedido ($${Number(pedido.total).toFixed(2)}).`
        )
      }

      const payload = {
        clientName: editOrderClientName.trim(),
        clientCedula: editOrderClientCedula.trim() || null,
        phone: editOrderPhone.trim() || null,
        notes: editOrderNotes.trim() || null,
        payments: paymentsPayload,
      }

      await api.patch(`/orders/${pedido.uuid}`, payload)
      setIsEditOrderOpen(false)
      await fetchOrderDetail()
    } catch (err: any) {
      console.log("Error saving order edit:", err)
      setEditOrderError(
        err.response?.data?.message || err.message || "Error al intentar actualizar el pedido en el servidor."
      )
    } finally {
      setIsSavingEdit(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center py-24 text-muted-foreground gap-3">
        <div className="h-8 w-8 rounded-full border-4 border-primary border-t-transparent animate-spin" />
        <span className="font-semibold text-sm">Cargando detalles de pedido...</span>
      </div>
    )
  }

  if (errorMsg || !pedido) {
    return (
      <div className="flex-1 space-y-6 pb-12 animate-in fade-in duration-300">
        <Link
          href="/dashboard/pedidos"
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground font-bold transition-colors mb-2"
        >
          <HugeiconsIcon icon={ArrowLeft01Icon} className="h-4 w-4" />
          Volver a Pedidos
        </Link>
        <div className="p-4 bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-400 rounded-xl text-sm flex items-start gap-2.5 max-w-2xl">
          <HugeiconsIcon icon={AlertCircleIcon} className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{errorMsg || "No se cargó la información del pedido."}</span>
        </div>
      </div>
    )
  }

  return (
    <PermissionGuard permission="orders:read">
      <div className="flex-1 space-y-6 pb-12 animate-in fade-in duration-300">

        {/* Header back & action titles */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <Link
              href="/dashboard/pedidos"
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground font-bold transition-colors mb-2"
            >
              <HugeiconsIcon icon={ArrowLeft01Icon} className="h-4 w-4" />
              Volver a Pedidos
            </Link>
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground flex flex-wrap items-center gap-3">
              <HugeiconsIcon icon={TaskDaily02Icon} className="h-8 w-8 text-primary" />
              Pedido: <span className="font-mono">{pedido.id}</span>
              <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold border ${getStatusBadgeClass(pedido.estado)}`}>
                {getStatusText(pedido.estado)}
              </span>
              {pedido.estado !== "cancelado" && (
                <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold border ${getPaymentStatusBadgeClass(pedido.paymentStatus)}`}>
                  {pedido.paymentStatus === "paid" ? "Pagado" : "Con Deuda"}
                </span>
              )}
            </h1>
            <p className="text-muted-foreground mt-1 text-sm flex flex-wrap items-center gap-4">
              <span className="flex items-center gap-1">
                <HugeiconsIcon icon={Calendar01Icon} className="h-4 w-4" />
                Registrado: {pedido.fecha}
              </span>
              {pedido.createdBy && (
                <span className="flex items-center gap-1 border-l border-border pl-4">
                  <HugeiconsIcon icon={UserCheck01Icon} className="h-4 w-4" />
                  Colaborador: {pedido.createdBy.firstName} {pedido.createdBy.lastName} ({pedido.createdBy.username})
                </span>
              )}
            </p>
          </div>

          {can("orders:write") && pedido.estado !== "cancelado" && (
            <Button
              onClick={handleOpenEditOrder}
              className="gap-2 rounded-xl h-10 px-4 font-bold border border-primary/20 bg-primary/5 hover:bg-primary/10 text-primary"
              variant="outline"
            >
              <HugeiconsIcon icon={Edit02Icon} className="h-4.5 w-4.5" />
              Editar Pedido
            </Button>
          )}
        </div>

        {/* Financial metrics boxes */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="border-border bg-card shadow-sm rounded-2xl">
            <CardContent className="p-5 flex flex-col justify-between h-full">
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                Total del Pedido
              </span>
              <div className="mt-2 space-y-0.5">
                <div className="text-3xl font-black text-foreground">{formatCurrency(pedido.total)}</div>
                {pedido.exchangeRate && pedido.totalVES && (
                  <div className="text-xs text-muted-foreground/90 font-semibold">
                    Equivale a: <span className="text-foreground">Bs. {new Intl.NumberFormat("es-VE", { minimumFractionDigits: 2 }).format(pedido.totalVES)}</span>
                  </div>
                )}
              </div>
              {pedido.exchangeRate && (
                <div className="text-[10px] text-muted-foreground border-t border-border/40 mt-3 pt-2 font-medium">
                  Tasa Euro BCV histórica: <span className="font-bold">{pedido.exchangeRate.toFixed(2)} Bs</span>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-border bg-card shadow-sm rounded-2xl">
            <CardContent className="p-5 flex flex-col justify-between h-full">
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                Total Abonado / Pagado
              </span>
              <div className="mt-2 space-y-0.5">
                <div className="text-3xl font-black text-emerald-600 dark:text-emerald-400">{formatCurrency(pedido.montoAdelantado)}</div>
                {pedido.exchangeRate && (
                  <div className="text-xs text-muted-foreground/90 font-semibold">
                    Equivale a: <span className="text-foreground">Bs. {new Intl.NumberFormat("es-VE", { minimumFractionDigits: 2 }).format(pedido.montoAdelantado * pedido.exchangeRate)}</span>
                  </div>
                )}
              </div>
              <div className="text-[10px] text-muted-foreground border-t border-border/40 mt-3 pt-2 font-medium">
                Método registrado inicial: <span className="font-bold uppercase">{getPaymentMethodText(pedido.metodoPago)}</span>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border bg-card shadow-sm rounded-2xl">
            <CardContent className="p-5 flex flex-col justify-between h-full">
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                Saldo Pendiente
              </span>
              <div className="mt-2 space-y-0.5">
                <div className={`text-3xl font-black ${pedido.total - pedido.montoAdelantado > 0 ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400"}`}>
                  {formatCurrency(Math.max(0, pedido.total - pedido.montoAdelantado))}
                </div>
                {pedido.exchangeRate && (
                  <div className="text-xs text-muted-foreground/90 font-semibold">
                    Equivale a: <span className="text-foreground">Bs. {new Intl.NumberFormat("es-VE", { minimumFractionDigits: 2 }).format(Math.max(0, pedido.total - pedido.montoAdelantado) * pedido.exchangeRate)}</span>
                  </div>
                )}
              </div>
              <div className="text-[10px] text-muted-foreground border-t border-border/40 mt-3 pt-2 font-medium">
                Estado del saldo: <span className={`font-bold ${pedido.paymentStatus === "paid" ? "text-emerald-600" : "text-amber-600"}`}>{pedido.paymentStatus === "paid" ? "PAGADO" : "PENDIENTE"}</span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Dynamic 2-column detailed section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">

          {/* Column 1 & 2: Items and Customer info (col-span-2) */}
          <div className="lg:col-span-2 space-y-6">

            {/* Customer Details Box */}
            <Card className="border-border bg-card shadow-sm rounded-2xl">
              <CardHeader className="pb-3 border-b border-border/40">
                <CardTitle className="text-sm font-bold uppercase text-muted-foreground tracking-wider flex items-center gap-2">
                  <HugeiconsIcon icon={UserIcon} className="h-4.5 w-4.5 text-primary" />
                  Información del Cliente
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <span className="text-[10px] font-bold text-muted-foreground uppercase block">Nombre del Cliente</span>
                  <span className="text-sm font-bold text-foreground block mt-0.5">{pedido.cliente}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-muted-foreground uppercase block">Cédula de Identidad</span>
                  <span className="text-sm font-semibold text-foreground block font-mono mt-0.5">
                    {pedido.cedula ? `CI: ${pedido.cedula}` : "—"}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-muted-foreground uppercase block">Teléfono de Contacto</span>
                  <span className="text-sm font-semibold text-foreground block font-mono mt-0.5 flex items-center gap-1.5">
                    {pedido.telefono ? (
                      <>
                        <span>{pedido.telefono}</span>
                        <a
                          href={`https://wa.me/${pedido.telefono.replace(/[^0-9]/g, "")}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[10px] bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 px-1.5 py-0.5 rounded-full font-bold transition-colors"
                        >
                          WhatsApp
                        </a>
                      </>
                    ) : (
                      "—"
                    )}
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Invoiced items table */}
            <Card className="border-border bg-card shadow-sm rounded-2xl overflow-hidden">
              <CardHeader className="pb-3 border-b border-border/40">
                <CardTitle className="text-sm font-bold uppercase text-muted-foreground tracking-wider flex items-center gap-2">
                  <HugeiconsIcon icon={PackageIcon} className="h-4.5 w-4.5 text-primary" />
                  Artículos Facturados
                </CardTitle>
              </CardHeader>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-muted/30 border-b border-border/40 text-[10px] font-bold text-muted-foreground uppercase">
                      <th className="p-4">Renglón / Artículo</th>
                      <th className="p-4 text-center">Cantidad</th>
                      <th className="p-4 text-right">Precio Unitario</th>
                      <th className="p-4 text-right">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/40">
                    {pedido.items.map((item, idx) => {
                      let itemQtyString: string
                      if (item.articleType === "RAW_MATERIAL") {
                        const rawUoM = item.articleUnitOfMeasure
                        const unitLabel = rawUoM ? (UNIT_SUFFIXES[rawUoM] || rawUoM) : "und"
                        const qtyDisplay = Number.isInteger(item.quantity)
                          ? item.quantity.toString()
                          : item.quantity.toFixed(3).replace(/\.?0+$/, "")
                        itemQtyString = `${qtyDisplay} ${unitLabel}`
                      } else {
                        itemQtyString = `${item.quantity} ${getContainerUnit(item.articleName, item.quantity)}`
                      }

                      // Check FIFO batch consumption details
                      const hasConsumptions = item.consumptions && item.consumptions.length > 0

                      return (
                        <tr key={idx} className="hover:bg-muted/10">
                          <td className="p-4">
                            <div className="font-bold text-foreground text-sm">{item.articleName}</div>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1">
                              <span className="text-[10px] text-muted-foreground font-mono uppercase bg-muted/60 px-1.5 py-0.5 rounded border border-border/20">
                                {item.sku}
                              </span>
                              {item.articleType === "RAW_MATERIAL" && (
                                <span className="text-[9px] bg-violet-500/10 text-violet-600 dark:text-violet-400 font-bold px-1.5 py-0.5 rounded-full uppercase">
                                  Insumo
                                </span>
                              )}
                            </div>

                            {/* Consumed Batches Details */}
                            {hasConsumptions && (
                              <div className="mt-2.5 space-y-1 bg-muted/20 border border-border/30 rounded-lg p-2 max-w-sm">
                                <span className="text-[9px] text-muted-foreground font-bold uppercase block tracking-wider">
                                  Lotes Afectados (FIFO):
                                </span>
                                {item.consumptions!.map((c: any, cIdx: number) => (
                                  <div key={cIdx} className="text-[10px] text-foreground/80 font-mono flex justify-between">
                                    <span>Lote: {c.batchItem?.batch?.code || "S/L"}</span>
                                    <span className="font-semibold text-muted-foreground">Consumo: {c.quantity} und</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="p-4 text-center font-bold text-foreground text-sm">
                            {itemQtyString}
                          </td>
                          <td className="p-4 text-right font-semibold text-muted-foreground">
                            {formatCurrency(item.unitPrice)}
                          </td>
                          <td className="p-4 text-right font-bold text-foreground text-sm">
                            {formatCurrency(item.subtotal)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </Card>

            {/* Additional Notes */}
            {pedido.notas && (
              <Card className="border-border bg-card shadow-sm rounded-2xl">
                <CardHeader className="pb-3 border-b border-border/40">
                  <CardTitle className="text-sm font-bold uppercase text-muted-foreground tracking-wider">
                    Observaciones adicionales
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-4 text-xs text-muted-foreground leading-relaxed italic">
                  "{pedido.notas}"
                </CardContent>
              </Card>
            )}

            {/* Media Upload and Lightbox preview */}
            {activeMedia && activeMedia.length > 0 && (
              <Card className="border-border bg-card shadow-sm rounded-2xl">
                <CardHeader className="pb-3 border-b border-border/40">
                  <CardTitle className="text-sm font-bold uppercase text-muted-foreground tracking-wider flex items-center gap-2">
                    <HugeiconsIcon icon={AttachmentIcon} className="h-4.5 w-4.5 text-primary" />
                    Archivos de Evidencia ({activeMedia.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-4">
                  {isLoadingMedia ? (
                    <div className="flex items-center gap-2 p-4 justify-center text-xs font-semibold text-muted-foreground animate-pulse">
                      <div className="h-3.5 w-3.5 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                      <span>Cargando archivos adjuntos...</span>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {activeMedia.map((file, idx) => (
                        <div
                          key={idx}
                          className="relative rounded-xl overflow-hidden border border-border aspect-square bg-muted flex items-center justify-center cursor-pointer hover:opacity-85 transition-opacity"
                          onClick={() => setLightboxFile(file)}
                        >
                          {file.tipo.startsWith("image/") ? (
                            <img src={file.thumbnailUrl || file.url} alt={file.nombre} className="object-cover w-full h-full" />
                          ) : (
                            <div className="relative w-full h-full">
                              {file.thumbnailUrl ? (
                                <img src={file.thumbnailUrl} alt={file.nombre} className="object-cover w-full h-full" />
                              ) : (
                                <video src={file.url} className="object-cover w-full h-full" controls={false} muted />
                              )}
                              <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                                <span className="text-[9px] text-white font-bold bg-black/70 px-2 py-0.5 rounded-md">VIDEO</span>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>

          {/* Column 3: Payments history and quick actions */}
          <div className="space-y-6">

            {/* Timeline of registered payments */}
            <Card className="border-border bg-card shadow-sm rounded-2xl">
              <CardHeader className="pb-3 border-b border-border/40">
                <CardTitle className="text-sm font-bold uppercase text-muted-foreground tracking-wider flex items-center gap-2">
                  <HugeiconsIcon icon={CreditCardIcon} className="h-4.5 w-4.5 text-primary" />
                  Historial de Abonos
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-4 space-y-4">
                {pedido.payments && pedido.payments.length > 0 ? (
                  <div className="relative border-l-2 border-border/60 pl-4 ml-2.5 space-y-5">
                    {pedido.payments.map((pay) => (
                      <div key={pay.id} className="relative">
                        {/* Dot indicator */}
                        <div className="absolute -left-[23px] top-1 h-3.5 w-3.5 rounded-full border-2 border-primary bg-background" />

                        <div className="text-xs text-muted-foreground font-semibold flex items-center justify-between">
                          <span>{new Date(pay.createdAt).toLocaleDateString("es-ES", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                        </div>
                        <div className="font-extrabold text-sm text-foreground mt-0.5">
                          {formatCurrency(Number(pay.amount))}
                        </div>
                        <div className="text-[10px] text-muted-foreground font-bold mt-0.5 uppercase flex flex-wrap gap-x-2">
                          <span>Método: {getPaymentMethodText(pay.method)}</span>
                          {pay.reference && (
                            <span className="font-mono">Ref: {pay.reference}</span>
                          )}
                        </div>
                        {pedido.exchangeRate && (
                          <div className="text-[10px] text-emerald-600 font-semibold mt-0.5">
                            Equivalente: Bs. {new Intl.NumberFormat("es-VE", { minimumFractionDigits: 2 }).format(Number(pay.amount) * pedido.exchangeRate)}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-6 text-center text-xs text-muted-foreground italic">
                    No se han registrado abonos adicionales.
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Quick Actions Panel */}
            {pedido.estado !== "cancelado" && (
              <Card className="border-border bg-card shadow-sm rounded-2xl">
                <CardHeader className="pb-3 border-b border-border/40">
                  <CardTitle className="text-sm font-bold uppercase text-muted-foreground tracking-wider flex items-center gap-2">
                    <HugeiconsIcon icon={Coins01Icon} className="h-4.5 w-4.5 text-primary" />
                    Acciones de Gestión
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-4 space-y-3">

                  {/* Register Payment (Abono) trigger */}
                  {pedido.paymentStatus === "debt" && (
                    <div className="space-y-2.5">
                      {isPaymentFormOpen ? (
                        <div className="bg-muted/30 border border-border/40 rounded-xl p-3 space-y-2.5">
                          <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                            Monto del Abono ($)
                          </label>
                          <Input
                            type="number"
                            placeholder="Monto del abono..."
                            className="h-9 rounded-xl text-sm"
                            value={paymentAmount}
                            min="0.01"
                            step="0.01"
                            onChange={(e) => setPaymentAmount(e.target.value)}
                          />

                          <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mt-2">
                            Método de Pago
                          </label>
                          <select
                            value={paymentMethod}
                            onChange={(e) => setPaymentMethod(e.target.value)}
                            className="w-full h-9 rounded-xl border border-input bg-background px-3 py-1 text-sm shadow-xs transition-colors focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
                          >
                            <option value="efectivo">Efectivo (Bs)</option>
                            <option value="divisa">Divisa (USD)</option>
                            <option value="pago_movil">Pago Móvil</option>
                            <option value="transferencia">Transferencia</option>
                            <option value="otros">Otros</option>
                          </select>

                          {(paymentMethod === "pago_movil" || paymentMethod === "transferencia" || paymentMethod === "otros") && (
                            <div className="space-y-1 mt-2">
                              <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                                Referencia / Teléfono de Origen
                              </label>
                              <Input
                                type="text"
                                placeholder="Referencia del pago..."
                                className="h-9 rounded-xl text-sm"
                                value={paymentReference}
                                onChange={(e) => setPaymentReference(e.target.value)}
                              />
                            </div>
                          )}

                          {/* File Uploader for Payment Receipt */}
                          <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mt-2">
                            Comprobante de Pago (Opcional)
                          </label>
                          <div className="flex flex-col gap-1">
                            <input
                              type="file"
                              accept="image/*,video/*,application/pdf"
                              onChange={(e) => setPaymentFile(e.target.files?.[0] || null)}
                              className="text-xs text-muted-foreground file:mr-2 file:py-1 file:px-2 file:rounded-lg file:border-0 file:text-[10px] file:font-semibold file:bg-primary/10 file:text-primary hover:file:bg-primary/15 cursor-pointer"
                            />
                            {paymentFile && (
                              <span className="text-[9px] text-muted-foreground truncate max-w-[200px]">
                                Seleccionado: {paymentFile.name}
                              </span>
                            )}
                            {isOptimizingPaymentFile && (
                              <span className="text-[9px] text-amber-600 animate-pulse font-semibold">
                                Optimizando archivo comprobante...
                              </span>
                            )}
                          </div>

                          <div className="flex gap-2 mt-3">
                            <Button
                              type="button"
                              onClick={handleRegisterPayment}
                              disabled={isRegisteringPayment || !paymentAmount || parseFloat(paymentAmount) <= 0}
                              className="h-9 rounded-xl font-bold text-xs flex-1"
                            >
                              {isRegisteringPayment ? "..." : "Confirmar"}
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              onClick={() => { setIsPaymentFormOpen(false); setPaymentAmount(""); setPaymentMethod("efectivo"); setPaymentReference("") }}
                              className="h-9 rounded-xl text-xs px-3"
                            >
                              Cancelar
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setIsPaymentFormOpen(true)}
                          className="w-full rounded-xl h-10 font-bold text-xs gap-1.5 border-amber-500/30 text-amber-700 dark:text-amber-400 hover:bg-amber-500/10"
                        >
                          <HugeiconsIcon icon={Coins01Icon} className="h-4 w-4" />
                          Registrar Abono
                        </Button>
                      )}
                    </div>
                  )}

                  {/* Complete Order trigger */}
                  {pedido.estado === "pendiente" && (
                    <div className="space-y-1">
                      <Button
                        type="button"
                        onClick={handleCompletePedido}
                        disabled={pedido.montoAdelantado < pedido.total}
                        className="w-full rounded-xl h-10 font-bold text-xs gap-1.5"
                      >
                        <HugeiconsIcon icon={CheckmarkCircle02Icon} className="h-4 w-4" />
                        Completar y Entregar Venta
                      </Button>
                      {pedido.montoAdelantado < pedido.total && (
                        <p className="text-[9px] text-rose-600 font-semibold text-center mt-1">
                          🔒 Se requiere liquidar la deuda restante de {formatCurrency(pedido.total - pedido.montoAdelantado)} para completar la venta.
                        </p>
                      )}
                    </div>
                  )}

                  {/* Print Invoice/Receipt Button */}
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => window.open(`/dashboard/pedidos/${pedido.uuid}/recibo`, "_blank")}
                    className="w-full rounded-xl h-10 font-bold text-xs gap-1.5 border-primary/30 text-primary hover:bg-primary/5"
                  >
                    <HugeiconsIcon icon={PrinterIcon} className="h-4 w-4" />
                    Imprimir Recibo (PDF)
                  </Button>

                  {/* Cancel Order trigger */}
                  {can("orders:write") && (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setIsCancelConfirmOpen(true)}
                      className="w-full rounded-xl h-10 font-bold text-xs gap-1.5 text-rose-600 hover:bg-rose-500/10"
                    >
                      <HugeiconsIcon icon={Cancel01Icon} className="h-4 w-4" />
                      Cancelar Pedido (Reversar Stock)
                    </Button>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>

        {/* Modal: Cancel Order Confirmation */}
        {isCancelConfirmOpen && (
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
                  Esta acción cancelará permanentemente la orden comercial y <strong>devolverá automáticamente al inventario activo</strong> todos los artículos físicos e insumos deducidos de sus respectivos lotes.
                </p>
                <div className="flex gap-2 justify-end border-t border-border/40 pt-3">
                  <Button
                    variant="ghost"
                    onClick={() => setIsCancelConfirmOpen(false)}
                    className="rounded-xl h-9 text-xs font-semibold"
                  >
                    Mantener Activo
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={handleConfirmCancelPedido}
                    className="rounded-xl h-9 text-xs font-bold px-4"
                  >
                    Sí, Cancelar Pedido
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Modal: Edit Order Details (Admin only) */}
        {isEditOrderOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background/80 backdrop-blur-sm p-4 overflow-y-auto animate-in fade-in duration-200">
            <Card className="w-full max-w-2xl border-border bg-popover text-popover-foreground shadow-lg animate-in zoom-in-95 duration-200 my-8">
              <CardHeader className="pb-3 border-b border-border/60">
                <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                  <HugeiconsIcon icon={Edit02Icon} className="h-5 w-5 text-primary" />
                  Editar Pedido: {pedido.id}
                </CardTitle>
              </CardHeader>
              <form onSubmit={handleSaveEditOrder}>
                <CardContent className="pt-4 space-y-4 max-h-[70vh] overflow-y-auto">
                  {editOrderError && (
                    <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-400 rounded-xl text-xs flex items-start gap-2">
                      <HugeiconsIcon icon={AlertCircleIcon} className="h-4.5 w-4.5 shrink-0 mt-0.5" />
                      <span>{editOrderError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Client Name */}
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                        Nombre del Cliente *
                      </label>
                      <Input
                        type="text"
                        required
                        className="h-10 rounded-xl text-xs"
                        value={editOrderClientName}
                        onChange={(e) => setEditOrderClientName(e.target.value)}
                      />
                    </div>

                    {/* Client Cedula */}
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                        Cédula de Identidad (Opcional)
                      </label>
                      <Input
                        type="text"
                        className="h-10 rounded-xl text-xs font-mono"
                        value={editOrderClientCedula}
                        onChange={(e) => setEditOrderClientCedula(e.target.value)}
                      />
                    </div>

                    {/* Phone */}
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                        Teléfono del Cliente (Opcional)
                      </label>
                      <Input
                        type="text"
                        className="h-10 rounded-xl text-xs font-mono"
                        value={editOrderPhone}
                        onChange={(e) => setEditOrderPhone(e.target.value)}
                      />
                    </div>

                    {/* Notes */}
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                        Notas de Entrega o Pago (Opcional)
                      </label>
                      <Input
                        type="text"
                        className="h-10 rounded-xl text-xs"
                        value={editOrderNotes}
                        onChange={(e) => setEditOrderNotes(e.target.value)}
                      />
                    </div>
                  </div>

                  {/* Multi-Payments Section */}
                  <div className="space-y-3 pt-3 border-t border-border/40">
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                        Métodos de Pago y Abonos Registrados
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleAddEditPaymentRow}
                        className="rounded-lg h-7 font-bold text-[10px] gap-1 px-2.5 border-primary/20 text-primary hover:bg-primary/5"
                      >
                        <HugeiconsIcon icon={Add01Icon} className="h-3 w-3" />
                        Agregar Pago
                      </Button>
                    </div>

                    <div className="space-y-2.5 max-h-48 overflow-y-auto pr-1">
                      {editOrderPayments.map((payment, idx) => {
                        const showReference = payment.method === "pago_movil" || payment.method === "transferencia" || payment.method === "otros"
                        return (
                          <div key={idx} className="flex flex-col sm:flex-row gap-2 items-center bg-muted/30 p-2.5 rounded-lg border border-border/50 animate-in fade-in duration-200">

                            {/* Method Select */}
                            <div className="w-full sm:w-36 space-y-1">
                              <label className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider block">
                                Método
                              </label>
                              <select
                                className="appearance-none w-full h-9 rounded-xl border border-border bg-background px-3 text-xs focus:outline-none text-foreground font-semibold cursor-pointer"
                                value={payment.method}
                                onChange={(e) => handleUpdateEditPaymentRow(idx, "method", e.target.value)}
                              >
                                <option value="efectivo">Efectivo (Bs)</option>
                                <option value="divisa">Divisa (USD)</option>
                                <option value="pago_movil">Pago Móvil</option>
                                <option value="transferencia">Transferencia</option>
                                <option value="otros">Otros</option>
                              </select>
                            </div>

                            {/* Amount Input */}
                            <div className="flex-1 min-w-0 space-y-1">
                              <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                                Monto ($)
                              </label>
                              <Input
                                type="number"
                                step="0.01"
                                min="0"
                                required
                                placeholder="0.00"
                                className="h-9 rounded-xl border-border bg-background text-xs font-semibold"
                                value={payment.amount}
                                onChange={(e) => handleUpdateEditPaymentRow(idx, "amount", e.target.value)}
                              />
                            </div>

                            {/* Reference Input */}
                            {showReference && (
                              <div className="flex-1 min-w-0 space-y-1 animate-in slide-in-from-right-3 duration-200">
                                <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                                  Referencia / Banco
                                </label>
                                <Input
                                  type="text"
                                  placeholder="Ref..."
                                  className="h-9 rounded-xl border-border bg-background text-[11px] text-foreground px-3"
                                  value={payment.reference}
                                  onChange={(e) => handleUpdateEditPaymentRow(idx, "reference", e.target.value)}
                                />
                              </div>
                            )}

                            {/* Delete Payment Row */}
                            {editOrderPayments.length > 1 && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => handleRemoveEditPaymentRow(idx)}
                                className="h-9 w-9 p-0 rounded-xl hover:bg-rose-500/10 text-muted-foreground hover:text-rose-600 shrink-0 self-stretch sm:self-auto"
                              >
                                <HugeiconsIcon icon={Cancel01Icon} className="h-4.5 w-4.5" />
                              </Button>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>

                  {/* Payment totals live check */}
                  <div className="flex justify-between items-center text-xs font-bold pt-2 border-t border-border/40">
                    <span className="text-muted-foreground">Suma de Abonos / Pagos:</span>
                    <span
                      className={
                        editOrderPayments.reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0) >
                          pedido.total
                          ? "text-rose-600 font-extrabold"
                          : "text-foreground"
                      }
                    >
                      {formatCurrency(editOrderPayments.reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0))} / {formatCurrency(pedido.total)}
                    </span>
                  </div>
                </CardContent>
                <div className="flex gap-2 justify-end pt-3 pb-4 px-6 border-t border-border/60">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setIsEditOrderOpen(false)}
                    className="h-9 rounded-xl text-xs font-bold"
                  >
                    Descartar
                  </Button>
                  <Button
                    type="submit"
                    disabled={
                      isSavingEdit ||
                      editOrderPayments.reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0) >
                      pedido.total
                    }
                    className="h-9 rounded-xl text-xs font-bold px-5"
                  >
                    {isSavingEdit ? "Guardando..." : "Guardar Cambios"}
                  </Button>
                </div>
              </form>
            </Card>
          </div>
        )}

        {/* Lightbox Modal */}
        {lightboxFile && (
          <div
            className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/90 backdrop-blur-xs p-4 animate-in fade-in duration-200"
            onClick={() => setLightboxFile(null)}
          >
            <div className="relative max-w-4xl max-h-[85vh] w-full flex items-center justify-center" onClick={(e) => e.stopPropagation()}>
              <Button
                variant="outline"
                size="sm"
                className="absolute -top-12 right-0 rounded-xl bg-background border-border text-foreground hover:bg-muted font-bold text-xs"
                onClick={() => setLightboxFile(null)}
              >
                Cerrar Vista
              </Button>
              {lightboxFile.tipo.startsWith("image/") ? (
                <img src={lightboxFile.url} alt={lightboxFile.nombre} className="max-w-full max-h-[80vh] object-contain rounded-xl shadow-2xl" />
              ) : (
                <video src={lightboxFile.url} className="max-w-full max-h-[80vh] object-contain rounded-xl shadow-2xl" controls autoPlay />
              )}
            </div>
            <div className="text-white text-xs mt-4 font-mono truncate bg-black/50 px-3 py-1.5 rounded-full max-w-xs text-center">
              {lightboxFile.nombre}
            </div>
          </div>
        )}
      </div>
    </PermissionGuard>
  )
}
