import assert from "node:assert/strict"
import { test } from "node:test"
import { createTestApp, Input, Listbox, ScrollArea, Table, text, Tree } from "../src/index.ts"

const lines = Array.from({ length: 200 }, (_, index) => `line ${index}`)
const items = Array.from({ length: 20 }, (_, index) => ({
  value: `v${index}`,
  label: `item ${index}`,
}))
const rows = items.map((item, index) => ({ value: item.value, cells: [`row ${index}`] }))

/** The wheel's report for a cell counted from 0. */
const wheelDown = (x: number, y: number) => `\x1b[<65;${x + 1};${y + 1}M`

interface LogApp {
  app: ReturnType<typeof createTestApp>
  offsets: number[]
  views: () => number
}

/** A scrolling app: its view counts runs, and `onOffsetChange` records every row. */
function logApp(controlled = false): LogApp {
  const offsets: number[] = []
  let views = 0
  let offset = 0
  const app = createTestApp({
    mouse: true,
    columns: 20,
    rows: 5,
    view: (frame) => {
      views++
      ScrollArea.Root(
        frame,
        controlled
          ? {
              id: "log",
              lines,
              offset,
              onOffsetChange: (next) => {
                offsets.push(next)
                offset = next
              },
            }
          : {
              id: "log",
              lines,
              onOffsetChange: (next) => offsets.push(next),
            },
        (root) => ScrollArea.Viewport(root, frame.rect),
      )
    },
  })
  return { app, offsets, views: () => views }
}

/** An app that swaps to a scroll area when its keys callback gets the first wheel report. */
function wheelSwap() {
  let view = "plain"
  let offset = 0
  let handled = 0
  const app = createTestApp({
    mouse: true,
    columns: 20,
    rows: 5,
    view: (frame) => {
      if (view === "plain") {
        text(frame, 0, 0, "plain")
        return
      }
      ScrollArea.Root(
        frame,
        { id: "log", lines, onOffsetChange: (next) => (offset = next) },
        (root) => ScrollArea.Viewport(root, frame.rect),
      )
    },
    keys: (key) => {
      if (view === "plain" && key.mouse?.action === "scroll-down") {
        view = "log"
        handled++
        return true
      }
      return false
    },
  })
  return { app, handled: () => handled, offset: () => offset }
}

/** Compares one read of arrows and a wheel report with the same keys one read each. */
function wheelAfterKeys(name: string, make: () => ReturnType<typeof createTestApp>) {
  const keys = ["\x1b[B", "\x1b[B", "\x1b[B", "\x1b[B", "\x1b[B", wheelDown(1, 1)]
  const batched = make()
  batched.input(keys.join(""))
  const singly = make()
  for (const key of keys) {
    singly.input(key)
  }
  assert.deepEqual(batched.screen(), singly.screen(), name)
}

test("ten wheel reports in one read draw once and land where one at a time lands", () => {
  const batched = logApp()
  const before = batched.views()
  batched.app.input(wheelDown(1, 1).repeat(10))
  assert.equal(batched.views() - before, 1)

  const singly = logApp()
  const start = singly.views()
  for (let index = 0; index < 10; index++) {
    singly.app.input(wheelDown(1, 1))
  }
  assert.equal(singly.views() - start, 10)
  assert.deepEqual(batched.offsets, singly.offsets)
  assert.deepEqual(batched.app.screen(), singly.app.screen())
})

test("a burst of arrows in one read draws once and lands where one at a time lands", () => {
  const batched = logApp()
  const before = batched.views()
  batched.app.input("\x1b[B".repeat(10))
  assert.equal(batched.views() - before, 1)
  assert.deepEqual(batched.offsets, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])

  const singly = logApp()
  const start = singly.views()
  for (let index = 0; index < 10; index++) {
    singly.app.input("\x1b[B")
  }
  assert.equal(singly.views() - start, 10)
  assert.deepEqual(batched.offsets, singly.offsets)
  assert.deepEqual(batched.app.screen(), singly.app.screen())
  assert.deepEqual(batched.app.frame.pointer, singly.app.frame.pointer)
})

test("every movement key in one read keeps its order", () => {
  const sequence = "\x1b[B\x1b[B\x1b[6~\x1b[5~\x1b[H\x1b[F"
  const batched = logApp()
  const before = batched.views()
  batched.app.input(sequence)
  assert.equal(batched.views() - before, 1)
  assert.deepEqual(batched.offsets, [1, 2, 6, 2, 0, 195])

  const singly = logApp()
  for (const key of ["\x1b[B", "\x1b[B", "\x1b[6~", "\x1b[5~", "\x1b[H", "\x1b[F"]) {
    singly.app.input(key)
  }
  assert.deepEqual(batched.offsets, singly.offsets)
  assert.deepEqual(batched.app.screen(), singly.app.screen())
})

