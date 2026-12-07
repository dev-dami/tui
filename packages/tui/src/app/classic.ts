import { classicGlyphs } from "./glyphs.ts"
import { defaultSpacing } from "./spacing.ts"
import { classicTheme } from "./theme.ts"

/**
 * The look components had before this one, to spread into an app's options:
 * `runApp({ ...classic, view })`. Its parts are `classicTheme` and `classicGlyphs`.
 * @experimental
 */
const classic = { theme: classicTheme, glyphs: classicGlyphs, spacing: defaultSpacing }

export { classic }
