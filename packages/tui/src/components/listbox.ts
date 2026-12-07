import { text } from "../app/frame.ts"
import { mergeStyles } from "../app/theme.ts"
import type { StyleInput } from "../cells/style.ts"
import { createListNavigation } from "../behaviors/list-navigation.ts"
import {
  anchoredOffset,
  type ScrollAnchor,
  scrollIntoView,
  wheelKey,
  wheelOffset,
  wheelSteps,
} from "../behaviors/scroll.ts"
import { createTypeahead } from "../behaviors/typeahead.ts"
import {
  type ChangeDetails,
  controllable,
  definePrimitive,
  type PrimitiveContext,
  type RootProps,
} from "../primitive/primitive.ts"
import type { Key } from "../terminal/keys.ts"
import { truncate, widthOf } from "../text/text.ts"

const NONE: StyleInput = {}

/** @experimental */
interface ListboxItem {
  value: string
  /** What's drawn, and what typeahead matches; the value when empty. */
  label: string
}

/** @experimental */
interface ListboxProps extends RootProps {
  /** The items, drawn by `Content` when it's given no body. */
  items?: readonly ListboxItem[]
  /** The chosen item's value, controlled. */
  value?: string
  defaultValue?: string
  /** Reasons: `item-press` or `imperative`. */
  onValueChange?: (value: string, details: ChangeDetails) => void
  /** The item the keys are on, controlled. */
  highlighted?: string
  defaultHighlighted?: string
  /** Reasons: `list-navigation`, `item-press` or `imperative`. */
  onHighlight?: (value: string, details: ChangeDetails) => void
  /** Whether moving past either end goes around. True unless set. */
  loop?: boolean
  /**
   * Whether the selection follows the highlight. `"automatic"` picks as the keys move;
   * `"manual"` waits for Enter or Space. `"manual"` unless set.
   */
  activation?: "automatic" | "manual"
  /** Turns the wheel into Up and Down for this list, moving the highlight. False unless set. */
  wheelAsArrows?: boolean
  /**
   * What the view keeps in place as its items change: the first row, or its distance from the
   * last row. `"top"` unless set.
   */
  anchor?: ScrollAnchor
}

const NO_ITEMS: readonly ListboxItem[] = []

