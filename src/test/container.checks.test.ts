import { readFileSync } from "node:fs"
import { join } from "node:path"

/**
 * #17: the container files keep the promises of the installation guide. Building and starting the
 * image needs Docker and is checked separately; `npm run test:production` starts the same runtime
 * without Docker.
 */
const ROOT = process.cwd()
const read = (file: string) => readFileSync(join(ROOT, file), "utf8")
const dockerfile = read("Dockerfile")
const compose = read("compose.yaml")
const dockerignore = read(".dockerignore").split("\n").map((line) => line.trim())

describe("Dockerfile", () => {
  it("builds and runs on Node 26 without an architecture of its own", () => {
    const bases = [...dockerfile.matchAll(/^FROM\s+(\S+)/gm)].map((m) => m[1])
    expect(bases.length).toBeGreaterThanOrEqual(2)
    for (const base of bases) expect(base).toMatch(/^node:26(-|$)/)
    const instructions = dockerfile.split("\n").filter((line) => !line.trimStart().startsWith("#"))
    expect(instructions.join("\n")).not.toMatch(/--platform|amd64|x86_64|aarch64|arm64/i)
  })

  it("ships only the assembled runtime and runs without root rights", () => {
    const runtime = dockerfile.slice(dockerfile.lastIndexOf("FROM "))
    expect(runtime).toMatch(/COPY --from=build \/runtime \.\//)
    expect(runtime).not.toMatch(/^COPY (?!--from)/m)
    expect(runtime).toMatch(/^USER node$/m)
    expect(runtime.indexOf("USER node")).toBeLessThan(runtime.indexOf("CMD"))
  })

  it("sets folders, time zone and health check", () => {
    expect(dockerfile).toMatch(/RUNBOOK_DATA_DIR=\/data/)
    expect(dockerfile).toMatch(/RUNBOOK_BACKUP_DIR=\/backups/)
    expect(dockerfile).toMatch(/TZ=Europe\/Berlin/)
    expect(dockerfile).toMatch(/HOSTNAME=0\.0\.0\.0/)
    expect(dockerfile).toMatch(/HEALTHCHECK .*healthcheck\.mjs/)
    expect(dockerfile).toMatch(/CMD \["node", "server\.js"\]/)
  })
})

describe("compose.yaml", () => {
  it("starts exactly one container that comes back by itself", () => {
    const services = compose.slice(compose.indexOf("services:"))
    expect([...services.matchAll(/^ {2}[a-z][\w-]*:\s*$/gm)]).toHaveLength(1)
    expect(compose).toMatch(/restart: unless-stopped/)
    expect(compose).toMatch(/healthcheck:/)
  })

  it("takes every setting from the environment with defaults, without an env file", () => {
    expect(compose).toContain("${RUNBOOK_PORT:-3000}:3000")
    expect(compose).toContain("${RUNBOOK_DATA_DIR:-./data}")
    expect(compose).toContain("${RUNBOOK_BACKUP_DIR:-./backups}")
    expect(compose).toContain("${RUNBOOK_TIMEZONE:-Europe/Berlin}")
    expect(compose).toContain("${RUNBOOK_ALLOWED_HOSTS:-}")
    expect(compose).not.toMatch(/env_file/)
  })
})

describe(".dockerignore", () => {
  it.each(["data/", ".env", ".env.*", ".git", "node_modules", "test-results", "playwright-report", "coverage"])(
    "keeps %s out of the image",
    (entry) => {
      expect(dockerignore).toContain(entry)
    },
  )
})
