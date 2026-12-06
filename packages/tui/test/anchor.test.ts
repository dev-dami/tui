import assert from "node:assert/strict"
import { test } from "node:test"
import { anchoredOffset, createTestApp, Listbox, ScrollArea, Table, Tree } from "../src/index.ts"

/** The screen without the scroll bar a `ScrollArea` draws in its last column. */
function text(lines: readonly string[]) {
  return lines.map((line) => line.replace(/[│┃]$/, "").trimEnd())
}

function logApp(anchor: "top" | "end", rows: number, lines: () => string[]) {
  return createTestApp({
    columns: 12,
    rows,
    view: (frame) =>
      ScrollArea.Root(frame, { lines: lines(), anchor }, (root) =>
        ScrollArea.Viewport(root, frame.rect),
      ),
  })
}

test("anchoredOffset keeps the end's distance and clamps", () => {
  assert.equal(anchoredOffset(13, 20, 25, 4, "end"), 18)
  assert.equal(anchoredOffset(13, 20, 25, 4, "top"), 13)
  assert.equal(anchoredOffset(10, 20, 3, 4, "end"), 0, "a shrink past the start clamps")
  assert.equal(anchoredOffset(10, 20, 20, 6, "end"), 10, "a resize keeps the first row")
})

test("anchor end keeps the visible rows when content grows above them", () => {
  let lines = Array.from({ length: 20 }, (_, index) => `line ${index}`)
  const app = logApp("end", 4, () => lines)
  app.press("end")
  app.press("up")
  app.press("up")
  app.press("up")
  assert.deepEqual(text(app.screen()), ["line 13", "line 14", "line 15", "line 16"])
  lines = [...Array.from({ length: 5 }, (_, index) => `new ${index}`), ...lines]
  app.frame.redraw()
  assert.deepEqual(text(app.screen()), ["line 13", "line 14", "line 15", "line 16"])
})

test("anchor top keeps the absolute first row", () => {
  let lines = Array.from({ length: 20 }, (_, index) => `line ${index}`)
  const app = logApp("top", 4, () => lines)
  app.press("end")
  app.press("up")
  app.press("up")
  app.press("up")
  lines = [...Array.from({ length: 5 }, (_, index) => `new ${index}`), ...lines]
  app.frame.redraw()
  assert.deepEqual(text(app.screen()), ["line 8", "line 9", "line 10", "line 11"])
})

test("returning to the end with anchor end follows new rows", () => {
  let lines = Array.from({ length: 20 }, (_, index) => `line ${index}`)
  const app = logApp("end", 4, () => lines)
  app.press("end")
  app.press("up")
  app.press("up")
  app.press("up")
  app.press("end")
  lines = [...lines, ...Array.from({ length: 5 }, (_, index) => `line ${20 + index}`)]
  app.frame.redraw()
  assert.deepEqual(text(app.screen()), ["line 21", "line 22", "line 23", "line 24"])
})

test("a shrink below the viewport clamps and reports follow", () => {
  let lines = Array.from({ length: 20 }, (_, index) => `line ${index}`)
  const changes: { offset: number; reason: string }[] = []
  const app = createTestApp({
    columns: 12,
    rows: 4,
    view: (frame) =>
      ScrollArea.Root(
        frame,
        {
          lines,
          anchor: "end",
          onOffsetChange: (offset, details) => changes.push({ offset, reason: details.reason }),
        },
        (root) => ScrollArea.Viewport(root, frame.rect),
      ),
  })
  app.press("end")
  for (let step = 0; step < 6; step++) {
    app.press("up")
  }
  lines = lines.slice(0, 3)
  app.frame.redraw()
  assert.deepEqual(text(app.screen()).slice(0, 3), ["line 0", "line 1", "line 2"])
  assert.ok(
    changes.some((change) => change.offset === 0 && change.reason === "follow"),
    "the clamp is reported",
  )
  lines = Array.from({ length: 10 }, (_, index) => `line ${index}`)
  app.frame.redraw()
  assert.deepEqual(text(app.screen()), ["line 6", "line 7", "line 8", "line 9"])
})

test("a resize keeps the anchored row", () => {
  const lines = Array.from({ length: 20 }, (_, index) => `line ${index}`)
  const app = logApp("end", 4, () => lines)
  app.press("end")
  for (let step = 0; step < 6; step++) {
    app.press("up")
  }
  app.resize(12, 6)
  assert.deepEqual(text(app.screen()), [
    "line 10",
    "line 11",
    "line 12",
    "line 13",
    "line 14",
    "line 15",
  ])
  app.resize(12, 2)
  assert.deepEqual(text(app.screen()), ["line 10", "line 11"])
})

