"use client"

import React from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { Layout02Icon } from "@hugeicons/core-free-icons"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

interface Column {
  id: string
  label: string
  visible: boolean
}

interface TableColumnToggleProps {
  columns: Column[]
  onToggle: (columnId: string) => void
}

export function TableColumnToggle({ columns, onToggle }: TableColumnToggleProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="h-10 rounded-xl px-3 border-border bg-background gap-2 text-xs font-semibold"
        >
          <HugeiconsIcon icon={Layout02Icon} className="h-4 w-4 text-muted-foreground" />
          <span className="hidden sm:inline">Columnas</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 border border-border bg-popover rounded-xl shadow-md p-1">
        <DropdownMenuLabel className="px-3 py-2 text-xs font-bold text-muted-foreground uppercase tracking-wider">
          Configurar Columnas
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {columns.map((column) => (
          <DropdownMenuCheckboxItem
            key={column.id}
            checked={column.visible}
            onCheckedChange={() => onToggle(column.id)}
            className="cursor-pointer text-xs rounded-lg py-1.5 focus:bg-muted"
          >
            {column.label}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
