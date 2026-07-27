"use client"

import React, { useState, useEffect } from "react"
import { toast } from "sonner"
import { useRouter } from "next/navigation"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Add01Icon,
  Edit02Icon,
  Delete02Icon,
  Search01Icon,
  EyeIcon,
  AlertCircleIcon,
  User03Icon,
  RefreshIcon
} from "@hugeicons/core-free-icons"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
  SheetClose
} from "@/components/ui/sheet"
import { api } from "@/lib/api"

interface Customer {
  id: string
  fullName: string
  cedula: string | null
  phone: string | null
  createdAt: string
}

export default function CustomersPage() {
  const router = useRouter()
  
  // List states
  const [customers, setCustomers] = useState<Customer[]>([])
  const [search, setSearch] = useState("")
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Drawer / Form States
  const [isSheetOpen, setIsSheetOpen] = useState(false)
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null)
  const [fullName, setFullName] = useState("")
  const [cedula, setCedula] = useState("")
  const [phone, setPhone] = useState("")
  const [formError, setFormError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  // Delete Confirmation States
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [customerToDelete, setCustomerToDelete] = useState<Customer | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  // Fetch customers
  const fetchCustomers = async (query = "") => {
    try {
      setIsLoading(true)
      setError(null)
      const url = query.trim() ? `/customers?search=${encodeURIComponent(query)}` : "/customers"
      const res = await api.get(url)
      setCustomers(res.data)
    } catch (err: any) {
      setError("Error al cargar los clientes de la base de datos.")
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchCustomers(search)
    }, 300) // Debounce
    return () => clearTimeout(timer)
  }, [search])

  const handleOpenCreate = () => {
    setSelectedCustomer(null)
    setFullName("")
    setCedula("")
    setPhone("")
    setFormError(null)
    setIsSheetOpen(true)
  }

  const handleOpenEdit = (customer: Customer) => {
    setSelectedCustomer(customer)
    setFullName(customer.fullName)
    setCedula(customer.cedula || "")
    setPhone(customer.phone || "")
    setFormError(null)
    setIsSheetOpen(true)
  }

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!fullName.trim()) {
      setFormError("El nombre completo es requerido.")
      return
    }

    try {
      setIsSaving(true)
      setFormError(null)
      
      const payload = {
        fullName: fullName.trim(),
        cedula: cedula.trim() || null,
        phone: phone.trim() || null
      }

      if (selectedCustomer) {
        // Edit Mode
        await api.patch(`/customers/${selectedCustomer.id}`, payload)
      } else {
        // Create Mode
        await api.post("/customers", payload)
      }

      setIsSheetOpen(false)
      fetchCustomers(search)
    } catch (err: any) {
      const errMsg = err.response?.data?.message || "Ocurrió un error al guardar el cliente."
      setFormError(Array.isArray(errMsg) ? errMsg.join(". ") : errMsg)
    } finally {
      setIsSaving(false)
    }
  }

  const handleOpenDelete = (customer: Customer) => {
    setCustomerToDelete(customer)
    setIsDeleteOpen(true)
  }

  const handleDeleteCustomer = async () => {
    if (!customerToDelete) return
    try {
      setIsDeleting(true)
      await api.delete(`/customers/${customerToDelete.id}`)
      setIsDeleteOpen(false)
      setCustomerToDelete(null)
      toast.success("Cliente eliminado exitosamente")
      fetchCustomers(search)
    } catch (err: any) {
      toast.error(err.response?.data?.message || "No se pudo eliminar el cliente. Verifique si tiene dependencias asociadas.")
    } finally {
      setIsDeleting(false)
    }
  }

  const formatDate = (isoString: string) => {
    try {
      return new Date(isoString).toLocaleDateString("es-ES", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
      })
    } catch {
      return isoString
    }
  }

  return (
    <div className="flex flex-col gap-6 py-4">
      {/* Title Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-border/40 pb-4 gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <HugeiconsIcon icon={User03Icon} className="h-7 w-7 text-primary" />
            CRM de Clientes
          </h1>
          <p className="text-muted-foreground text-sm">Gestiona perfiles, información de contacto e historial de compras de tus clientes.</p>
        </div>
        <Button
          type="button"
          onClick={handleOpenCreate}
          className="rounded-xl px-4 py-2 font-semibold text-xs shadow-md transition-all self-start sm:self-auto"
        >
          <HugeiconsIcon icon={Add01Icon} className="h-4 w-4 mr-1.5" />
          Registrar Cliente
        </Button>
      </div>

      {/* Main Board Card */}
      <Card className="border border-border/80 shadow-md">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-bold">Base de Datos de Clientes</CardTitle>
          <CardDescription className="text-xs">Filtra y busca coincidencias por nombre, documento o número telefónico.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          
          {/* Search bar */}
          <div className="relative w-full max-w-sm">
            <HugeiconsIcon icon={Search01Icon} className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por nombre, cédula o teléfono..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 h-10 rounded-xl bg-muted/30 border-border/70 text-xs w-full focus-visible:ring-1"
            />
          </div>

          {/* Loading or table */}
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-12 gap-3">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
              <p className="text-xs text-muted-foreground">Buscando registros...</p>
            </div>
          ) : error ? (
            <div className="flex items-center gap-2 p-4 rounded-xl bg-destructive/10 text-destructive text-xs border border-destructive/20 my-4">
              <HugeiconsIcon icon={AlertCircleIcon} className="h-5 w-5 shrink-0" />
              <span>{error}</span>
            </div>
          ) : customers.length === 0 ? (
            <div className="text-center py-12 text-xs text-muted-foreground border border-dashed border-border rounded-xl">
              No se encontraron clientes registrados en la base de datos.
            </div>
          ) : (
            <div className="border border-border/70 rounded-xl overflow-hidden shadow-sm bg-card">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-muted/40 border-b border-border/80 font-bold text-muted-foreground text-[10px] uppercase tracking-wider">
                    <th className="p-3">Nombre Completo</th>
                    <th className="p-3">Cédula / Rif</th>
                    <th className="p-3">Teléfono</th>
                    <th className="p-3">Fecha Registro</th>
                    <th className="p-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {customers.map((c) => (
                    <tr key={c.id} className="hover:bg-muted/20 transition-all">
                      <td className="p-3 font-semibold text-foreground">{c.fullName}</td>
                      <td className="p-3 text-muted-foreground">{c.cedula || "-"}</td>
                      <td className="p-3 text-muted-foreground">{c.phone || "-"}</td>
                      <td className="p-3 text-muted-foreground">{formatDate(c.createdAt)}</td>
                      <td className="p-3 text-right flex items-center justify-end gap-1.5">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-primary hover:bg-primary/10 rounded-lg"
                          title="Ver compras e historial"
                          onClick={() => router.push(`/dashboard/clientes/${c.id}`)}
                        >
                          <HugeiconsIcon icon={EyeIcon} className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-amber-600 hover:bg-amber-500/10 rounded-lg"
                          title="Editar perfil"
                          onClick={() => handleOpenEdit(c)}
                        >
                          <HugeiconsIcon icon={Edit02Icon} className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-rose-600 hover:bg-rose-500/10 rounded-lg"
                          title="Eliminar cliente"
                          onClick={() => handleOpenDelete(c)}
                        >
                          <HugeiconsIcon icon={Delete02Icon} className="h-4 w-4" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create / Edit Form Drawer (Sheet) */}
      <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
        <SheetContent className="sm:max-w-md flex flex-col gap-4">
          <SheetHeader>
            <SheetTitle className="text-base font-bold flex items-center gap-1.5">
              <HugeiconsIcon icon={selectedCustomer ? Edit02Icon : Add01Icon} className="h-5 w-5 text-primary" />
              {selectedCustomer ? "Editar Cliente" : "Registrar Cliente"}
            </SheetTitle>
            <SheetDescription className="text-xs">
              Complete los datos del cliente. Recuerde que el nombre completo es obligatorio.
            </SheetDescription>
          </SheetHeader>
          
          <form onSubmit={handleSaveCustomer} className="flex-1 flex flex-col gap-4 py-4 justify-between">
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold text-muted-foreground uppercase">Nombre Completo *</label>
                <Input
                  placeholder="Ej. Juan Pérez"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="rounded-xl border-border/70 text-xs focus-visible:ring-1"
                  required
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold text-muted-foreground uppercase">Cédula o Identificación</label>
                <Input
                  placeholder="Ej. V-12345678"
                  value={cedula}
                  onChange={(e) => setCedula(e.target.value)}
                  className="rounded-xl border-border/70 text-xs focus-visible:ring-1"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold text-muted-foreground uppercase">Número Telefónico</label>
                <Input
                  placeholder="Ej. +584120000000"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="rounded-xl border-border/70 text-xs focus-visible:ring-1"
                />
              </div>

              {formError && (
                <div className="flex items-center gap-1.5 p-3 rounded-lg bg-destructive/10 text-destructive text-[11px] border border-destructive/20">
                  <HugeiconsIcon icon={AlertCircleIcon} className="h-4 w-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}
            </div>

            <SheetFooter className="flex-row items-center justify-end gap-2 p-0 mt-6">
              <SheetClose asChild>
                <Button type="button" variant="outline" className="rounded-xl text-xs px-4 h-9">
                  Cancelar
                </Button>
              </SheetClose>
              <Button type="submit" disabled={isSaving} className="rounded-xl text-xs px-4 h-9 font-semibold">
                {isSaving ? "Guardando..." : "Guardar"}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>

      {/* Delete Confirmation Sheet */}
      <Sheet open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <SheetContent className="sm:max-w-md flex flex-col gap-4">
          <SheetHeader>
            <SheetTitle className="text-base font-bold text-rose-600 flex items-center gap-1.5">
              <HugeiconsIcon icon={Delete02Icon} className="h-5 w-5" />
              ¿Confirmar eliminación?
            </SheetTitle>
            <SheetDescription className="text-xs">
              Esta acción no se puede deshacer. Se removerá el perfil del cliente de forma permanente.
            </SheetDescription>
          </SheetHeader>
          <div className="flex-1 flex flex-col justify-between py-4">
            <div className="p-4 bg-muted/30 border border-border rounded-xl text-xs">
              <p className="font-semibold text-foreground">{customerToDelete?.fullName}</p>
              <p className="text-muted-foreground mt-1">Cédula: {customerToDelete?.cedula || "-"}</p>
              <p className="text-muted-foreground mt-0.5">Teléfono: {customerToDelete?.phone || "-"}</p>
            </div>
            <div className="flex items-center justify-end gap-2 mt-6">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsDeleteOpen(false)}
                className="rounded-xl text-xs px-4 h-9"
              >
                Cancelar
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={isDeleting}
                onClick={handleDeleteCustomer}
                className="rounded-xl text-xs px-4 h-9 font-semibold"
              >
                {isDeleting ? "Eliminando..." : "Eliminar de todos modos"}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
