import { runApp, text } from "tui"

runApp({
  view: (frame) => {
    const cell = frame.cellSize
    if (!cell) {
      text(frame, 0, 0, "This terminal doesn't report its pixel size.")
      return
    }
    const width = frame.rect.columns * cell.width
    const height = frame.rect.rows * cell.height
    text(frame, 0, 0, `${width}×${height} device pixels in ${cell.width}×${cell.height} px cells`)
  },
})
