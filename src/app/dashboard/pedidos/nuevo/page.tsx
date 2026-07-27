"use client"

import React, { useState, useMemo, useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  PackageIcon,
  Add01Icon,
  AlertCircleIcon,
  Coins01Icon,
  ArrowDown01Icon,
  Delete02Icon,
  Tick02Icon,
  Cancel01Icon,
  ArrowLeft01Icon,
  TaskDaily02Icon,
  Search01Icon,
  RefreshIcon,
} from "@hugeicons/core-free-icons"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { mediaDB } from "@/lib/media-db"
import { compressImage, extractVideoThumbnail, fileToBase64 } from "@/lib/media-optimizer"

import { api } from "@/lib/api"
import { getContainerUnit } from "@/lib/utils"
import { useAuthStore } from "@/features/auth/store/useAuthStore"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { useExchangeRate } from "@/hooks/useExchangeRate"
import { useCalculatorStore } from "@/features/dashboard/store/useCalculatorStore"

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
  id: string
  articleId: string
  sku: string
  name: string
  description: string
  category: string
  sellingPrice: number
  productionCost: number
  type: "PRODUCT" | "SERVICE" | "RAW_MATERIAL"
  usesRawMaterial: boolean
  rawMaterials: ArticleRawMaterial[]
  imageUrl?: string
  status: "active" | "inactive"
  currentStock: number
  partialUnitsRemaining?: number
  createdAt: string
  requiredArticles?: { articleId: string; requiredQuantity: number }[]
}

interface PedidoItem {
  articleId: string
  sku: string
  articleName: string
  quantity: number
  unitPrice: number
  subtotal: number
}

interface Customer {
  id: string
  fullName: string
  cedula?: string
  phone?: string
}

interface Pedido {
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
  paymentStatus?: "paid" | "debt"
  media?: PedidoMedia[]
}

interface PedidoMedia {
  id: string
  nombre: string
  tipo: string
  thumbnailUrl?: string
  url?: string
}

