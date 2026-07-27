"use client"

import React from "react"
import { Button } from "@/components/ui/button"
import { HugeiconsIcon } from "@hugeicons/react"
import { Calculator01Icon } from "@hugeicons/core-free-icons"
import { useCalculatorStore } from "../store/useCalculatorStore"

export function CalculatorHeaderButton() {
  const open = useCalculatorStore((state) => state.open)

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="h-9 w-9 p-0 rounded-xl hover:bg-muted text-muted-foreground hover:text-foreground shrink-0 cursor-pointer"
      onClick={() => open()}
      title="Abrir Calculadora (Alt+C)"
    >
      <HugeiconsIcon icon={Calculator01Icon} className="h-5 w-5 text-muted-foreground" />
    </Button>
  )
}
