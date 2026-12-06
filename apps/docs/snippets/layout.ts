import { align, createTestApp, drawBox, inset, paint, split, text } from "tui"

const app = createTestApp({
  columns: 60,
  rows: 12,
  view: (frame) => {
    const [header, body] = split(frame.rect, "rows", [1, -1])
    const [sidebar, content] = split(
      body,
      "columns",
      [{ percent: 30, min: 12, max: 24 }, { grow: 1 }],
      1,
    )
    paint(frame, inset(sidebar, 1), frame.theme.muted)
    text(frame, sidebar.x + 1, sidebar.y + 1, "Sidebar")
    text(frame, header.x, header.y, "Header", frame.theme.heading)
    const panel = align(content, { width: 20, height: 3, horizontal: "center", vertical: "center" })
    const box = drawBox(frame.cells, panel, { title: "Panel" })
    text(frame, box.x, box.y, "Content")
  },
})

console.log(app.screen().join("\n"))
