"use client"

import * as React from "react"
import { InfoIcon, CircleAlertIcon, MoreHorizontalIcon } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { CaseRow, type CaseRowData } from "@/components/case-row"
import { EmptyState, ErrorState, ListSkeleton } from "@/components/list-states"
import { ProgressBar } from "@/components/progress-bar"
import { StatusBadge } from "@/components/status-badge"
import { ThemeScope } from "@/components/theme-scope"
import { CASE_STATUSES } from "@/lib/case-status"
import { cn } from "@/lib/utils"
import { SAMPLE_CASES, SAMPLE_PROGRESS } from "@/features/design-system/sample-data"
import { TokenValue } from "@/features/design-system/token-value"

/* Literal class names so Tailwind generates them. */
const COLOR_TOKENS: { names: string[]; purpose: string; swatch: string }[] = [
  { names: ["background"], purpose: "Page background", swatch: "bg-background" },
  { names: ["card", "popover"], purpose: "Surfaces, fields, dialogs", swatch: "bg-card" },
  { names: ["foreground"], purpose: "Text", swatch: "bg-foreground" },
  { names: ["muted-foreground"], purpose: "Secondary text", swatch: "bg-muted-foreground" },
  { names: ["muted", "secondary"], purpose: "Subtle surfaces, hover", swatch: "bg-muted" },
  { names: ["border"], purpose: "Dividers", swatch: "bg-border" },
  { names: ["input"], purpose: "Field borders", swatch: "bg-input" },
  { names: ["primary"], purpose: "Main button, active elements", swatch: "bg-primary" },
  { names: ["primary-hover"], purpose: "Primary on hover", swatch: "bg-primary-hover" },
  { names: ["primary-active"], purpose: "Primary when pressed", swatch: "bg-primary-active" },
  {
    names: ["primary-foreground"],
    purpose: "Text on primary and destructive",
    swatch: "bg-primary-foreground",
  },
  { names: ["accent"], purpose: "Selection, subtle blue", swatch: "bg-accent" },
  { names: ["ring"], purpose: "Focus ring", swatch: "bg-ring" },
  { names: ["destructive"], purpose: "Delete", swatch: "bg-destructive" },
  { names: ["sidebar"], purpose: "Navigation surface", swatch: "bg-sidebar" },
  { names: ["sidebar-foreground"], purpose: "Navigation text", swatch: "bg-sidebar-foreground" },
  { names: ["sidebar-muted"], purpose: "Navigation secondary text", swatch: "bg-sidebar-muted" },
  { names: ["sidebar-accent"], purpose: "Active navigation entry", swatch: "bg-sidebar-accent" },
  { names: ["sidebar-border"], purpose: "Navigation dividers", swatch: "bg-sidebar-border" },
  { names: ["sidebar-ring"], purpose: "Navigation focus ring", swatch: "bg-sidebar-ring" },
  { names: ["tone-blue"], purpose: "Project tile", swatch: "bg-tone-blue" },
  { names: ["tone-violet"], purpose: "Project tile, logo spine", swatch: "bg-tone-violet" },
  { names: ["tone-cyan"], purpose: "Project tile", swatch: "bg-tone-cyan" },
  { names: ["tone-magenta"], purpose: "Project tile", swatch: "bg-tone-magenta" },
]

const STATUS_SWATCH = {
  passed: { text: "bg-passed", surface: "bg-passed-surface" },
  failed: { text: "bg-failed", surface: "bg-failed-surface" },
  skipped: { text: "bg-skipped", surface: "bg-skipped-surface" },
  open: { text: "bg-open", surface: "bg-open-surface" },
} as const

const FONT_SIZES = [
  { px: 12, className: "text-xs", note: "Labels, counters" },
  { px: 14, className: "text-sm", note: "Default" },
  { px: 16, className: "text-base", note: "Emphasis" },
  { px: 20, className: "text-xl", note: "Section title" },
  { px: 24, className: "text-2xl", note: "Page title" },
]

const SPACING = [
  { px: 4, className: "w-1" },
  { px: 8, className: "w-2" },
  { px: 12, className: "w-3" },
  { px: 16, className: "w-4" },
  { px: 24, className: "w-6" },
  { px: 32, className: "w-8" },
]

const PRIORITIES = [
  { value: "high", label: "High" },
  { value: "normal", label: "Normal" },
  { value: "low", label: "Low" },
]

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-base">{title}</h3>
      {children}
    </section>
  )
}

function Swatch({ className }: { className: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("size-8 shrink-0 rounded-md border border-border", className)}
    />
  )
}