test("a key that types draws before the next, so a controlled input keeps both", () => {
  let value = ""
  let views = 0
  const app = createTestApp({
    columns: 10,
    rows: 1,
    view: (frame) => {
      views++
      Input.Root(
        frame,
        {
          id: "name",
          value,
          onValueChange: (next) => {
            value = next
          },
        },
        (root) => Input.Field(root, frame.rect),
      )
    },
  })
  const before = views
  app.input("ab")
  assert.equal(value, "ab")
  assert.equal(views - before, 2)
  assert.deepEqual(app.screen(), ["ab"])
})

test("a controlled movement value reaches its new props before the next key", () => {
  const batched = logApp(true)
  batched.app.input("\x1b[B".repeat(10))
  assert.deepEqual(batched.offsets, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  assert.deepEqual(batched.app.find("line 10"), { x: 0, y: 0 })

  const singly = logApp(true)
  for (let index = 0; index < 10; index++) {
    singly.app.input("\x1b[B")
  }
  assert.deepEqual(batched.offsets, singly.offsets)
  assert.deepEqual(batched.app.screen(), singly.app.screen())
})

test("movement is drawn before a key that acts in the same read", () => {
  let acted = false
  let views = 0
  const app = createTestApp({
    columns: 20,
    rows: 5,
    view: (frame) => {
      views++
      ScrollArea.Root(frame, { id: "log", lines }, (root) => ScrollArea.Viewport(root, frame.rect))
      text(frame, 0, 0, acted ? "acted" : "")
    },
    keys: (key) => {
      if (key.name !== "char" || key.text !== "x") {
        return false
      }
      acted = true
      return true
    },
  })
  const before = views
  app.input("\x1b[B".repeat(5) + "x")
  assert.equal(views - before, 2)
  assert.ok(acted)
})

test("an arrow the app handles draws before the next arrow in the read", () => {
  let view = "plain"
  let offset = 0
  let handled = 0
  const app = createTestApp({
    columns: 20,
    rows: 5,
    view: (frame) => {
      if (view === "plain") {
        text(frame, 0, 0, "plain")
        return
      }
      ScrollArea.Root(
        frame,
        { id: "log", lines, onOffsetChange: (next) => (offset = next) },
        (root) => ScrollArea.Viewport(root, frame.rect),
      )
    },
    keys: (key) => {
      if (view === "plain" && key.name === "down") {
        view = "log"
        handled++
        return true
      }
      return false
    },
  })
  app.input("\x1b[B\x1b[B\x1b[B")
  assert.equal(handled, 1)
  // The second and third arrows reached the scroll area the first one drew.
  assert.equal(offset, 2)
})

test("a wheel report the app handles draws before the next one in the read", () => {
  const batched = wheelSwap()
  batched.app.input(wheelDown(1, 1).repeat(3))
  assert.equal(batched.handled(), 1)
  assert.ok(batched.offset() > 0)

  const singly = wheelSwap()
  for (let index = 0; index < 3; index++) {
    singly.app.input(wheelDown(1, 1))
  }
  assert.equal(singly.handled(), 1)
  assert.equal(batched.offset(), singly.offset())
  assert.deepEqual(batched.app.screen(), singly.app.screen())
})

test("a wheel after keyboard movement starts from the view the keys scrolled to", () => {
  wheelAfterKeys("listbox", () =>
    createTestApp({
      mouse: true,
      columns: 20,
      rows: 5,
      view: (frame) =>
        Listbox.Root(frame, { id: "list", items }, (root) => Listbox.Content(root, frame.rect)),
    }),
  )
  wheelAfterKeys("table", () =>
    createTestApp({
      mouse: true,
      columns: 20,
      rows: 6,
      view: (frame) =>
        Table.Root(frame, { id: "table", columns: [{ label: "Row" }], rows }, (root) =>
          Table.Content(root, frame.rect),
        ),
    }),
  )
  wheelAfterKeys("tree", () =>
    createTestApp({
      mouse: true,
      columns: 20,
      rows: 5,
      view: (frame) =>
        Tree.Root(frame, { id: "tree", items }, (root) => Tree.Content(root, frame.rect)),
    }),
  )
})

test("async redraws and timers still draw after a batch", () => {
  const { app, views } = logApp()
  app.input("\x1b[B".repeat(4))
  const before = views()
  app.frame.redraw()
  app.settle()
  assert.equal(views() - before, 1)
  const next = views()
  app.frame.redraw()
  app.advance(16)
  assert.equal(views() - next, 1)
})
