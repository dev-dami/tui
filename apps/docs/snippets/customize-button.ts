import { Button, runApp } from "tui"

runApp({
  view: (frame) => {
    Button.Root(
      frame,
      {
        id: "save",
        label: "Save",
        glyphs: { buttonStart: "", buttonEnd: "" },
        spacing: { padding: 2 },
        theme: { primary: { fg: 0, bg: 4 }, highlight: { fg: 0, bg: 6, bold: true } },
      },
      (root) => Button.Content(root, { x: 1, y: 1, columns: 8, rows: 1 }),
    )
  },
})
