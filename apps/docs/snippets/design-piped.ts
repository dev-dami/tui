import { type Frame, runApp, text as drawText } from "tui"
import { text } from "tui/prompt"

function view(frame: Frame) {
  drawText(frame, 1, 1, "Project", frame.theme.heading)
}

if (process.stdin.isTTY === true) {
  const app = runApp({ output: process.stderr, view })
  await app.done()
} else {
  const name = await text({ message: "Project name", output: process.stderr })
  if (name === null) {
    process.exit(130)
  }
  process.stdout.write(`${name}\n`)
}
