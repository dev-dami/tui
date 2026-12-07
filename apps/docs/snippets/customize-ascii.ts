import { asciiGlyphs, runApp, Switch } from "tui"

runApp({
  glyphs: process.env.TERM === "linux" ? asciiGlyphs : {},
  view: (frame) => {
    Switch.Root(frame, { id: "wrap", label: "Wrap lines" }, (root) =>
      Switch.Content(root, frame.rect),
    )
  },
})
