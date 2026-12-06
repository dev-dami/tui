import { type Frame, mergeStyles, paint, runApp, type StyleInput, text } from "tui"

const surface: Record<"background" | "raised" | "overlay", StyleInput> = {
  background: { bg: "#0d1117", fg: "#c9d1d9" },
  raised: { bg: "#161b22", fg: "#c9d1d9" },
  overlay: { bg: "#21262d", fg: "#f0f6fc" },
}

function view(frame: Frame) {
  paint(frame, frame.rect, surface.background)
  const panel = { x: 2, y: 1, columns: frame.rect.columns - 4, rows: 6 }
  paint(frame, panel, surface.raised)
  text(frame, panel.x + 1, panel.y + 1, "Builds", mergeStyles(surface.raised, frame.theme.heading))
  text(
    frame,
    panel.x + 1,
    panel.y + 2,
    "All checks passed",
    mergeStyles(surface.raised, { fg: "#3fb950" }),
  )
  const dialog = { x: 4, y: 3, columns: 24, rows: 3 }
  paint(frame, dialog, surface.overlay)
  text(frame, dialog.x + 1, dialog.y + 1, "Delete this build?", surface.overlay)
}

runApp({ view })