export default function NuevoPedidoPage() {
  const router = useRouter()
  const { rate, setRate, fetchRate, convertToVES, isLoading } = useExchangeRate()

  useEffect(() => {
    fetchRate()
  }, [fetchRate])

  // selectedArticlesMap caches article data from SearchableSelect per row index
  const [selectedArticlesMap, setSelectedArticlesMap] = useState<Record<number, Article | null>>({})
  const [isLoaded, setIsLoaded] = useState(false)
  const [formError, setFormError] = useState("")
  const [isOptimizingMedia, setIsOptimizingMedia] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Form metadata states
  const user = useAuthStore((state) => state.user)
  const hasAdminPrivileges = useMemo(() => {
    return !!(user && (
      user.role?.toUpperCase() === "ADMIN" ||
      user.customRole?.name?.toLowerCase() === "administrador"
    ))
  }, [user])

  const [formCliente, setFormCliente] = useState("")
  const [formTelefono, setFormTelefono] = useState("")
  const [formCedula, setFormCedula] = useState("")
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null)
  const [formPayments, setFormPayments] = useState<{ method: string; amount: string; reference: string }[]>([
    { method: "efectivo", amount: "", reference: "" }
  ])
  const [formEstado, setFormEstado] = useState<"pendiente" | "completado">("completado")
  const [formNotas, setFormNotas] = useState("")
  const [formMedia, setFormMedia] = useState<PedidoMedia[]>([])
  const [formFechaCreacion, setFormFechaCreacion] = useState(() => {
    const tzoffset = (new Date()).getTimezoneOffset() * 60000;
    return (new Date(Date.now() - tzoffset)).toISOString().slice(0, 16);
  })

  // Order type active tab ("estandar" or "personalizada")
  const [activeTab, setActiveTab] = useState<"estandar" | "personalizada">("estandar")

  // Order items rows state
  const [formItems, setFormItems] = useState<{ articleId: string; quantity: string; unitPrice: string }[]>([
    { articleId: "", quantity: "", unitPrice: "" }
  ])

  // summary uses selectedArticlesMap (articles in form rows)
  const summary = useMemo(() => {
    let distinctCount = 0
    let totalQty = 0
    let totalAmount = 0
    let hasStockIssues = false

    formItems.forEach((row, index) => {
      if (row.articleId) {
        distinctCount++
        const qty = parseFloat(row.quantity) || 0   // parseFloat to support decimal quantities (e.g. 0.30 m)
        const price = parseFloat(row.unitPrice) || 0
        const art = selectedArticlesMap[index]

        totalQty += qty
        totalAmount += qty * price

        if (art) {
          if (art.type === "RAW_MATERIAL") {
            // Direct raw material: stock check based on currentStock (in base units)
            const totalAvailable = (art.currentStock ?? 0) + Number(art.partialUnitsRemaining ?? 0)
            if (qty > totalAvailable) {
              hasStockIssues = true
            }
          } else if (art.type === "PRODUCT") {
            if (art.usesRawMaterial) {
              const factor = Number(art.rawMaterials?.[0]?.quantity) || 1
              const partial = Number(art.partialUnitsRemaining ?? 0)
              const totalStockInSheets = art.currentStock * factor + partial
              if (qty > totalStockInSheets) {
                hasStockIssues = true
              }
            } else {
              if (qty > art.currentStock) {
                hasStockIssues = true
              }
            }
          }
        }
      }
    })

    return {
      distinctCount,
      totalQty,
      totalAmount,
      hasStockIssues,
    }
  }, [formItems, selectedArticlesMap])


  const totalPaymentsAmount = useMemo(() => {
    return formPayments.reduce((sum, p) => sum + (parseFloat(p.amount) || 0), 0)
  }, [formPayments])

  // Autocomplete search states for customer
  const [customerSearchQuery, setCustomerSearchQuery] = useState("")
  const [searchResults, setSearchResults] = useState<Customer[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [showDropdown, setShowDropdown] = useState(false)

  // Fetch search results on query change
  useEffect(() => {
    if (!customerSearchQuery.trim()) {
      setSearchResults([])
      setShowDropdown(false)
      return
    }

    const delayDebounce = setTimeout(async () => {
      setIsSearching(true)
      try {
        const res = await api.get(`/customers?search=${customerSearchQuery}`)
        setSearchResults(res.data)
        setShowDropdown(true)
      } catch (err) {
        console.log("Error searching customers:", err)
      } finally {
        setIsSearching(false)
      }
    }, 300)

    return () => clearTimeout(delayDebounce)
  }, [customerSearchQuery])

  useEffect(() => {
    if (typeof window !== "undefined") {
      setIsLoaded(true)
    }
  }, [])

  const [prevTotal, setPrevTotal] = useState(0)

  // Pre-populate single payment amount when summary.totalAmount changes
  // only if the user hasn't customized the payment rows (i.e. single payment row with empty amount or matching the old total)
  useEffect(() => {
    if (summary.totalAmount !== prevTotal) {
      setFormPayments((prev) => {
        if (prev.length === 1) {
          const currentAmount = parseFloat(prev[0].amount) || 0
          if (currentAmount === 0 || currentAmount === prevTotal || prev[0].amount === "") {
            return [{
              ...prev[0],
              amount: summary.totalAmount > 0 ? summary.totalAmount.toString() : ""
            }]
          }
        }
        return prev
      })
      setPrevTotal(summary.totalAmount)
    }
  }, [summary.totalAmount, prevTotal])

  // Clear errors when form values edit
  useEffect(() => {
    setFormError("")
  }, [formCliente, formItems, formEstado, formMedia, formPayments])

  // File Upload Handlers
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return
    const filesArray = Array.from(e.target.files)

    // Validate size limit of 50MB per file
    const oversizedFile = filesArray.find((f) => f.size > 50 * 1024 * 1024)
    if (oversizedFile) {
      setFormError(`El archivo "${oversizedFile.name}" supera el límite máximo de 50MB.`)
      return
    }

    setIsOptimizingMedia(true)
    try {
      const processedFiles = await Promise.all(
        filesArray.map(async (file) => {
          const mediaId = `media-${Math.floor(100000 + Math.random() * 900000)}`

          if (file.type.startsWith("image/")) {
            // Apply Canvas reduction & compression
            const compressedUrl = await compressImage(file)
            return {
              id: mediaId,
              nombre: file.name,
              tipo: file.type,
              thumbnailUrl: compressedUrl, // Quick loading image
              url: compressedUrl, // Image content
            }
          } else if (file.type.startsWith("video/")) {
            // Extract the first video frame as preview
            const videoThumb = await extractVideoThumbnail(file)
            const fullBase64 = await fileToBase64(file)
            return {
              id: mediaId,
              nombre: file.name,
              tipo: file.type,
              thumbnailUrl: videoThumb, // Instant thumbnail
              url: fullBase64, // Full video payload
            }
          } else {
            const rawBase64 = await fileToBase64(file)
            return {
              id: mediaId,
              nombre: file.name,
              tipo: file.type,
              url: rawBase64,
            }
          }
        })
      )

      setFormMedia((prev) => [...prev, ...processedFiles])
    } catch (err: any) {
      console.log(err)
      setFormError("Error al procesar y optimizar los archivos seleccionados.")
    } finally {
      setIsOptimizingMedia(false)
    }
  }

  const handleRemoveFile = (index: number) => {
    setFormMedia(formMedia.filter((_, i) => i !== index))
  }

  // Handlers
  const handleAddItemRow = () => {
    setFormItems([...formItems, { articleId: "", quantity: "", unitPrice: "" }])
  }

  const handleRemoveItemRow = (index: number) => {
    if (formItems.length === 1) {
      setFormError("Debes registrar al menos un artículo en el pedido.")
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

  const handleUpdateItemRow = async (index: number, field: "articleId" | "quantity" | "unitPrice", value: string, articleData?: Record<string, any>) => {
    const updated = [...formItems]
    updated[index][field] = value

    // Pre-populate price from catalog if changing article selection
    if (field === "articleId" && value) {
      if (articleData) {
        setSelectedArticlesMap((prev) => ({ ...prev, [index]: articleData as unknown as Article }))
      }
      try {
        const priceRes = await api.get(`/inventory/stocks/${value}/price`)
        updated[index].unitPrice = (priceRes.data !== undefined ? priceRes.data : (articleData as any)?.sellingPrice || 0).toString()
      } catch {
        updated[index].unitPrice = ((articleData as any)?.sellingPrice || 0).toString()
      }
      updated[index].quantity = "1"
    } else if (field === "articleId" && !value) {
      setSelectedArticlesMap((prev) => ({ ...prev, [index]: null }))
    }
    setFormItems(updated)
  }

  const openCalculator = useCalculatorStore((state) => state.open)

  const handleOpenCalculatorForRow = (index: number, article: Article) => {
    let derivedUnit = "unidad"
    if (article.rawMaterials && article.rawMaterials.length > 0) {
      derivedUnit = article.rawMaterials[0].rawMaterial?.unitOfMeasure || "unidad"
    }

    openCalculator({
      price: article.sellingPrice,
      unit: derivedUnit,
      activeRowIndex: index,
      onApply: (quantity, unitPrice) => {
        const updated = [...formItems]
        updated[index].quantity = quantity.toString()
        updated[index].unitPrice = unitPrice.toString()
        setFormItems(updated)
      }
    })
  }

  const handleAddPaymentRow = () => {
    const remaining = Math.max(0, summary.totalAmount - totalPaymentsAmount)
    setFormPayments([
      ...formPayments,
      { method: "efectivo", amount: remaining > 0 ? remaining.toString() : "", reference: "" }
    ])
  }

  const handleRemovePaymentRow = (index: number) => {
    if (formPayments.length === 1) {
      setFormError("Debes registrar al menos un método de pago.")
      return
    }
    setFormPayments(formPayments.filter((_, i) => i !== index))
  }

  const handleUpdatePaymentRow = (index: number, field: "method" | "amount" | "reference", value: string) => {
    const updated = [...formPayments]
    updated[index][field] = value
    setFormPayments(updated)
  }

  // Save handler
  const handleSavePedido = async (e: React.FormEvent) => {
    e.preventDefault()

    if (isSubmitting) return

    if (!formCliente.trim()) {
      setFormError("El nombre del cliente es obligatorio.")
      return
    }

    const selectedIds = new Set<string>()
    const payloadItems: { articleId: string; quantity: number; unitPrice: number }[] = []

    // Validate rows
    for (let i = 0; i < formItems.length; i++) {
      const row = formItems[i]
      if (!row.articleId) {
        setFormError(`Por favor, selecciona un artículo válido en el renglón #${i + 1}.`)
        return
      }

      const qty = parseFloat(row.quantity)
      if (isNaN(qty) || qty <= 0) {
        setFormError(`La cantidad en el renglón #${i + 1} debe ser mayor a cero.`)
        return
      }

      const price = parseFloat(row.unitPrice)
      if (isNaN(price) || price < 0) {
        setFormError(`El precio unitario en el renglón #${i + 1} debe ser un número positivo.`)
        return
      }

      const match = selectedArticlesMap[i]
      if (!match) {
        setFormError(`El artículo en el reglón #${i + 1} no existe en el catálogo.`)
        return
      }

      // Check stock limit for products and raw materials
      if (match.type === "PRODUCT" || match.type === "RAW_MATERIAL") {
        if (match.usesRawMaterial) {
          const factor = Number(match.rawMaterials?.[0]?.quantity) || 1
          const partial = Number(match.partialUnitsRemaining ?? 0)
          const totalStockInSheets = match.currentStock * factor + partial
          const unitName = match.rawMaterials?.[0]?.rawMaterial?.unitOfMeasure
            ? (UNIT_SUFFIXES[match.rawMaterials[0].rawMaterial.unitOfMeasure] || match.rawMaterials[0].rawMaterial.unitOfMeasure)
            : "und"
          const containerUnit = getContainerUnit(match.name, match.currentStock)
          if (qty > totalStockInSheets) {
            setFormError(`Stock insuficiente para "${match.name}" en el renglón #${i + 1}. Disponible: ${match.currentStock} ${containerUnit} y ${partial} ${unitName} (${totalStockInSheets} ${unitName}), Solicitado: ${qty} ${unitName}.`)
            return
          }
        } else {
          if (qty > (match.currentStock || 0)) {
            setFormError(`Stock insuficiente para "${match.name}" en el renglón #${i + 1}. Disponible: ${match.currentStock} ${getContainerUnit(match.name, match.currentStock)}, Solicitado: ${qty} ${getContainerUnit(match.name, qty)}.`)
            return
          }
        }
      }

      // Check duplicates
      if (selectedIds.has(row.articleId)) {
        setFormError(`El artículo "${match.name}" está duplicado. Agrupa las cantidades en un único renglón.`)
        return
      }

      selectedIds.add(row.articleId)

      payloadItems.push({
        articleId: match.articleId,
        quantity: qty,
        unitPrice: price,
      })
    }

    // Validate advanced payment rows
    for (let i = 0; i < formPayments.length; i++) {
      const p = formPayments[i]
      if (p.amount !== "") {
        const amountVal = parseFloat(p.amount)
        if (isNaN(amountVal) || amountVal < 0) {
          setFormError(`El monto del pago #${i + 1} debe ser un número válido mayor o igual a cero.`)
          return
        }
      }
    }

    const abono = totalPaymentsAmount

    // Rule 1: Cannot register a pending order if payment covers or exceeds the calculated total
    if (formEstado === "pendiente" && abono >= summary.totalAmount) {
      setFormError("No puedes registrar un pedido como PENDIENTE si el abono cubre o supera el total de los artículos.")
      return
    }

    // Rule 2: If payment is partial but marked as Completado, prompt to convert to Pendiente
    const webDebt = Math.round((summary.totalAmount - abono) * 100) / 100
    if (webDebt > 0.005 && formEstado === "completado") {
      const confirmPending = window.confirm(
        `El monto abonado (${formatCurrency(abono)}) es menor al total calculado (${formatCurrency(summary.totalAmount)}). No puedes generar un pedido Completado con saldo pendiente.\n\n¿Deseas registrar este pedido como PENDIENTE (deuda de ${formatCurrency(webDebt)})?`
      )
      if (!confirmPending) {
        return
      }
      setFormEstado("pendiente")
    }

    // Rule 3: If payment exceeds calculated total, prompt to confirm overcharge and update final total
    let finalTotal = summary.totalAmount
    if (abono > summary.totalAmount) {
      const confirmOvercharge = window.confirm(
        `El pedido calcula ${formatCurrency(summary.totalAmount)} y estás cobrando ${formatCurrency(abono)}.\n\n¿Deseas registrar el pedido con este monto total?`
      )
      if (!confirmOvercharge) {
        return
      }
      finalTotal = abono
    }

    // Check duplicate customer if not selected
    let activeCustomerId = selectedCustomer?.id
    if (!activeCustomerId && (formTelefono.trim() || formCedula.trim() || formCliente.trim())) {
      try {
        const dupRes = await api.get('/customers/check-duplicate', {
          params: {
            phone: formTelefono.trim() || undefined,
            cedula: formCedula.trim() || undefined,
            fullName: formCliente.trim() || undefined,
          },
        })
        if (dupRes.data && dupRes.data.id) {
          const dup = dupRes.data
          const confirmLoad = window.confirm(
            `El cliente "${dup.fullName}" (V-${dup.cedula || 'N/A'} • ${dup.phone || 'Sin tel.'}) ya está registrado en el sistema.\n\nNo se pueden duplicar clientes. ¿Deseas cargar y vincular este cliente a la venta?`
          )
          if (!confirmLoad) {
            return
          }
          activeCustomerId = dup.id
          setSelectedCustomer(dup)
          setFormCliente(dup.fullName)
          if (dup.cedula) setFormCedula(dup.cedula)
          if (dup.phone) setFormTelefono(dup.phone)
        }
      } catch (err) {
        console.log("Error checking duplicate customer:", err)
      }
    }

    const dominantMethod = formPayments.length === 1 ? formPayments[0].method : "otros"

    const payload = {
      clientName: formCliente.trim(),
      phone: formTelefono.trim() || undefined,
      clientCedula: formCedula.trim() || undefined,
      customerId: activeCustomerId || selectedCustomer?.id || undefined,
      paymentMethod: dominantMethod as any,
      total: finalTotal,
      advancePayment: abono,
      exchangeRate: rate,
      notes: formNotas.trim() || undefined,
      payments: formPayments
        .filter((p) => parseFloat(p.amount) > 0)
        .map((p) => {
          const isReferenced = p.method === "pago_movil" || p.method === "transferencia" || p.method === "otros"
          return {
            method: p.method as any,
            amount: parseFloat(p.amount) || 0,
            reference: isReferenced ? (p.reference.trim() || null) : null,
          }
        }),
      items: payloadItems,
      createdAt: hasAdminPrivileges && formFechaCreacion
        ? new Date(formFechaCreacion).toISOString()
        : undefined,
    }

    setIsSubmitting(true)
    try {
      const res = await api.post("/orders", payload)
      const createdOrder = res.data

      // Save heavy media payloads to IndexedDB (thumbnails + full data)
      const mediaMetadata = formMedia.map((m) => {
        mediaDB.saveMedia({
          id: m.id,
          nombre: m.nombre,
          tipo: m.tipo,
          url: m.url || "",
          thumbnailUrl: m.thumbnailUrl
        }).catch((err) => console.log("Failed to write media to IndexedDB:", err))

        // Only return lightweight metadata (no base64 data URLs)
        return {
          id: m.id,
          nombre: m.nombre,
          tipo: m.tipo,
        }
      })

      // Store lightweight association in localStorage (no base64 — thumbnails live in IndexedDB)
      if (mediaMetadata.length > 0) {
        localStorage.setItem(`pedido_media_${createdOrder.idShort}`, JSON.stringify(mediaMetadata))
      }

      try {
        window.open(`/dashboard/pedidos/${createdOrder.id}/recibo`, "_blank")
      } catch (popupErr) {
        console.warn("La ventana emergente del recibo fue bloqueada por el navegador:", popupErr)
      }
      router.push(`/dashboard/pedidos/${createdOrder.id}`)
    } catch (err: any) {
      setIsSubmitting(false)
      console.log("Error saving order:", err)
      
      let errMsg = "Error al intentar registrar el pedido en el servidor."
      if (err.response?.data?.message) {
        errMsg = err.response.data.message
      } else if (err.message) {
        errMsg = `${err.name || "Error"}: ${err.message}`
      }
      
      setFormError(errMsg)
    }
  }

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("es-US", {
      style: "currency",
      currency: "USD",
    }).format(val)
  }

  const formatVES = (val: number) => {
    return new Intl.NumberFormat("es-VE", {
      style: "currency",
      currency: "VES",
    }).format(convertToVES(val))
  }

  return (
    <div className="flex-1 space-y-6 pb-12 animate-in fade-in duration-300">
      {/* Header Panel */}
      <Link
        href="/dashboard/pedidos"
        className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground font-bold transition-colors mb-2"
      >
        <HugeiconsIcon icon={ArrowLeft01Icon} className="h-4 w-4" />
        Volver a Pedidos
      </Link>
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-foreground flex items-center gap-2">
            <HugeiconsIcon icon={TaskDaily02Icon} className="h-8 w-8 text-primary" />
            Registrar Nuevo Pedido
          </h1>
          <p className="text-muted-foreground mt-1">
            Ingresa los datos de venta del cliente. Las existencias se descontarán de manera automática al registrar el pedido.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-card border border-border rounded-xl px-3 py-1.5 shadow-sm self-stretch md:self-auto justify-between md:justify-end">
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
              disabled={isLoading}
              className="h-7 w-7 p-0 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground shrink-0"
              title="Refrescar tasa oficial de la API"
            >
              <HugeiconsIcon
                icon={RefreshIcon}
                className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`}
              />
            </Button>
          </div>
        </div>
      </div>

      {formError && (
        <div className="p-4 bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-400 rounded-xl text-sm flex items-start gap-2.5 max-w-4xl">
          <HugeiconsIcon icon={AlertCircleIcon} className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{formError}</span>
        </div>
      )}

      {/* Main Grid: Form on left, summaries on right */}
      <form onSubmit={handleSavePedido} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left column */}
        <div className="lg:col-span-2 space-y-6">
          {/* Card: Datos del Cliente */}
          <Card className="border border-border bg-card shadow-sm">
            <CardHeader className="pb-3 border-b border-border/50">
              <CardTitle className="text-sm font-bold text-foreground uppercase tracking-wider">
                Datos del Cliente
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Buscador de Cliente */}
              <div className="space-y-1.5 md:col-span-2 relative">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                  Buscar Cliente Registrado (Nombre, Cédula o Teléfono)
                </label>
                <div className="relative">
                  <Input
                    placeholder="Escribe para buscar... (ej. Juan o 12345)"
                    className="h-11 rounded-xl border-border bg-background text-sm pl-10"
                    value={customerSearchQuery}
                    onChange={(e) => {
                      setCustomerSearchQuery(e.target.value)
                      setShowDropdown(true)
                    }}
                    onFocus={() => setShowDropdown(true)}
                    onBlur={() => setTimeout(() => setShowDropdown(false), 200)}
                    disabled={selectedCustomer !== null}
                  />
                  <HugeiconsIcon icon={Search01Icon} className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />

                  {selectedCustomer && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCustomer(null)
                        setFormCliente("")
                        setFormCedula("")
                        setFormTelefono("")
                        setCustomerSearchQuery("")
                      }}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-rose-500 hover:text-rose-600 transition-colors flex items-center gap-1 bg-rose-500/10 px-2.5 py-1 rounded-lg"
                    >
                      <HugeiconsIcon icon={Cancel01Icon} className="h-3 w-3" />
                      Limpiar Selección
                    </button>
                  )}
                </div>

                {/* Autocomplete Dropdown list */}
                {showDropdown && searchResults.length > 0 && (
                  <div className="absolute z-50 w-full mt-1 bg-background border border-border rounded-xl shadow-xl max-h-60 overflow-y-auto divide-y divide-border/40">
                    {searchResults.map((cust) => (
                      <div
                        key={cust.id}
                        onClick={() => {
                          setSelectedCustomer(cust)
                          setFormCliente(cust.fullName)
                          setFormCedula(cust.cedula || "")
                          setFormTelefono(cust.phone || "")
                          setCustomerSearchQuery("")
                          setShowDropdown(false)
                        }}
                        className="p-3 text-xs font-bold text-foreground hover:bg-muted/50 cursor-pointer flex justify-between items-center transition-colors"
                      >
                        <div>
                          <div className="text-sm font-semibold">{cust.fullName}</div>
                          {cust.phone && <div className="text-[10px] text-muted-foreground font-mono">Tlf: {cust.phone}</div>}
                        </div>
                        {cust.cedula && (
                          <div className="bg-primary/10 text-primary px-2.5 py-1 rounded-lg font-mono text-[10px]">
                            CI: {cust.cedula}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                {showDropdown && searchResults.length === 0 && customerSearchQuery.trim() !== "" && !isSearching && (
                  <div className="absolute z-50 w-full mt-1 p-3 bg-background border border-border rounded-xl shadow-xl text-center text-xs text-muted-foreground">
                    No se encontraron clientes registrados con ese criterio.
                  </div>
                )}
              </div>

              {/* Nombre del Cliente */}
              <div className="space-y-1.5 md:col-span-2">
                <label htmlFor="cliente" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                  Nombre del Cliente * {selectedCustomer && <span className="text-[10px] text-primary lowercase">(registrado 🔒)</span>}
                </label>
                <Input
                  id="cliente"
                  placeholder="Ej. María Alejandra Pérez"
                  className="h-11 rounded-xl border-border bg-background text-sm font-bold text-foreground disabled:opacity-80"
                  value={formCliente}
                  onChange={(e) => setFormCliente(e.target.value)}
                  disabled={selectedCustomer !== null}
                  required
                />
              </div>

              {/* Cédula del Cliente */}
              <div className="space-y-1.5">
                <label htmlFor="cedula" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                  Cédula / ID {selectedCustomer && <span className="text-[10px] text-primary lowercase">(registrado 🔒)</span>}
                </label>
                <Input
                  id="cedula"
                  placeholder="Ej. 12345678"
                  className="h-11 rounded-xl border-border bg-background text-sm font-bold text-foreground disabled:opacity-80"
                  value={formCedula}
                  onChange={(e) => setFormCedula(e.target.value)}
                  disabled={selectedCustomer !== null}
                />
              </div>

              {/* Teléfono de Contacto */}
              <div className="space-y-1.5">
                <label htmlFor="telefono" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                  Teléfono de Contacto {selectedCustomer && <span className="text-[10px] text-primary lowercase">(registrado 🔒)</span>}
                </label>
                <Input
                  id="telefono"
                  placeholder="Ej. +58 412 1234567"
                  className="h-11 rounded-xl border-border bg-background text-sm disabled:opacity-80"
                  value={formTelefono}
                  onChange={(e) => setFormTelefono(e.target.value)}
                  disabled={selectedCustomer !== null}
                />
              </div>
            </CardContent>
          </Card>

          {/* Card: Configuración y Ajustes del Pedido */}
          <Card className="border border-border bg-card shadow-sm">
            <CardHeader className="pb-3 border-b border-border/50">
              <CardTitle className="text-sm font-bold text-foreground uppercase tracking-wider">
                Configuración y Ajustes del Pedido
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className={`space-y-1.5 ${hasAdminPrivileges ? "" : "md:col-span-2"}`}>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                  Estado Inicial *
                </label>
                <div className="relative">
                  <select
                    className="appearance-none w-full h-11 rounded-xl border border-border bg-background pl-3 pr-10 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-primary/40 text-foreground cursor-pointer"
                    value={formEstado}
                    onChange={(e) => setFormEstado(e.target.value as any)}
                  >
                    <option value="completado">Entregado y Pagado (Completado)</option>
                    <option value="pendiente">Por Entregar o Cobrar (Pendiente)</option>
                  </select>
                  <HugeiconsIcon icon={ArrowDown01Icon} className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                </div>
              </div>

              {hasAdminPrivileges && (
                <div className="space-y-1.5">
                  <label htmlFor="fechaCreacion" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                    Fecha y Hora del Pedido * <span className="text-[10px] text-primary lowercase">(administrador ⚙️)</span>
                  </label>
                  <Input
                    id="fechaCreacion"
                    type="datetime-local"
                    className="h-11 rounded-xl border-border bg-background text-sm font-bold text-foreground"
                    value={formFechaCreacion}
                    onChange={(e) => setFormFechaCreacion(e.target.value)}
                    required
                  />
                </div>
              )}

              <div className="space-y-1.5 md:col-span-2">
                <label htmlFor="notas" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                  Notas / Especificaciones del Pedido
                </label>
                <textarea
                  id="notas"
                  placeholder="Ej. Taza personalizada con logo corporativo. Entregar envuelto para regalo..."
                  className="w-full min-h-[60px] p-3 text-sm rounded-xl border border-border bg-background focus:outline-none focus:ring-1 focus:ring-primary/40 focus:border-primary resize-y"
                  value={formNotas}
                  onChange={(e) => setFormNotas(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          {/* Card: Métodos de Pago / Abonos */}
          <Card className="border border-border bg-card shadow-sm">
            <CardHeader className="pb-3 border-b border-border/50 flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-bold text-foreground uppercase tracking-wider">
                Métodos de Pago / Abonos
              </CardTitle>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddPaymentRow}
                className="h-9 rounded-xl text-xs font-bold gap-1 border-border bg-card hover:bg-muted"
              >
                <HugeiconsIcon icon={Add01Icon} className="h-4 w-4 text-primary" />
                Agregar Método de Pago
              </Button>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              {formPayments.map((payment, idx) => {
                const showReference = payment.method === "pago_movil" || payment.method === "transferencia" || payment.method === "otros"
                return (
                  <div key={idx} className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3 p-3.5 border border-border/40 rounded-xl bg-muted/20 relative animate-in fade-in duration-200">
                    {/* Select Method */}
                    <div className="flex-1 min-w-0 space-y-1">
                      <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                        Método de Pago *
                      </label>
                      <div className="relative">
                        <select
                          className="appearance-none w-full h-10 rounded-xl border border-border bg-background pl-3 pr-10 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-primary/40 text-foreground cursor-pointer"
                          value={payment.method}
                          onChange={(e) => handleUpdatePaymentRow(idx, "method", e.target.value)}
                        >
                          <option value="efectivo">Efectivo (Bs)</option>
                          <option value="transferencia">Transferencia Bancaria</option>
                          <option value="pago_movil">Pago Móvil</option>
                          <option value="divisa">Divisa (USD)</option>
                          <option value="otros">Otros</option>
                        </select>
                        <HugeiconsIcon icon={ArrowDown01Icon} className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                      </div>
                    </div>

                    {/* Amount Input */}
                    <div className="flex-1 min-w-0 space-y-1">
                      <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                        Monto ($) *
                      </label>
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        className="h-10 rounded-xl border-border bg-background text-xs font-bold text-foreground px-3"
                        value={payment.amount}
                        onChange={(e) => handleUpdatePaymentRow(idx, "amount", e.target.value)}
                      />
                    </div>

                    {/* Reference Input (Conditional) */}
                    {showReference && (
                      <div className="flex-1 min-w-0 space-y-1 animate-in slide-in-from-right-3 duration-200">
                        <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                          Referencia / Observación (Opcional)
                        </label>
                        <Input
                          type="text"
                          placeholder="Nro. Referencia, Banco..."
                          className="h-10 rounded-xl border-border bg-background text-xs text-foreground px-3"
                          value={payment.reference}
                          onChange={(e) => handleUpdatePaymentRow(idx, "reference", e.target.value)}
                        />
                      </div>
                    )}

                    {/* Delete Button */}
                    {formPayments.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRemovePaymentRow(idx)}
                        className="h-10 w-10 p-0 rounded-xl hover:bg-rose-500/10 text-muted-foreground hover:text-rose-600 shrink-0 self-stretch sm:self-auto"
                      >
                        <HugeiconsIcon icon={Cancel01Icon} className="h-4.5 w-4.5" />
                      </Button>
                    )}
                  </div>
                )
              })}

              {/* Progress Summary Info inside card */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-t border-border/50 pt-4 text-xs font-bold text-muted-foreground gap-2">
                <div className="flex items-center gap-1.5">
                  <HugeiconsIcon icon={Coins01Icon} className="h-4.5 w-4.5 text-primary" />
                  <span>Total Cubierto: <span className="text-foreground text-sm font-extrabold">{formatCurrency(totalPaymentsAmount)}</span> / {formatCurrency(summary.totalAmount)}</span>
                </div>
                <div>
                  {totalPaymentsAmount >= summary.totalAmount && summary.totalAmount > 0 ? (
                    <span className="text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-lg">Totalmente Cobrado ✓</span>
                  ) : (
                    <span className="text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-lg">Saldo Restante: {formatCurrency(Math.max(0, summary.totalAmount - totalPaymentsAmount))}</span>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Items Selector */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-muted/20 p-2 rounded-2xl border border-border/50">
              <div className="flex items-center gap-1.5 p-1 bg-muted/60 dark:bg-muted/30 rounded-xl w-fit">
                <button
                  type="button"
                  onClick={() => setActiveTab("estandar")}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all duration-200 select-none ${
                    activeTab === "estandar"
                      ? "bg-card text-foreground shadow-2xs border border-border/40"
                      : "text-muted-foreground hover:text-foreground border border-transparent"
                  }`}
                >
                  Venta Estándar
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("personalizada")}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all duration-200 select-none ${
                    activeTab === "personalizada"
                      ? "bg-card text-foreground shadow-2xs border border-border/40"
                      : "text-muted-foreground hover:text-foreground border border-transparent"
                  }`}
                >
                  Venta Personalizada
                </button>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddItemRow}
                className="h-9 rounded-xl text-xs font-bold gap-1 border-border bg-card hover:bg-muted"
              >
                <HugeiconsIcon icon={Add01Icon} className="h-4 w-4" />
                Agregar Artículo
              </Button>
            </div>

            {formItems.map((row, index) => {
              const matchedArt = selectedArticlesMap[index]
              const qty = parseFloat(row.quantity) || 0
              const price = parseFloat(row.unitPrice) || 0
              const subtotal = qty * price
              const stock = matchedArt ? matchedArt.currentStock : 0
              const isDirectRawMaterial = matchedArt?.type === "RAW_MATERIAL" && !matchedArt.usesRawMaterial
              const factor = matchedArt && matchedArt.usesRawMaterial ? Number(matchedArt.rawMaterials?.[0]?.quantity) || 1 : 1
              const partial = matchedArt && matchedArt.usesRawMaterial ? Number(matchedArt.partialUnitsRemaining ?? 0) : 0
              // For direct RAW_MATERIAL, stock is already in base units (currentStock)
              const totalStockInSheets = isDirectRawMaterial
                ? (matchedArt?.currentStock ?? 0) + Number(matchedArt?.partialUnitsRemaining ?? 0)
                : matchedArt ? (matchedArt.currentStock * factor + partial) : 0
              const isStockOut = matchedArt && (
                isDirectRawMaterial
                  ? qty > totalStockInSheets
                  : matchedArt.usesRawMaterial
                    ? qty > totalStockInSheets
                    : qty > stock
              )
              // Derive unit name: for direct RAW_MATERIAL, take from the article's own unitOfMeasure if available
              const rawUnitOfMeasure = matchedArt?.rawMaterials?.[0]?.rawMaterial?.unitOfMeasure
              const unitName = rawUnitOfMeasure
                ? (UNIT_SUFFIXES[rawUnitOfMeasure] || rawUnitOfMeasure)
                : "und"

              return (
                <Card key={index} className={`border ${isStockOut ? 'border-rose-500/40 bg-rose-500/[0.02]' : 'border-border'} bg-card shadow-xs relative overflow-hidden transition-all duration-200`}>
                  <div className="p-4 bg-muted/30 border-b border-border/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    {/* SearchableSelect for article */}
                    <div className="flex-1 w-full sm:max-w-md">
                      <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">
                        Selecciona el Artículo #{index + 1} *
                      </label>
                      <SearchableSelect
                        fetchUrl="/inventory/stocks"
                        placeholder="Buscar artículo en inventario..."
                        valueKey="articleId"
                        labelKey="name"
                        extraParams={activeTab === "estandar" ? { excludeType: "RAW_MATERIAL" } : {}}
                        value={row.articleId}
                        onChange={(value, item) => handleUpdateItemRow(index, "articleId", value, item)}
                        renderOption={(item) => {
                          const isOut = item.type === "PRODUCT" && item.currentStock <= 0
                          return (
                            <span className="flex justify-between w-full items-center">
                              <span className={`font-medium ${isOut ? 'text-muted-foreground' : ''}`}>{item.name}</span>
                              <span className="text-xs text-muted-foreground ml-2">
                                {item.type === "SERVICE" ? "Servicio" : isOut ? "Sin stock" : `Stock: ${item.currentStock}`}
                              </span>
                            </span>
                          )
                        }}
                      />
                    </div>

                    {/* Metadata tags */}
                    <div className="flex items-center gap-2">
                      {matchedArt && (
                        <span className="inline-flex items-center rounded-full bg-primary/10 text-primary px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider font-mono">
                          {matchedArt.sku}
                        </span>
                      )}
                      {matchedArt && (
                        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                          matchedArt.type === "RAW_MATERIAL"
                            ? totalStockInSheets <= 0
                              ? 'bg-rose-500/10 text-rose-700 dark:text-rose-400'
                              : 'bg-muted border border-border/50 text-muted-foreground'
                            : stock <= 0
                              ? 'bg-rose-500/10 text-rose-700 dark:text-rose-400'
                              : stock < 10
                                ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
                                : 'bg-muted border border-border/50 text-muted-foreground'
                        }`}>
                          {matchedArt.type === "RAW_MATERIAL" ? (
                            `Stock: ${totalStockInSheets.toFixed(3).replace(/\.?0+$/, '')} ${unitName} disponibles`
                          ) : matchedArt.usesRawMaterial ? (
                            (() => {
                              const totalRaw = stock * factor + partial;
                              const containerUnit = getContainerUnit(matchedArt.name, stock);
                              return `Disponible: ${stock} ${containerUnit} y ${partial} ${unitName} (${totalRaw} ${unitName})`;
                            })()
                          ) : (
                            `Disponible: ${stock} ${getContainerUnit(matchedArt.name, stock)}`
                          )}
                        </span>
                      )}
                    </div>
 
                    {/* Remove item button */}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRemoveItemRow(index)}
                      className="absolute top-3 right-3 sm:relative sm:top-auto sm:right-auto h-8 w-8 p-0 rounded-lg hover:bg-rose-500/10 text-muted-foreground hover:text-rose-600"
                    >
                      <HugeiconsIcon icon={Cancel01Icon} className="h-4.5 w-4.5" />
                    </Button>
                  </div>
 
                  {/* Body inputs */}
                  <CardContent className="p-5">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {/* Quantity */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-bold text-foreground block">
                            Cantidad a Vender{matchedArt?.type === "RAW_MATERIAL" ? ` (${unitName})` : ""} *
                          </label>
                          {matchedArt && (
                            <button
                              type="button"
                              onClick={() => handleOpenCalculatorForRow(index, matchedArt)}
                              className="text-[10px] font-extrabold text-primary hover:underline flex items-center gap-0.5 bg-primary/10 px-2 py-0.5 rounded-lg hover:bg-primary/20 transition-all cursor-pointer select-none"
                              title="Calcular cantidad fraccionada"
                            >
                              🧮 Calcular
                            </button>
                          )}
                        </div>
                        <Input
                          type="number"
                          step={matchedArt?.type === "RAW_MATERIAL" ? "0.001" : "1"}
                          min="0"
                          placeholder={matchedArt?.type === "RAW_MATERIAL" ? `Ej: 0.30 ${unitName}` : "Ej. 1"}
                          className={`h-11 rounded-xl ${isStockOut ? 'border-rose-500 focus:ring-rose-500/40' : 'border-border'} bg-background text-sm font-bold text-foreground px-3`}
                          value={row.quantity}
                          onChange={(e) => handleUpdateItemRow(index, "quantity", e.target.value)}
                          required
                        />
                        {matchedArt?.type === "RAW_MATERIAL" && !isStockOut && (
                          <p className="text-[10px] text-muted-foreground pl-0.5 leading-relaxed">
                            Ingresa la cantidad en <span className="font-bold text-foreground">{unitName}</span>.{" "}
                            Ej: <span className="font-bold text-foreground">0.30</span> = 30 cm ·{" "}
                            <span className="font-bold text-foreground">1.00</span> = 1 {unitName} completo.
                          </p>
                        )}
                        {isStockOut && (
                          <p className="text-[10px] text-rose-600 font-semibold pl-0.5">
                            Supera las existencias actuales de {matchedArt?.type === "RAW_MATERIAL" ? `${totalStockInSheets} ${unitName}` : `${stock} unidades`}.
                          </p>
                        )}
                        {matchedArt && matchedArt.usesRawMaterial && (
                          <p className="text-[10px] text-muted-foreground pl-0.5 font-medium">
                            Equivale a:{" "}
                            <span className="font-bold text-foreground">
                              {(() => {
                                const packs = Math.floor(qty / factor);
                                const loose = parseFloat((qty % factor).toFixed(3));
                                const containerUnit = getContainerUnit(matchedArt.name, packs);
                                return loose > 0 ? `${packs} ${containerUnit} y ${loose} ${unitName}` : `${packs} ${containerUnit}`;
                              })()}
                            </span>
                          </p>
                        )}
                      </div>

                      {/* Selling Price */}
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-foreground block">
                          Precio{matchedArt?.type === "RAW_MATERIAL" ? ` por ${unitName}` : " Unitario"} ($) *
                        </label>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="0.00"
                          className="h-11 rounded-xl border-border bg-background text-sm font-bold text-foreground px-3"
                          value={row.unitPrice}
                          onChange={(e) => handleUpdateItemRow(index, "unitPrice", e.target.value)}
                          required
                        />
                        {matchedArt && (
                          <p className="text-[10px] text-muted-foreground pl-0.5">
                            Sugerido:{" "}
                            <span className="font-semibold text-foreground">{formatCurrency(matchedArt.sellingPrice)}</span>
                            {matchedArt.type === "RAW_MATERIAL" && (
                              <span className="text-muted-foreground"> / {unitName}</span>
                            )}
                            {" "}<span className="text-[9px] text-muted-foreground font-sans font-normal ml-1">({formatVES(matchedArt.sellingPrice)})</span>
                          </p>
                        )}
                      </div>

                      {/* Subtotal preview */}
                      <div className="flex flex-col justify-center items-start md:items-end pr-2 text-xs">
                        <span className="text-muted-foreground">Subtotal Venta:</span>
                        <span className="font-extrabold text-foreground text-lg">{formatCurrency(subtotal)}</span>
                        <span className="text-[10px] text-muted-foreground font-sans font-normal">{formatVES(subtotal)}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>

          {/* Card: Muestras de Referencia (Multimedia) */}
          <Card className="border border-border bg-card shadow-sm">
            <CardHeader className="pb-3 border-b border-border/50">
              <CardTitle className="text-sm font-bold text-foreground uppercase tracking-wider">
                Muestras de Referencia (Multimedia)
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-center w-full">
                  <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-border rounded-2xl cursor-pointer hover:bg-muted/30 transition-all duration-200">
                    <div className="flex flex-col items-center justify-center pt-5 pb-6 text-center px-4">
                      <HugeiconsIcon icon={Add01Icon} className="w-8 h-8 text-primary mb-2" />
                      <p className="text-xs text-foreground font-bold">
                        Haz clic para seleccionar o arrastra tus archivos aquí
                      </p>
                      <p className="text-[10px] text-muted-foreground mt-1">
                        Imágenes (PNG, JPG) o Videos (MP4) de hasta 50MB
                      </p>
                    </div>
                    <input
                      type="file"
                      multiple
                      accept="image/*,video/*"
                      className="hidden"
                      onChange={handleFileChange}
                    />
                  </label>
                </div>

                {/* Loader of Media Optimization */}
                {isOptimizingMedia && (
                  <div className="flex flex-col items-center justify-center p-5 border border-dashed border-primary/30 rounded-2xl bg-primary/5 animate-pulse text-center">
                    <div className="flex items-center gap-2">
                      <div className="h-4 w-4 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                      <span className="text-xs font-bold text-primary">Optimizando archivos multimedia...</span>
                    </div>
                    <p className="text-[10px] text-muted-foreground mt-1">
                      Comprimiendo resolución de imagen (Canvas) y generando miniaturas de video instantáneas.
                    </p>
                  </div>
                )}

                {/* Galería de vistas previas */}
                {formMedia.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {formMedia.map((file, idx) => (
                      <div key={idx} className="relative group rounded-xl overflow-hidden border border-border aspect-square bg-muted flex items-center justify-center shadow-xs">
                        {file.tipo.startsWith("image/") ? (
                          <img src={file.thumbnailUrl || file.url} alt={file.nombre} className="object-cover w-full h-full" />
                        ) : (
                          <div className="relative w-full h-full">
                            {file.thumbnailUrl ? (
                              <img src={file.thumbnailUrl} alt={file.nombre} className="object-cover w-full h-full" />
                            ) : (
                              <video src={file.url} className="object-cover w-full h-full" controls={false} muted />
                            )}
                            <div className="absolute inset-0 bg-black/35 flex items-center justify-center">
                              <span className="text-[10px] text-white font-bold bg-black/60 px-1.5 py-0.5 rounded">VIDEO</span>
                            </div>
                          </div>
                        )}

                        {/* Hover action overlay */}
                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex flex-col justify-between p-2">
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            onClick={() => handleRemoveFile(idx)}
                            className="h-7 w-7 p-0 rounded-lg self-end hover:bg-rose-600/90"
                          >
                            <HugeiconsIcon icon={Cancel01Icon} className="h-4 w-4" />
                          </Button>

                          <span className="text-[9px] text-white font-mono truncate bg-black/70 px-1.5 py-0.5 rounded text-center">
                            {file.nombre}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right column: invoice summary */}
        <div className="space-y-6 lg:col-span-1">
          <Card className="border border-border bg-card shadow-sm sticky top-6">
            <CardHeader className="pb-3 border-b border-border/50">
              <CardTitle className="text-sm font-bold text-foreground uppercase tracking-wider">
                Resumen de Venta / Facturación
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-5 space-y-5">
              <div className="space-y-3.5 text-sm">
                <div className="flex justify-between items-center text-muted-foreground">
                  <span>Productos distintos:</span>
                  <span className="font-bold text-foreground">{summary.distinctCount}</span>
                </div>

                <div className="flex justify-between items-center text-muted-foreground">
                  <span>Unidades vendidas:</span>
                  <span className="font-bold text-foreground">{summary.totalQty} und</span>
                </div>

                <div className="border-t border-border/50 my-2" />

                <div className="flex justify-between items-center text-muted-foreground">
                  <span>Total Facturado:</span>
                  <div className="text-right">
                    <span className="font-black text-foreground text-xl text-primary">{formatCurrency(summary.totalAmount)}</span>
                    <span className="block text-xs font-bold text-muted-foreground mt-0.5">{formatVES(summary.totalAmount)}</span>
                  </div>
                </div>

                {/* Abono / Adelanto Resumen */}
                <div className="space-y-2 pt-3 border-t border-border/40 text-sm">
                  <div className="flex justify-between items-center text-muted-foreground">
                    <span>Total Abonado:</span>
                    <div className="text-right">
                      <span className="font-bold text-foreground">{formatCurrency(totalPaymentsAmount)}</span>
                      <span className="block text-[10px] text-muted-foreground font-normal">{formatVES(totalPaymentsAmount)}</span>
                    </div>
                  </div>
                  <div className="flex justify-between items-center text-xs text-amber-600 dark:text-amber-400 font-bold">
                    <span>Saldo Restante:</span>
                    <div className="text-right">
                      <span>{formatCurrency(Math.max(0, summary.totalAmount - totalPaymentsAmount))}</span>
                      <span className="block text-[10px] font-normal">{formatVES(Math.max(0, summary.totalAmount - totalPaymentsAmount))}</span>
                    </div>
                  </div>
                </div>
              </div>

              {summary.hasStockIssues && (
                <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-400 rounded-xl text-xs flex items-start gap-2">
                  <HugeiconsIcon icon={AlertCircleIcon} className="h-4.5 w-4.5 shrink-0 mt-0.5" />
                  <span>Hay artículos con cantidad superior al stock disponible. Corrige las cantidades para poder guardar.</span>
                </div>
              )}

              {/* Action Buttons */}
              <div className="pt-4 space-y-2">
                <Button
                  type="submit"
                  className="w-full h-11 rounded-xl font-bold text-sm tracking-wide shadow-sm gap-2"
                  disabled={
                    isSubmitting ||
                    summary.hasStockIssues ||
                    formItems.some((i) => !i.articleId || !i.quantity || !i.unitPrice) ||
                    !formCliente.trim()
                  }
                >
                  {isSubmitting ? (
                    <>
                      <div className="h-4 w-4 rounded-full border-2 border-background border-t-transparent animate-spin" />
                      Guardando...
                    </>
                  ) : (
                    <>
                      <HugeiconsIcon icon={Tick02Icon} className="h-4.5 w-4.5" />
                      Crear Pedido
                    </>
                  )}
                </Button>

                <Link href="/dashboard/pedidos" className="w-full block">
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
