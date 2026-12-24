"use client"

import { useEffect } from "react"
import { subscribeThemeChoice } from "@/lib/theme-store"

/** Keeps "System" following the device while the page is open, on every page (AC-6). */
export function ThemeSync() {
  useEffect(() => subscribeThemeChoice(() => {}), [])
  return null
}
