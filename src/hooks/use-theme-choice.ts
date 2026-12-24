"use client"

import { useSyncExternalStore } from "react"
import {
  getServerThemeChoice,
  getThemeChoice,
  setThemeChoice,
  subscribeThemeChoice,
} from "@/lib/theme-store"

export function useThemeChoice() {
  const choice = useSyncExternalStore(subscribeThemeChoice, getThemeChoice, getServerThemeChoice)
  return [choice, setThemeChoice] as const
}