function createListbox() {
  return definePrimitive({
    name: "listbox",
    state: (context: PrimitiveContext<ListboxProps>) => ({
      value: controllable(
        context,
        "value",
        (props) => props.value,
        context.props().defaultValue ?? "",
        (props, value, details) => props.onValueChange?.(value, details),
      ),
      highlighted: controllable(
        context,
        "highlighted",
        (props) => props.highlighted,
        context.props().defaultHighlighted ?? context.props().defaultValue ?? "",
        (props, value, details) => props.onHighlight?.(value, details),
      ),
      /** The first row in view. */
      offset: 0,
      /** The number of items drawn last, to anchor the view as they change. */
      shownTotal: -1,
      /** The highlighted index drawn last: the view scrolls to it when it changes. */
      shown: -1,
      /** The height drawn last: a resize scrolls back to the highlight. */
      shownRows: -1,
      /** Whether the next draw scrolls the highlight into view, even when it didn't move. */
      reveal: false,
    }),
    api: (context, state) => {
      const navigation = createListNavigation({ loop: context.props().loop ?? true })
      const automatic = () => context.props().activation === "automatic"
      const typeahead = createTypeahead()
      function items() {
        return context.props().items ?? NO_ITEMS
      }
      function values() {
        const given = context.props().items
        return given ? given.map((item) => item.value) : context.items()
      }
      function labelOf(value: string) {
        const item = items().find((candidate) => candidate.value === value)
        return item ? item.label || item.value : context.labelOf(value)
      }
      /** The highlighted item, or the first when none is. */
      function current() {
        return state.highlighted.get() || values()[0] || ""
      }
      function select(value: string, key: Key | null) {
        state.reveal = true
        state.highlighted.set(value, "item-press", key)
        return state.value.set(value, key ? "item-press" : "imperative", key)
      }
      /** Moves the highlight, and picks the item too when selection follows it. */
      function moveTo(value: string, key: Key) {
        if (!state.highlighted.set(value, "list-navigation", key)) {
          return
        }
        state.reveal = true
        if (automatic()) {
          state.value.set(value, "list-navigation", key)
        }
      }
      function navigate(key: Key) {
        const all = values()
        const at = current()
        const moved = navigation.move(all, at, key)
        if (moved !== null) {
          moveTo(moved, key)
          return true
        }
        const found = typeahead.find(all, labelOf, at, key)
        if (found !== null) {
          moveTo(found, key)
          return true
        }
        const picks = key.name === "enter" || (key.name === "char" && key.text === " " && !key.ctrl)
        if (picks && key.alone && at) {
          if (!context.press(at, key)) {
            select(at, key)
          }
          return true
        }
        return false
      }
      return {
        items,
        /** The values of its items: the `items` prop's, or the ones drawn last. */
        values,
        current,
        /** Moves the highlight to an item, and scrolls it into view. */
        highlight: (value: string) => {
          state.reveal = true
          return state.highlighted.set(value, "imperative", null)
        },
        /** Picks an item. */
        select,
        /** What a key does in the list, as `Content` does with it. True when it did something. */
        navigate,
      }
    },
    agent: (root) => ({
      state: { value: root.state.value.get(), highlighted: root.api.current() },
      items:
        root.props.items ??
        root.core.last.map((value) => ({ value, label: root.core.labels.get(value) ?? value })),
      actions: {
        select: (args) => {
          const value = args[0] ?? ""
          if (!root.api.values().includes(value)) {
            return `no item "${value}"`
          }
          root.api.select(value, null)
          return ""
        },
        highlight: (args) => {
          const value = args[0] ?? ""
          if (!root.api.values().includes(value)) {
            return `no item "${value}"`
          }
          root.api.highlight(value)
          return ""
        },
      },
    }),
    slots: (slot, Root) => {
      const Item = slot("item", {
        style: (item) => {
          const theme = item.frame.theme
          const selected = item.state.value.get() === item.value ? theme.selected : NONE
          return item.api.current() === item.value && item.focusWithin
            ? mergeStyles(selected, theme.highlight)
            : selected
        },
        press: (item, key) => {
          item.api.select(item.value, key)
        },
        draw: (item) => {
          const { x, y, columns } = item.rect
          const line = truncate(item.label, Math.max(0, columns - 2))
          const padding = " ".repeat(Math.max(0, columns - 1 - widthOf(line)))
          text(item.frame, x, y, ` ${line}${padding}`, item.style, item.rect)
        },
      })
      const Content = slot("content", {
        focusable: true,
        keys: (key, content) => content.api.navigate(key),
        wheel: (key, content) => {
          if (content.props.wheelAsArrows) {
            const arrow = wheelKey(key)
            return arrow ? content.api.navigate(arrow) : false
          }
          const ticks = wheelSteps(key)
          if (ticks === 0 || content.rect.rows === 0) {
            return false
          }
          const items = content.api.items()
          const next = wheelOffset(
            content.state.offset,
            ticks,
            content.rect.rows,
            items.length,
            content.frame.wheelRows,
          )
          if (next === content.state.offset) {
            return false
          }
          content.state.offset = next
          return true
        },
        draw: (content) => {
          const items = content.api.items()
          const at = content.api.current()
          const index = Math.max(
            0,
            items.findIndex((item) => item.value === at),
          )
          const { x, y, columns, rows } = content.rect
          // Content changes keep the row the anchor names; the view still follows the highlight
          // when the highlight moves, not when the wheel moved the view away from it.
          let offset = anchoredOffset(
            content.state.offset,
            content.state.shownTotal,
            items.length,
            rows,
            content.props.anchor ?? "top",
          )
          content.state.shownTotal = items.length
          offset = Math.min(offset, Math.max(0, items.length - rows))
          if (
            content.state.reveal ||
            index !== content.state.shown ||
            rows !== content.state.shownRows
          ) {
            offset = scrollIntoView(offset, index, rows, items.length)
            content.state.reveal = false
            content.state.shown = index
            content.state.shownRows = rows
          }
          content.state.offset = offset
          for (let row = 0; row < rows && offset + row < items.length; row++) {
            Item(content, { x, y: y + row, columns, rows: 1 }, null, items[offset + row])
          }
        },
      })
      return { Root, Content, Item }
    },
  })
}

type ListboxComponent = ReturnType<typeof createListbox>

let listboxInstance: ListboxComponent | undefined

function listboxComponent(): ListboxComponent {
  return (listboxInstance ??= createListbox())
}

/**
 * A list to pick one item from, always visible. Up and Down, Home and End, the page keys and
 * typeahead move the highlight; Enter or Space picks it. `Content` draws `items` and scrolls to
 * the highlight; the wheel scrolls the view and leaves the highlight. Give it a body to draw
 * `Item`s of your own.
 * @experimental
 */
const Listbox: ListboxComponent = {
  Root(...args: Parameters<ListboxComponent["Root"]>) {
    return listboxComponent().Root(...args)
  },
  Content(...args: Parameters<ListboxComponent["Content"]>) {
    return listboxComponent().Content(...args)
  },
  Item(...args: Parameters<ListboxComponent["Item"]>) {
    return listboxComponent().Item(...args)
  },
}

export { Listbox, type ListboxItem, type ListboxProps }
