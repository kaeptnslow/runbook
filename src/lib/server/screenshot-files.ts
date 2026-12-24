import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import type { Database } from "./database"
import { imagesHeld } from "./maintenance"

/**
 * Screenshot files next to the database (ADR-002). File names are the random tokens of the
 * screenshots table; nothing else is ever read from or written to this folder.
 */

const TOKEN = /^[a-f0-9]{32}$/

export const isScreenshotToken = (value: string) => TOKEN.test(value)

export type ScreenshotFiles = {
  write(token: string, bytes: Uint8Array): void
  read(token: string): Buffer | null
  remove(token: string): void
  /** Removes files without an entry in the database (after deletions and on start, AC-13). */
  sweep(db: Database): number
}

export function screenshotFiles(directory: string): ScreenshotFiles {
  const pathOf = (token: string) => {
    if (!isScreenshotToken(token)) throw new Error("Invalid screenshot token")
    return join(directory, token)
  }
  return {
    write(token, bytes) {
      mkdirSync(directory, { recursive: true })
      const path = pathOf(token)
      try {
        writeFileSync(path, bytes, { flag: "wx" })
      } catch (error) {
        // A half-written file must not stay behind (EC-9).
        rmSync(path, { force: true })
        throw error
      }
    },
    read(token) {
      try {
        return readFileSync(pathOf(token))
      } catch {
        return null
      }
    },
    remove(token) {
      // A running backup still reads this file; the next sweep removes it (PROJ-7 EC-8).
      if (imagesHeld()) return
      rmSync(pathOf(token), { force: true })
    },
    sweep(db) {
      if (imagesHeld()) return 0
      let names: string[]
      try {
        names = readdirSync(directory)
      } catch {
        return 0
      }
      const known = db.prepare("SELECT 1 FROM screenshots WHERE token = ?")
      let removed = 0
      for (const name of names) {
        if (!isScreenshotToken(name) || known.get(name)) continue
        rmSync(join(directory, name), { force: true })
        removed++
      }
      return removed
    },
  }
}

/** True when the error means the disk (or quota) is full (EC-9). */
export function isDiskFull(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code
  return code === "ENOSPC" || code === "EDQUOT"
}