function Colors() {
  return (
    <Section title="Colors">
      <ul className="grid gap-2 sm:grid-cols-2">
        {COLOR_TOKENS.map(({ names, purpose, swatch }) => (
          <li key={names[0]} className="flex min-w-0 items-center gap-3">
            <Swatch className={swatch} />
            <div className="flex min-w-0 flex-col">
              <span className="font-mono text-xs [overflow-wrap:anywhere]">
                {names.join(", ")}
              </span>
              <span className="text-xs text-muted-foreground">{purpose}</span>
              <TokenValue name={names[0]} className="font-mono text-xs text-muted-foreground" />
            </div>
          </li>
        ))}
      </ul>
      <h4 className="text-sm">Status</h4>
      <ul className="grid gap-2 sm:grid-cols-2">
        {CASE_STATUSES.map((status) => (
          <li key={status} className="flex min-w-0 items-center gap-3">
            <Swatch className={STATUS_SWATCH[status].text} />
            <Swatch className={STATUS_SWATCH[status].surface} />
            <div className="flex min-w-0 flex-col">
              <span className="font-mono text-xs">
                {status} / {status}-surface
              </span>
              <span className="font-mono text-xs text-muted-foreground">
                <TokenValue name={status} /> / <TokenValue name={`${status}-surface`} />
              </span>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  )
}

function Typography() {
  return (
    <Section title="Typography">
      <ul className="flex flex-col gap-2">
        {FONT_SIZES.map(({ px, className, note }) => (
          <li key={px} className="flex items-baseline gap-3">
            <span className="w-12 shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
              {px} px
            </span>
            <span className={cn(className, "min-w-0 truncate")}>{note}</span>
          </li>
        ))}
      </ul>
      <p className="flex flex-wrap gap-x-4 gap-y-1">
        <span className="font-normal">Body 400</span>
        <span className="font-medium">Control 500</span>
        <span className="font-semibold">Heading 600</span>
      </p>
      <p className="font-mono text-xs [overflow-wrap:anywhere]">
        JetBrains Mono · case-0042 · TypeError: cannot read properties of undefined
      </p>
      <p className="tabular-nums">Tabular numbers: 1111 / 8888 · 09:41:07</p>
    </Section>
  )
}

function SpacingAndRadius() {
  return (
    <Section title="Spacing and radius">
      <ul className="flex flex-col gap-1.5">
        {SPACING.map(({ px, className }) => (
          <li key={px} className="flex items-center gap-3">
            <span className="w-12 shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
              {px} px
            </span>
            <span aria-hidden="true" className={cn("h-3 rounded-sm bg-primary", className)} />
          </li>
        ))}
      </ul>
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="size-12 rounded-lg border border-input bg-muted" />
        <span className="text-xs">
          Radius <TokenValue name="radius" className="font-mono text-muted-foreground" />, the
          same everywhere
        </span>
      </div>
    </Section>
  )
}

function Buttons() {
  return (
    <div className="flex flex-col gap-2">
      <h4 className="text-sm">Buttons</h4>
      <div className="flex flex-wrap gap-2">
        <Button>Primary</Button>
        <Button variant="outline">Neutral</Button>
        <Button variant="destructive">Delete</Button>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button disabled>Primary</Button>
        <Button variant="outline" disabled>
          Neutral
        </Button>
        <Button variant="destructive" disabled>
          Delete
        </Button>
      </div>
    </div>
  )
}

function Fields() {
  const id = React.useId()
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-input`}>Input</Label>
        <Input id={`${id}-input`} placeholder="Milestone name" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-input-disabled`}>Input (disabled)</Label>
        <Input id={`${id}-input-disabled`} disabled defaultValue="v1.0" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-input-error`}>Input (error)</Label>
        <Input
          id={`${id}-input-error`}
          aria-invalid="true"
          aria-describedby={`${id}-input-error-msg`}
          defaultValue="v1.0"
        />
        <p id={`${id}-input-error-msg`} className="text-xs text-destructive">
          A milestone with this name exists.
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-textarea`}>Textarea</Label>
        <Textarea id={`${id}-textarea`} placeholder="Describe the steps" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-textarea-disabled`}>Textarea (disabled)</Label>
        <Textarea id={`${id}-textarea-disabled`} disabled defaultValue="Read only" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-textarea-error`}>Textarea (error)</Label>
        <Textarea
          id={`${id}-textarea-error`}
          aria-invalid="true"
          aria-describedby={`${id}-textarea-error-msg`}
        />
        <p id={`${id}-textarea-error-msg`} className="text-xs text-destructive">
          Please describe at least one step.
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-select`}>Select</Label>
        <Select items={PRIORITIES} defaultValue="normal">
          <SelectTrigger id={`${id}-select`} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PRIORITIES.map((p) => (
              <SelectItem key={p.value} value={p.value}>
                {p.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-select-disabled`}>Select (disabled)</Label>
        <Select items={PRIORITIES} defaultValue="low" disabled>
          <SelectTrigger id={`${id}-select-disabled`} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PRIORITIES.map((p) => (
              <SelectItem key={p.value} value={p.value}>
                {p.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-select-error`}>Select (error)</Label>
        <Select items={PRIORITIES}>
          <SelectTrigger
            id={`${id}-select-error`}
            className="w-full"
            aria-invalid="true"
            aria-describedby={`${id}-select-error-msg`}
          >
            <SelectValue placeholder="Choose a priority" />
          </SelectTrigger>
          <SelectContent>
            {PRIORITIES.map((p) => (
              <SelectItem key={p.value} value={p.value}>
                {p.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p id={`${id}-select-error-msg`} className="text-xs text-destructive">
          Choose a priority.
        </p>
      </div>
    </div>
  )
}

function TabsDemo() {
  return (
    <div className="flex flex-col gap-2">
      <h4 className="text-sm">Tabs</h4>
      <Tabs defaultValue="manual">
        <TabsList>
          <TabsTrigger value="manual">Manual</TabsTrigger>
          <TabsTrigger value="automated">Automated</TabsTrigger>
          <TabsTrigger value="archive" disabled>
            Archive
          </TabsTrigger>
        </TabsList>
        <TabsContent value="manual" className="text-muted-foreground">
          Manual cases of this milestone.
        </TabsContent>
        <TabsContent value="automated" className="text-muted-foreground">
          Automated runs of this milestone.
        </TabsContent>
      </Tabs>
    </div>
  )
}

function DialogDemo() {
  return (
    <div className="flex flex-col gap-2">
      <h4 className="text-sm">Dialog</h4>
      <div className="flex flex-wrap gap-2">
        <Dialog>
          <DialogTrigger render={<Button variant="outline" />}>Open dialog</DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete milestone?</DialogTitle>
              <DialogDescription>
                “v1.0” and its 6 cases will be removed. This is only a sample.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
              <DialogClose render={<Button variant="destructive" />}>Delete</DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <Button variant="outline" disabled>
          Open dialog
        </Button>
      </div>
    </div>
  )
}

function MenuDemo() {
  return (
    <div className="flex flex-col gap-2">
      <h4 className="text-sm">Menu</h4>
      <div className="flex flex-wrap gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="outline" />}>
            <MoreHorizontalIcon aria-hidden="true" />
            Actions
          </DropdownMenuTrigger>
          <DropdownMenuContent className="min-w-40">
            <DropdownMenuItem>Edit</DropdownMenuItem>
            <DropdownMenuItem>Duplicate</DropdownMenuItem>
            <DropdownMenuItem disabled>Archive</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive">Delete</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Button variant="outline" disabled>
          <MoreHorizontalIcon aria-hidden="true" />
          Actions
        </Button>
      </div>
    </div>
  )
}

function AlertDemo() {
  return (
    <div className="flex flex-col gap-2">
      <h4 className="text-sm">Message</h4>
      <Alert>
        <InfoIcon aria-hidden="true" />
        <AlertTitle>Milestone closed</AlertTitle>
        <AlertDescription>All cases are rated. You can reopen it at any time.</AlertDescription>
      </Alert>
      <Alert variant="destructive">
        <CircleAlertIcon aria-hidden="true" />
        <AlertTitle>Could not save the result</AlertTitle>
        <AlertDescription>The server did not answer. Your input is still here.</AlertDescription>
      </Alert>
    </div>
  )
}

function CaseList() {
  const [cases, setCases] = React.useState<CaseRowData[]>(SAMPLE_CASES)
  return (
    <div className="divide-y divide-border overflow-hidden rounded-md border border-border">
      {cases.map((item, index) => (
        <CaseRow
          key={item.title}
          data={item}
          onRate={(status) =>
            setCases((current) =>
              current.map((c, i) => (i === index ? { ...c, status } : c)),
            )
          }
        />
      ))}
    </div>
  )
}

function ListStatesDemo() {
  const [retries, setRetries] = React.useState(0)
  return (
    <div className="flex flex-col gap-3">
      <h4 className="text-sm">Loading</h4>
      <ListSkeleton rows={3} />
      <h4 className="text-sm">Empty</h4>
      <EmptyState
        message="No cases in this milestone yet."
        action={<Button variant="outline">Add a case</Button>}
      />
      <h4 className="text-sm">Error</h4>
      <ErrorState
        message={
          retries === 0
            ? "The cases could not be loaded."
            : `The cases could not be loaded (tried ${retries + 1} times).`
        }
        onRetry={() => setRetries((n) => n + 1)}
      />
    </div>
  )
}

/** The full set of tokens and building blocks in one fixed colour scheme. */
export function ShowcasePanel({ scheme }: { scheme: "light" | "dark" }) {
  const title = scheme === "light" ? "Light" : "Dark"
  return (
    <ThemeScope
      scheme={scheme}
      aria-labelledby={`showcase-${scheme}`}
      role="region"
      className="flex min-w-0 flex-col gap-8 rounded-lg border border-border p-4 sm:p-6"
    >
      <h2 id={`showcase-${scheme}`} className="text-xl">
        {title}
      </h2>
      <Colors />
      <Typography />
      <SpacingAndRadius />
      <Section title="Components">
        <Buttons />
        <Fields />
        <TabsDemo />
        <DialogDemo />
        <MenuDemo />
        <AlertDemo />
      </Section>
      <Section title="Status">
        <div className="flex flex-wrap gap-2">
          {CASE_STATUSES.map((status) => (
            <StatusBadge key={status} status={status} />
          ))}
        </div>
      </Section>
      <Section title="Progress">
        <ProgressBar counts={SAMPLE_PROGRESS} />
        <ProgressBar counts={{}} />
      </Section>
      <Section title="Case row">
        <CaseList />
      </Section>
      <Section title="List states">
        <ListStatesDemo />
      </Section>
    </ThemeScope>
  )
}
