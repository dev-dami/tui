import assert from "node:assert/strict"
import { test } from "node:test"
import {
  Button,
  CheckboxGroup,
  createTestApp,
  defaultSpacing,
  Dialog,
  type Frame,
  Listbox,
  mergeSpacing,
  RadioGroup,
  ScrollArea,
  Select,
  Slider,
  type Spacing,
  Switch,
  Table,
  Tabs,
  Tree,
} from "../src/index.ts"

const choices = [
  { value: "a", label: "A" },
  { value: "b", label: "B" },
]

const nodes = [{ value: "src", label: "src", children: [{ value: "app", label: "app" }] }]

const columns = [{ label: "Name", width: 4 }, { label: "Size" }]

const rows = [{ value: "a", cells: ["a.ts", "12"] }]

function at(y: number, height = 1) {
  return { x: 0, y, columns: 16, rows: height }
}

/** Every component that leaves cells between or around what it draws, one under the other. */
function kit(frame: Frame, spacing?: Partial<Spacing>) {
  Button.Root(frame, { id: "button", label: "Go", spacing }, (root) => Button.Content(root, at(0)))
  Switch.Root(frame, { id: "switch", label: "Wrap", spacing }, (root) =>
    Switch.Content(root, at(1)),
  )
  RadioGroup.Root(frame, { id: "radio", items: choices, value: "a", spacing }, (root) =>
    RadioGroup.Content(root, at(2, 2)),
  )
  CheckboxGroup.Root(frame, { id: "checks", items: choices, value: ["a"], spacing }, (root) =>
    CheckboxGroup.Content(root, at(4, 2)),
  )
  Select.Root(frame, { id: "select", items: choices, value: "a", spacing }, (root) =>
    Select.Content(root, at(6)),
  )
  Slider.Root(frame, { id: "slider", label: "Vol", defaultValue: 50, spacing }, (root) =>
    Slider.Content(root, { x: 0, y: 7, columns: 14, rows: 1 }),
  )
  Tree.Root(frame, { id: "tree", items: nodes, defaultExpanded: ["src"], spacing }, (root) =>
    Tree.Content(root, at(8, 2)),
  )
  Listbox.Root(frame, { id: "list", items: choices, spacing }, (root) =>
    Listbox.Content(root, at(10, 2)),
  )
  Tabs.Root(frame, { id: "tabs", items: choices, value: "a", spacing }, (root) =>
    Tabs.List(root, at(12)),
  )
  Table.Root(frame, { id: "table", columns, rows, spacing }, (root) =>
    Table.Content(root, at(13, 2)),
  )
}

test("components keep their spacing when they're given none", () => {
  const app = createTestApp({ columns: 16, rows: 15, view: (frame) => kit(frame) })
  assert.deepEqual(app.screen(), [
    "[ Go ]",
    "○── Wrap",
    "◉ A",
    "○ B",
    "◼ A",
    "◻ B",
    "A ▾",
    "Vol ━━━●─── 50",
    "▾ src",
    "    app",
    " A",
    " B",
    " A  B",
    "Name Size",
    "a.ts 12",
  ])
})

test("an app's spacing moves every component's parts", () => {
  const app = createTestApp({
    columns: 16,
    rows: 15,
    spacing: { gap: 2, padding: 2, indent: 4, columnGap: 3 },
    view: (frame) => kit(frame),
  })
  assert.deepEqual(app.screen(), [
    "[  Go  ]",
    "○──  Wrap",
    "◉  A",
    "○  B",
    "◼  A",
    "◻  B",
    "A  ▾",
    "Vol  ━━●──  50",
    "▾  src",
    "       app",
    "  A",
    "  B",
    "  A    B",
    "Name   Size",
    "a.ts   12",
  ])
})

test("an instance's spacing goes over the app's, and no spacing at all draws tight", () => {
  const app = createTestApp({
    columns: 16,
    rows: 15,
    spacing: { gap: 2 },
    view: (frame) => kit(frame, { gap: 0, padding: 0, indent: 1, columnGap: 0 }),
  })
  assert.deepEqual(app.screen(), [
    "[Go]",
    "○──Wrap",
    "◉A",
    "○B",
    "◼A",
    "◻B",
    "A▾",
    "Vol━━━━●────50",
    "▾src",
    "  app",
    "A",
    "B",
    "AB",
    "NameSize",
    "a.ts12",
  ])
})

