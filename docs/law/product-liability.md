# Product liability — what the EU rules mean for software you put on the market

> **Applies when `.ai-eng-kit` → `law` includes `product-liability`** — the product is software
> offered **in the course of a business** (paid, or free as part of a business) to people in the EU.
> It is independent of personal data and travels alongside the data-protection packs, never instead
> of them. If `product-liability` is not recorded, this file does not describe this project's
> obligations.
>
> This is an engineering reference, not legal advice. Written 2026-12-11 against Germany's new
> Produkthaftungsgesetz (ProdHaftG, BGBl. 2026 I Nr. 321, in force since 2026-12-09), which implements
> Directive (EU) 2024/2853; **not yet reviewed by a lawyer specialising in product liability** — a
> project betting real exposure on a reading here confirms it with counsel first. Section numbers are
> the German ones. Every other EU state implements the same directive under its own numbering: the
> structure below holds there, the citations are a hand-off to a lawyer in that country. A product
> offered only in Switzerland is not covered by this file — Swiss product liability is its own law.

Data protection asks *may you process this data*. Product liability asks something else: **when the
product injures a person, damages their private property or destroys their private data, the
manufacturer pays — without anyone having to prove fault.** There is nothing to be "compliant" with.
What the kit can do is keep the defect risk low and the evidence complete, and both are things the
workflow already produces when it is followed.

---

## Vocabulary

| English | German (use alongside) | Meaning |
|---|---|---|
| manufacturer | **Hersteller** (§ 3) | who develops the product or has it developed, or puts their name or brand on it — the founder shipping an app built with an agent is one |
| placing on the market | **Inverkehrbringen** (§ 6) | first making the product available in the EU; for software used without such a step, **putting into service** (*Inbetriebnahme*) |
| component | **Komponente** (§ 4) | anything integrated into or connected with the product, including a **related service** |
| related service | **verbundener Dienst** (§ 4 Abs. 2) | a digital service without which one or more product functions could not be performed — the database host, the payment provider, the model API |
| defect | **Fehler** (§ 7) | the product does not provide the safety that the law requires or that people may expect |
| manufacturer's control | **Kontrolle des Herstellers** (§ 8 Abs. 2) | the manufacturer can still ship updates — for a web app or SaaS, always |
| substantial modification | **wesentliche Änderung** (§ 5) | a change that alters performance, purpose or type beyond the original risk assessment and creates a new or higher risk |

Never describe the app as *haftungssicher*, *liability-proof*, *rechtssicher* or *covered* — the
boundary in `/dsgvo` applies here unchanged.

## 1. Does it apply?

- **Software is a product** (§ 2 Abs. 1 Nr. 3) — applications, updates, AI systems. The directive's
  recital 13 says how it is supplied does not matter: installed, accessed over a network or cloud, or
  as software-as-a-service. A web app counts.
- **Only in the course of a business** (§ 6 Abs. 2/3). The exception is narrow: free and open-source
  software developed or supplied **outside** a business (§ 2 Abs. 1 Nr. 3). A free tier of a
  commercial product is not outside a business.
- **Launched on or after 2026-12-09 → this law. Up to and including 2026-12-08 → the old ProdHaftG
  of 1989** (§ 23). Whether a later release of a product launched before that date counts as a new
  product (a substantial modification, § 5 / § 17 Abs. 2) is a question for counsel — say so, do not
  decide it.
- **Whoever substantially changes someone else's product and releases it becomes its manufacturer**
  (§ 5 Abs. 1). That is the situation of a team that takes over existing software, adds features and
  ships it under their own operation.

## 2. Which damage counts (§ 1) — and the one that reaches ordinary apps

Only damage to a **natural person**:

1. death, bodily injury or damage to health — **including medically recognised harm to mental health**
2. damage to or destruction of **property**, unless it is the defective product itself or used
   **exclusively** for professional purposes (mixed use counts)
3. **destruction or corruption of data that is not used for professional purposes**

The third line is the one that reaches a to-do app, a notes app, a photo or journal product: a
migration that drops a column, a sync that overwrites newer data, a delete without confirmation, a
breach that encrypts the store. **For a product whose users keep private data in it, losing that data
is a liability case** — this is why `/architecture` designs for it and `/deploy` requires a tested
restore (section 7).

Not covered by this law: pure financial loss, a business customer's lost revenue, downtime as such,
data used only for work. Contract and tort law may still apply to those (§ 21 Abs. 2) — that is the
lawyer's territory, not this file's.

## 3. What makes software defective (§ 7)

All circumstances count, among them — the ones that become engineering work in bold:

- presentation and characteristics, **including the instructions for installation, use and
  maintenance** (Nr. 1) — what the product tells its users is part of the product
- **reasonably foreseeable use** (Nr. 2), not only the intended one
- **the effect of the product's ability to keep learning or acquire new features** after launch
  (Nr. 3) — AI features; see `docs/law/ai-act.md` where recorded
- the foreseeable effect of other products used together with it (Nr. 4)
- **product-safety requirements, including security-relevant cybersecurity requirements** (Nr. 5) —
  a vulnerability that lets someone destroy users' data is a defect
- **the specific needs of the intended user group** (Nr. 7) — children, patients, older people

A product is not defective just because a better version or a later update exists (§ 8 Abs. 3).

## 4. After launch: control, updates and security updates (§§ 8, 9)

The defect is judged at the moment the product left the manufacturer's control (§ 8 Abs. 2). **As long
as the manufacturer can ship updates, it has not left** — for a web app or SaaS that is the whole time
it is operated. And the defence "the defect did not exist at launch" falls away (§ 9 Abs. 2) when the
defect comes from:

