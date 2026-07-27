"use client"

import React, { useState, useMemo, useEffect } from "react"
import Link from "next/link"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  DeliveryReturnIcon,
  Add01Icon,
  Search01Icon,
  AlertCircleIcon,
  Calendar01Icon,
  ArrowDown01Icon,
  MoreHorizontalIcon,
  IceCubesIcon,
  Boxes,
} from "@hugeicons/core-free-icons"

import { Button } from "@/components/ui/button"
import { PermissionGuard } from "@/components/permission-guard"
import { Input } from "@/components/ui/input"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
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

import { api } from "@/lib/api"

// Interfaces
interface InternalConsumptionItem {
  id: string
  sku: string
  name: string
  quantity: number
}

interface InternalConsumption {
  id: string
  date: string
  reason: "test" | "sample" | "shrinkage" | "internal_use" | "other"
  type: "article" | "raw_material"
  items: InternalConsumptionItem[]
  notes?: string
  user: string
}

export default function ConsumoInternoPage() {
  const [consumos, setConsumos] = useState<InternalConsumption[]>([])
  const [isLoaded, setIsLoaded] = useState(false)

  // Drawer / Form States
  const [selectedConsumo, setSelectedConsumo] = useState<InternalConsumption | null>(null)
  const [isDetailOpen, setIsDetailOpen] = useState(false)

  // Filters State
  const [searchTerm, setSearchTerm] = useState("")
  const [motivoFilter, setMotivoFilter] = useState<string>("all")
  const [tipoFilter, setTipoFilter] = useState<string>("all")

  // Load state from backend API
  const fetchConsumoData = async () => {
    try {
      const res = await api.get("/internal-consumption")
      const mapped = (res.data || []).map((c: any) => {
        const items = (c.items || []).map((it: any) => {
          const sku = c.type === "article" 
            ? (it.article ? it.article.sku : "")
            : (it.rawMaterial ? it.rawMaterial.sku : "")
          const name = c.type === "article"
            ? (it.article ? it.article.name : "")
            : (it.rawMaterial ? it.rawMaterial.name : "")
          const id = c.type === "article" ? it.articleId : it.rawMaterialId

          return {
            id,
            sku,
            name,
            quantity: Number(it.quantity),
          }
        })

        const dateFormatted = c.createdAt
          ? new Date(c.createdAt).toLocaleDateString("es-ES", {
              day: "2-digit",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })
          : ""

        const responsibleName = c.createdBy 
          ? `${c.createdBy.firstName || c.createdBy.nombres || ""} ${c.createdBy.lastName || c.createdBy.apellidos || ""}`.trim()
          : "Usuario"

        return {
          uuid: c.id,
          id: c.idShort,
          date: dateFormatted,
          reason: c.reason,
          type: c.type,
          items,
          notes: c.notes || "",
          user: responsibleName || "Administrador",
        }
      })

      setConsumos(mapped)
      setIsLoaded(true)
    } catch (err) {
      console.log("Error loading consumption logs from API:", err)
    }
  }

  useEffect(() => {
    fetchConsumoData()
  }, [])

  // Summary Metrics calculations
  const metrics = useMemo(() => {
    let totalItemsConsumed = 0
    let mermasCount = 0
    let pruebasCount = 0
    let totalRegistros = consumos.length

    consumos.forEach(c => {
      const sumItems = c.items.reduce((acc, it) => acc + it.quantity, 0)
      totalItemsConsumed += sumItems
      if (c.reason === "shrinkage") {
        mermasCount += sumItems
      } else if (c.reason === "test") {
        pruebasCount += sumItems
      }
    })

    return {
      totalItemsConsumed,
      mermasCount,
      pruebasCount,
      totalRegistros
    }
  }, [consumos])

  // Filter consumos
  const filteredConsumos = useMemo(() => {
    return consumos.filter(c => {
      const matchesSearch =
        c.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (c.notes && c.notes.toLowerCase().includes(searchTerm.toLowerCase())) ||
        c.user.toLowerCase().includes(searchTerm.toLowerCase())

      const matchesReason = motivoFilter === "all" || c.reason === motivoFilter
      const matchesType = tipoFilter === "all" || c.type === tipoFilter

      return matchesSearch && matchesReason && matchesType
    })
  }, [consumos, searchTerm, motivoFilter, tipoFilter])

  // Text helpers
  const getMotivoText = (reason: string) => {
    switch (reason) {
      case "test": return "Pruebas de Calidad"
      case "sample": return "Muestras de Cliente"
      case "shrinkage": return "Desperdicio / Merma"
      case "internal_use": return "Uso Interno"
      case "other": return "Otros Motivos"
      default: return reason
    }
  }

  const getMotivoBadgeClass = (reason: string) => {
    switch (reason) {
      case "test": return "bg-blue-500/10 border-blue-500/20 text-blue-700 dark:text-blue-400"
      case "sample": return "bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-400"
      case "shrinkage": return "bg-rose-500/10 border-rose-500/20 text-rose-700 dark:text-rose-400 font-extrabold animate-pulse"
      case "internal_use": return "bg-purple-500/10 border-purple-500/20 text-purple-700 dark:text-purple-400"
      default: return "bg-gray-500/10 border-gray-500/20 text-gray-700 dark:text-gray-400"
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
    <PermissionGuard permission="inventory:read">
    <div className="flex-1 space-y-6 pb-12 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-foreground flex items-center gap-2">
            <HugeiconsIcon icon={DeliveryReturnIcon} className="h-8 w-8 text-primary" />
            Consumo Interno / Mermas
          </h1>
          <p className="text-muted-foreground mt-1">
            Registra y descarga stock utilizado para pruebas, muestras, desperdicios o uso administrativo de la empresa.
          </p>
        </div>
        <PermissionGuard permission="inventory:write" fallback={null}>
          <Link href="/dashboard/consumo-interno/nuevo">
            <Button
              className="rounded-xl font-bold text-xs h-10 gap-1.5 self-start md:self-auto shadow-md shadow-primary/10 hover:shadow-primary/20"
            >
              <HugeiconsIcon icon={Add01Icon} className="h-4 w-4" />
              Registrar Consumo
            </Button>
          </Link>
        </PermissionGuard>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-border bg-card shadow-xs">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary shrink-0">
              <HugeiconsIcon icon={DeliveryReturnIcon} className="h-5 w-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">Registros Totales</span>
              <span className="text-xl font-black text-foreground">{metrics.totalRegistros}</span>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border bg-card shadow-xs">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="h-10 w-10 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
              <HugeiconsIcon icon={Calendar01Icon} className="h-5 w-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">Total Unidades Consumidas</span>
              <span className="text-xl font-black text-foreground">{metrics.totalItemsConsumed} und</span>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border bg-card shadow-xs">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="h-10 w-10 rounded-xl bg-rose-500/10 flex items-center justify-center text-rose-600 dark:text-rose-400 shrink-0">
              <HugeiconsIcon icon={AlertCircleIcon} className="h-5 w-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">Desperdicio / Merma</span>
              <span className="text-xl font-black text-rose-600 dark:text-rose-400">{metrics.mermasCount} und</span>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border bg-card shadow-xs">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="h-10 w-10 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
              <HugeiconsIcon icon={Boxes} className="h-5 w-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">Pruebas de Calidad</span>
              <span className="text-xl font-black text-foreground">{metrics.pruebasCount} und</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter Options Card */}
      <Card className="border-border bg-card shadow-xs">
        <CardContent className="p-4 md:p-5 flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <HugeiconsIcon icon={Search01Icon} className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Buscar por notas, ID o usuario..."
              className="pl-9 h-10 rounded-xl border-border bg-background text-xs font-semibold"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="relative w-full md:w-48 shrink-0">
            <select
              className="appearance-none w-full h-10 rounded-xl border border-border bg-background pl-3 pr-10 text-xs font-bold focus:outline-none text-foreground cursor-pointer"
              value={motivoFilter}
              onChange={(e) => setMotivoFilter(e.target.value)}
            >
              <option value="all">Todos los Motivos</option>
              <option value="pruebas">Pruebas de Calidad</option>
              <option value="muestras">Muestras de Cliente</option>
              <option value="merma">Desperdicio / Merma</option>
              <option value="uso_interno">Uso Interno</option>
              <option value="otros">Otros Motivos</option>
            </select>
            <HugeiconsIcon icon={ArrowDown01Icon} className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          </div>

          <div className="relative w-full md:w-48 shrink-0">
            <select
              className="appearance-none w-full h-10 rounded-xl border border-border bg-background pl-3 pr-10 text-xs font-bold focus:outline-none text-foreground cursor-pointer"
              value={tipoFilter}
              onChange={(e) => setTipoFilter(e.target.value)}
            >
              <option value="all">Todos los Inventarios</option>
              <option value="articulo">Catálogo de Artículos</option>
              <option value="materia_prima">Materias Primas</option>
            </select>
            <HugeiconsIcon icon={ArrowDown01Icon} className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          </div>
        </CardContent>
      </Card>

      {/* Consumption Table List */}
      <Card className="border-border bg-card shadow-xs">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-muted/40 border-b border-border text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                  <th className="p-4 w-28">ID Consumo</th>
                  <th className="p-4">Fecha / Hora</th>
                  <th className="p-4">Motivo</th>
                  <th className="p-4">Inventario Afectado</th>
                  <th className="p-4 text-center">Ítems Dados de Baja</th>
                  <th className="p-4">Notas</th>
                  <th className="p-4 w-12 text-center">Detalle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {filteredConsumos.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-12 text-center text-muted-foreground">
                      No se encontraron registros de consumo interno.
                    </td>
                  </tr>
                ) : (
                  filteredConsumos.map((c) => {
                    const totalQty = c.items.reduce((sum, item) => sum + item.quantity, 0)
                    return (
                      <tr key={c.id} className="hover:bg-muted/10 transition-colors">
                        <td className="p-4 font-mono font-bold text-foreground">{c.id}</td>
                        <td className="p-4 text-muted-foreground">{c.date}</td>
                        <td className="p-4">
                          <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${getMotivoBadgeClass(c.reason)}`}>
                            {getMotivoText(c.reason)}
                          </span>
                        </td>
                        <td className="p-4">
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-foreground">
                            {c.type === "article" ? (
                              <>
                                <HugeiconsIcon icon={Boxes} className="h-3.5 w-3.5 text-primary" />
                                Artículos
                              </>
                            ) : (
                              <>
                                <HugeiconsIcon icon={IceCubesIcon} className="h-3.5 w-3.5 text-indigo-500" />
                                Materias Primas
                              </>
                            )}
                          </span>
                        </td>
                        <td className="p-4 text-center font-bold text-foreground">{totalQty} und</td>
                        <td className="p-4 text-muted-foreground max-w-xs truncate italic">
                          {c.notes ? `"${c.notes}"` : "Sin comentarios"}
                        </td>
                        <td className="p-4 text-center">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" className="h-8 w-8 p-0 rounded-lg hover:bg-muted">
                                <HugeiconsIcon icon={MoreHorizontalIcon} className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-40 rounded-xl bg-popover text-popover-foreground border-border">
                              <DropdownMenuItem
                                onClick={() => {
                                  setSelectedConsumo(c)
                                  setIsDetailOpen(true)
                                }}
                                className="cursor-pointer font-semibold text-xs py-2"
                              >
                                Ver Detalle Completo
                              </DropdownMenuItem>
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
        </CardContent>
      </Card>

      {/* Drawer: Consumo Interno Details */}
      <Sheet open={isDetailOpen} onOpenChange={setIsDetailOpen}>
        <SheetContent className="w-full sm:max-w-md md:max-w-lg border-l border-border bg-popover text-popover-foreground flex flex-col p-0 shadow-2xl">
          {selectedConsumo && (
            <>
              <SheetHeader className="p-6 border-b border-border/60 shrink-0 bg-muted/20">
                <SheetTitle className="text-base font-bold flex items-center justify-between w-full pr-6">
                  <span>Detalles de Consumo {selectedConsumo.id}</span>
                  <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${getMotivoBadgeClass(selectedConsumo.reason)}`}>
                    {getMotivoText(selectedConsumo.reason)}
                  </span>
                </SheetTitle>
                <SheetDescription className="text-xs text-muted-foreground mt-1">
                  Registrado el {selectedConsumo.date} por {selectedConsumo.user}
                </SheetDescription>
              </SheetHeader>

              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {/* Affected inventory indicator */}
                <div className="p-3 bg-muted/40 rounded-xl border border-border/60 flex items-center justify-between text-xs">
                  <span className="font-semibold text-muted-foreground">Inventario afectado:</span>
                  <span className="font-bold flex items-center gap-1 text-foreground">
                    {selectedConsumo.type === "article" ? (
                      <>
                        <HugeiconsIcon icon={Boxes} className="h-4 w-4 text-primary" />
                        Catálogo de Artículos
                      </>
                    ) : (
                      <>
                        <HugeiconsIcon icon={IceCubesIcon} className="h-4 w-4 text-indigo-500" />
                        Materias Primas
                      </>
                    )}
                  </span>
                </div>

                {/* Items grid */}
                <div className="space-y-3">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                    Ítems dados de baja
                  </span>
                  <div className="border border-border/60 rounded-xl overflow-hidden">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="bg-muted/40 border-b border-border/50 text-[10px] font-bold text-muted-foreground uppercase">
                          <th className="p-3">Elemento</th>
                          <th className="p-3 text-right">Cant. de Baja</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/40">
                        {selectedConsumo.items.map((item, idx) => (
                          <tr key={idx} className="text-foreground">
                            <td className="p-3">
                              <div className="font-bold">{item.name}</div>
                              <span className="text-[10px] text-muted-foreground font-mono uppercase">{item.sku}</span>
                            </td>
                            <td className="p-3 text-right font-bold text-rose-600 dark:text-rose-400">-{item.quantity} und</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Notes */}
                {selectedConsumo.notes && (
                  <div className="space-y-2">
                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                      Notas explicativas
                    </span>
                    <div className="p-3 bg-muted/20 rounded-xl border border-border/50 text-xs text-muted-foreground leading-relaxed italic">
                      "{selectedConsumo.notes}"
                    </div>
                  </div>
                )}
              </div>

              <div className="p-6 border-t border-border/60 shrink-0 bg-popover flex justify-end">
                <Button
                  onClick={() => setIsDetailOpen(false)}
                  className="rounded-xl h-10 text-xs font-semibold px-6"
                >
                  Cerrar
                </Button>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
    </PermissionGuard>
  )
}