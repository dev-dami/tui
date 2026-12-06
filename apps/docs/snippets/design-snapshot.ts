import { createTestApp, type Frame, mergeStyles, paint, type StyleInput, text } from "tui"

const background: StyleInput = { bg: "#0d1117", fg: "#c9d1d9" }

function view(frame: Frame) {
  paint(frame, frame.rect, background)
  text(frame, 1, 1, "Ready", mergeStyles(background, frame.theme.success))
}

const app = createTestApp({ columns: 40, rows: 6, view })
console.log(app.screen().join("\n"))
