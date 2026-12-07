import assert from "node:assert/strict"
import { createTestApp, type Frame, Input, ScrollArea, split } from "tui"

const lines = Array.from({ length: 12 }, (_, index) => `line ${index}`)
const state = { offset: 0 }

const app = createTestApp({
  columns: 30,
  rows: 4,
  mouse: true,
  view: (frame: Frame) => {
    const [search, log] = split(frame.rect, "columns", [12, -1])
    Input.Root(frame, { id: "search", autoFocus: true }, (root) =>
      Input.Field(root, { ...search, rows: 1 }),
    )
    ScrollArea.Root(
      frame,
      {
        id: "log",
        lines,
        focusable: false,
        wheelRows: 1,
        offset: state.offset,
        onOffsetChange: (offset) => (state.offset = offset),
      },
      (root) => ScrollArea.Viewport(root, log),
    )
  },
})

assert.equal(app.focused(), "search/field")
app.wheel(13, 2, "down")
assert.equal(state.offset, 1)
assert.equal(app.focused(), "search/field")
assert.equal(app.focus("log"), false)
console.log(app.screen().join("\n"))
