import type { StyleInput } from "../cells/style.ts"

/**
 * The styles components, prompts and Markdown draw with, by what they mean. Each is a style, so
 * a role can be a color, bold, or both.
 * @experimental
 */
interface Theme {
  /** What asks or acts now: a prompt's mark, a spinner, a progress bar, a top heading. */
  primary: StyleInput
  /** What's done: an answered prompt, a finished spinner. */
  success: StyleInput
  /** What failed or is wrong: a canceled prompt, an answer that doesn't check out. */
  destructive: StyleInput
  /** What's secondary: placeholders, hints, scroll tracks, rules, list markers. */
  muted: StyleInput
  /** The item the keys are on, in a focused list. */
  highlight: StyleInput
  /** The item that's chosen. */
  selected: StyleInput
  /** Inline code and code blocks. */
  code: StyleInput
  /** Links. */
  link: StyleInput
  /** Headings. */
  heading: StyleInput
  /** A dialog's border. */
  border: StyleInput
  /** Text that matches a search. */
  match: StyleInput
  /** What can't be used now: a disabled control or its label. */
  disabled: StyleInput
  /** What the pointer is over. */
  hover: StyleInput
  /** What's being pressed, or is the current one of a set. */
  active: StyleInput
  /** What needs attention without having failed. */
  warning: StyleInput
  /** What's worth knowing: a hint or a count. */
  info: StyleInput
  /** The background of a chosen row or cell, under its text. */
  selection: StyleInput
  /** The border of the part with the focus. */
  focusBorder: StyleInput
  /**
   * The background of what's raised: a field, a button, the row a list will come back to.
   * `"auto"`, as `defaultTheme` has it, is a tint of the terminal's background once the terminal
   * says what that is, and nothing until then. A style is the app's own, on any terminal. Left
   * out, there is none.
   */
  surface?: StyleInput | "auto"
}

/**
 * The theme an app draws with unless it's given one. Its colors are the terminal's own palette,
 * so they follow the terminal's light or dark theme. Spread it to change a role:
 * `{ ...defaultTheme, primary: { fg: "#ff5f00", bold: true } }`.
 * @experimental
 */
const defaultTheme: Theme = {
  primary: { fg: 6, bold: true },
  success: { fg: 2, bold: true },
  destructive: { fg: 1, bold: true },
  muted: { dim: true },
  // Inverse, so the text takes the terminal's own background: readable on light and dark.
  highlight: { fg: 6, inverse: true },
  selected: { bold: true },
  code: { fg: 3 },
  link: { fg: 4, underline: true },
  heading: { bold: true },
  border: {},
  match: { fg: 0, bg: 3 },
  disabled: { dim: true },
  hover: { underline: true },
  active: { fg: 6, bold: true, underline: true },
  warning: { fg: 3, bold: true },
  info: { fg: 4 },
  selection: { bg: 8 },
  focusBorder: { fg: 6, bold: true },
  surface: "auto",
}

/**
 * The theme apps drew with before this look: an inverse highlight and a bold open tab. Pass it as
 * `theme`, or the whole look with `classic`.
 * @experimental
 */
const classicTheme: Theme = {
  primary: { fg: 6, bold: true },
  success: { fg: 2, bold: true },
  destructive: { fg: 1, bold: true },
  muted: { dim: true },
  highlight: { inverse: true },
  selected: { bold: true },
  code: { fg: 3 },
  link: { fg: 4, underline: true },
  heading: { bold: true },
  border: {},
  match: { fg: 0, bg: 3 },
  disabled: { dim: true },
  hover: { underline: true },
  active: { bold: true },
  warning: { fg: 3, bold: true },
  info: { fg: 4 },
  selection: { bg: 8 },
  focusBorder: { fg: 6, bold: true },
}

/**
 * One style over another: each of `over`'s settings takes the place of `under`'s.
 * @experimental
 */
function mergeStyles(under: StyleInput, over: StyleInput) {
  return {
    fg: over.fg ?? under.fg,
    bg: over.bg ?? under.bg,
    bold: over.bold ?? under.bold,
    dim: over.dim ?? under.dim,
    italic: over.italic ?? under.italic,
    underline: over.underline ?? under.underline,
    inverse: over.inverse ?? under.inverse,
    strikethrough: over.strikethrough ?? under.strikethrough,
    link: over.link ?? under.link,
  }
}

