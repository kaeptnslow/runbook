"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { PortalContainerProvider } from "@/components/portal-container"

/**
 * Fixes the colour scheme for everything inside, regardless of the theme toggle.
 * Popups opened inside render into this element and keep its scheme.
 */
export function ThemeScope({
  scheme,
  className,
  children,
  ...props
}: { scheme: "light" | "dark" } & React.ComponentProps<"div">) {
  const [element, setElement] = React.useState<HTMLDivElement | null>(null)
  return (
    <div
      ref={setElement}
      data-theme-scope={scheme}
      className={cn(scheme, "bg-background text-foreground", className)}
      {...props}
    >
      <PortalContainerProvider value={element}>{children}</PortalContainerProvider>
    </div>
  )
}
