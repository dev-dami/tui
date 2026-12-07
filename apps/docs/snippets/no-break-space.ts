import assert from "node:assert/strict"
import { createMarkdown, createStyles, createTestApp, type Frame, Textarea, wrap } from "tui"

const styles = createStyles()
const markdown = createMarkdown(styles)
const rows = markdown.lines("Image 1", 8)
assert.equal(rows.length, 1)
assert.equal(rows[0]?.map((span) => span.text).join(""), "Image 1")

assert.deepEqual(wrap("Image 1", 8), ["Image 1"])

const app = createTestApp({
  columns: 8,
  rows: 1,
  view: (frame: Frame) =>
    Textarea.Root(frame, { defaultValue: "Image 1" }, (root) => Textarea.Field(root, frame.rect)),
})
assert.equal(app.screen()[0], "Image 1")
console.log(app.screen().join("\n"))
