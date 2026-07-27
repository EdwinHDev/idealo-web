"use client"

import React, { useEffect } from "react"
import { CalculatorSheet } from "./calculator-sheet"
import { useCalculatorStore } from "../store/useCalculatorStore"

export function CalculatorWrapper() {
  const { isOpen, open, close } = useCalculatorStore()

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Toggle on Alt+C (case-insensitive)
      if (e.altKey && e.key.toLowerCase() === "c") {
        e.preventDefault()
        if (isOpen) {
          close()
        } else {
          open()
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [isOpen, open, close])

  return <CalculatorSheet />
}
