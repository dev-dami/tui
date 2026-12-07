import { Input, runApp, text } from "tui"

runApp({
  view: (frame) => {
    text(frame, 0, 0, "› ", frame.theme.primary)
    Input.Root(
      frame,
      { id: "query", placeholder: "Search", theme: { muted: { fg: 8, italic: true } } },
      (root) => Input.Field(root, { x: 2, y: 0, columns: frame.rect.columns - 2, rows: 1 }),
    )
  },
})
