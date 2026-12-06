import assert from "node:assert/strict"
import { createTestApp, ScrollArea } from "tui"

let lines = ["four", "five", "six"]

const app = createTestApp({
  columns: 12,
  rows: 2,
  view: (frame) =>
    ScrollArea.Root(frame, { lines, anchor: "end" }, (root) =>
      ScrollArea.Viewport(root, frame.rect),
    ),
})

const shown = () => app.screen().map((line) => line.slice(0, -1).trimEnd())

app.press("end")
app.press("up")
assert.deepEqual(shown(), ["four", "five"])

lines = ["two", "three", ...lines]
app.frame.redraw()
assert.deepEqual(shown(), ["four", "five"])
console.log(shown())
