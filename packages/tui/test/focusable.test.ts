import assert from "node:assert/strict"
import { test } from "node:test"
import {
  Button,
  createTestApp,
  definePrimitive,
  type Frame,
  Listbox,
  type PrimitiveContext,
  type RootProps,
  ScrollArea,
  split,
  text,
} from "../src/index.ts"

const click = (x: number, y: number) => `\x1b[<0;${x + 1};${y + 1}M\x1b[<0;${x + 1};${y + 1}m`
const wheel = (x: number, y: number, down = true) => `\x1b[<${down ? 65 : 64};${x + 1};${y + 1}M`

const lines = Array.from({ length: 20 }, (_, index) => `line ${index}`)
const items = Array.from({ length: 12 }, (_, index) => ({
  value: `item-${index}`,
  label: `Item ${index}`,
}))

test("a scroll area that isn't focusable scrolls with the wheel and takes no focus or keys", () => {
  const scrolled: number[] = []
  const pressed: string[] = []
  const app = createTestApp({
    mouse: true,
    columns: 20,
    rows: 4,
    view: (frame: Frame) => {
      const [left, right] = split(frame.rect, "columns", [10, -1])
      ScrollArea.Root(
        frame,
        {
          id: "log",
          lines,
          autoFocus: true,
          focusable: false,
          onOffsetChange: (offset) => scrolled.push(offset),
        },
        (root) => ScrollArea.Viewport(root, left),
      )
      Button.Root(frame, { id: "save", autoFocus: true }, (root) =>
        Button.Content(root, { ...right, rows: 1 }),
      )
    },
    keys: (key) => {
      pressed.push(key.name)
      return true
    },
  })
  assert.equal(app.focused(), "save/content", "autoFocus is ignored when it can't focus")
  assert.equal(app.focus("log"), false)
  app.input(wheel(2, 2))
  assert.deepEqual(scrolled, [3], "the wheel still scrolls it")
  assert.equal(app.focused(), "save/content")
  app.press("down")
  assert.deepEqual(pressed, ["down"], "the app's keys handler takes the keys")
  app.input(click(2, 2))
  assert.equal(app.focused(), "save/content", "a click doesn't give it the focus")
})

test("a listbox that isn't focusable scrolls its view with the wheel and leaves the highlight", () => {
  const highlighted: string[] = []
  const pressed: string[] = []
  const app = createTestApp({
    mouse: true,
    columns: 20,
    rows: 4,
    view: (frame: Frame) => {
      const [left, right] = split(frame.rect, "columns", [10, -1])
      Listbox.Root(
        frame,
        {
          id: "items",
          items,
          autoFocus: true,
          focusable: false,
          onHighlight: (value) => highlighted.push(value),
        },
        (root) => Listbox.Content(root, left),
      )
      Button.Root(frame, { id: "save", autoFocus: true }, (root) =>
        Button.Content(root, { ...right, rows: 1 }),
      )
    },
    keys: (key) => {
      pressed.push(key.name)
      return true
    },
  })
  assert.equal(app.focused(), "save/content")
  const before = app.screen()
  app.input(wheel(2, 2))
  assert.notDeepEqual(app.screen(), before, "the wheel moved the rows")
  assert.deepEqual(highlighted, [])
  app.press("down")
  assert.deepEqual(pressed, ["down"])
  assert.deepEqual(highlighted, [])
})

function offsets(props: { disabled?: boolean; focusable?: boolean }) {
  const values: number[] = []
  const app = createTestApp({
    mouse: true,
    columns: 10,
    rows: 3,
    view: (frame: Frame) =>
      ScrollArea.Root(
        frame,
        {
          id: "log",
          lines,
          onOffsetChange: (offset) => values.push(offset),
          ...props,
        },
        (root) => ScrollArea.Viewport(root, frame.rect),
      ),
  })
  app.input(wheel(1, 1))
  return { focused: app.focused(), values }
}

function reach(props: { tabIndex?: number; focusable?: boolean }) {
  const app = createTestApp({
    columns: 12,
    rows: 4,
    view: (frame: Frame) =>
      Listbox.Root(frame, { id: "items", items, ...props }, (root) =>
        Listbox.Content(root, frame.rect),
      ),
  })
  return { focused: app.focused(), reached: app.focus("items") }
}

test("disabled stops the wheel; not focusable does not", () => {
  assert.deepEqual(offsets({}), { focused: "log/viewport", values: [3] })
  assert.deepEqual(offsets({ focusable: false }), { focused: "", values: [3] })
  assert.deepEqual(offsets({ disabled: true }), { focused: "", values: [] })
  assert.deepEqual(offsets({ disabled: true, focusable: false }), { focused: "", values: [] })
})

