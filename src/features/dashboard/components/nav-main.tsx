"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar"
import { ArrowRight01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"

export function NavMain({
  items,
}: {
  items: {
    title: string
    url: string
    icon?: any
    isActive?: boolean
    items?: {
      title: string
      url: string
    }[]
  }[]
}) {
  const pathname = usePathname()

  const isLinkActive = (url: string) => {
    if (url === "/dashboard") {
      return pathname === "/dashboard"
    }
    return pathname === url || pathname.startsWith(url + "/")
  }

  const isSubLinkActive = (url: string, siblings: { url: string }[]) => {
    if (pathname === url) {
      return true
    }
    const hasExactSiblingMatch = siblings.some(
      (sibling) => sibling.url !== url && pathname === sibling.url
    )
    if (hasExactSiblingMatch) {
      return false
    }
    return pathname.startsWith(url + "/")
  }

  return (
    <SidebarGroup>
      <SidebarGroupLabel>Menú principal</SidebarGroupLabel>
      <SidebarMenu>
        {items.map((item) => {
          const hasChildren = item.items && item.items.length > 0

          if (!hasChildren) {
            const active = isLinkActive(item.url)
            return (
              <SidebarMenuItem key={item.title}>
                <SidebarMenuButton asChild tooltip={item.title} isActive={active}>
                  <Link
                    href={item.url}
                    className={active ? "text-primary font-bold bg-primary/10 border-l-3 border-primary rounded-l-none pl-2.5" : ""}
                  >
                    {item.icon && <HugeiconsIcon icon={item.icon} className={active ? "text-primary" : ""} />}
                    <span>{item.title}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            )
          }

          const isChildActive = item.items?.some((subItem) => isLinkActive(subItem.url)) ?? false

          return (
            <Collapsible
              key={item.title + "-" + (isChildActive ? "active" : "inactive")}
              asChild
              defaultOpen={isChildActive || item.isActive}
              className="group/collapsible"
            >
              <SidebarMenuItem>
                <CollapsibleTrigger asChild>
                  <SidebarMenuButton tooltip={item.title} isActive={isChildActive}>
                    {item.icon && <HugeiconsIcon icon={item.icon} size={20} className={`w-5 h-5 ${isChildActive ? "text-primary" : ""}`} />}
                    <span className={isChildActive ? "text-primary font-bold" : ""}>{item.title}</span>
                    <HugeiconsIcon
                      icon={ArrowRight01Icon}
                      className={`ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90 ${isChildActive ? "text-primary" : ""}`}
                    />
                  </SidebarMenuButton>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <SidebarMenuSub>
                    {item.items?.map((subItem) => {
                      const isSubActive = isSubLinkActive(subItem.url, item.items ?? [])
                      return (
                        <SidebarMenuSubItem key={subItem.title}>
                          <SidebarMenuSubButton asChild isActive={isSubActive}>
                            <Link
                              href={subItem.url}
                              className={isSubActive ? "text-primary font-bold bg-primary/5 rounded-lg pl-3" : ""}
                            >
                              <span>{subItem.title}</span>
                            </Link>
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      )
                    })}
                  </SidebarMenuSub>
                </CollapsibleContent>
              </SidebarMenuItem>
            </Collapsible>
          )
        })}
      </SidebarMenu>
    </SidebarGroup>
  )
}
