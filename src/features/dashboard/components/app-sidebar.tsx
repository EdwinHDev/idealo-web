"use client"

import * as React from "react"

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar"
import { useAuthStore } from "@/features/auth/store/useAuthStore"
import { usePermissions } from "@/hooks/usePermissions"
import { businessList, dashboardConfig, NavItem } from "../config/dashboard-config"
import { Business } from "./business"
import { NavMain } from "./nav-main"
import { NavUser } from "./nav-user"

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const user = useAuthStore((state) => state.user)
  const { can } = usePermissions()

  const formattedUser = {
    name: user ? `${user.firstName} ${user.lastName}` : "Cargando...",
    cedula: user ? `${user.identityType}-${user.identity}` : "",
    avatar: user?.avatar || "",
  }

  // Filter nav items by user permissions.
  // Items without requiredPermission are always shown.
  // Sub-items are also filtered independently.
  const filteredNav: NavItem[] = dashboardConfig.navMain
    .filter((item) => !item.requiredPermission || can(item.requiredPermission))
    .map((item) => {
      if (!item.items || item.items.length === 0) return item
      const filteredSubItems = item.items.filter(
        (sub) => !sub.requiredPermission || can(sub.requiredPermission)
      )
      return { ...item, items: filteredSubItems }
    })

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <Business items={businessList} />
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={filteredNav} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={formattedUser} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
