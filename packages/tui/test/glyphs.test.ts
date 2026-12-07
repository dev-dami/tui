import assert from "node:assert/strict"
import { test } from "node:test"
import {
  asciiGlyphs,
  Button,
  CheckboxGroup,
  classic,
  createTestApp,
  defaultGlyphs,
  Dialog,
  type Frame,
  type Glyphs,
  Listbox,
  mergeGlyphs,
  RadioGroup,
  ScrollArea,
  Select,
  Slider,
  Switch,
  Tree,
} from "../src/index.ts"

const choices = [
  { value: "a", label: "A" },
  { value: "b", label: "B" },
]

const nodes = [
  { value: "src", label: "src", children: [{ value: "app", label: "app" }] },
  { value: "docs", label: "docs", children: [{ value: "guide", label: "guide" }] },
]

function at(y: number, height = 1) {
  return { x: 0, y, columns: 16, rows: height }
}

/** Every component that draws a glyph, one under the other. */
function kit(frame: Frame, glyphs?: Partial<Glyphs>) {
  Button.Root(frame, { id: "button", label: "Go", glyphs }, (root) => Button.Content(root, at(0)))
  Switch.Root(frame, { id: "switch", label: "Wrap", defaultChecked: true, glyphs }, (root) =>
    Switch.Content(root, at(1)),
  )
  RadioGroup.Root(frame, { id: "radio", items: choices, value: "a", glyphs }, (root) =>
    RadioGroup.Content(root, at(2, 2)),
  )
  CheckboxGroup.Root(frame, { id: "checks", items: choices, value: ["a"], glyphs }, (root) =>
    CheckboxGroup.Content(root, at(4, 2)),
  )
  Select.Root(frame, { id: "select", items: choices, value: "a", glyphs }, (root) =>
    Select.Content(root, at(6)),
  )
  Slider.Root(frame, { id: "slider", defaultValue: 50, glyphs }, (root) =>
    Slider.Content(root, { x: 0, y: 7, columns: 8, rows: 1 }),
  )
  Tree.Root(frame, { id: "tree", items: nodes, defaultExpanded: ["src"], glyphs }, (root) =>
    Tree.Content(root, at(8, 3)),
  )
  ScrollArea.Root(frame, { id: "scroll", lines: ["a", "b", "c", "d"], glyphs }, (root) =>
    ScrollArea.Viewport(root, { x: 0, y: 11, columns: 4, rows: 2 }),
  )
  Dialog.Root(frame, { id: "dialog", open: true, glyphs }, (root) =>
    Dialog.Content(root, { x: 0, y: 13, columns: 6, rows: 3 }, () => {}),
  )
}

const DEFAULT = [
  "[ Go ]",
  "━━● Wrap",
  "◉ A",
  "○ B",
  "◼ A",
  "◻ B",
  "A ▾",
  "━━●── 50",
  "▾ src",
  "    app",
  "▸ docs",
  "a  ┃",
  "b",
  "╭────╮",
  "│    │",
  "╰────╯",
]

const ASCII = [
  "[ Go ]",
  "[on ] Wrap",
  "(*) A",
  "( ) B",
  "[x] A",
  "[ ] B",
  "A >",
  "==O-- 50",
  "v src",
  "    app",
  "> docs",
  "a  #",
  "b  |",
  "+----+",
  "|    |",
  "+----+",
]

test("components draw the default glyphs when they're given none", () => {
  const app = createTestApp({ columns: 16, rows: 16, view: (frame) => kit(frame) })
  assert.deepEqual(app.screen(), DEFAULT)
})

test("an app's glyphs take the place of the default ones in every component", () => {
  const app = createTestApp({
    columns: 16,
    rows: 16,
    glyphs: asciiGlyphs,
    view: (frame) => kit(frame),
  })
  assert.deepEqual(app.screen(), ASCII)
  for (const line of app.screen()) {
    assert.match(line, /^[\x20-\x7e]*$/)
  }
})