/**
 * An instance's `style` over what a part draws with. Its settings take the place of the part's,
 * except a background the part sets itself, such as a highlight's or a selection's: that stays,
 * so a list on a colored surface still shows where it is.
 */
function instanceStyle(part: StyleInput, instance: StyleInput) {
  const merged = mergeStyles(part, instance)
  merged.bg = part.bg ?? instance.bg
  return merged
}

/** A channel of a color as a terminal answers with it, one to four hex digits, as 0 to 255. */
function channel(digits: string) {
  return Math.round((Number.parseInt(digits, 16) / (16 ** digits.length - 1)) * 255)
}

/**
 * A terminal's background as `#rrggbb`, from its answer about it, `11;rgb:1e1e/1e1e/2e2e`. Null
 * when it isn't that answer.
 */
function backgroundFrom(reply: string) {
  const found = /^11;rgba?:([0-9a-f]{1,4})\/([0-9a-f]{1,4})\/([0-9a-f]{1,4})/i.exec(reply)
  if (!found) {
    return null
  }
  const hex = [found[1], found[2], found[3]]
    .map((digits) =>
      channel(digits ?? "0")
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")
  return `#${hex}`
}

/**
 * The surface for a background given as `#rrggbb`: the background a step toward white when it's
 * dark, and toward black when it's light, so text that reads on one reads on the other.
 */
function surfaceFor(background: string): StyleInput {
  const rgb = [1, 3, 5].map((at) => Number.parseInt(background.slice(at, at + 2), 16))
  const light = ((rgb[0] ?? 0) * 0.2126 + (rgb[1] ?? 0) * 0.7152 + (rgb[2] ?? 0) * 0.0722) / 255
  const toward = light < 0.5 ? 255 : 0
  const amount = light < 0.5 ? 0.08 : 0.06
  const hex = rgb
    .map((value) =>
      Math.round(value + (toward - value) * amount)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")
  return { bg: `#${hex}` }
}

/**
 * A row's style while its list doesn't have the focus: on the surface when it's the row the
 * keys will come back to, in a theme with a surface and an instance with no background. The
 * row's own style stays over the surface's.
 */
function resting(
  theme: Theme,
  tint: StyleInput | null,
  style: StyleInput,
  instance: StyleInput | undefined,
) {
  const surface = surfaceOf(theme, tint)
  return surface !== null && instance?.bg === undefined ? mergeStyles(surface, style) : style
}

/**
 * The surface a theme draws raised things on, or null when it has none: its own, or for
 * `"auto"` the tint of the terminal's background, which is `frame.tint`.
 */
function surfaceOf(theme: Theme, tint: StyleInput | null) {
  const surface = theme.surface
  if (surface === "auto") {
    return tint
  }
  return surface !== undefined && surface.bg !== undefined ? surface : null
}

const ROLES: readonly Exclude<keyof Theme, "surface">[] = [
  "primary",
  "success",
  "destructive",
  "muted",
  "highlight",
  "selected",
  "code",
  "link",
  "heading",
  "border",
  "match",
  "disabled",
  "hover",
  "active",
  "warning",
  "info",
  "selection",
  "focusBorder",
]

/**
 * A theme over another: each role in `over` keeps its settings from `theme` that it doesn't set.
 * The theme itself when it's given no overrides.
 * @experimental
 */
function mergeThemes(theme: Theme, over: Partial<Theme> | undefined): Theme {
  if (!over) {
    return theme
  }
  let merged: Theme | null = null
  for (const role of ROLES) {
    const style = over[role]
    if (!style) {
      continue
    }
    if (merged === null) {
      merged = { ...theme }
    }
    merged[role] = mergeStyles(theme[role], style)
  }
  // The one role a theme may leave out, so it is written by name.
  const surface = over.surface
  if (surface !== undefined) {
    if (merged === null) {
      merged = { ...theme }
    }
    const under = theme.surface
    merged.surface =
      surface === "auto" || under === undefined || under === "auto"
        ? surface
        : mergeStyles(under, surface)
  }
  return merged ?? theme
}

export {
  backgroundFrom,
  classicTheme,
  defaultTheme,
  instanceStyle,
  resting,
  surfaceFor,
  surfaceOf,
  mergeStyles,
  mergeThemes,
  type Theme,
}