test("a click lands on the tab and the tree marker the spacing moved", () => {
  const opened: string[] = []
  const expanded: string[][] = []
  const deep = [
    {
      value: "src",
      label: "src",
      children: [{ value: "app", label: "app", children: [{ value: "x", label: "x" }] }],
    },
  ]
  const app = createTestApp({
    mouse: true,
    columns: 20,
    rows: 4,
    spacing: { padding: 3, indent: 5 },
    view: (frame) => {
      Tabs.Root(
        frame,
        {
          id: "tabs",
          items: choices,
          defaultValue: "a",
          onValueChange: (value) => opened.push(value),
        },
        (root) => Tabs.List(root, at(0)),
      )
      Tree.Root(
        frame,
        {
          id: "tree",
          items: deep,
          defaultExpanded: ["src"],
          onExpandedChange: (values) => expanded.push([...values]),
        },
        (root) => Tree.Content(root, at(1, 3)),
      )
    },
  })
  assert.deepEqual(app.screen().slice(0, 3), ["   A      B", "▾ src", "     ▸ app"])
  // The second tab starts seven cells in; the nested marker five.
  app.click(6, 0)
  assert.deepEqual(opened, [])
  app.click(7, 0)
  assert.deepEqual(opened, ["b"])
  app.click(2, 2)
  assert.equal(expanded.length, 0)
  app.click(5, 2)
  assert.deepEqual(expanded.at(-1), ["src", "app"])
})

test("a slider draws its value as the app formats it, or not at all", () => {
  const app = createTestApp({
    columns: 12,
    rows: 2,
    view: (frame) => {
      Slider.Root(
        frame,
        { id: "percent", defaultValue: 50, format: (value) => `${value}%` },
        (root) => Slider.Content(root, { x: 0, y: 0, columns: 10, rows: 1 }),
      )
      Slider.Root(frame, { id: "bare", defaultValue: 100, showValue: false }, (root) =>
        Slider.Content(root, { x: 0, y: 1, columns: 10, rows: 1 }),
      )
    },
  })
  assert.deepEqual(app.screen(), ["━━━●── 50%", "━━━━━━━━━●"])
})

test("a slider with its value hidden takes a click on its last cell", () => {
  const values: number[] = []
  const app = createTestApp({
    mouse: true,
    columns: 12,
    rows: 1,
    view: (frame) => {
      Slider.Root(
        frame,
        {
          id: "bare",
          defaultValue: 0,
          showValue: false,
          onValueChange: (value) => values.push(value),
        },
        (root) => Slider.Content(root, { x: 0, y: 0, columns: 10, rows: 1 }),
      )
    },
  })
  app.click(9, 0)
  assert.deepEqual(values, [100])
})

test("a scroll area without its bar gives the body every column", () => {
  const app = createTestApp({
    columns: 8,
    rows: 2,
    view: (frame) => {
      ScrollArea.Root(
        frame,
        { id: "scroll", lines: ["12345678", "b", "c"], scrollbar: false },
        (root) => ScrollArea.Viewport(root, { x: 0, y: 0, columns: 8, rows: 2 }),
      )
    },
  })
  assert.deepEqual(app.screen(), ["12345678", "b"])
})

test("a dialog with no border gives its body the whole rect", () => {
  let inside = { x: -1, y: -1, columns: 0, rows: 0 }
  const app = createTestApp({
    columns: 10,
    rows: 3,
    view: (frame) => {
      Dialog.Root(
        frame,
        { id: "dialog", open: true, title: "T", glyphs: { border: "none" }, style: { bg: 4 } },
        (root) =>
          Dialog.Content(root, { x: 1, y: 0, columns: 8, rows: 3 }, (content) => {
            inside = content.rect
          }),
      )
    },
  })
  assert.deepEqual(inside, { x: 1, y: 0, columns: 8, rows: 3 })
  assert.deepEqual(app.screen(), ["", "", ""])
  assert.equal(app.cell(1, 0).bg, 4)
})

test("mergeSpacing keeps whole cells from 0 up", () => {
  assert.equal(mergeSpacing(defaultSpacing, undefined), defaultSpacing)
  assert.deepEqual(mergeSpacing(defaultSpacing, { gap: -3, indent: 2.9, padding: Number.NaN }), {
    gap: 0,
    padding: 0,
    indent: 2,
    columnGap: 1,
  })
})
