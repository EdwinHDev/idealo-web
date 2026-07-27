"use client"

import React, { useState, useMemo, useRef, useEffect } from "react"
import { toast } from "sonner"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  UserIcon,
  User02Icon,
  Add01Icon,
  Edit02Icon,
  Delete02Icon,
  MoreHorizontalIcon,
  Tick02Icon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  Search01Icon,
  Shield01Icon,
  AlertCircleIcon,
  Calendar01Icon,
  ImageAdd01Icon,
  ArrowDown01Icon,
} from "@hugeicons/core-free-icons"

import { Button } from "@/components/ui/button"
import { PaginationControl } from "@/components/ui/pagination-control"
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
import { api, getAvatarUrl } from "@/lib/api"
import { PermissionGuard } from "@/components/permission-guard"
import { usePermissions } from "@/hooks/usePermissions"
import { useRouter } from "next/navigation"

// User Interface
interface User {
  id: string
  cedula: string
  identityType: "V" | "E"
  nombres: string
  apellidos: string
  telefono: string
  direccion: string
  roleId: string // References the Roles
  status: "active" | "inactive"
  createdAt: string
  avatar?: string // Base64 data URL or relative path
}

// Role Interface
interface Role {
  id: string
  name: string
  color: string // Tailwind badge color classes
}

// Background colors for user initials avatars
const AVATAR_BG_COLORS = [
  "bg-rose-500 text-white",
  "bg-blue-500 text-white",
  "bg-emerald-500 text-white",
  "bg-amber-500 text-white",
  "bg-purple-500 text-white",
  "bg-indigo-500 text-white",
  "bg-teal-500 text-white",
]

function getRoleBadgeClasses(name: string): string {
  const cleanName = name.toLowerCase()
  if (cleanName.includes("admin")) {
    return "bg-purple-500/10 text-purple-700 dark:text-purple-400 border-purple-500/20"
  }
  if (cleanName.includes("editor") || cleanName.includes("catálogo")) {
    return "bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20"
  }
  if (cleanName.includes("vendedor") || cleanName.includes("operario") || cleanName.includes("venta")) {
    return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20"
  }
  if (cleanName.includes("inventario") || cleanName.includes("almacén")) {
    return "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20"
  }
  // Fallback / Rotating colors based on length or hash
  const colors = [
    "bg-pink-500/10 text-pink-700 dark:text-pink-400 border-pink-500/20",
    "bg-teal-500/10 text-teal-700 dark:text-teal-400 border-teal-500/20",
    "bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border-indigo-500/20",
    "bg-cyan-500/10 text-cyan-700 dark:text-cyan-400 border-cyan-500/20",
  ]
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash)
  }
  const index = Math.abs(hash) % colors.length
  return colors[index]
}

