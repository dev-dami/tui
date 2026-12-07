import { center, Dialog, runApp, text } from "tui"

runApp({
  view: (frame) => {
    Dialog.Root(
      frame,
      {
        id: "confirm",
        defaultOpen: true,
        title: "Delete 3 files?",
        glyphs: { border: "double" },
        theme: { border: { fg: 1 }, heading: { fg: 1, bold: true } },
      },
      (root) =>
        Dialog.Content(root, center(frame.rect, 36, 5), (content) => {
          text(content.frame, content.rect.x + 1, content.rect.y + 1, "This can't be undone.")
        }),
    )
  },
})
