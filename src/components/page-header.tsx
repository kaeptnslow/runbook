import Link from "next/link"
import { ChevronRightIcon } from "lucide-react"

/** Parent, title and the main action on the right (docs/app-shell.md). */
export function PageHeader({
  parents = [],
  title,
  icon,
  meta,
  actions,
}: {
  parents?: { href: string; label: string }[]
  title: string
  /** Decorative tile before the title, e.g. of a project. */
  icon?: React.ReactNode
  meta?: React.ReactNode
  actions?: React.ReactNode
}) {
  return (
    <header className="flex flex-col gap-4 border-b border-border pb-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex min-w-0 flex-col gap-1">
        {parents.length > 0 && (
          <nav aria-label="Breadcrumb">
            <ol className="flex flex-wrap items-center gap-1 text-muted-foreground">
              {parents.map((parent) => (
                <li key={parent.href} className="flex min-w-0 items-center gap-1">
                  <Link
                    href={parent.href}
                    className="focus-ring truncate rounded-md hover:text-foreground hover:underline"
                  >
                    {parent.label}
                  </Link>
                  <ChevronRightIcon aria-hidden="true" className="size-4 shrink-0" />
                </li>
              ))}
            </ol>
          </nav>
        )}
        <div className="flex min-w-0 items-center gap-3">
          {icon}
          <h1 className="min-w-0 text-2xl font-semibold tracking-tight break-words">{title}</h1>
        </div>
        {meta}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-start gap-2">{actions}</div>}
    </header>
  )
}