test("an instance's glyphs go over the app's, and only the ones it gives", () => {
  const app = createTestApp({
    columns: 16,
    rows: 16,
    glyphs: { checked: "✓", unchecked: "·" },
    view: (frame) => kit(frame, { radioOn: ">", radioOff: " ", buttonStart: "", buttonEnd: "" }),
  })
  const screen = app.screen()
  assert.equal(screen[0], " Go")
  assert.equal(screen[2], "> A")
  assert.equal(screen[3], "  B")
  assert.equal(screen[4], "✓ A")
  assert.equal(screen[5], "· B")
  assert.equal(screen[1], DEFAULT[1])
})

test("a wide glyph moves what's beside it and keeps its click", () => {
  const expanded: string[][] = []
  const app = createTestApp({
    mouse: true,
    columns: 16,
    rows: 4,
    glyphs: { expanded: "[-]", collapsed: "[+]" },
    view: (frame) => {
      Tree.Root(
        frame,
        {
          id: "tree",
          items: nodes,
          defaultExpanded: ["src"],
          onExpandedChange: (values) => expanded.push([...values]),
        },
        (root) => Tree.Content(root, at(0, 4)),
      )
    },
  })
  assert.deepEqual(app.screen().slice(0, 3), ["[-] src", "      app", "[+] docs"])
  // Any cell of the marker folds and unfolds; the label only moves the highlight.
  app.click(2, 2)
  assert.deepEqual(expanded.at(-1), ["src", "docs"])
  app.click(5, 0)
  assert.equal(expanded.length, 1)
})

test("a select's list marks the chosen item with the selected glyph", () => {
  const app = createTestApp({
    columns: 16,
    rows: 4,
    glyphs: { selected: "->" },
    view: (frame) => {
      Select.Root(frame, { id: "select", items: choices, value: "b", defaultOpen: true }, (root) =>
        Select.Content(root, at(0, 3)),
      )
    },
  })
  assert.deepEqual(app.screen().slice(1, 3), ["   A", "-> B"])
})

test("mergeGlyphs keeps the base when it's given nothing", () => {
  assert.equal(mergeGlyphs(defaultGlyphs, undefined), defaultGlyphs)
  assert.equal(mergeGlyphs(defaultGlyphs, { checked: "x" }).checked, "x")
  assert.equal(mergeGlyphs(defaultGlyphs, { checked: "x" }).unchecked, defaultGlyphs.unchecked)
})

test("the classic look draws as components did before the new defaults", () => {
  const app = createTestApp({ ...classic, columns: 16, rows: 16, view: (frame) => kit(frame) })
  assert.deepEqual(app.screen(), [
    "[ Go ]",
    "[●] Wrap",
    "◉ A",
    "○ B",
    "◼ A",
    "◻ B",
    "A ▸",
    "━━●── 50",
    "▾ src",
    "    app",
    "▸ docs",
    "a  ┃",
    "b  │",
    "╭────╮",
    "│    │",
    "╰────╯",
  ])
})

function chosenList(frame: Frame) {
  Listbox.Root(frame, { id: "list", items: choices, defaultValue: "b" }, (root) =>
    Listbox.Content(root, { x: 0, y: 0, columns: 8, rows: 2 }),
  )
}

test("a chosen listbox row ends with a check, and the highlight is the accent", () => {
  const app = createTestApp({ columns: 8, rows: 2, view: chosenList })
  assert.deepEqual(app.screen(), [" A", " B    ✓"])
  // The keys are on the chosen row: filled with the accent, the text in the terminal's own
  // background.
  const cell = app.cell(1, 1)
  assert.equal(cell.inverse, true)
  assert.equal(cell.fg, 6)
  assert.equal(cell.bold, true)
  // A label gives way to the check, and the classic look has none.
  const narrow = createTestApp({
    columns: 8,
    rows: 2,
    view: (frame) =>
      Listbox.Root(
        frame,
        { id: "list", items: [{ value: "long", label: "Long label" }], defaultValue: "long" },
        (root) => Listbox.Content(root, { x: 0, y: 0, columns: 8, rows: 1 }),
      ),
  })
  assert.deepEqual(narrow.screen()[0], " Lon… ✓")
  const old = createTestApp({ ...classic, columns: 8, rows: 2, view: chosenList })
  assert.deepEqual(old.screen(), [" A", " B"])
  assert.equal(old.cell(1, 1).fg, "default")
})
