"use client"

import React, { useState, useMemo } from "react"
import { toast } from "sonner"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  IceCubesIcon,
  Add01Icon,
  Edit02Icon,
  Delete02Icon,
  MoreHorizontalIcon,
  Search01Icon,
  Calendar01Icon,
  ArrowDown01Icon,
  UserIcon,
  AlertCircleIcon,
} from "@hugeicons/core-free-icons"

import { Button } from "@/components/ui/button"
import { PaginationControl } from "@/components/ui/pagination-control"
import { PermissionGuard } from "@/components/permission-guard"
import { usePermissions } from "@/hooks/usePermissions"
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
import { TableColumnToggle } from "@/components/ui/table-column-toggle"
import { api } from "@/lib/api"
import { formatToVETime } from "@/lib/utils"

// Raw Material Interface based on simplified Backend model
interface RawMaterial {
  id: string
  name: string
  description?: string | null
  unitOfMeasure: "unidad" | "centimetros" | "metros" | "mililitros" | "litros" | "gramos" | "kilogramos"
  minQuantity: number
  stockAvailable: number
  warning: boolean
  createdById: string
  createdBy?: {
    id: string
    firstName: string
    lastName: string
  }
  createdAt: string
  updatedAt: string
}

// Available Units of Measure labels & suffixes
const UNIT_SUFFIXES: Record<string, string> = {
  unidad: "und",
  centimetros: "cm",
  metros: "m",
  mililitros: "ml",
  litros: "l",
  gramos: "g",
  kilogramos: "kg",
}

const UNIT_LABELS: Record<string, string> = {
  unidad: "Unidad (und)",
  centimetros: "Centímetros (cm)",
  metros: "Metros (m)",
  mililitros: "Mililitros (ml)",
  litros: "Litros (l)",
  gramos: "Gramos (g)",
  kilogramos: "Kilogramos (kg)",
}

