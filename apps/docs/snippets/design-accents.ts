import { defaultTheme, runApp, type StyleInput, text, type Theme } from "tui"

const accent: Record<"warning" | "info", StyleInput> = {
  warning: { fg: "#d29922", bold: true },
  info: { fg: "#58a6ff" },
}

const theme: Theme = {
  ...defaultTheme,
  primary: { fg: "#58a6ff", bold: true },
  success: { fg: "#3fb950", bold: true },
  destructive: { fg: "#f85149", bold: true },
  muted: { fg: "#8b949e" },
  highlight: { bg: "#1f6feb", fg: "#ffffff" },
  selected: { fg: "#58a6ff", bold: true },
  border: { fg: "#30363d" },
}

runApp({
  theme,
  view: (frame) => {
    text(frame, 1, 1, "Build 412", frame.theme.heading)
    text(frame, 1, 2, "Passed", frame.theme.success)
    text(frame, 1, 3, "Slow on one test", accent.warning)
    text(frame, 1, 4, "Running again at 12:00", accent.info)
  },
})
