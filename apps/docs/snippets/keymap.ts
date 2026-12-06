import assert from "node:assert/strict"
import { createKeymap, createTestApp, drawHelp, type Frame } from "tui"

const state = { editing: true, action: "" }

const keymap = createKeymap([
  { keys: ["ctrl+k", "f1"], action: "palette", description: "commands" },
  {
    keys: "ctrl+s",
    action: "save",
    description: "save",
    scope: "editor",
    when: () => state.editing,
  },
  { keys: "ctrl+s", action: "save-all", description: "save all", when: () => !state.editing },
])

const app = createTestApp({
  columns: 46,
  rows: 1,
  view: (frame: Frame) => {
    drawHelp(frame, frame.rect, keymap.help(state.editing ? "editor" : undefined))
  },
  keys: (key) => {
    const action = keymap.handle(key, state.editing ? "editor" : undefined)
    if (action === null) {
      return false
    }
    state.action = action
    return true
  },
})

app.press("ctrl+s")
assert.equal(state.action, "save")
state.editing = false
app.press("ctrl+s")
assert.equal(state.action, "save-all")
app.press("f1")
assert.equal(state.action, "palette")
console.log(app.screen()[0])
