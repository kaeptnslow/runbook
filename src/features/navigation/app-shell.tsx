import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { Logo } from "@/components/logo"
import type { BackupWarning } from "@/lib/backups.rules"
import { BackupWarningBanner } from "@/features/backups/backup-warning"
import { AppSidebar } from "./app-sidebar"
import type { NavProject } from "./nav-data"

/** Navigation left, content right; on phones a menu button top left (docs/app-shell.md). */
export function AppShell({
  projects,
  backupWarning = null,
  children,
}: {
  projects: NavProject[]
  /** PROJ-7 AC-11 */
  backupWarning?: BackupWarning
  children: React.ReactNode
}) {
  return (
    <SidebarProvider>
      <AppSidebar projects={projects} />
      <SidebarInset>
        <div className="flex h-14 items-center gap-2 border-b border-sidebar-border bg-sidebar px-2 text-sidebar-foreground md:hidden">
          <SidebarTrigger size="icon" aria-label="Open navigation" className="hover:bg-sidebar-accent dark:hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:ring-sidebar-ring" />
          <Logo className="size-6 shrink-0" />
          <span className="font-semibold">Runbook</span>
        </div>
        <div className="flex w-full max-w-[1600px] flex-1 flex-col p-4 sm:p-8">
          <BackupWarningBanner warning={backupWarning} />
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
