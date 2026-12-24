import type { Metadata } from "next"
import { BackupsView } from "@/features/backups/backups-view"
import { backupContext } from "@/lib/server/backup-runtime"
import { listBackups } from "@/lib/server/backups"
import { currentOperation } from "@/lib/server/maintenance"

export const metadata: Metadata = { title: "Backups · Runbook" }

export default async function BackupsPage({ searchParams }: PageProps<"/backups">) {
  const ctx = backupContext()
  const { backups, folderError } = listBackups(ctx)
  const restored = (await searchParams).restored === "1"
  return (
    <BackupsView
      backups={backups}
      folder={ctx.backupDir}
      folderConfigured={ctx.backupDirConfigured}
      folderError={folderError}
      running={currentOperation()}
      restored={restored}
    />
  )
}
