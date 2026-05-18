"use client"

import * as React from "react"

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar"
import { businessList, dashboardConfig } from "../config/dashboard-config"
import { Business } from "./business"
import { NavMain } from "./nav-main"
import { NavUser } from "./nav-user"

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <Business items={businessList} />
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={dashboardConfig.navMain} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={{
          name: "Administrador",
          cedula: "21235064",
          avatar: "/images/avatar.png",
        }} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