export default function MateriaPrimaPage() {
  const { can } = usePermissions()
  const [materials, setMaterials] = useState<RawMaterial[]>([])
  const [meta, setMeta] = useState<any>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")

  // Column config states
  const [columns, setColumns] = useState([
    { id: "name", label: "Insumo", visible: true },
    { id: "unitOfMeasure", label: "Unidad de Medida", visible: true },
    { id: "minQuantity", label: "Mínimo Requerido", visible: true },
    { id: "createdBy", label: "Registrado por", visible: true },
    { id: "createdAt", label: "Fecha Registro", visible: true },
  ])

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 5

  // Sheet states
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [isDetailOpen, setIsDetailOpen] = useState(false)
  const [formMode, setFormMode] = useState<"create" | "edit">("create")
  const [selectedMaterial, setSelectedMaterial] = useState<RawMaterial | null>(null)

  // Form states
  const [formName, setFormName] = useState("")
  const [formDescription, setFormDescription] = useState("")
  const [formUnitOfMeasure, setFormUnitOfMeasure] = useState<RawMaterial["unitOfMeasure"]>("unidad")
  const [formMinQuantity, setFormMinQuantity] = useState("")

  // Delete modal state
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [materialToDelete, setMaterialToDelete] = useState<RawMaterial | null>(null)

  // Fetch materials from API with pagination & search params
  const fetchMaterials = async (page: number, search: string) => {
    setIsLoading(true)
    try {
      const response = await api.get("/raw-materials", {
        params: {
          page,
          limit: itemsPerPage,
          search: search.trim() || undefined,
        },
      })
      if (response.data && response.data.meta) {
        setMaterials(response.data.data)
        setMeta(response.data.meta)
      } else {
        setMaterials(response.data)
        setMeta({
          total: response.data.length,
          totalPages: Math.ceil(response.data.length / itemsPerPage),
          page,
          limit: itemsPerPage,
        })
      }
    } catch (error) {
      console.log("Error al obtener las materias primas:", error)
    } finally {
      setIsLoading(false)
    }
  }

  // Debounced search fetch
  React.useEffect(() => {
    const delayDebounce = setTimeout(() => {
      fetchMaterials(currentPage, searchTerm)
    }, 300)
    return () => clearTimeout(delayDebounce)
  }, [searchTerm, currentPage])

  // Toggle column visibility
  const handleToggleColumn = (columnId: string) => {
    setColumns(
      columns.map((col) => (col.id === columnId ? { ...col, visible: !col.visible } : col))
    )
  }

  // Quick lookup helper for column visibility
  const isColVisible = (id: string) => {
    return columns.find((col) => col.id === id)?.visible ?? true
  }

  // Metrics (KPIs)
  const metrics = useMemo(() => {
    const total = meta?.total ?? materials.length
    const distinctUnits = new Set(materials.map((m) => m.unitOfMeasure)).size
    const lastCreated = materials[0]?.name || "Ninguno"
    return { total, distinctUnits, lastCreated }
  }, [materials, meta])

  // Reset page when search term changes
  React.useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm])

  const totalPages = meta?.totalPages ?? 1

  // Form actions
  const openCreateSheet = () => {
    setFormMode("create")
    setFormName("")
    setFormDescription("")
    setFormUnitOfMeasure("unidad")
    setFormMinQuantity("")
    setSelectedMaterial(null)
    setIsFormOpen(true)
  }

  const openEditSheet = (material: RawMaterial) => {
    setFormMode("edit")
    setSelectedMaterial(material)
    setFormName(material.name)
    setFormDescription(material.description || "")
    setFormUnitOfMeasure(material.unitOfMeasure)
    setFormMinQuantity(material.minQuantity.toString())
    setIsFormOpen(true)
  }

  const openDetailSheet = (material: RawMaterial) => {
    setSelectedMaterial(material)
    setIsDetailOpen(true)
  }

  // Save submit handler
  const handleSaveMaterial = async (e: React.FormEvent) => {
    e.preventDefault()

    const quantityNum = parseFloat(formMinQuantity)
    if (isNaN(quantityNum) || quantityNum < 0) {
      toast.error("Por favor, introduce una cantidad mínima válida mayor o igual a cero.")
      return
    }

    const payload = {
      name: formName.trim(),
      description: formDescription.trim() || null,
      unitOfMeasure: formUnitOfMeasure,
      minQuantity: quantityNum,
    }

    try {
      if (formMode === "create") {
        await api.post("/raw-materials", payload)
      } else if (formMode === "edit" && selectedMaterial) {
        await api.patch(`/raw-materials/${selectedMaterial.id}`, payload)
      }
      setIsFormOpen(false)
      fetchMaterials(currentPage, searchTerm)
    } catch (error) {
      console.log("Error al guardar la materia prima:", error)
    }
  }

  // Delete flow
  const openDeleteModal = (material: RawMaterial) => {
    setMaterialToDelete(material)
    setIsDeleteOpen(true)
  }

  const confirmDeleteMaterial = async () => {
    if (!materialToDelete) return
    try {
      await api.delete(`/raw-materials/${materialToDelete.id}`)
      setIsDeleteOpen(false)
      setMaterialToDelete(null)
      fetchMaterials(currentPage, searchTerm)
    } catch (error) {
      console.log("Error al eliminar la materia prima:", error)
    }
  }

  return (
    <PermissionGuard permission="raw_materials:read">
      <div className="flex-1 space-y-6 pb-12 animate-in fade-in duration-300">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground flex items-center gap-2">
              <HugeiconsIcon icon={IceCubesIcon} className="h-8 w-8 text-primary" />
              Materias Primas
            </h1>
            <p className="text-muted-foreground mt-1">
              Catálogo técnico de insumos de producción e ingredientes para tus artículos configurados.
            </p>
          </div>
          {can("raw_materials:write") && (
            <Button onClick={openCreateSheet} className="rounded-xl h-11 px-5 font-bold gap-2">
              <HugeiconsIcon icon={Add01Icon} className="h-5 w-5" />
              Nuevo Insumo
            </Button>
          )}
        </div>

        {/* Dashboard Cards / KPIs */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="border border-border bg-card shadow-sm hover:shadow transition-all duration-300">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium text-muted-foreground">Insumos Registrados</CardTitle>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/5 text-primary">
                <HugeiconsIcon icon={IceCubesIcon} className="h-5 w-5" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold tracking-tight text-foreground">{metrics.total}</div>
              <p className="text-xs text-muted-foreground mt-1">Total de insumos catalogados</p>
            </CardContent>
          </Card>

          <Card className="border border-border bg-card shadow-sm hover:shadow transition-all duration-300">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium text-muted-foreground">Unidades de Medida</CardTitle>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/5 text-indigo-600">
                <HugeiconsIcon icon={IceCubesIcon} className="h-5 w-5" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold tracking-tight text-foreground">{metrics.distinctUnits}</div>
              <p className="text-xs text-muted-foreground mt-1">Tipos de medidas utilizadas</p>
            </CardContent>
          </Card>

          <Card className="border border-border bg-card shadow-sm hover:shadow transition-all duration-300">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium text-muted-foreground">Último Insumo</CardTitle>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/5 text-emerald-600">
                <HugeiconsIcon icon={Calendar01Icon} className="h-5 w-5" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tracking-tight text-foreground truncate max-w-full">
                {metrics.lastCreated}
              </div>
              <p className="text-xs text-muted-foreground mt-1">Último material registrado</p>
            </CardContent>
          </Card>
        </div>

        {/* Main Table & Filters Card */}
        <Card className="border border-border bg-card shadow-sm">
          <CardHeader className="pb-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex flex-1 flex-col sm:flex-row gap-3 max-w-xl">
                {/* Search Box */}
                <div className="relative flex-1">
                  <HugeiconsIcon
                    icon={Search01Icon}
                    className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
                  />
                  <Input
                    placeholder="Buscar por nombre, descripción..."
                    className="pl-9 h-10 rounded-xl bg-background border-border"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
              </div>

              {/* Right Action buttons: Column config */}
              <div className="flex items-center gap-2 wrap shrink-0">
                <TableColumnToggle columns={columns} onToggle={handleToggleColumn} />
              </div>
            </div>
          </CardHeader>

          <CardContent className="pt-0">
            {isLoading ? (
              <div className="py-12 text-center text-muted-foreground animate-pulse">
                Cargando insumos...
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground text-xs uppercase font-medium">
                      {isColVisible("name") && <th scope="col" className="pb-3 pl-4">Insumo</th>}
                      {isColVisible("unitOfMeasure") && <th scope="col" className="pb-3 pl-2">Unidad de Medida</th>}
                      {isColVisible("minQuantity") && <th scope="col" className="pb-3">Mínimo Requerido</th>}
                      {isColVisible("createdBy") && <th scope="col" className="pb-3">Registrado por</th>}
                      {isColVisible("createdAt") && <th scope="col" className="pb-3 pr-6 hidden md:table-cell">Fecha Registro</th>}
                      <th scope="col" className="pb-3 text-right pr-4">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {materials.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-muted-foreground">
                          No se encontraron materias primas.
                        </td>
                      </tr>
                    ) : (
                      materials.map((material) => {
                        const suffix = UNIT_SUFFIXES[material.unitOfMeasure] || "und"

                        return (
                          <tr
                            key={material.id}
                            className="border-b border-border/60 hover:bg-muted/40 transition-colors group"
                          >
                            {isColVisible("name") && (
                              <td className="py-3.5 pl-4">
                                <div className="flex flex-col">
                                  <span className="font-semibold text-foreground text-sm leading-normal">
                                    {material.name}
                                  </span>
                                  {material.description && (
                                    <span className="text-[11px] text-muted-foreground font-normal line-clamp-1 max-w-[250px]">
                                      {material.description}
                                    </span>
                                  )}
                                </div>
                              </td>
                            )}
                            {isColVisible("unitOfMeasure") && (
                              <td className="py-3.5 pl-2">
                                <span className="inline-flex items-center rounded-full bg-muted/65 border border-border/50 px-2 py-0.5 text-xs font-semibold text-muted-foreground select-none">
                                  {UNIT_LABELS[material.unitOfMeasure] || material.unitOfMeasure}
                                </span>
                              </td>
                            )}
                            {isColVisible("minQuantity") && (
                              <td className="py-3.5 font-semibold text-foreground">
                                {material.minQuantity} <span className="text-xs text-muted-foreground font-medium">{suffix}</span>
                              </td>
                            )}
                            {isColVisible("createdBy") && (
                              <td className="py-3.5 text-muted-foreground font-medium">
                                {material.createdBy ? `${material.createdBy.firstName} ${material.createdBy.lastName}` : "Sistema"}
                              </td>
                            )}
                            {isColVisible("createdAt") && (
                              <td className="py-3.5 text-muted-foreground hidden md:table-cell pr-6">
                                {formatToVETime(material.createdAt)}
                              </td>
                            )}
                            <td className="py-3.5 text-right pr-4">
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" className="h-8 w-8 p-0 hover:bg-muted rounded-lg">
                                    <HugeiconsIcon icon={MoreHorizontalIcon} className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-40 border border-border bg-popover rounded-xl shadow-md p-1">
                                  <DropdownMenuItem
                                    onClick={() => openDetailSheet(material)}
                                    className="flex items-center gap-2 px-2.5 py-2 text-xs rounded-lg cursor-pointer hover:bg-muted"
                                  >
                                    <HugeiconsIcon icon={IceCubesIcon} className="h-4 w-4 text-muted-foreground" />
                                    Ficha Técnica
                                  </DropdownMenuItem>
                                  {can("raw_materials:write") && (
                                    <DropdownMenuItem
                                      onClick={() => openEditSheet(material)}
                                      className="flex items-center gap-2 px-2.5 py-2 text-xs rounded-lg cursor-pointer hover:bg-muted"
                                    >
                                      <HugeiconsIcon icon={Edit02Icon} className="h-4 w-4 text-muted-foreground" />
                                      Editar Insumo
                                    </DropdownMenuItem>
                                  )}
                                  {can("raw_materials:delete") && (
                                    <DropdownMenuItem
                                      onClick={() => openDeleteModal(material)}
                                      className="flex items-center gap-2 px-2.5 py-2 text-xs text-rose-600 rounded-lg cursor-pointer hover:bg-rose-500/10 focus:text-rose-600"
                                    >
                                      <HugeiconsIcon icon={Delete02Icon} className="h-4 w-4 text-muted-foreground" />
                                      Eliminar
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
            )}

            {/* Pagination bar */}
            {!isLoading && meta && meta.totalPages > 1 && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-6 pt-4 border-t border-border/60">
                <span className="text-xs text-muted-foreground">
                  Mostrando{" "}
                  <span className="font-medium text-foreground">
                    {((currentPage - 1) * itemsPerPage + 1)}
                  </span>{" "}
                  a{" "}
                  <span className="font-medium text-foreground">
                    {Math.min(meta.total, currentPage * itemsPerPage)}
                  </span>{" "}
                  de <span className="font-medium text-foreground">{meta.total}</span> materias primas
                </span>

                <PaginationControl
                  currentPage={currentPage}
                  totalPages={meta.totalPages}
                  onPageChange={setCurrentPage}
                />
              </div>
            )}
          </CardContent>
        </Card>

        {/* Sheet Form (Create / Edit Material) */}
        <Sheet open={isFormOpen} onOpenChange={setIsFormOpen}>
          <SheetContent side="right" className="w-full sm:max-w-md border-l border-border bg-popover text-popover-foreground">
            <SheetHeader className="pb-4 border-b border-border/60">
              <SheetTitle className="text-lg font-bold flex items-center gap-2">
                <HugeiconsIcon icon={formMode === "create" ? Add01Icon : Edit02Icon} className="text-primary h-5 w-5" />
                {formMode === "create" ? "Nuevo Insumo" : "Editar Insumo"}
              </SheetTitle>
              <SheetDescription>
                Introduce los detalles de la materia prima y su cantidad mínima requerida.
              </SheetDescription>
            </SheetHeader>

            <form onSubmit={handleSaveMaterial} className="space-y-4 py-6 px-6 -mx-6 overflow-y-auto max-h-[calc(100vh-180px)]">
              <div className="space-y-2 px-6">
                <label htmlFor="matNombre" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                  Nombre de Insumo *
                </label>
                <Input
                  id="matNombre"
                  placeholder="Ej. Vinil Autoadhesivo Rojo"
                  className="h-10 rounded-xl border-border bg-background text-sm font-semibold"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2 px-6">
                <label htmlFor="matDesc" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                  Descripción
                </label>
                <textarea
                  id="matDesc"
                  placeholder="Escribe características adicionales, marca, proveedor..."
                  className="w-full min-h-[80px] p-3 text-sm rounded-xl border border-border bg-background focus:outline-none focus:ring-1 focus:ring-primary/40 focus:border-primary resize-y"
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value || "")}
                />
              </div>

              <div className="space-y-2 px-6">
                <label htmlFor="matUnit" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                  Unidad de Medida *
                </label>
                <div className="relative">
                  <select
                    id="matUnit"
                    className="appearance-none w-full h-10 rounded-xl border border-border bg-background pl-3 pr-10 text-sm focus:outline-none focus:ring-1 focus:ring-primary/40 text-muted-foreground cursor-pointer"
                    value={formUnitOfMeasure}
                    onChange={(e) => setFormUnitOfMeasure(e.target.value as RawMaterial["unitOfMeasure"])}
                  >
                    {Object.entries(UNIT_LABELS).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <HugeiconsIcon
                    icon={ArrowDown01Icon}
                    className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none"
                  />
                </div>
              </div>

              <div className="space-y-2 px-6">
                <label htmlFor="matMin" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                  Cantidad Mínima *
                </label>
                <Input
                  id="matMin"
                  type="number"
                  step="any"
                  placeholder="0"
                  className="h-10 rounded-xl border-border bg-background"
                  value={formMinQuantity}
                  onChange={(e) => setFormMinQuantity(e.target.value)}
                  required
                />
              </div>

              <div className="pt-4 border-t border-border/60 flex items-center justify-end gap-2 px-6">
                <Button
                  type="button"
                  variant="ghost"
                  className="rounded-xl h-10 px-4"
                  onClick={() => setIsFormOpen(false)}
                >
                  Cancelar
                </Button>
                <Button type="submit" className="rounded-xl h-10 px-6">
                  Guardar Material
                </Button>
              </div>
            </form>
          </SheetContent>
        </Sheet>

        {/* Sheet Detail View (Ficha Técnica) */}
        <Sheet open={isDetailOpen} onOpenChange={setIsDetailOpen}>
          <SheetContent side="right" className="w-full sm:max-w-md border-l border-border bg-popover text-popover-foreground">
            <SheetHeader className="pb-4 border-b border-border/60">
              <SheetTitle className="text-lg font-bold flex items-center gap-2">
                <HugeiconsIcon icon={IceCubesIcon} className="text-primary h-5 w-5" />
                Ficha Técnica de Materia Prima
              </SheetTitle>
              <SheetDescription>
                Especificaciones y cantidad mínima configurada.
              </SheetDescription>
            </SheetHeader>

            {selectedMaterial && (
              <div className="py-6 space-y-6 px-6 -mx-6 overflow-y-auto max-h-[calc(100vh-140px)]">
                {/* Header profile summary */}
                <div className="flex flex-col items-center text-center space-y-3 bg-muted/20 border border-border/50 rounded-2xl p-6 mx-6 shadow-xs">
                  <div className="h-16 w-16 rounded-2xl flex items-center justify-center border shadow-xs bg-primary/10 text-primary border-primary/20">
                    <HugeiconsIcon icon={IceCubesIcon} className="h-8 w-8" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-foreground">{selectedMaterial.name}</h3>
                  </div>
                </div>

                {/* Technical breakdown cards */}
                <div className="space-y-3 px-6 text-sm">
                  <div className="p-3.5 rounded-xl border border-border/50 bg-background/50">
                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                      Descripción del Insumo
                    </span>
                    <p className="text-foreground font-medium mt-0.5 leading-relaxed">
                      {selectedMaterial.description || "No se ha proporcionado una descripción para este material."}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3.5 rounded-xl border border-border/50 bg-background/50">
                      <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                        Unidad de Medida
                      </span>
                      <span className="text-foreground font-semibold mt-0.5 block capitalize">
                        {UNIT_LABELS[selectedMaterial.unitOfMeasure] || selectedMaterial.unitOfMeasure}
                      </span>
                    </div>

                    <div className="p-3.5 rounded-xl border border-border/50 bg-background/50">
                      <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                        Mínimo Requerido
                      </span>
                      <span className="text-foreground font-extrabold text-base mt-0.5 block flex items-baseline gap-1">
                        {selectedMaterial.minQuantity}
                        <span className="text-xs text-muted-foreground font-semibold">
                          {UNIT_SUFFIXES[selectedMaterial.unitOfMeasure] || "und"}
                        </span>
                      </span>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl border border-border/50 bg-background/50 flex items-center gap-2">
                    <HugeiconsIcon icon={UserIcon} className="h-5 w-5 text-muted-foreground" />
                    <div className="space-y-0.5">
                      <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                        Registrado por
                      </span>
                      <span className="text-foreground font-medium">
                        {selectedMaterial.createdBy ? `${selectedMaterial.createdBy.firstName} ${selectedMaterial.createdBy.lastName}` : "Sistema"}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3.5 rounded-xl border border-border/50 bg-background/50 flex items-center gap-2">
                      <HugeiconsIcon icon={Calendar01Icon} className="h-5 w-5 text-muted-foreground" />
                      <div className="space-y-0.5">
                        <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                          Fecha Registro
                        </span>
                        <span className="text-foreground font-medium text-xs">
                          {formatToVETime(selectedMaterial.createdAt)}
                        </span>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl border border-border/50 bg-background/50 flex items-center gap-2">
                      <HugeiconsIcon icon={Calendar01Icon} className="h-5 w-5 text-muted-foreground" />
                      <div className="space-y-0.5">
                        <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                          Última Actualización
                        </span>
                        <span className="text-foreground font-medium text-xs">
                          {formatToVETime(selectedMaterial.updatedAt)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Actions Footer */}
                <div className="pt-6 border-t border-border/60 flex items-center justify-end gap-2 px-6">
                  <Button
                    variant="outline"
                    className="rounded-xl h-10 px-4 border-border"
                    onClick={() => setIsDetailOpen(false)}
                  >
                    Cerrar
                  </Button>
                  <Button
                    className="rounded-xl h-10 px-5 gap-2"
                    onClick={() => {
                      setIsDetailOpen(false)
                      openEditSheet(selectedMaterial)
                    }}
                  >
                    <HugeiconsIcon icon={Edit02Icon} className="h-4 w-4" />
                    Editar Ficha
                  </Button>
                </div>
              </div>
            )}
          </SheetContent>
        </Sheet>

        {/* Delete Confirmation Modal */}
        {isDeleteOpen && materialToDelete && (
          <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in-0 duration-150">
            <div className="bg-popover border border-border rounded-2xl shadow-xl w-full max-w-md p-6 space-y-6 text-popover-foreground scale-in animate-in duration-200">
              <div className="flex items-start gap-4">
                <div className="h-10 w-10 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0">
                  <HugeiconsIcon icon={Delete02Icon} className="h-5 w-5" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-base font-bold text-foreground">¿Eliminar materia prima?</h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Estás a punto de eliminar permanentemente la materia prima{" "}
                    <span className="font-semibold text-foreground">
                      "{materialToDelete.name}"
                    </span>
                    . Esto podría afectar el cálculo de insumos de tus artículos configurados.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  className="rounded-xl h-10 px-4"
                  onClick={() => {
                    setIsDeleteOpen(false)
                    setMaterialToDelete(null)
                  }}
                >
                  Cancelar
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  className="rounded-xl h-10 px-5 bg-rose-600 hover:bg-rose-700 text-white border-0"
                  onClick={confirmDeleteMaterial}
                >
                  Eliminar Permanentemente
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </PermissionGuard>
  )
}
