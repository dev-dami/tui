import { createTestApp, Listbox } from "tui"

const items = ["apple", "banana", "cherry"].map((value) => ({ value, label: value }))

const app = createTestApp({
  columns: 20,
  rows: 3,
  mouse: { motion: false },
  view: (frame) => Listbox.Root(frame, { items }, (root) => Listbox.Content(root, frame.rect)),
})

app.click(1, 1)
console.log(app.screen().join("\n"))
