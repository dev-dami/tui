import { runApp, text } from "tui"

const app = runApp({
  rows: 1,
  view: (frame) => text(frame, 0, 0, "Press Enter to continue."),
  keys: (key) => {
    if (key.name === "enter") {
      app.stop()
      return true
    }
    return false
  },
})

const code = await app.wait()
console.log(code === 130 ? "Canceled" : "Continuing")
