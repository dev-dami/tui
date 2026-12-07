import { runApp, Textarea } from "tui"

runApp({
  view: (frame) => {
    Textarea.Root(
      frame,
      { id: "note", placeholder: "Write a note", style: { bg: 8 }, theme: { muted: { fg: 7 } } },
      (root) => Textarea.Field(root, { x: 1, y: 1, columns: 40, rows: 4 }),
    )
  },
})
