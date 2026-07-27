"use client"

import React, { useState, useEffect, useMemo } from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Add01Icon,
  AlertCircleIcon,
  ArrowDown01Icon,
  Delete02Icon,
  Tick02Icon,
} from "@hugeicons/core-free-icons"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { api } from "@/lib/api"
import { ImageUploadOptimizer } from "@/components/ImageUploadOptimizer"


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

interface ArticleComponent {
  id?: string
  componentId: string
  quantity: number
  component?: {
    id: string
    sku: string
    name: string
  }
}

export interface Article {
  id: string
  sku: string
  name: string
  description?: string | null
  type: "PRODUCT" | "SERVICE" | "RAW_MATERIAL"
  status: "active" | "inactive"
  imageUrl?: string | null
  categoryId: string | null
  category?: {
    id: string
    name: string
  }
  rawMaterials?: ArticleRawMaterial[]
  components?: ArticleComponent[]
  createdAt?: string
  updatedAt?: string
}

interface Category {
  id: string
  name: string
  status: "active" | "inactive"
}

interface RawMaterial {
  id: string
  sku: string
  name: string
  unitOfMeasure: string
  stockAvailable?: number
}

const UNIT_SUFFIXES: Record<string, string> = {
  unidad: "und",
  centimetros: "cm",
  metros: "m",
  mililitros: "ml",
  litros: "l",
  gramos: "g",
  kilogramos: "kg",
}

interface ArticleFormProps {
  initialData?: Article | null
  onSuccess?: () => void
  onCancel?: () => void
}