test("the anchor keeps a list, table and tree view across content changes", () => {
  let items = Array.from({ length: 10 }, (_, index) => ({
    value: `i${index}`,
    label: `Item ${index}`,
  }))
  let rows = Array.from({ length: 10 }, (_, index) => ({
    value: `${index}`,
    cells: [`Row ${index}`],
  }))
  let nodes = Array.from({ length: 10 }, (_, index) => ({
    value: `t${index}`,
    label: `Node ${index}`,
  }))
  const app = createTestApp({
    mouse: true,
    columns: 20,
    rows: 9,
    view: (frame) => {
      const thirds = [
        { ...frame.rect, rows: 3 },
        { ...frame.rect, y: 3, rows: 3 },
        { ...frame.rect, y: 6, rows: 3 },
      ]
      Listbox.Root(frame, { items, anchor: "end" }, (root) =>
        Listbox.Content(root, thirds[0] ?? frame.rect),
      )
      Table.Root(frame, { columns: [{ label: "Name" }], rows, anchor: "end" }, (root) =>
        Table.Content(root, { ...(thirds[1] ?? frame.rect), rows: 3 }),
      )
      Tree.Root(frame, { items: nodes, anchor: "end" }, (root) =>
        Tree.Content(root, thirds[2] ?? frame.rect),
      )
    },
  })
  app.wheel(1, 1, "down")
  app.wheel(1, 4, "down")
  app.wheel(1, 7, "down")
  assert.deepEqual(app.screen(), [
    " Item 3",
    " Item 4",
    " Item 5",
    "Name",
    "Row 3",
    "Row 4",
    "  Node 3",
    "  Node 4",
    "  Node 5",
  ])
  items = [...items, { value: "i10", label: "Item 10" }, { value: "i11", label: "Item 11" }]
  rows = [...rows, { value: "10", cells: ["Row 10"] }, { value: "11", cells: ["Row 11"] }]
  nodes = [...nodes, { value: "t10", label: "Node 10" }, { value: "t11", label: "Node 11" }]
  app.frame.redraw()
  assert.deepEqual(app.screen(), [
    " Item 5",
    " Item 6",
    " Item 7",
    "Name",
    "Row 5",
    "Row 6",
    "  Node 5",
    "  Node 6",
    "  Node 7",
  ])
})

test("a controlled anchor end view follows only the offset its owner passes", () => {
  let lines = Array.from({ length: 20 }, (_, index) => `line ${index}`)
  let offset = 10
  const changes: { offset: number; reason: string }[] = []
  const app = createTestApp({
    columns: 12,
    rows: 4,
    view: (frame) =>
      ScrollArea.Root(
        frame,
        {
          lines,
          offset,
          anchor: "end",
          onOffsetChange: (next, details) => changes.push({ offset: next, reason: details.reason }),
        },
        (root) => ScrollArea.Viewport(root, frame.rect),
      ),
  })
  assert.deepEqual(text(app.screen()), ["line 10", "line 11", "line 12", "line 13"])
  lines = [...Array.from({ length: 5 }, (_, index) => `new ${index}`), ...lines]
  app.frame.redraw()
  assert.deepEqual(
    text(app.screen()),
    ["line 5", "line 6", "line 7", "line 8"],
    "the view follows the unchanged controlled offset",
  )
  assert.ok(
    changes.some((change) => change.offset === 15 && change.reason === "follow"),
    "the anchored row is reported",
  )
  offset = 15
  app.frame.redraw()
  assert.deepEqual(
    text(app.screen()),
    ["line 10", "line 11", "line 12", "line 13"],
    "the same rows once the owner passes it",
  )
})

test("a canceled follow leaves a controlled anchor end view where it is", () => {
  let lines = Array.from({ length: 20 }, (_, index) => `line ${index}`)
  let heard = 0
  const app = createTestApp({
    columns: 12,
    rows: 4,
    view: (frame) =>
      ScrollArea.Root(
        frame,
        {
          lines,
          offset: 10,
          anchor: "end",
          onOffsetChange: (next, details) => {
            heard++
            details.cancel()
          },
        },
        (root) => ScrollArea.Viewport(root, frame.rect),
      ),
  })
  assert.deepEqual(text(app.screen()), ["line 10", "line 11", "line 12", "line 13"])
  lines = [...Array.from({ length: 5 }, (_, index) => `new ${index}`), ...lines]
  app.frame.redraw()
  assert.deepEqual(text(app.screen()), ["line 5", "line 6", "line 7", "line 8"])
  assert.equal(heard, 1, "the follow is reported once")
  app.frame.redraw()
  assert.equal(heard, 1, "and not again")
})

test("a shrink under a fixed controlled offset clamps the rendered row", () => {
  let lines = Array.from({ length: 20 }, (_, index) => `line ${index}`)
  const changes: { offset: number; reason: string }[] = []
  const app = createTestApp({
    columns: 12,
    rows: 4,
    view: (frame) =>
      ScrollArea.Root(
        frame,
        {
          lines,
          offset: 10,
          anchor: "top",
          onOffsetChange: (next, details) => changes.push({ offset: next, reason: details.reason }),
        },
        (root) => ScrollArea.Viewport(root, frame.rect),
      ),
  })
  assert.deepEqual(text(app.screen()), ["line 10", "line 11", "line 12", "line 13"])
  lines = lines.slice(0, 5)
  app.frame.redraw()
  assert.deepEqual(
    text(app.screen()),
    ["line 1", "line 2", "line 3", "line 4"],
    "the stale row is clamped instead of drawing nothing",
  )
  assert.ok(
    changes.some((change) => change.offset === 1 && change.reason === "follow"),
    "the clamped row is reported",
  )
})

test("a canceled follow after a shrink still renders a valid row", () => {
  let lines = Array.from({ length: 20 }, (_, index) => `line ${index}`)
  const changes: number[] = []
  const app = createTestApp({
    columns: 12,
    rows: 4,
    view: (frame) =>
      ScrollArea.Root(
        frame,
        {
          lines,
          offset: 10,
          anchor: "end",
          onOffsetChange: (next, details) => {
            changes.push(next)
            details.cancel()
          },
        },
        (root) => ScrollArea.Viewport(root, frame.rect),
      ),
  })
  assert.deepEqual(text(app.screen()), ["line 10", "line 11", "line 12", "line 13"])
  lines = lines.slice(0, 5)
  app.frame.redraw()
  assert.deepEqual(
    text(app.screen()),
    ["line 1", "line 2", "line 3", "line 4"],
    "the canceled follow doesn't leave a blank view",
  )
  assert.ok(changes.includes(1), "the clamped row is reported")
})
