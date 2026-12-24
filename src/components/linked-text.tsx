import { linkify } from "@/lib/cases.rules"
import { cn } from "@/lib/utils"

/**
 * Plain text with line breaks kept; only http(s) addresses become links that open a new tab
 * (PROJ-3 AC-9). Nothing is ever rendered as HTML (EC-7).
 */
export function LinkedText({
  text,
  as: Tag = "p",
  className,
}: {
  text: string
  as?: "p" | "span" | "div"
  className?: string
}) {
  return (
    <Tag className={cn("whitespace-pre-wrap [overflow-wrap:anywhere]", className)}>
      {linkify(text).map((segment, i) =>
        segment.kind === "link" ? (
          <a
            key={i}
            href={segment.href}
            target="_blank"
            rel="noopener noreferrer"
            className="focus-ring rounded-sm text-primary underline underline-offset-2 hover:text-primary-hover"
          >
            {segment.text}
          </a>
        ) : (
          segment.text
        ),
      )}
    </Tag>
  )
}
