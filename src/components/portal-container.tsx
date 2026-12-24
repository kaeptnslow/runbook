"use client"

import * as React from "react"

/**
 * Element that popups (dialog, menu, select) render into. Inside a ThemeScope this is the
 * scope's own element, so a popup keeps the colour scheme of the area it was opened from.
 * Outside of a scope it is undefined and popups render into the document body.
 */
const PortalContainerContext = React.createContext<HTMLElement | null | undefined>(undefined)

export const PortalContainerProvider = PortalContainerContext.Provider

export function usePortalContainer() {
  return React.useContext(PortalContainerContext)
}
