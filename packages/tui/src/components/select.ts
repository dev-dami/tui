import { text } from "../app/frame.ts"
import { instanceStyle, mergeStyles } from "../app/theme.ts"
import { createListNavigation } from "../behaviors/list-navigation.ts"
import { scrollIntoView } from "../behaviors/scroll.ts"
import { createTypeahead } from "../behaviors/typeahead.ts"
import type { StyleInput } from "../cells/style.ts"
import {
  type ChangeDetails,
  type Controllable,
  controllable,
  definePrimitive,
  type PrimitiveContext,
  type RootProps,
} from "../primitive/primitive.ts"
import type { Key } from "../terminal/keys.ts"
import { truncate } from "../text/text.ts"
import { skippable } from "./control.ts"
import type { ListboxItem } from "./listbox.ts"

const NONE: StyleInput = {}
const NO_ITEMS: readonly ListboxItem[] = []

/** @experimental */
interface SelectProps extends RootProps {
  /** The choices, drawn by `Content` when it is given no body. */
  items?: readonly ListboxItem[]
  /** The chosen item's value, controlled. */
  value?: string
  defaultValue?: string
  /** Reasons: `item-press` or `imperative`. */
  onValueChange?: (value: string, details: ChangeDetails) => void
  /** Whether the list is open, controlled. */
  open?: boolean
  defaultOpen?: boolean
  /** Reasons: `item-press`, `escape-key` or `imperative`. */
  onOpenChange?: (open: boolean, details: ChangeDetails) => void
  /** The item the keys are on while the list is open, controlled. */
  highlighted?: string
  defaultHighlighted?: string
  /** Reasons: `list-navigation`, `item-press` or `imperative`. */
  onHighlight?: (value: string, details: ChangeDetails) => void
  /** Drawn dimmed when nothing is chosen. */
  placeholder?: string
  /** Whether moving past either end goes around. True unless set. */
  loop?: boolean
  /** Whether it takes keys and clicks. A disabled select draws with the `disabled` role and Tab skips it. */
  disabled?: boolean
}

interface SelectState {
  value: Controllable<string>
  open: Controllable<boolean>
  highlighted: Controllable<string>
  offset: number
}

function itemsOf(props: SelectProps) {
  return props.items ?? NO_ITEMS
}

function isValid(items: readonly ListboxItem[], value: string) {
  return items.some((item) => item.value === value)
}

function labelOf(items: readonly ListboxItem[], value: string) {
  const item = items.find((candidate) => candidate.value === value)
  return item ? item.label || item.value : ""
}

function currentOf(state: SelectState, props: SelectProps) {
  const items = itemsOf(props)
  const highlighted = state.highlighted.get()
  if (isValid(items, highlighted)) {
    return highlighted
  }
  const chosen = state.value.get()
  if (isValid(items, chosen)) {
    return chosen
  }
  return items[0]?.value || ""
}

