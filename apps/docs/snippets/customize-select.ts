import { runApp, Select } from "tui"

const regions = [
  { value: "iad", label: "Washington" },
  { value: "fra", label: "Frankfurt" },
]

runApp({
  view: (frame) => {
    Select.Root(
      frame,
      {
        id: "region",
        label: "Region",
        items: regions,
        placeholder: "Pick one",
        glyphs: { selectOpen: "↑", selectClosed: "↓", selected: "✓" },
        theme: { muted: { fg: 8 } },
      },
      (root) => Select.Content(root, frame.rect),
    )
  },
})
