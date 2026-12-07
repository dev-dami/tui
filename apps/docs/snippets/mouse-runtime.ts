import { runApp, text } from "tui"

let capture = true

runApp({
  mouse: true,
  view: (frame) => {
    frame.mouse = capture
    text(frame, 0, 0, capture ? "The app has the mouse. Press m." : "Select text freely. Press m.")
  },
  keys: (key) => {
    if (key.name === "char" && key.text === "m") {
      capture = !capture
      return true
    }
    return false
  },
})
