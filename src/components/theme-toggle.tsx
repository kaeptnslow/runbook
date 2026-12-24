"use client"

import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useThemeChoice } from "@/hooks/use-theme-choice"
import { cn } from "@/lib/utils"
import type { ThemeChoice } from "@/lib/theme"

const OPTIONS: { value: ThemeChoice; label: string; Icon: typeof SunIcon }[] = [
  { value: "system", label: "System", Icon: MonitorIcon },
  { value: "light", label: "Light", Icon: SunIcon },
  { value: "dark", label: "Dark", Icon: MoonIcon },
]

/** System / Light / Dark switch; the choice is kept in this browser (AC-6, AC-7). */
export function ThemeToggle({ className }: { className?: string }) {
  const [choice, setChoice] = useThemeChoice()
  return (
    <div role="group" aria-label="Theme" className={cn("inline-flex gap-1", className)}>
      {OPTIONS.map(({ value, label, Icon }) => (
        <Button
          key={value}
          variant="outline"
          aria-pressed={choice === value}
          onClick={() => setChoice(value)}
          className="aria-pressed:border-primary aria-pressed:bg-accent"
        >
          <Icon aria-hidden="true" />
          {label}
        </Button>
      ))}
    </div>
  )
}
