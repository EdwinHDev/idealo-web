"use client"

import { usePathname } from "next/navigation"
import React from "react"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"

const segmentMap: Record<string, string> = {
  dashboard: "Dashboard",
  usuarios: "Usuarios",
  categorias: "Categorías",
  "roles-permisos": "Roles y Permisos",
  inventario: "Inventario",
  pedidos: "Pedidos",
  articulos: "Artículos",
  "materia-prima": "Materia Prima",
  "consumo-interno": "Consumo Interno",
  nuevo: "Nuevo Lote",
  perfil: "Mi Perfil",
}

export function DashboardBreadcrumb() {
  const pathname = usePathname()
  
  // Split the pathname and filter out empty strings
  const segments = pathname.split("/").filter(Boolean)

  const items: { label: string; href?: string }[] = []

  if (segments.length <= 1) {
    items.push({ label: "Estadísticas" })
  } else {
    const moduleSegment = segments[1]
    const moduleLabel = segmentMap[moduleSegment] || moduleSegment.charAt(0).toUpperCase() + moduleSegment.slice(1)

    if (segments.length > 2) {
      // Add module level link
      items.push({ label: moduleLabel, href: `/dashboard/${moduleSegment}` })

      const subSegment = segments[2]
      if (subSegment === "nuevo") {
        let nuevoLabel = "Nuevo"
        if (moduleSegment === "usuarios") nuevoLabel = "Nuevo Colaborador"
        else if (moduleSegment === "articulos") nuevoLabel = "Nuevo Artículo"
        else if (moduleSegment === "roles-permisos") nuevoLabel = "Nuevo Rol"
        else if (moduleSegment === "inventario") nuevoLabel = "Nuevo Lote"
        else if (moduleSegment === "pedidos") nuevoLabel = "Nuevo Pedido"
        else if (moduleSegment === "consumo-interno") nuevoLabel = "Nuevo Consumo"
        
        items.push({ label: nuevoLabel })
      } else if (subSegment === "editar") {
        let editarLabel = "Editar"
        if (moduleSegment === "usuarios") editarLabel = "Editar Colaborador"
        else if (moduleSegment === "articulos") editarLabel = "Editar Artículo"
        
        items.push({ label: editarLabel })
      } else {
        const label = segmentMap[subSegment] || subSegment.charAt(0).toUpperCase() + subSegment.slice(1)
        items.push({ label })
      }
    } else {
      // Only one sub-route level (e.g. /dashboard/usuarios)
      items.push({ label: moduleLabel })
    }
  }

  return (
    <Breadcrumb>
      <BreadcrumbList>
        {/* Always render Dashboard as the root item */}
        <BreadcrumbItem className="hidden md:block">
          <BreadcrumbLink href="/dashboard">Dashboard</BreadcrumbLink>
        </BreadcrumbItem>

        {items.map((item, index) => {
          return (
            <React.Fragment key={index}>
              <BreadcrumbSeparator className="hidden md:block" />
              <BreadcrumbItem>
                {!item.href ? (
                  <BreadcrumbPage>{item.label}</BreadcrumbPage>
                ) : (
                  <BreadcrumbLink href={item.href}>{item.label}</BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </React.Fragment>
          )
        })}
      </BreadcrumbList>
    </Breadcrumb>
  )
}