export function ArticleForm({ initialData, onSuccess, onCancel }: ArticleFormProps) {
  const isEditMode = !!initialData

  const [categories, setCategories] = useState<Category[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState("")

  // Form states
  const [formSku, setFormSku] = useState("")
  const [formNombre, setFormNombre] = useState("")
  const [formDescripcion, setFormDescripcion] = useState("")
  const [formCategoryId, setFormCategoryId] = useState("")
  const [formType, setFormType] = useState<"PRODUCT" | "SERVICE" | "RAW_MATERIAL">("PRODUCT")
  const [formStatus, setFormStatus] = useState<"active" | "inactive">("active")
  const [formImagenUrl, setFormImagenUrl] = useState("")
  const [selectedImageBlob, setSelectedImageBlob] = useState<Blob | null>(null)
  const [isImageCleared, setIsImageCleared] = useState(false)

  // Dynamic composition lists in form
  const [formMaterials, setFormMaterials] = useState<{ rawMaterialId: string; quantity: number }[]>([])
  const [formArticles, setFormArticles] = useState<{ componentId: string; quantity: number }[]>([])

  // Load categories on mount & populate form if edit mode
  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true)
      try {
        const catRes = await api.get("/categories")
        setCategories(catRes.data.filter((c: Category) => c.status === "active"))
      } catch (err) {
        console.log("Error al cargar catálogos:", err)
        setErrorMsg("Error al cargar los catálogos desde el servidor.")
      } finally {
        setIsLoading(false)
      }
    }
    fetchData()
  }, [])

  // Set form fields when initialData changes
  useEffect(() => {
    if (initialData) {
      setFormSku(initialData.sku)
      setFormNombre(initialData.name)
      setFormDescripcion(initialData.description || "")
      setFormCategoryId(initialData.categoryId || "")
      setFormType(initialData.type)
      setFormStatus(initialData.status)
      setFormImagenUrl(initialData.imageUrl || "")
      setSelectedImageBlob(null)
      setIsImageCleared(false)

      setFormMaterials(
        initialData.rawMaterials?.map((m) => ({
          rawMaterialId: m.rawMaterialId,
          quantity: m.quantity,
        })) || []
      )
      setFormArticles(
        initialData.components?.map((c) => ({
          componentId: c.componentId,
          quantity: c.quantity,
        })) || []
      )
    } else {
      // Reset form if initialData becomes null (e.g. switching to create)
      setFormSku("")
      setFormNombre("")
      setFormDescripcion("")
      setFormCategoryId("")
      setFormType("PRODUCT")
      setFormStatus("active")
      setFormImagenUrl("")
      setSelectedImageBlob(null)
      setIsImageCleared(false)
      setFormMaterials([])
      setFormArticles([])
    }
    setErrorMsg("")
  }, [initialData])

  // Material Recipe Handlers
  const handleAddMaterialRow = () => {
    setFormMaterials([...formMaterials, { rawMaterialId: "", quantity: 1 }])
  }

  const handleRemoveMaterialRow = (index: number) => {
    setFormMaterials(formMaterials.filter((_, i) => i !== index))
  }

  const handleUpdateMaterialRow = (index: number, key: "rawMaterialId" | "quantity", value: string | number) => {
    setFormMaterials(
      formMaterials.map((row, i) => {
        if (i === index) {
          if (key === "quantity") {
            const num = parseFloat(value as string)
            return { ...row, quantity: isNaN(num) ? 0 : num }
          }
          if (key === "rawMaterialId") {
            return { ...row, rawMaterialId: String(value) }
          }
        }
        return row
      })
    )
  }

  // Article Component Handlers
  const handleAddArticleRow = () => {
    setFormArticles([...formArticles, { componentId: "", quantity: 1 }])
  }

  const handleRemoveArticleRow = (index: number) => {
    setFormArticles(formArticles.filter((_, i) => i !== index))
  }

  const handleUpdateArticleRow = (index: number, key: "componentId" | "quantity", value: string | number) => {
    setFormArticles(
      formArticles.map((row, i) => {
        if (i === index) {
          if (key === "quantity") {
            const num = parseFloat(value as string)
            return { ...row, quantity: isNaN(num) ? 0 : num }
          }
          if (key === "componentId") {
            return { ...row, componentId: String(value) }
          }
        }
        return row
      })
    )
  }

  // Form validation memo
  const isFormValid = useMemo(() => {
    if (!formNombre.trim() || !formSku.trim()) return false
    if (formType !== "RAW_MATERIAL" && !formCategoryId) return false
    if (formType === "RAW_MATERIAL") {
      if (!formMaterials[0]?.rawMaterialId || !formMaterials[0]?.quantity || formMaterials[0].quantity <= 0) {
        return false
      }
    }
    return true
  }, [formNombre, formSku, formType, formCategoryId, formMaterials])

  // Save handler
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isFormValid) return
    setErrorMsg("")
    setIsSubmitting(true)

    try {
      let imageUrl = formImagenUrl
      // 1. Upload image if selected
      if (selectedImageBlob) {
        const formData = new FormData()
        formData.append("file", selectedImageBlob, "article.jpg")
        const uploadRes = await api.post("/upload/single", formData, {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        })
        imageUrl = "/" + uploadRes.data.path
      } else if (isImageCleared) {
        imageUrl = ""
      }

      // 2. Build payload
      const payload: any = {
        sku: formSku.trim().toUpperCase(),
        name: formNombre.trim(),
        description: formDescripcion.trim() || null,
        type: formType,
        status: formStatus,
        imageUrl: imageUrl || null,
        categoryId: formCategoryId || null,
      }

      if (formType === "PRODUCT") {
        payload.rawMaterials = formMaterials
          .filter((m) => m.rawMaterialId)
          .map((m) => ({
            rawMaterialId: m.rawMaterialId,
            quantity: m.quantity,
          }))
        payload.components = formArticles
          .filter((c) => c.componentId)
          .map((c) => ({
            componentId: c.componentId,
            quantity: c.quantity,
          }))
      } else if (formType === "RAW_MATERIAL") {
        payload.rawMaterials = formMaterials
          .filter((m) => m.rawMaterialId)
          .map((m) => ({
            rawMaterialId: m.rawMaterialId,
            quantity: m.quantity,
          }))
        payload.components = []
      } else {
        payload.rawMaterials = []
        payload.components = []
      }

      // 3. Save (POST or PATCH)
      if (isEditMode && initialData) {
        await api.patch(`/articles/${initialData.id}`, payload)
      } else {
        await api.post("/articles", payload)
      }

      // 4. Trigger Success Callback
      if (onSuccess) {
        onSuccess()
      }
    } catch (err: any) {
      console.log("Error al guardar el artículo:", err)
      const errorDetail = err.response?.data?.message
      setErrorMsg(
        Array.isArray(errorDetail)
          ? errorDetail.join(", ")
          : errorDetail || "Error al guardar el artículo. Por favor verifica los datos."
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isLoading) {
    return <div className="py-12 text-center text-muted-foreground">Cargando catálogos y datos...</div>
  }

  return (
    <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Left column: inputs & components */}
      <div className="lg:col-span-2 space-y-6">
        {/* Card 1: Datos del Artículo */}
        <Card className="border border-border bg-card shadow-sm animate-in fade-in-50 duration-300">
          <CardHeader className="pb-3 border-b border-border/50">
            <CardTitle className="text-sm font-bold text-foreground uppercase tracking-wider">
              Datos del Artículo
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* SKU */}
              <div className="space-y-1.5">
                <label htmlFor="sku" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                  Código SKU / Referencia *
                </label>
                <Input
                  id="sku"
                  placeholder="Ej. ART-TAZ-BLA"
                  className="h-11 rounded-xl border-border bg-background text-sm font-bold text-foreground uppercase"
                  value={formSku}
                  onChange={(e) => setFormSku(e.target.value)}
                  required
                />
              </div>

              {/* Nombre */}
              <div className="space-y-1.5">
                <label htmlFor="nombre" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                  Nombre del Artículo *
                </label>
                <Input
                  id="nombre"
                  placeholder="Ej. Taza Sublimada de Cerámica"
                  className="h-11 rounded-xl border-border bg-background text-sm font-bold text-foreground"
                  value={formNombre}
                  onChange={(e) => setFormNombre(e.target.value)}
                  required
                />
              </div>
            </div>

            {/* Descripcion */}
            <div className="space-y-1.5">
              <label htmlFor="descripcion" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                Descripción
              </label>
              <textarea
                id="descripcion"
                placeholder="Ingresa especificaciones comerciales, detalles del producto..."
                className="w-full min-h-[80px] p-3 text-sm rounded-xl border border-border bg-background focus:outline-none focus:ring-1 focus:ring-primary/40 focus:border-primary resize-y"
                value={formDescripcion}
                onChange={(e) => setFormDescripcion(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Categoría */}
              <div className="space-y-1.5">
                <label htmlFor="artCat" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                  Categoría {formType !== "RAW_MATERIAL" && "*"}
                </label>
                <div className="relative">
                  <select
                    id="artCat"
                    className="appearance-none w-full h-11 rounded-xl border border-border bg-background pl-3 pr-10 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-primary/40 text-foreground cursor-pointer"
                    value={formCategoryId}
                    onChange={(e) => setFormCategoryId(e.target.value)}
                    required={formType !== "RAW_MATERIAL"}
                  >
                    <option value="">Seleccionar categoría</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <HugeiconsIcon icon={ArrowDown01Icon} className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                </div>
              </div>

              {/* Tipo de Artículo */}
              <div className="space-y-1.5">
                <label htmlFor="artTipo" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                  Tipo de Artículo *
                </label>
                <div className="relative">
                  <select
                    id="artTipo"
                    className="appearance-none w-full h-11 rounded-xl border border-border bg-background pl-3 pr-10 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-primary/40 text-foreground cursor-pointer"
                    value={formType}
                    onChange={(e) => {
                      const newType = e.target.value as any
                      setFormType(newType)
                      if (newType === "RAW_MATERIAL" && formMaterials.length !== 1) {
                        setFormMaterials([{ rawMaterialId: "", quantity: 1 }])
                      }
                    }}
                    required
                  >
                    <option value="PRODUCT">PRODUCTO</option>
                    <option value="SERVICE">SERVICIO</option>
                    <option value="RAW_MATERIAL">MATERIA PRIMA (EMPAQUE)</option>
                  </select>
                  <HugeiconsIcon icon={ArrowDown01Icon} className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Card 2: B.O.M / Recipe lists (Only for PRODUCT) */}
        {formType === "PRODUCT" && (
          <Card className="border border-border bg-card shadow-sm animate-in slide-in-from-bottom-4 duration-300 !overflow-visible">
            <CardHeader className="pb-3 border-b border-border/50">
              <CardTitle className="text-sm font-bold text-foreground uppercase tracking-wider flex items-center gap-1.5">
                Fórmula / Receta (BOM)
              </CardTitle>
            </CardHeader>

            <CardContent className="pt-5 space-y-6">
              {/* 1. Raw Materials list */}
              <div className="space-y-3">
                <div className="flex justify-between items-center pb-1 border-b border-border/40">
                  <span className="text-xs font-bold text-foreground">Insumos de Materia Prima</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAddMaterialRow}
                    className="h-8 rounded-lg text-[11px] font-semibold border-border gap-1"
                  >
                    <HugeiconsIcon icon={Add01Icon} className="h-3.5 w-3.5" />
                    Agregar Insumo
                  </Button>
                </div>

                {formMaterials.length === 0 ? (
                  <div className="text-center py-6 border border-dashed border-border rounded-xl text-xs text-muted-foreground">
                    No hay insumos de materia prima asociados en esta receta.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {formMaterials.map((row, idx) => {
                      const existingMaterial = initialData?.rawMaterials?.find(
                        (m) => m.rawMaterialId === row.rawMaterialId
                      )
                      return (
                        <div key={idx} className="flex items-center gap-2.5 bg-muted/30 p-2.5 rounded-xl border border-border/40">
                          {/* Material SearchableSelect */}
                          <div className="flex-1">
                            <SearchableSelect
                              fetchUrl="/raw-materials"
                              placeholder="Buscar insumo..."
                              valueKey="id"
                              labelKey="name"
                              value={row.rawMaterialId}
                              initialValue={row.rawMaterialId || undefined}
                              initialLabel={existingMaterial?.rawMaterial?.name}
                              onChange={(value) => handleUpdateMaterialRow(idx, "rawMaterialId", value)}
                              renderOption={(item) => (
                                <span className="flex justify-between w-full">
                                  <span className="font-medium">{item.name}</span>
                                  <span className="text-xs text-muted-foreground ml-2">
                                    {item.stockAvailable ?? 0} {UNIT_SUFFIXES[item.unitOfMeasure] || item.unitOfMeasure}
                                  </span>
                                </span>
                              )}
                            />
                          </div>

                          {/* Quantity Input */}
                          <div className="w-28 flex items-center gap-1.5">
                            <Input
                              type="number"
                              step="any"
                              placeholder="0.00"
                              className="h-9 rounded-lg text-xs font-bold text-center border-border bg-background text-foreground"
                              value={row.quantity}
                              onChange={(e) => handleUpdateMaterialRow(idx, "quantity", e.target.value)}
                            />
                            <span className="text-[10px] text-muted-foreground font-semibold uppercase min-w-[30px]">
                              und
                            </span>
                          </div>

                          {/* Delete button */}
                          <Button
                            type="button"
                            variant="ghost"
                            onClick={() => handleRemoveMaterialRow(idx)}
                            className="h-9 w-9 p-0 rounded-lg text-muted-foreground hover:text-rose-600 hover:bg-rose-500/10 shrink-0"
                          >
                            <HugeiconsIcon icon={Delete02Icon} className="h-4 w-4" />
                          </Button>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* 2. Sub-Articles list */}
              <div className="space-y-3 pt-3 border-t border-border/50">
                <div className="flex justify-between items-center pb-1 border-b border-border/40">
                  <span className="text-xs font-bold text-foreground">Artículos Componentes Requeridos</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleAddArticleRow}
                    className="h-8 rounded-lg text-[11px] font-semibold border-border gap-1"
                  >
                    <HugeiconsIcon icon={Add01Icon} className="h-3.5 w-3.5" />
                    Agregar Componente
                  </Button>
                </div>

                {formArticles.length === 0 ? (
                  <div className="text-center py-6 border border-dashed border-border rounded-xl text-xs text-muted-foreground">
                    No hay artículos componentes asociados en esta receta.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {formArticles.map((row, idx) => {
                      const existingComponent = initialData?.components?.find(
                        (c) => c.componentId === row.componentId
                      )
                      return (
                        <div key={idx} className="flex items-center gap-2.5 bg-muted/30 p-2.5 rounded-xl border border-border/40">
                          {/* Article SearchableSelect */}
                          <div className="flex-1">
                            <SearchableSelect
                              fetchUrl="/articles"
                              placeholder="Buscar artículo componente..."
                              valueKey="id"
                              labelKey="name"
                              extraParams={{ type: "PRODUCT" }}
                              value={row.componentId}
                              initialValue={row.componentId || undefined}
                              initialLabel={existingComponent?.component?.name}
                              onChange={(value) => handleUpdateArticleRow(idx, "componentId", value)}
                              renderOption={(item) => (
                                <span className="flex justify-between w-full">
                                  <span className="font-medium">{item.name}</span>
                                  <span className="text-xs text-muted-foreground ml-2">{item.sku}</span>
                                </span>
                              )}
                            />
                          </div>

                          {/* Quantity Input */}
                          <div className="w-28 flex items-center gap-1.5">
                            <Input
                              type="number"
                              placeholder="1"
                              className="h-9 rounded-lg text-xs font-bold text-center border-border bg-background text-foreground"
                              value={row.quantity}
                              onChange={(e) => handleUpdateArticleRow(idx, "quantity", e.target.value)}
                            />
                            <span className="text-[10px] text-muted-foreground font-semibold uppercase min-w-[30px]">
                              und
                            </span>
                          </div>

                          {/* Delete button */}
                          <Button
                            type="button"
                            variant="ghost"
                            onClick={() => handleRemoveArticleRow(idx)}
                            className="h-9 w-9 p-0 rounded-lg text-muted-foreground hover:text-rose-600 hover:bg-rose-500/10 shrink-0"
                          >
                            <HugeiconsIcon icon={Delete02Icon} className="h-4.5 w-4.5" />
                          </Button>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Card 2: Raw Material configuration (Only for RAW_MATERIAL) */}
        {formType === "RAW_MATERIAL" && (
          <Card className="border border-border bg-card shadow-sm animate-in slide-in-from-bottom-4 duration-300">
            <CardHeader className="pb-3 border-b border-border/50">
              <CardTitle className="text-sm font-bold text-foreground uppercase tracking-wider">
                Materia Prima Asociada (Empaque)
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-5 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Materia Prima Base */}
                <div className="space-y-1.5">
                  <label htmlFor="baseRawMaterial" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1">
                    Materia Prima Base *
                  </label>
                  <SearchableSelect
                    fetchUrl="/raw-materials"
                    placeholder="Buscar materia prima..."
                    valueKey="id"
                    labelKey="name"
                    value={formMaterials[0]?.rawMaterialId || ""}
                    initialValue={formMaterials[0]?.rawMaterialId || undefined}
                    initialLabel={initialData?.rawMaterials?.[0]?.rawMaterial?.name}
                    onChange={(val) => {
                      setFormMaterials([{ rawMaterialId: val, quantity: formMaterials[0]?.quantity || 1 }])
                    }}
                  />
                </div>

                {/* Cantidad/Multiplier */}
                <div className="space-y-1.5">
                  <label htmlFor="packQuantity" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                    Cantidad por Empaque *
                  </label>
                  <div className="flex items-center gap-2">
                    <Input
                      id="packQuantity"
                      type="number"
                      step="any"
                      placeholder="Ej. 200"
                      className="h-11 rounded-xl border-border bg-background text-sm font-bold text-foreground"
                      value={formMaterials[0]?.quantity || ""}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value)
                        setFormMaterials([
                          {
                            rawMaterialId: formMaterials[0]?.rawMaterialId || "",
                            quantity: isNaN(val) ? 0 : val,
                          },
                        ])
                      }}
                      required
                    />
                    <span className="text-xs font-bold text-muted-foreground uppercase min-w-[40px]">
                      und
                    </span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Right column: image, status select, save button */}
      <div className="space-y-6 lg:col-span-1">
        <Card className="border border-border bg-card shadow-sm sticky top-6">
          <CardHeader className="pb-3 border-b border-border/50">
            <CardTitle className="text-sm font-bold text-foreground uppercase tracking-wider">
              Imagen y Estado comercial
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-5 space-y-5">
            {/* Image Upload */}
            <div className="space-y-2">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                Fotografía del Artículo
              </span>
              <ImageUploadOptimizer
                width={1024}
                height={1024}
                value={formImagenUrl}
                onChange={(blob, previewUrl, isCleared) => {
                  setSelectedImageBlob(blob)
                  setIsImageCleared(isCleared)
                  if (previewUrl) {
                    setFormImagenUrl(previewUrl)
                  } else if (isCleared) {
                    setFormImagenUrl("")
                  }
                }}
              />
            </div>

            {/* Status Select */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                Estado Comercial
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setFormStatus("active")}
                  className={`flex-1 flex items-center justify-center gap-2 h-10 rounded-xl border text-xs font-semibold transition-all ${
                    formStatus === "active"
                      ? "border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 shadow-xs"
                      : "border-border bg-background hover:bg-muted text-muted-foreground"
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full bg-emerald-500 ${
                      formStatus === "active" ? "animate-pulse" : ""
                    }`}
                  />
                  Habilitado
                </button>
                <button
                  type="button"
                  onClick={() => setFormStatus("inactive")}
                  className={`flex-1 flex items-center justify-center gap-2 h-10 rounded-xl border text-xs font-semibold transition-all ${
                    formStatus === "inactive"
                      ? "border-muted-foreground/60 bg-muted/20 text-foreground shadow-xs"
                      : "border-border bg-background hover:bg-muted text-muted-foreground"
                  }`}
                >
                  <span className="h-2 w-2 rounded-full bg-muted-foreground/60" />
                  Desactivado
                </button>
              </div>
            </div>

            <div className="p-3 bg-muted/40 rounded-xl border border-border/50 text-[11px] text-muted-foreground leading-relaxed">
              <span className="font-bold text-foreground block mb-0.5">ℹ️ Nota de Existencias:</span>
              Este catálogo actúa únicamente como plantilla de artículos. Las existencias físicas, stock mínimo y valoración económica se configurarán al ingresar lotes en la sección de **Inventario**.
            </div>

            {/* Error Message */}
            {errorMsg && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-400 rounded-xl text-xs flex items-start gap-2.5">
                <HugeiconsIcon icon={AlertCircleIcon} className="h-4.5 w-4.5 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Action Buttons */}
            <div className="pt-2 space-y-2">
              <Button
                type="submit"
                className="w-full h-11 rounded-xl font-bold text-sm tracking-wide shadow-sm gap-2"
                disabled={!isFormValid || isSubmitting}
              >
                <HugeiconsIcon icon={Tick02Icon} className="h-4.5 w-4.5" />
                {isSubmitting ? "Guardando..." : isEditMode ? "Guardar Cambios" : "Crear Artículo"}
              </Button>

              {onCancel && (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full h-11 rounded-xl border-border text-sm font-semibold"
                  onClick={onCancel}
                >
                  Cancelar
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </form>
  )
}
