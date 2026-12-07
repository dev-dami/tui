import { runApp, ScrollArea } from "tui"

const lines = Array.from({ length: 200 }, (_, index) => `line ${index + 1}`)

runApp({
  view: (frame) => {
    ScrollArea.Root(
      frame,
      {
        id: "log",
        lines,
        glyphs: { scrollThumb: "█", scrollTrack: "░" },
        theme: { muted: { fg: 8 } },
      },
      (root) => ScrollArea.Viewport(root, frame.rect),
    )
  },
})
