// @vitest-environment node
import { openDatabase, transaction } from "./database"

describe("transaction", () => {
  it("nested units roll back with the outer one (PROJ-5 AC-7)", () => {
    const db = openDatabase(":memory:")
    db.prepare("INSERT INTO projects (id, name, created_at) VALUES ('a', 'A', 'now')").run()
    expect(() =>
      transaction(db, () => {
        transaction(db, () => db.prepare("UPDATE projects SET name = 'B' WHERE id = 'a'").run())
        throw new Error("abort")
      }),
    ).toThrow("abort")
    expect(db.prepare("SELECT name FROM projects").get()).toEqual({ name: "A" })
    // Afterwards a normal unit works again.
    transaction(db, () => transaction(db, () => db.prepare("UPDATE projects SET name = 'C'").run()))
    expect(db.prepare("SELECT name FROM projects").get()).toEqual({ name: "C" })
    db.close()
  })
})
