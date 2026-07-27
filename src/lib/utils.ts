import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatToVETime(dateString: string | Date | undefined | null): string {
  if (!dateString) return "";
  try {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat("es-VE", {
      timeZone: "America/Caracas",
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(date).replace(/\./g, "");
  } catch (e) {
    return "";
  }
}

export function getContainerUnit(articleName: string | undefined | null, quantity: number = 1): string {
  if (!articleName) return quantity === 1 ? "artículo" : "artículos";
  const nameLower = articleName.toLowerCase();
  if (nameLower.includes("caja")) return quantity === 1 ? "caja" : "cajas";
  if (nameLower.includes("lote")) return quantity === 1 ? "lote" : "lotes";
  if (nameLower.includes("rollo")) return quantity === 1 ? "rollo" : "rollos";
  if (nameLower.includes("bolsa")) return quantity === 1 ? "bolsa" : "bolsas";
  if (nameLower.includes("botella")) return quantity === 1 ? "botella" : "botellas";
  if (nameLower.includes("tambor")) return quantity === 1 ? "tambor" : "tambores";
  if (nameLower.includes("paquete") || nameLower.includes("pack")) return "paq";
  return quantity === 1 ? "artículo" : "artículos";
}


