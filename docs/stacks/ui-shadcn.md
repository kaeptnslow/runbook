# shadcn/ui — the concrete procedures

> **Applies when `.ai-eng-kit` → `stack.ui` is `shadcn`.**
> If it is not, this file does not describe this project. **Never initialize a UI library in a
> project that already has one, or has none on purpose** — that is a dependency decision and it
> belongs to the user.

The principle lives in `/build`: use what the project already has before hand-rolling a component,
and apply the recorded design system rather than inventing a look per feature. This is only how
shadcn expresses it.

---

## Is it set up?

_Reached from `/verify-setup`, check 4._

`components.json` at the project root is the marker. In a project the kit scaffolded and where it is
missing, `npx shadcn@latest init -b <library>` restores it — with the library the installed
components already use (see below), never the CLI's default: `init` without `-b` picks Base UI and
would put a second library next to Radix components.

In `mode: existing` this check is informational only: report what `stack.ui` records and move on.

## Which primitive library

_Reached from `/build`, before the first component is added or written in a session._

shadcn components sit on one of two primitive libraries. New projects the kit scaffolds use
**Base UI**; projects scaffolded before that change, and most existing projects, use **Radix** — and
stay on it. Read which one this project has, never assume it:

- `npx shadcn@latest info --json` → `base` (`base` or `radix`), or
- `components.json` → `style`: `base-…` is Base UI; `radix-…`, `new-york` or `default` is Radix;
  confirmed by `package.json` (`@base-ui/react` versus `radix-ui` / `@radix-ui/react-*`).

The two differ where an agent writes code by habit:

| | Base UI | Radix |
|---|---|---|
| Render a trigger as another element | `<DialogTrigger render={<Button variant="outline" />}>Open</DialogTrigger>` | `<DialogTrigger asChild><Button variant="outline">Open</Button></DialogTrigger>` |
| Forms | `Field`, `FieldLabel`, `FieldError` from `field`, wired to react-hook-form with `Controller` | `Form`, `FormField` from `form`, if installed |
| Look up a component | `ui.shadcn.com/docs/components/base/<name>` | `ui.shadcn.com/docs/components/radix/<name>` |

Two rules:

- **One library per project.** `npx shadcn@latest add` follows `components.json`, so an added
  component matches what is there. Never install the other library's packages, and never copy a
  snippet written for the other one — `asChild` is not a Base UI prop, and the docs a model
  remembers best are the Radix ones.
- **Migrating Radix → Base UI is the user's decision, never a side effect.** shadcn says a working
  Radix app does not need to migrate. If the user asks for it, the route is shadcn's own skill
  (`npx skills add shadcn/ui`, then one component per commit on a branch) — a task of its own, not
  part of a feature's `/build`.

## Adding a component

_Reached from `/build`._

Components are **copied into the project**, not imported from a package — that is the whole point of
shadcn, and it is why they live in `src/components/ui/` and are yours to edit.

```bash
npx shadcn@latest add <name> --yes
```

Two rules follow from that:

- **Look in `src/components/ui/` before building anything.** A second, hand-written version of a
  component that is already installed is the most common avoidable mess in a shadcn project.
- **Never recreate an installed component.** Custom components are compositions of the primitives
  that are already there.

## Applying the design system

_Reached from `/build` and `/architecture`._

`docs/design-system.md` is written by `/init` for every project, so treat it as binding rather than
optional: its colors, radius, typography and its hover/focus and light-dark rules apply to
everything built. shadcn takes its colors and radius from CSS variables, which is where those values
land.

Only ask for visual direction if that file is genuinely missing — a project that predates it.