test("a negative tabIndex still reaches the focus; focusable false never does", () => {
  assert.deepEqual(reach({}), { focused: "items/content", reached: true })
  assert.deepEqual(reach({ tabIndex: -1 }), { focused: "items/content", reached: true })
  assert.deepEqual(reach({ focusable: false }), { focused: "", reached: false })
})

interface RowProps extends RootProps {}

test("a disabled focusable part blocks clicks and wheel on its items", () => {
  const pressed: string[] = []
  const wheeled: string[] = []
  const Rows = definePrimitive({
    name: "rows",
    state: (_context: PrimitiveContext<RowProps>) => ({}),
    api: () => ({}),
    slots: (slot, Root) => {
      const Item = slot("item", {
        press: (item) => pressed.push(item.value),
        wheel: (_key, item) => {
          wheeled.push(item.value)
          return true
        },
        draw: (item) => {
          text(item.frame, item.rect.x, item.rect.y, item.label, 0, item.rect)
        },
      })
      const Content = slot("content", {
        focusable: true,
        disabled: true,
        draw: (content) => {
          for (let row = 0; row < 2; row++) {
            Item(
              content,
              {
                x: content.rect.x,
                y: content.rect.y + row,
                columns: content.rect.columns,
                rows: 1,
              },
              null,
              { value: `v${row}`, label: `R${row}` },
            )
          }
        },
      })
      return { Root, Content, Item }
    },
  })
  const app = createTestApp({
    mouse: true,
    columns: 10,
    rows: 2,
    view: (frame: Frame) => Rows.Root(frame, {}, (root) => Rows.Content(root, frame.rect)),
  })
  app.click(1, 0)
  app.input(wheel(1, 0))
  assert.deepEqual(pressed, [])
  assert.deepEqual(wheeled, [])
})

test("a non-focusable scrollable still scrolls itself when the wheel is arrows", () => {
  const own: number[] = []
  const app = createTestApp({
    mouse: true,
    wheelAsArrows: true,
    columns: 10,
    rows: 3,
    view: (frame: Frame) =>
      ScrollArea.Root(
        frame,
        {
          id: "log",
          lines,
          focusable: false,
          onOffsetChange: (offset) => own.push(offset),
        },
        (root) => ScrollArea.Viewport(root, frame.rect),
      ),
  })
  app.input(wheel(1, 1))
  assert.deepEqual(own, [1])
})

test("a wheel as arrows goes to the non-focusable view under the pointer, not the one around it", () => {
  const outer: number[] = []
  const inner: number[] = []
  const app = createTestApp({
    mouse: true,
    wheelAsArrows: true,
    columns: 10,
    rows: 3,
    view: (frame: Frame) =>
      ScrollArea.Root(
        frame,
        {
          id: "outer",
          lines,
          onOffsetChange: (offset) => outer.push(offset),
        },
        (root) =>
          ScrollArea.Viewport(root, frame.rect, (viewport) =>
            ScrollArea.Root(
              viewport.frame,
              {
                id: "inner",
                lines,
                focusable: false,
                onOffsetChange: (offset) => inner.push(offset),
              },
              (innerRoot) => ScrollArea.Viewport(innerRoot, viewport.rect),
            ),
          ),
      ),
  })
  app.input(wheel(1, 1))
  assert.deepEqual(inner, [1])
  assert.deepEqual(outer, [])
})

test("a wheel as arrows navigates a non-focusable listbox inside a scroll area", () => {
  const highlighted: string[] = []
  const outer: number[] = []
  const app = createTestApp({
    mouse: true,
    wheelAsArrows: true,
    columns: 10,
    rows: 3,
    view: (frame: Frame) =>
      ScrollArea.Root(
        frame,
        { id: "outer", lines, onOffsetChange: (offset) => outer.push(offset) },
        (root) =>
          ScrollArea.Viewport(root, frame.rect, (viewport) =>
            Listbox.Root(
              viewport.frame,
              {
                id: "list",
                items,
                focusable: false,
                onHighlight: (value) => highlighted.push(value),
              },
              (list) => Listbox.Content(list, viewport.rect),
            ),
          ),
      ),
  })
  app.input(wheel(1, 1))
  assert.deepEqual(highlighted, ["item-1"])
  assert.deepEqual(outer, [])
})

test("a canceled wheel-as-arrows change is reported once", () => {
  const calls: number[] = []
  const app = createTestApp({
    mouse: true,
    wheelAsArrows: true,
    columns: 10,
    rows: 3,
    view: (frame: Frame) =>
      ScrollArea.Root(
        frame,
        {
          id: "log",
          lines,
          offset: 0,
          onOffsetChange: (offset, details) => {
            calls.push(offset)
            details.cancel()
          },
        },
        (root) => ScrollArea.Viewport(root, frame.rect),
      ),
  })
  app.input(wheel(1, 1))
  assert.deepEqual(calls, [1])
})
