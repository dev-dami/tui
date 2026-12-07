import { runApp, text } from "tui"

type MouseMode = "full" | "clicks" | "off"

function capture(mode: MouseMode) {
  if (mode === "full") {
    return true
  }
  if (mode === "clicks") {
    return { motion: false }
  }
  return false
}

// The choice saved in the app's settings.
const saved: MouseMode = "clicks"

runApp({
  mouse: capture(saved),
  view: (frame) => text(frame, 0, 0, `Mouse: ${saved}`),
})
