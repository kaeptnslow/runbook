import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { AppSidebar } from "./app-sidebar"
import type { NavProject } from "./nav-data"

/** Navigation left, content right; on phones a menu button top left (docs/app-shell.md). */
export function AppShell({
  projects,
  children,
}: {
  projects: NavProject[]
  children: React.ReactNode
}) {
  return (
    <SidebarProvider>
      <AppSidebar projects={projects} />
      <SidebarInset>
        <div className="flex h-14 items-center gap-2 border-b border-border px-2 md:hidden">
          <SidebarTrigger size="icon" aria-label="Open navigation" />
          <span className="font-semibold">Runbook</span>
        </div>
        <div className="flex w-full max-w-[1600px] flex-1 flex-col p-4 sm:p-8">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  )
}