- a related service
- the software itself, including an update or upgrade
- **the absence of a software update or upgrade needed to keep the product safe**
- a substantial modification

In plain terms: **keeping dependencies patched is a duty for as long as the product runs**, not a
nice-to-have. A known, fixable vulnerability that stayed open and was used to destroy users' data is
the case this rule was written for. The kit's answer is an owner and a rhythm (section 7), and
`/security-check` checking for known vulnerabilities in the dependencies every run.

## 5. Related services are components (§ 4)

When a defective component causes the product's defect, **both** the product's manufacturer and the
component's manufacturer are liable (§ 4 Abs. 1, jointly — § 15). The database host, the auth
provider, the payment provider, the model API: each is a component of the app. Two consequences:

- **know which ones the product cannot work without**, what fails when each one is down or wrong,
  and who is responsible for it under which contract — the register in `docs/product-record.md`
- choosing a component is a design decision with a reason (`design.md` → Technical Decisions), which
  is the evidence that the choice was made with care

Open-source components developed outside a business do not make their authors liable (§ 4 Abs. 1
Satz 3) — the app's manufacturer remains liable for integrating them.

## 6. Evidence: what defends the product (§§ 9, 17–20)

- The manufacturer is not liable if the defect **could not be detected by the objective state of
  science and technology** at the relevant time (§ 9 Abs. 1 Nr. 3). Showing that requires records of
  what was tested, when, and against what.
- A court can order the manufacturer to **disclose relevant evidence** (§ 19). **Not disclosing it
  leads to the presumption that the product is defective** (§ 20 Abs. 1 Nr. 1); an obvious malfunction
  in foreseeable use does the same (Nr. 3).
- Claims expire **ten years** after the product was placed on the market (§ 17), twenty-five for
  latent bodily injury. **Liability cannot be excluded or limited by contract** (§ 18) — terms of
  service do not help against an injured person.

**The kit's workflow already produces this evidence:** `spec.md` (what the product promises),
`design.md` (decisions and their reasons), `tasks.md` + tests (the AC → Task → Test chain),
`qa-report.md` (what was verified, when), `docs/production/security-report.md` (live checks and their
history), `features/INDEX.md` → `## Deployments` (when each release went live) and the git history
behind all of it. Two things keep it usable as evidence:

- **it has to survive ten years** — the git repository is the archive: no history rewrites across
  released commits, no deleting the repository when the product is sold or handed over
- **mark what is a trade secret** (§ 19 Abs. 3/4) — a court can protect it, but only if someone says
  which documents contain it

## 7. What becomes engineering work

| Duty | Where in the kit | Concretely |
|---|---|---|
| Know the related services (§ 4) | `/architecture` → `docs/product-record.md` | one register row per service the product cannot work without |
| Do not lose users' private data (§ 1 Abs. 1 Nr. 3) | `/architecture` (design) · `/deploy` (gate) | destructive actions confirmed or reversible; migrations that could drop or overwrite data named before they run; backups on, **a restore tried once** before launch |
| Security updates while operated (§§ 8, 9 Abs. 2) | `/deploy` (owner) · `/security-check` (check) | a named owner and rhythm in `docs/product-record.md`; known-vulnerability audit of the dependencies each run, findings routed through `/build` |
| Instructions are part of the product (§ 7 Nr. 1) | `/write-spec` | where misuse could destroy data or cause harm, the warning the user sees is an acceptance criterion |
| Evidence for ten years (§§ 9, 17, 19) | every skill · `/cleanup` | keep the chain; git history is the archive; trade secrets marked |

How the "private data" gate applies depends on who uses the product — record it once
(`Product liability:` line in `docs/PRD.md` → Constraints, section 8):

- **users keep private (non-work) data in it** → the tested restore is a **hard gate** in `/deploy`
- **only business users with work data** → § 1 Abs. 1 Nr. 3 does not reach it; the restore is
  recommended, not a gate — say why

## 8. `docs/product-record.md` — the shape

Created by `/architecture` the first time a design names a related service, or by `/deploy` before the
first launch — whichever comes first — and kept current by both. Written in the project's working
language. Never a copy of what the feature folders already hold; it points at them.

```markdown
# Product record

> Kept for product liability (`docs/law/product-liability.md`). Not legal advice.

**Users' private data in the product:** yes | no — <one sentence why>

## Related services
| Service | What it does for the product | Functions that fail without it | Responsible (contract / account) |
|---|---|---|---|

## Security updates
- **Owner:** <a person, not "the team">
- **Rhythm:** <e.g. dependency audit at every /security-check run, at least monthly; critical fixes within <n> days>
- **Last audit:** <date> — <result, pointer to docs/production/security-report.md>

## Backups and restore
- **Backups:** <where, how often, retention>
- **Restore tried:** <date> — <what was restored, by whom>

## Evidence
Specs, designs, QA reports: `features/`. Releases: `features/INDEX.md` → Deployments.
Live checks: `docs/production/security-report.md`. Archive: this git repository — kept ten years
after the last release.
**Trade secrets:** <documents or paths that contain them, or "none marked">
```

## Boundaries

- A lawyer decides whether a specific damage case is covered, whether a release before 2026-12-09
  became a new product, and what holds outside Germany. Say so; do not decide it.
- **Insurance is a question for the user's insurer**, worth one sentence before launch: does the
  business liability insurance cover software product liability, including data loss?
- Mention the rule once where it bites; do not build compliance theatre around a todo app. The
  duties above are good engineering anyway — the law makes skipping them expensive.
