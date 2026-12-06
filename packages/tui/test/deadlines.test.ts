import assert from "node:assert/strict"
import { test } from "node:test"
import { createTestApp, type Key } from "../src/index.ts"

type TestOptions = Omit<Parameters<typeof createTestApp>[0], "view" | "keys">

function collect(options: TestOptions = {}) {
  const seen: Key[] = []
  const app = createTestApp({
    ...options,
    view: () => {},
    keys: (key) => {
      seen.push(key)
      return true
    },
  })
  return { app, seen }
}

test("a held lone Esc is delivered as Escape when its deadline passes", () => {
  const { app, seen } = collect({})
  app.input("\x1b")
  assert.equal(seen.length, 0)
  app.advance(24)
  assert.equal(seen.length, 0)
  app.advance(1)
  assert.deepEqual(
    seen.map((key) => key.name),
    ["escape"],
  )
  assert.equal(seen[0]?.alone, true)
})

test("a held ESC [ never eats the next read's text", () => {
  const { app, seen } = collect({})
  app.input("\x1b[")
  app.input("a")
  assert.deepEqual(
    seen.map((key) => key.text),
    ["a"],
  )
})

test("an unfinished prefix is discarded at its deadline, and input after it is normal", () => {
  const { app, seen } = collect({})
  app.input("\x1b[")
  app.advance(249)
  assert.equal(seen.length, 0)
  app.advance(1)
  assert.equal(seen.length, 0)
  app.input("a")
  assert.deepEqual(
    seen.map((key) => key.name),
    ["char"],
  )
})

test("the deadlines are configurable for tests", () => {
  const short = collect({ keyDelays: { escapeDelay: 5, sequenceDelay: 8 } })
  short.app.input("\x1b")
  short.app.advance(5)
  assert.deepEqual(
    short.seen.map((key) => key.name),
    ["escape"],
  )

  const held = collect({ keyDelays: { sequenceDelay: 8 } })
  held.app.input("\x1b]11;rgb:ffff")
  held.app.advance(7)
  assert.equal(held.seen.length, 0)
  held.app.advance(1)
  assert.equal(held.seen.length, 0)
})

test("a split mouse report arrives as one wheel key through the app", () => {
  const { app, seen } = collect({ mouse: true })
  app.input("\x1b[<64;1;1")
  assert.equal(seen.length, 0)
  app.input("M")
  assert.equal(seen.length, 1)
  assert.equal(seen[0]?.mouse?.action, "scroll-up")
})
