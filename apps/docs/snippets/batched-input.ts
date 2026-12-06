import { createTestApp, ScrollArea } from "tui"

let views = 0
const lines = Array.from({ length: 100 }, (_, index) => `line ${index}`)

const app = createTestApp({
  columns: 20,
  rows: 5,
  view: (frame) => {
    views++
    ScrollArea.Root(frame, { id: "log", lines }, (root) => ScrollArea.Viewport(root, frame.rect))
  },
})

const before = views
app.input("\x1b[B".repeat(10))
const top = app.find("line 10")
console.log(`views for ten keys: ${views - before}, line 10 at row ${top?.y}`)
