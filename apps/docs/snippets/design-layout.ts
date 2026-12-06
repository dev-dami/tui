import { drawBox, inset, runApp, split, text } from "tui"

runApp({
  view: (frame) => {
    const page = inset(frame.rect, [1, 2])
    const [main, side] = split(page, "columns", [-3, -1], 2)
    const body = drawBox(frame.cells, main, {
      title: "Deploys",
      style: frame.styles.style(frame.theme.border),
      titleStyle: frame.styles.style(frame.theme.heading),
    })
    const [header, rows] = split(body, "rows", [1, -1])
    text(frame, header.x, header.y, "Status", frame.theme.muted)
    text(frame, rows.x, rows.y, "Ready", frame.theme.success)
    text(frame, side.x, side.y, "Details", frame.theme.heading)
    text(frame, side.x, side.y + 2, "No deploy selected", frame.theme.muted)
  },
})
