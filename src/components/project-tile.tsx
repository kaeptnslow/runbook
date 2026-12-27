import { projectInitial, projectTone, type ProjectTone } from "@/lib/project-tone"
import { cn } from "@/lib/utils"

/* Literal class names so Tailwind generates them. */
const TONE_CLASS: Record<ProjectTone, string> = {
  "tone-blue": "bg-tone-blue",
  "tone-violet": "bg-tone-violet",
  "tone-cyan": "bg-tone-cyan",
  "tone-magenta": "bg-tone-magenta",
}

/** Coloured tile with the initial of a project. Decorative: the name always stands next to it. */
export function ProjectTile({
  id,
  name,
  className,
}: {
  id: string
  name: string
  className?: string
}) {
  return (
    <span
      aria-hidden="true"
      data-initial={projectInitial(name)}
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-md text-base font-semibold text-primary-foreground before:content-[attr(data-initial)]",
        TONE_CLASS[projectTone(id)],
        className,
      )}
    />
  )
}
