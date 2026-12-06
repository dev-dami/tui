import { open } from "node:fs/promises"
import { runApp, text } from "tui"

const log = await open("app.log", "a")

runApp({
  view: (frame) => text(frame, 0, 0, "Logging to app.log. Ctrl+C stops."),
  onSignal: async (signal) => {
    await log.write(`Stopped by ${signal}\n`)
    await log.close()
  },
})
