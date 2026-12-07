import { runApp, Switch } from "tui"

runApp({
  view: (frame) => {
    Switch.Root(
      frame,
      {
        id: "wrap",
        label: "Wrap lines",
        glyphs: { switchOn: "━━●", switchOff: "●──" },
        theme: { selected: { fg: 2 } },
      },
      (root) => Switch.Content(root, frame.rect),
    )
  },
})
