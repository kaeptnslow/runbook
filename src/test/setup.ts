// The /vitest entry augments Vitest's own `expect` types — the plain entry augments Jest's.
import '@testing-library/jest-dom/vitest'

// Newer Node versions ship their own localStorage global, which is empty without
// --localstorage-file and hides jsdom's. Provide an in-memory Storage when it is unusable.
class MemoryStorage implements Storage {
  private data = new Map<string, string>()
  get length() {
    return this.data.size
  }
  clear() {
    this.data.clear()
  }
  getItem(key: string) {
    return this.data.has(key) ? this.data.get(key)! : null
  }
  key(index: number) {
    return [...this.data.keys()][index] ?? null
  }
  removeItem(key: string) {
    this.data.delete(key)
  }
  setItem(key: string, value: string) {
    this.data.set(key, String(value))
  }
}

if (typeof window !== "undefined") {
  for (const name of ["localStorage", "sessionStorage"] as const) {
    let usable = false
    try {
      usable = typeof window[name]?.getItem === "function"
    } catch {
      usable = false
    }
    if (!usable) {
      const storage = new MemoryStorage()
      Object.defineProperty(window, name, { configurable: true, value: storage })
      Object.defineProperty(globalThis, name, { configurable: true, value: storage })
    }
  }
}
