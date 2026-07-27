import { create } from "zustand"

interface CalculatorState {
  isOpen: boolean
  initialPrice: number | null
  initialUnit: string | null
  activeRowIndex: number | null
  onApply: ((quantity: number, unitPrice: number) => void) | null
  open: (options?: {
    price?: number | null
    unit?: string | null
    activeRowIndex?: number | null
    onApply?: (quantity: number, unitPrice: number) => void
  }) => void
  close: () => void
}

export const useCalculatorStore = create<CalculatorState>((set) => ({
  isOpen: false,
  initialPrice: null,
  initialUnit: null,
  activeRowIndex: null,
  onApply: null,
  open: (options) =>
    set({
      isOpen: true,
      initialPrice: options?.price ?? null,
      initialUnit: options?.unit ?? null,
      activeRowIndex: options?.activeRowIndex ?? null,
      onApply: options?.onApply ?? null,
    }),
  close: () =>
    set({
      isOpen: false,
      initialPrice: null,
      initialUnit: null,
      activeRowIndex: null,
      onApply: null,
    }),
}))
