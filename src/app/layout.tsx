import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeSync } from "@/components/theme-sync";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { AppShell } from "@/features/navigation/app-shell";
import { toNavProjects } from "@/features/navigation/nav-data";
import { getDb } from "@/lib/server/db";
import { listProjects } from "@/lib/server/store";
import { backupContext } from "@/lib/server/backup-runtime";
import { warningOf } from "@/lib/server/backups";
import type { BackupWarning } from "@/lib/backups.rules";

/** PROJ-7 AC-11: a broken check must never take the page down. */
function currentBackupWarning(): BackupWarning {
  try {
    return warningOf(backupContext());
  } catch {
    return null;
  }
}

// Every page shows current data from the database; nothing is prerendered at build time.
export const dynamic = "force-dynamic";

// Fonts ship with the app (AC-5). display "swap": text shows at once in a system font (EC-5).
const inter = localFont({
  src: "./fonts/inter-latin-wght-normal.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
});

const jetbrainsMono = localFont({
  src: "./fonts/jetbrains-mono-latin-wght-normal.woff2",
  variable: "--font-jetbrains-mono",
  weight: "100 800",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Runbook",
  description:
    "Track manual tests, tasks and automated test runs for each project milestone in one place.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // The theme script sets the class before hydration, so React must not compare it.
    <html
      lang="en"
      suppressHydrationWarning
      className={cn("font-sans", inter.variable, jetbrainsMono.variable)}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="antialiased">
        <ThemeSync />
        <TooltipProvider>
          <AppShell projects={toNavProjects(listProjects(getDb()))} backupWarning={currentBackupWarning()}>{children}</AppShell>
        </TooltipProvider>
      </body>
    </html>
  );
}
