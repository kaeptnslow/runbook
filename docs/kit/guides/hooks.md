# Commit gate — optional

> **Opt-in.** Set up only when the user asks (`/verify-setup hooks`). `create`, `add` and `update`
> never install a hook, and no other skill does. An existing hook setup (husky, lefthook,
> pre-commit, the project's own `core.hooksPath`) wins: extend it with the same steps instead of
> adding a second mechanism.

A skill running the checks is an instruction; a Git hook is executed by Git. The gate refuses a
commit while a check is red — for every agent and every person committing in this clone — so a
session cannot leave a red state behind in the history, even after its context was compacted.

## What it runs

**Default: the fast stages only** — `lint`, `typecheck`, `structure`, for every runtime that
records them. Tests and build stay where they are: `/build` runs the suites once per verified level
and the closing plan once at the end, and it commits right after — a full check inside the hook
would run the same suite twice per level. **Full** (the complete closing plan) is the user's
explicit choice; say what it costs before they pick it.

Take the commands from the registry, never from memory: run `node docs/kit/checks/plan.cjs`
(`docs/kit/guides/checks.md` → Resolve and run) to confirm the registry resolves, then list

- default: each runtime's own `commands.lint`, `commands.typecheck`, `commands.structure` that is a
  command string, with its `root` — individual commands, not an aggregate that also runs tests;
- full: the planner's `steps`, in order.

A stage recorded `false` is skipped; a required stage that is `null` is `/init checks` first.
Nothing to run at all — no linter, no type or structure check — means the fast gate would be
empty: say so, offer the linter recommendation from the checks guide or the full gate, and install
nothing until there is a real check.

## Set it up

1. Show the user the exact steps the gate will run and what a refused commit looks like. Wait
   for their go.
2. Copy `assets/hooks/pre-commit` from the `/verify-setup` skill folder to `.githooks/pre-commit`
   and make it executable (`chmod +x`). Do not rewrite it.
3. Write `.githooks/commit-checks`, one step per line as `<root>|<command>`, `.` for the
   project root:

   ```
   .|npm run lint
   .|npm run typecheck
   worker|ruff check .
   ```
4. 👤 `git config core.hooksPath .githooks` — the user runs it (the kit's settings ask before an
   agent changes that value). It is a per-clone setting: every further clone and every teammate
   runs it once. Say so; a committed `.githooks/` alone enforces nothing.
5. Prove it, once: make one check fail on purpose in a scratch change, attempt a commit, show
   that it is refused, restore the change, commit. A gate that was never red is not known to work.
6. Commit `.githooks/` and add one line to the memory file's **How This Project Runs**: that the
   commit gate is on, which stages it runs, and the `git config` line for new clones.

## What it is, and what it is not

- A refused commit is a failed check: fix the cause (`docs/kit/guides/checks.md` → Changes to
  verification). Never commit with `--no-verify`, never change `core.hooksPath`, and never edit
  `.githooks/` to get past it — a wrong check is shown to the user with the proposed change.
- Where the agent has a permissions file the kit ships, bypassing is denied and editing
  `.githooks/` asks first. For every other agent this is an instruction. Either way the hook is a
  review gate, not a sandbox: a person can still bypass it deliberately. Enforcement nobody can
  bypass is the CI pack's required check (`docs/stacks/ci-github-actions.md`).
- It does not replace the closing plan, `/qa` or CI. It only keeps red commits out between them.
