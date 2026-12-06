import assert from "node:assert/strict"
import { test } from "node:test"
import {
  createKeymap,
  createKeyReader,
  createTestApp,
  drawHelp,
  type Key,
  type KeyBinding,
  type KeyHelpEntry,
  widthOf,
} from "../src/index.ts"

const read = (input: string) => createKeyReader().read(input)[0] as Key
const ctrlK = read("\x0b")
const ctrlS = read("\x13")
const f2 = read("\x1b[12~")

test("a focused scope wins over a global binding, and a false when falls through", () => {
  let editing = true
  const keymap = createKeymap([
    { keys: "ctrl+k", action: "palette", description: "commands" },
    {
      keys: "ctrl+k",
      action: "complete",
      description: "complete",
      scope: "editor",
      when: () => editing,
    },
  ])
  assert.equal(keymap.handle(ctrlK, "editor"), "complete")
  assert.equal(keymap.handle(ctrlK), "palette")
  editing = false
  assert.equal(keymap.handle(ctrlK, "editor"), "palette")
  assert.equal(keymap.handle(ctrlK, "preview"), "palette")
  assert.equal(keymap.handle(ctrlS), null)
})

test("every key in a binding runs its action, and scopes nest innermost first", () => {
  const keymap = createKeymap({
    bindings: [
      { keys: ["ctrl+s", "f2"], action: "save", description: "save" },
      { keys: "ctrl+k", action: "palette", scope: "window" },
      { keys: "ctrl+k", action: "complete", scope: "editor" },
      { keys: "ctrl+k", action: "copy", scope: "dialog" },
    ],
  })
  assert.equal(keymap.handle(ctrlS), "save")
  assert.equal(keymap.handle(f2), "save")
  assert.equal(keymap.handle(ctrlK, ["dialog", "editor", "window"]), "copy")
  assert.equal(keymap.handle(ctrlK, ["editor", "window"]), "complete")
  assert.equal(keymap.handle(ctrlK, "window"), "palette")
})

test("a disabled scope is skipped, by option and while the app runs", () => {
  const bindings: KeyBinding[] = [
    { keys: "ctrl+k", action: "palette", description: "commands" },
    { keys: "ctrl+k", action: "complete", description: "complete", scope: "editor" },
  ]
  const keymap = createKeymap({ bindings, disabledScopes: ["editor"] })
  assert.equal(keymap.isScopeEnabled("editor"), false)
  assert.equal(keymap.handle(ctrlK, "editor"), "palette")
  assert.deepEqual(
    keymap.help("editor").map((entry) => entry.action),
    ["palette"],
  )
  keymap.setScopeEnabled("editor", true)
  assert.equal(keymap.isScopeEnabled("editor"), true)
  assert.equal(keymap.handle(ctrlK, "editor"), "complete")
  keymap.setScopeEnabled("editor", false)
  assert.equal(keymap.handle(ctrlK, "editor"), "palette")
})

test("help lists active bindings with descriptions, in declaration order", () => {
  const keymap = createKeymap([
    { keys: "ctrl+k", action: "palette", description: "commands" },
    { keys: "ctrl+s", action: "save", description: "save", scope: "editor" },
    { keys: "ctrl+q", action: "quit" },
    {
      keys: "ctrl+d",
      action: "duplicate",
      description: "duplicate",
      scope: "editor",
      when: () => false,
    },
    { keys: "ctrl+j", action: "next", description: "next" },
  ])
  const expected: KeyHelpEntry[] = [
    { keys: ["ctrl+k"], action: "palette", description: "commands" },
    { keys: ["ctrl+s"], action: "save", description: "save", scope: "editor" },
    { keys: ["ctrl+j"], action: "next", description: "next" },
  ]
  assert.deepEqual(keymap.help("editor"), expected)
  assert.deepEqual(
    keymap.help().map((entry) => entry.action),
    ["palette", "next"],
  )
})

test("drawHelp draws one muted line and never splits a wide character", () => {
  const entries: KeyHelpEntry[] = [
    { keys: ["ctrl+k"], action: "palette", description: "打开命令面板" },
  ]
  const app = createTestApp({
    columns: 12,
    rows: 1,
    view: (frame) => {
      drawHelp(frame, frame.rect, entries)
    },
  })
  const line = app.screen()[0] ?? ""
  assert.equal(line, "ctrl+k 打开…")
  assert.equal(widthOf(line), 12)
  assert.equal(app.cell(0, 0).dim, true)

  const narrow = createTestApp({
    columns: 1,
    rows: 1,
    view: (frame) => {
      drawHelp(frame, frame.rect, entries)
    },
  })
  assert.deepEqual(narrow.screen(), ["…"])
})

test("drawHelp puts a separator between hints and follows the rect", () => {
  const entries: KeyHelpEntry[] = [
    { keys: ["ctrl+k"], action: "palette", description: "commands" },
    { keys: ["ctrl+s", "f2"], action: "save", description: "save", scope: "editor" },
  ]
  const app = createTestApp({
    columns: 40,
    rows: 2,
    view: (frame) => {
      drawHelp(frame, { x: 2, y: 1, columns: 36, rows: 1 }, entries)
      drawHelp(frame, { x: 0, y: 0, columns: 10, rows: 1 }, [])
    },
  })
  assert.deepEqual(app.screen(), ["", "  ctrl+k commands · ctrl+s / f2 save"])
  const options = createTestApp({
    columns: 20,
    rows: 1,
    view: (frame) => {
      drawHelp(frame, frame.rect, entries, { separator: " | ", empty: "no keys" })
    },
  })
  assert.deepEqual(options.screen(), ["ctrl+k commands | c…"])

  const empty = createTestApp({
    columns: 10,
    rows: 1,
    view: (frame) => {
      drawHelp(frame, frame.rect, [], { empty: "no keys" })
    },
  })
  assert.deepEqual(empty.screen(), ["no keys"])
})
