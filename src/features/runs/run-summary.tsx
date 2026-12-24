import { LocalTime } from "@/features/results/local-time"
import { formatDuration, type RunView } from "@/lib/runs.rules"

/** Numbers, time and, if given, duration and version of a run (AC-8). */
export function RunSummary({ run }: { run: RunView }) {
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
      <span className="tabular-nums">
        {run.passed.toLocaleString("en")} passed · {run.failed.toLocaleString("en")} failed ·{" "}
        {run.skipped.toLocaleString("en")} skipped
      </span>
      <LocalTime iso={run.ranAt} />
      {run.durationSeconds !== null && <span>{formatDuration(run.durationSeconds)}</span>}
      {run.version && <span className="[overflow-wrap:anywhere]">Version {run.version}</span>}
    </span>
  )
}
