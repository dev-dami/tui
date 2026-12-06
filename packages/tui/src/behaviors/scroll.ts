import type { Key, KeyName } from "../terminal/keys.ts"

/**
 * What a view keeps in place as its content changes: the first row, or its distance from the
 * last possible row.
 * @experimental
 */
type ScrollAnchor = "top" | "end"

/**
 * Where a view's first row moves after its content changes. `"top"` keeps it; `"end"` keeps its
 * distance from the last possible row, so rows added above the view don't move it. A change to
 * the viewport's height keeps the first row, clamped to the content.
 * @experimental
 */
function anchoredOffset(
  offset: number,
  previousTotal: number,
  total: number,
  rows: number,
  anchor: ScrollAnchor,
) {
  const most = Math.max(0, total - Math.max(0, rows))
  if (anchor !== "end" || previousTotal < 0 || total === previousTotal) {
    return Math.max(0, Math.min(offset, most))
  }
  return Math.max(0, Math.min(most, offset + (total - previousTotal)))
}

/**
 * The offset that shows row `index` in a view `rows` tall, moving `offset` as little as it can.
 * @experimental
 */
function scrollIntoView(offset: number, index: number, rows: number, total: number) {
  const most = Math.max(0, total - rows)
  let next = offset
  if (index < next) {
    next = index
  } else if (index >= next + rows) {
    next = index - rows + 1
  }
  return Math.max(0, Math.min(most, next))
}

/**
 * Where a key scrolls a view: arrows by a row, the page keys by a page, Home and End to the ends.
 * Null when the key doesn't scroll it.
 * @experimental
 */
function scrollByKey(offset: number, key: Key, rows: number, total: number) {
  const most = Math.max(0, total - rows)
  const page = Math.max(1, rows - 1)
  let next = offset
  if (key.name === "down" || (key.ctrl && key.name === "char" && key.text === "n")) {
    next += 1
  } else if (key.name === "up" || (key.ctrl && key.name === "char" && key.text === "p")) {
    next -= 1
  } else if (key.name === "pagedown" || (key.name === "char" && key.text === " " && !key.ctrl)) {
    next += page
  } else if (key.name === "pageup") {
    next -= page
  } else if (key.name === "home") {
    next = 0
  } else if (key.name === "end") {
    next = most
  } else {
    return null
  }
  return Math.max(0, Math.min(most, next))
}

/**
 * Where `ticks` wheel reports scroll a view: `step` rows each, 3 unless set, kept between the
 * start and the last page of content.
 * @experimental
 */
function wheelOffset(offset: number, ticks: number, rows: number, total: number, step = 3) {
  const most = Math.max(0, total - Math.max(0, rows))
  const size = Number.isFinite(step) && step > 0 ? Math.floor(step) : 3
  return Math.max(0, Math.min(most, offset + ticks * size))
}

/** The reports a vertical wheel moves a view: -1 up, 1 down, 0 for a horizontal one. @internal */
function wheelSteps(key: Key) {
  const action = key.mouse?.action
  return action === "scroll-up" ? -1 : action === "scroll-down" ? 1 : 0
}

/** The arrow key a wheel report stands for, for a component that takes the wheel as arrows. @internal */
function wheelKey(key: Key): Key | null {
  const action = key.mouse?.action
  const name: KeyName | null =
    action === "scroll-up"
      ? "up"
      : action === "scroll-down"
        ? "down"
        : action === "scroll-left"
          ? "left"
          : action === "scroll-right"
            ? "right"
            : null
  return name === null
    ? null
    : {
        name,
        text: "",
        base: name,
        event: "press",
        ctrl: false,
        alt: false,
        shift: false,
        alone: true,
      }
}

export {
  anchoredOffset,
  scrollByKey,
  scrollIntoView,
  type ScrollAnchor,
  wheelKey,
  wheelOffset,
  wheelSteps,
}