export default function UsuariosPage() {
  const router = useRouter()
  const { can } = usePermissions()
  const [users, setUsers] = useState<User[]>([])
  const [roles, setRoles] = useState<Role[]>([])
  const [isLoaded, setIsLoaded] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  
  const [searchTerm, setSearchTerm] = useState("")
  const [roleFilter, setRoleFilter] = useState<string>("all")
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all")

  // Column config states
  const [columns, setColumns] = useState([
    { id: "avatar", label: "Avatar", visible: true },
    { id: "cedula", label: "Cédula", visible: true },
    { id: "telefono", label: "Teléfono", visible: true },
    { id: "direccion", label: "Dirección", visible: true },
    { id: "rol", label: "Rol", visible: true },
    { id: "estado", label: "Estado", visible: true },
    { id: "createdAt", label: "Fecha Registro", visible: true },
  ])

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 5

  // Sheet states
  const [isDetailOpen, setIsDetailOpen] = useState(false)
  const [selectedUser, setSelectedUser] = useState<User | null>(null)

  // Delete modal state
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [userToDelete, setUserToDelete] = useState<User | null>(null)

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
    const total = users.length
    const active = users.filter((u) => u.status === "active").length
    const inactive = total - active
    return { total, active, inactive }
  }, [users])

  // Filtered Users list
  const filteredUsers = useMemo(() => {
    return users.filter((user) => {
      const fullName = `${user.nombres} ${user.apellidos}`.toLowerCase()
      const matchesSearch =
        fullName.includes(searchTerm.toLowerCase()) ||
        user.cedula.includes(searchTerm) ||
        user.telefono.includes(searchTerm) ||
        user.direccion.toLowerCase().includes(searchTerm.toLowerCase())

      const matchesRole = roleFilter === "all" || user.roleId === roleFilter
      const matchesStatus = statusFilter === "all" || user.status === statusFilter

      return matchesSearch && matchesRole && matchesStatus
    })
  }, [users, searchTerm, roleFilter, statusFilter])

  // Paged Users list
  const pagedUsers = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage
    return filteredUsers.slice(startIndex, startIndex + itemsPerPage)
  }, [filteredUsers, currentPage])

  // Reset pagination when filters change
  React.useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, roleFilter, statusFilter])

  const totalPages = Math.ceil(filteredUsers.length / itemsPerPage)

  // Get Initials for Avatar
  const getInitials = (nombres: string, apellidos: string) => {
    const n = nombres.trim()[0] || ""
    const a = apellidos.trim()[0] || ""
    return `${n}${a}`.toUpperCase()
  }

  // Get Avatar background color hash
  const getAvatarBg = (name: string) => {
    let sum = 0
    for (let i = 0; i < name.length; i++) {
      sum += name.charCodeAt(i)
    }
    return AVATAR_BG_COLORS[sum % AVATAR_BG_COLORS.length]
  }

  const fetchRolesAndUsers = async () => {
    try {
      const [rolesRes, usersRes] = await Promise.all([
        api.get("/roles"),
        api.get("/users"),
      ])
      
      const mappedRoles: Role[] = rolesRes.data.map((r: any) => ({
        id: r.id,
        name: r.name,
        color: getRoleBadgeClasses(r.name),
      }))
      setRoles(mappedRoles)
      
      const mappedUsers: User[] = usersRes.data.map((u: {
        id: string
        identity: number
        identityType: string
        firstName: string
        lastName: string
        phone?: number | null
        address?: string
        roleId?: string | null
        isActive: boolean
        avatar?: string | null
        createdAt: string
      }) => ({
        id: u.id,
        cedula: String(u.identity),
        identityType: (u.identityType === "E" ? "E" : "V") as "V" | "E",
        nombres: u.firstName,
        apellidos: u.lastName,
        telefono: u.phone ? String(u.phone) : "",
        direccion: u.address || "",
        roleId: u.roleId || "",
        status: u.isActive ? "active" : "inactive",
        avatar: u.avatar || undefined,
        createdAt: new Date(u.createdAt).toLocaleDateString("es-ES", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }).replace(".", ""),
      }))
      setUsers(mappedUsers)
      setIsLoaded(true)
    } catch (error) {
      console.log("Error al cargar roles o usuarios", error)
      setErrorMsg("Error al obtener información del servidor. Intente de nuevo.")
      setIsLoaded(true)
    }
  }

  useEffect(() => {
    fetchRolesAndUsers()
  }, [])

  // Role details lookup
  const getRole = (roleId: string) => {
    return roles.find((r) => r.id === roleId) || { id: "", name: "Sin Rol", color: "bg-muted text-muted-foreground border-muted-foreground/20" }
  }

  // Form actions
  const openCreatePage = () => {
    router.push("/dashboard/usuarios/nuevo")
  }

  const openEditPage = (user: User) => {
    router.push(`/dashboard/usuarios/editar/${user.id}`)
  }

  const openDetailSheet = (user: User) => {
    setSelectedUser(user)
    setIsDetailOpen(true)
  }

  // Quick state toggle
  const handleToggleStatus = async (user: User) => {
    try {
      const nextActive = user.status !== "active"
      await api.patch(`/users/${user.id}`, { isActive: nextActive })
      setUsers(
        users.map((u) =>
          u.id === user.id
            ? { ...u, status: nextActive ? "active" : "inactive" }
            : u
        )
      )
      toast.success(nextActive ? "Usuario activado correctamente" : "Usuario desactivado correctamente")
    } catch (error: any) {
      console.log("Error al cambiar estado del usuario", error)
      toast.error(error.response?.data?.message || "Error al cambiar estado del usuario")
    }
  }

  // Delete actions
  const openDeleteModal = (user: User) => {
    setUserToDelete(user)
    setIsDeleteOpen(true)
  }

  const confirmDeleteUser = async () => {
    if (userToDelete) {
      try {
        await api.delete(`/users/${userToDelete.id}`)
        setUsers(users.filter((u) => u.id !== userToDelete.id))
        setIsDeleteOpen(false)
        setUserToDelete(null)
        toast.success("Usuario eliminado exitosamente")
      } catch (error: any) {
        console.log("Error al eliminar usuario", error)
        toast.error(error.response?.data?.message || "Error al eliminar usuario")
      }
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
    <PermissionGuard permission="users:read">
    <div className="flex-1 space-y-6 pb-12">
      {/* Header Info */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <HugeiconsIcon icon={UserIcon} className="h-8 w-8 text-primary" />
            Gestión de Usuarios
          </h1>
          <p className="text-muted-foreground mt-1">
            Administra los usuarios del sistema, sus cédulas de identidad, teléfonos y direcciones.
          </p>
        </div>
        <PermissionGuard permission="users:create" fallback={null}>
          <Button onClick={openCreatePage} className="gap-2 rounded-xl h-10 px-4">
            <HugeiconsIcon icon={Add01Icon} className="h-5 w-5" />
            Crear Usuario
          </Button>
        </PermissionGuard>
      </div>

      {/* Metric Cards Grid */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="border border-border bg-card shadow-sm hover:shadow transition-all duration-300">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Usuarios</CardTitle>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/5 text-primary">
              <HugeiconsIcon icon={UserIcon} className="h-5 w-5" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-foreground">{metrics.total}</div>
            <p className="text-xs text-muted-foreground mt-1">Colaboradores registrados</p>
          </CardContent>
        </Card>

        <Card className="border border-border bg-card shadow-sm hover:shadow transition-all duration-300">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">Usuarios Activos</CardTitle>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/5 text-emerald-600">
              <HugeiconsIcon icon={CheckmarkCircle02Icon} className="h-5 w-5" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-emerald-600">{metrics.active}</div>
            <p className="text-xs text-muted-foreground mt-1">Con acceso activo al panel</p>
          </CardContent>
        </Card>

        <Card className="border border-border bg-card shadow-sm hover:shadow transition-all duration-300">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">Accesos Suspendidos</CardTitle>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-muted text-muted-foreground">
              <HugeiconsIcon icon={AlertCircleIcon} className="h-5 w-5" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tracking-tight text-muted-foreground">{metrics.inactive}</div>
            <p className="text-xs text-muted-foreground mt-1">Cuentas inactivas temporalmente</p>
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
                  placeholder="Buscar por cédula, nombre, teléfono..."
                  className="pl-9 h-10 rounded-xl bg-background border-border"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>

              {/* Role Filter Dropdown Select */}
              <div className="relative sm:w-48">
                <select
                  className="appearance-none w-full h-10 rounded-xl border border-border bg-background pl-3 pr-10 text-sm focus:outline-none focus:ring-1 focus:ring-primary/40 text-muted-foreground cursor-pointer"
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                >
                  <option value="all">Todos los Roles</option>
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
                <HugeiconsIcon
                  icon={ArrowDown01Icon}
                  className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none"
                />
              </div>
            </div>

            {/* Right Action buttons: Column config & status filter */}
            <div className="flex items-center gap-2 wrap shrink-0">
              <TableColumnToggle columns={columns} onToggle={handleToggleColumn} />

              <div className="h-6 w-px bg-border/80 hidden sm:block mx-1" />

              <div className="flex items-center gap-1">
                <Button
                  variant={statusFilter === "all" ? "secondary" : "ghost"}
                  size="sm"
                  className="rounded-lg text-xs"
                  onClick={() => setStatusFilter("all")}
                >
                  Todos
                </Button>
                <Button
                  variant={statusFilter === "active" ? "secondary" : "ghost"}
                  size="sm"
                  className="rounded-lg text-xs"
                  onClick={() => setStatusFilter("active")}
                >
                  Activos
                </Button>
                <Button
                  variant={statusFilter === "inactive" ? "secondary" : "ghost"}
                  size="sm"
                  className="rounded-lg text-xs"
                  onClick={() => setStatusFilter("inactive")}
                >
                  Inactivos
                </Button>
              </div>
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-border text-muted-foreground text-xs uppercase font-medium">
                  <th scope="col" className="pb-3 pl-4">Colaborador</th>
                  {isColVisible("telefono") && <th scope="col" className="pb-3">Teléfono</th>}
                  {isColVisible("direccion") && <th scope="col" className="pb-3 max-w-[200px] truncate">Dirección</th>}
                  {isColVisible("rol") && <th scope="col" className="pb-3">Rol</th>}
                  {isColVisible("estado") && <th scope="col" className="pb-3">Estado</th>}
                  {isColVisible("createdAt") && <th scope="col" className="pb-3 pr-6 hidden md:table-cell">Miembro desde</th>}
                  <th scope="col" className="pb-3 text-right pr-4">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {pagedUsers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-muted-foreground">
                      No se encontraron usuarios.
                    </td>
                  </tr>
                ) : (
                  pagedUsers.map((user) => {
                    const role = getRole(user.roleId)
                    const showAvatar = isColVisible("avatar")
                    const showCedula = isColVisible("cedula")
                    const fullName = `${user.nombres} ${user.apellidos}`

                    return (
                      <tr
                        key={user.id}
                        className="border-b border-border/60 hover:bg-muted/40 transition-colors group"
                      >
                        <td className="py-3 pl-4">
                          <div className="flex items-center gap-3">
                            {showAvatar && (
                              <div className="shrink-0">
                                {user.avatar ? (
                                  <img
                                    src={getAvatarUrl(user.avatar)}
                                    alt={fullName}
                                    className="h-10 w-10 rounded-xl object-cover border border-border"
                                  />
                                ) : (
                                  <div
                                    className={`h-10 w-10 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 select-none shadow-xs border border-white/10 ${getAvatarBg(
                                      fullName
                                    )}`}
                                  >
                                    {getInitials(user.nombres, user.apellidos)}
                                  </div>
                                )}
                              </div>
                            )}
                            <div className="flex flex-col">
                              <span className="font-semibold text-foreground leading-normal">{fullName}</span>
                              {showCedula && (
                                <span className="text-[11px] text-muted-foreground font-medium">
                                  {user.identityType}-{user.cedula}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        {isColVisible("telefono") && (
                          <td className="py-3 text-muted-foreground font-medium">{user.telefono || "—"}</td>
                        )}
                        {isColVisible("direccion") && (
                          <td className="py-3 text-muted-foreground max-w-[200px] truncate">{user.direccion || "—"}</td>
                        )}
                        {isColVisible("rol") && (
                          <td className="py-3">
                            <span
                              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold select-none ${role.color}`}
                            >
                              {role.name}
                            </span>
                          </td>
                        )}
                        {isColVisible("estado") && (
                          <td className="py-3">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold select-none ${
                                user.status === "active"
                                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                                  : "bg-muted text-muted-foreground"
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  user.status === "active" ? "bg-emerald-500" : "bg-muted-foreground/60"
                                }`}
                              />
                              {user.status === "active" ? "Activo" : "Inactivo"}
                            </span>
                          </td>
                        )}
                        {isColVisible("createdAt") && (
                          <td className="py-3 text-muted-foreground hidden md:table-cell pr-6">
                            {user.createdAt}
                          </td>
                        )}
                        <td className="py-3 text-right pr-4">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" className="h-8 w-8 p-0 hover:bg-muted rounded-lg">
                                <HugeiconsIcon icon={MoreHorizontalIcon} className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-40 border border-border bg-popover rounded-xl shadow-md p-1">
                              <DropdownMenuItem
                                onClick={() => openDetailSheet(user)}
                                className="flex items-center gap-2 px-2.5 py-2 text-xs rounded-lg cursor-pointer hover:bg-muted"
                              >
                                <HugeiconsIcon icon={User02Icon} className="h-4 w-4 text-muted-foreground" />
                                Ver Ficha
                              </DropdownMenuItem>
                              {can("users:write") && (
                              <DropdownMenuItem
                                onClick={() => openEditPage(user)}
                                className="flex items-center gap-2 px-2.5 py-2 text-xs rounded-lg cursor-pointer hover:bg-muted"
                              >
                                <HugeiconsIcon icon={Edit02Icon} className="h-4 w-4 text-muted-foreground" />
                                Editar
                              </DropdownMenuItem>
                              )}
                              {can("users:write") && (
                              <DropdownMenuItem
                                onClick={() => handleToggleStatus(user)}
                                className="flex items-center gap-2 px-2.5 py-2 text-xs rounded-lg cursor-pointer hover:bg-muted"
                              >
                                <HugeiconsIcon
                                  icon={user.status === "active" ? Cancel01Icon : Tick02Icon}
                                  className="h-4 w-4 text-muted-foreground"
                                />
                                {user.status === "active" ? "Desactivar" : "Activar"}
                              </DropdownMenuItem>
                              )}
                              {can("users:delete") && (
                              <DropdownMenuItem
                                onClick={() => openDeleteModal(user)}
                                className="flex items-center gap-2 px-2.5 py-2 text-xs text-rose-600 rounded-lg cursor-pointer hover:bg-rose-500/10 focus:text-rose-600"
                              >
                                <HugeiconsIcon icon={Delete02Icon} className="h-4 w-4" />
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

          {/* Pagination */}
          {filteredUsers.length > itemsPerPage && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-6 pt-4 border-t border-border/60">
              <span className="text-xs text-muted-foreground">
                Mostrando{" "}
                <span className="font-medium text-foreground">
                  {Math.min(filteredUsers.length, (currentPage - 1) * itemsPerPage + 1)}
                </span>{" "}
                a{" "}
                <span className="font-medium text-foreground">
                  {Math.min(filteredUsers.length, currentPage * itemsPerPage)}
                </span>{" "}
                de <span className="font-medium text-foreground">{filteredUsers.length}</span>{" "}
                usuarios
              </span>

              <PaginationControl
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={setCurrentPage}
              />
            </div>
          )}
        </CardContent>
      </Card>



      {/* Sheet Detail View (Ficha de Usuario) */}
      <Sheet open={isDetailOpen} onOpenChange={setIsDetailOpen}>
        <SheetContent side="right" className="w-full sm:max-w-md border-l border-border bg-popover text-popover-foreground">
          <SheetHeader className="pb-4 border-b border-border/60">
            <SheetTitle className="text-lg font-bold flex items-center gap-2">
              <HugeiconsIcon icon={User02Icon} className="text-primary h-5 w-5" />
              Ficha del Colaborador
            </SheetTitle>
            <SheetDescription>
              Detalle personal, rol y fecha de registro en la organización.
            </SheetDescription>
          </SheetHeader>

          {selectedUser && (
            <div className="py-6 space-y-6 px-6 -mx-6 overflow-y-auto max-h-[calc(100vh-140px)]">
              {/* Profile Card Header */}
              <div className="flex flex-col items-center text-center space-y-3 bg-muted/20 border border-border/50 rounded-2xl p-6 mx-6 shadow-xs">
                {selectedUser.avatar ? (
                  <img
                    src={getAvatarUrl(selectedUser.avatar)}
                    alt={`${selectedUser.nombres} ${selectedUser.apellidos}`}
                    className="h-20 w-20 rounded-2xl object-cover border-2 border-white/20 shadow-sm"
                  />
                ) : (
                  <div
                    className={`h-20 w-20 rounded-2xl flex items-center justify-center font-extrabold text-2xl shadow-sm border-2 border-white/20 select-none ${getAvatarBg(
                      `${selectedUser.nombres} ${selectedUser.apellidos}`
                    )}`}
                  >
                    {getInitials(selectedUser.nombres, selectedUser.apellidos)}
                  </div>
                )}
                <div>
                  <h3 className="text-lg font-bold text-foreground">
                    {selectedUser.nombres} {selectedUser.apellidos}
                  </h3>
                  <span className="text-xs text-muted-foreground font-semibold block mt-0.5">
                    Cédula: {selectedUser.identityType}-{selectedUser.cedula}
                  </span>
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold mt-2 select-none ${
                      getRole(selectedUser.roleId).color
                    }`}
                  >
                    {getRole(selectedUser.roleId).name}
                  </span>
                </div>
              </div>

              {/* Personal Details */}
              <div className="space-y-3 px-6 text-sm">
                <div className="p-3.5 rounded-xl border border-border/50 bg-background/50">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                    Teléfono de Contacto
                  </span>
                  <span className="text-foreground font-semibold mt-0.5 block">
                    {selectedUser.telefono || "No registrado"}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl border border-border/50 bg-background/50">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                    Dirección de Habitación
                  </span>
                  <span className="text-foreground font-medium mt-0.5 block leading-relaxed">
                    {selectedUser.direccion || "No registrada"}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl border border-border/50 bg-background/50">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                    Miembro del Sistema desde
                  </span>
                  <span className="text-foreground font-semibold mt-0.5 block flex items-center gap-1.5">
                    <HugeiconsIcon icon={Calendar01Icon} className="h-4 w-4 text-muted-foreground" />
                    {selectedUser.createdAt}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl border border-border/50 bg-background/50">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                    Estado del Acceso
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-bold mt-1.5 ${
                      selectedUser.status === "active" ? "text-emerald-600" : "text-muted-foreground"
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        selectedUser.status === "active" ? "bg-emerald-500" : "bg-muted-foreground/60"
                      }`}
                    />
                    {selectedUser.status === "active" ? "Habilitado / Activo" : "Suspendido / Inactivo"}
                  </span>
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
                    openEditPage(selectedUser)
                  }}
                >
                  <HugeiconsIcon icon={Edit02Icon} className="h-4 w-4" />
                  Editar Colaborador
                </Button>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Delete Confirmation Modal */}
      {isDeleteOpen && userToDelete && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in-0 duration-150">
          <div className="bg-popover border border-border rounded-2xl shadow-xl w-full max-w-md p-6 space-y-6 text-popover-foreground scale-in animate-in duration-200">
            <div className="flex items-start gap-4">
              <div className="h-10 w-10 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0">
                <HugeiconsIcon icon={Delete02Icon} className="h-5 w-5" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-foreground">¿Eliminar colaborador?</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Estás a punto de borrar permanentemente la cuenta de{" "}
                  <span className="font-semibold text-foreground">
                    "{userToDelete.nombres} {userToDelete.apellidos}"
                  </span>
                  . Perderá de forma irreversible sus datos de perfil y sus credenciales de acceso al ERP.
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
                  setUserToDelete(null)
                }}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                variant="destructive"
                className="rounded-xl h-10 px-5 bg-rose-600 hover:bg-rose-700 text-white border-0"
                onClick={confirmDeleteUser}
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