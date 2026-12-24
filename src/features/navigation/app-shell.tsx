import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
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
        <div className="flex h-14 items-center gap-2 border-b border-border px-2 md:hidden">
          <SidebarTrigger size="icon" aria-label="Open navigation" />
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
