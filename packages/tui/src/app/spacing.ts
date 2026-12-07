/**
 * The cells components leave between and around what they draw, by name. An app gives its own
 * to `runApp` as `spacing`, and one instance takes its own in its `spacing` prop; each needs
 * only the ones it changes.
 * @experimental
 */
interface Spacing {
  /**
   * Between a mark and its label: a checkbox, a radio mark, a switch, a tree's marker, a
   * select's arrow and its list's mark, and a slider's label and value.
   */
  gap: number
  /** Either side of a `Button`'s label, a tab's, and a `Listbox` row's. */
  padding: number
  /** What each level of a `Tree` moves its rows in. */
  indent: number
  /** Between a `Table`'s columns. */
  columnGap: number
}

/**
 * The spacing components draw with unless they're given another.
 * @experimental
 */
const defaultSpacing: Spacing = { gap: 1, padding: 1, indent: 2, columnGap: 1 }

function cells(value: number) {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0
}

/**
 * Spacing over another: each one `over` gives takes the place of `spacing`'s, as whole cells
 * from 0 up. The spacing itself when it's given none.
 * @experimental
 */
function mergeSpacing(spacing: Spacing, over: Partial<Spacing> | undefined): Spacing {
  if (!over) {
    return spacing
  }
  return {
    gap: cells(over.gap ?? spacing.gap),
    padding: cells(over.padding ?? spacing.padding),
    indent: cells(over.indent ?? spacing.indent),
    columnGap: cells(over.columnGap ?? spacing.columnGap),
  }
}

export { defaultSpacing, mergeSpacing, type Spacing }
