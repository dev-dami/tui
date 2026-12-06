import { type Frame, runApp, text } from "tui"

function view(frame: Frame) {
  text(frame, 1, 1, "Scanning", frame.theme.heading)
  text(frame, 1, 2, "One moment.", frame.theme.muted)
}

const app = runApp({ output: process.stderr, view })
const code = await app.done()
process.stdout.write(`${JSON.stringify({ ok: code === 0 })}\n`)