function createSelect() {
  return definePrimitive({
    name: "select",
    state: (context: PrimitiveContext<SelectProps>) => ({
      value: controllable(
        context,
        "value",
        (props) => props.value,
        context.props().defaultValue ?? "",
        (props, value, details) => props.onValueChange?.(value, details),
      ),
      open: controllable(
        context,
        "open",
        (props) => props.open,
        context.props().defaultOpen ?? false,
        (props, open, details) => props.onOpenChange?.(open, details),
      ),
      highlighted: controllable(
        context,
        "highlighted",
        (props) => props.highlighted,
        context.props().defaultHighlighted ?? context.props().defaultValue ?? "",
        (props, value, details) => props.onHighlight?.(value, details),
      ),
      /** The first row in view while the list is open. */
      offset: 0,
    }),
    api: (context, state) => {
      const navigation = createListNavigation({ loop: context.props().loop ?? true })
      const typeahead = createTypeahead()
      function items() {
        return itemsOf(context.props())
      }
      function values() {
        return items().map((item) => item.value)
      }
      function current() {
        return currentOf(state, context.props())
      }
      function value() {
        const chosen = state.value.get()
        return isValid(items(), chosen) ? chosen : ""
      }
      function openList(key: Key | null = null) {
        if (context.props().disabled === true) {
          return false
        }
        return state.open.set(true, key ? "item-press" : "imperative", key)
      }
      function closeList(reason: string, key: Key | null = null) {
        return state.open.set(false, reason, key)
      }
      function select(next: string, key: Key | null = null) {
        if (context.props().disabled === true) {
          return false
        }
        const reason = key ? "item-press" : "imperative"
        state.highlighted.set(next, reason, key)
        state.value.set(next, reason, key)
        if (state.open.get()) {
          state.open.set(false, reason, key)
        }
        return true
      }
      function navigate(key: Key) {
        if (context.props().disabled === true) {
          return false
        }
        const plain = !key.ctrl && !key.alt && !key.shift
        if (!state.open.get()) {
          const space = key.name === "char" && key.text === " "
          const opens = key.alone && plain && (key.name === "enter" || key.name === "down" || space)
          return opens ? openList(key) : false
        }
        const all = values()
        const at = current()
        const moved = navigation.move(all, at, key)
        if (moved !== null) {
          state.highlighted.set(moved, "list-navigation", key)
          return true
        }
        const found = typeahead.find(all, (item) => labelOf(items(), item), at, key)
        if (found !== null) {
          state.highlighted.set(found, "list-navigation", key)
          return true
        }
        if (key.name === "escape") {
          return closeList("escape-key", key)
        }
        const space = key.name === "char" && key.text === " "
        if ((key.name === "enter" || space) && key.alone && plain && at) {
          return select(at, key)
        }
        return false
      }
      return {
        items,
        /** The chosen value, or "" when there is none. */
        value,
        /** The item the keys are on. */
        current,
        /** Opens the list. */
        open: (key: Key | null = null) => openList(key),
        /** Closes the list. */
        close: (key: Key | null = null) => closeList(key ? "item-press" : "imperative", key),
        /** Chooses an item and closes the list. */
        select,
        /** Moves the highlight to an item. */
        highlight: (next: string) => state.highlighted.set(next, "imperative", null),
        /** What a key does to the select, as `Content` does with it. True when it did something. */
        navigate,
      }
    },
    agent: (root) => ({
      state: {
        value: root.api.value(),
        open: root.state.open.get(),
        highlighted: root.api.current(),
        disabled: root.props.disabled === true,
      },
      items: root.api.items(),
      actions: {
        open: () => {
          if (root.props.disabled === true) {
            return "it is disabled"
          }
          root.api.open()
          return ""
        },
        close: () => {
          root.api.close()
          return ""
        },
        select: (args) => {
          const value = args[0] ?? ""
          if (root.props.disabled === true) {
            return "it is disabled"
          }
          if (!root.api.items().some((item) => item.value === value)) {
            return `no item "${value}"`
          }
          root.api.select(value)
          return ""
        },
        highlight: (args) => {
          const value = args[0] ?? ""
          if (!root.api.items().some((item) => item.value === value)) {
            return `no item "${value}"`
          }
          root.api.highlight(value)
          return ""
        },
      },
    }),
    slots: (slot, Root) => {
      const live = slot("content", {
        focusable: true,
        keys: (key, part) => part.api.navigate(key),
        mouse: (key, part) => {
          const mouse = key.mouse
          if (mouse?.action !== "press" || mouse.button !== "left") {
            return false
          }
          if (mouse.y === part.rect.y) {
            if (part.state.open.get()) {
              part.api.close(key)
            } else {
              part.api.open(key)
            }
            return true
          }
          if (!part.state.open.get()) {
            return false
          }
          const item = part.api.items()[part.state.offset + mouse.y - part.rect.y - 1]
          if (!item) {
            return false
          }
          part.api.select(item.value, key)
          return true
        },
        draw: (part) => drawSelect(part),
      })
      const off = slot("content", { draw: (part) => drawSelect(part) })
      type SelectPart = Parameters<typeof live>[0]
      function drawSelect(part: SelectPart) {
        const theme = part.theme
        const disabled = part.props.disabled === true
        const items = itemsOf(part.props)
        const chosen = isValid(items, part.state.value.get()) ? part.state.value.get() : ""
        const open = !disabled && part.state.open.get()
        const shown = chosen ? labelOf(items, chosen) : (part.props.placeholder ?? "")
        const label = part.props.label ? `${part.props.label}: ` : ""
        const columns = Math.max(0, part.rect.columns)
        const room = Math.max(0, columns - 2)
        const line = `${truncate(label + shown, room)} ${open ? "▾" : "▸"}`
        const base = disabled
          ? theme.disabled
          : part.focused
            ? mergeStyles(chosen ? theme.selected : theme.muted, theme.highlight)
            : chosen
              ? theme.selected
              : theme.muted
        const style = part.props.style ? instanceStyle(base, part.props.style) : base
        text(part.frame, part.rect.x, part.rect.y, line, style, part.rect)
        if (!open) {
          return
        }
        const rows = Math.max(0, part.rect.rows - 1)
        const at = currentOf(part.state, part.props)
        const index = Math.max(
          0,
          items.findIndex((item) => item.value === at),
        )
        const offset = scrollIntoView(part.state.offset, index, rows, items.length)
        part.state.offset = offset
        for (let row = 0; row < rows && offset + row < items.length; row++) {
          const item = items[offset + row]
          if (!item) {
            continue
          }
          const selected = item.value === chosen
          const current = item.value === at
          const selectedStyle = selected ? theme.selected : NONE
          const highlighted =
            current && part.focused ? mergeStyles(selectedStyle, theme.highlight) : selectedStyle
          const itemStyle = part.props.style
            ? instanceStyle(highlighted, part.props.style)
            : highlighted
          const rowLine = truncate(`${selected ? "● " : "  "}${item.label || item.value}`, columns)
          text(part.frame, part.rect.x, part.rect.y + 1 + row, rowLine, itemStyle, part.rect)
        }
      }
      return { Root, Content: skippable(live, off) }
    },
  })
}

type SelectComponent = ReturnType<typeof createSelect>

let selectInstance: SelectComponent | undefined

function selectComponent(): SelectComponent {
  return (selectInstance ??= createSelect())
}

/**
 * One item from a list, shown in a field that opens the list below it when it has the focus.
 * Enter or Space opens it, the arrows and typeahead move the highlight, and Enter or Space
 * chooses. Escape closes it.
 * @experimental
 */
const Select: SelectComponent = {
  Root(...args: Parameters<SelectComponent["Root"]>) {
    return selectComponent().Root(...args)
  },
  Content(...args: Parameters<SelectComponent["Content"]>) {
    return selectComponent().Content(...args)
  },
}

export { Select, type SelectProps }
