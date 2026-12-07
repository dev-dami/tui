import { RadioGroup, runApp, text } from "tui"

const sizes = [
  { value: "s", label: "Small" },
  { value: "m", label: "Medium" },
  { value: "l", label: "Large" },
]

runApp({
  mouse: true,
  view: (frame) => {
    RadioGroup.Root(frame, { id: "size", items: sizes, defaultValue: "m" }, (root) =>
      RadioGroup.Content(root, frame.rect, (content) => {
        // Side by side, ten cells each: a click on one chooses it.
        sizes.forEach((size, index) => {
          const rect = { x: index * 10, y: 0, columns: 10, rows: 1 }
          RadioGroup.Item(
            content,
            rect,
            (item) => text(item.frame, rect.x, 0, ` ${item.label} `, item.style, rect),
            size,
          )
        })
      }),
    )
  },
})
