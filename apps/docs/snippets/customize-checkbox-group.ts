import { CheckboxGroup, runApp } from "tui"

const toppings = [
  { value: "basil", label: "Basil" },
  { value: "olives", label: "Olives" },
]

runApp({
  view: (frame) => {
    CheckboxGroup.Root(
      frame,
      {
        id: "toppings",
        items: toppings,
        glyphs: { checked: "✓", unchecked: "·" },
        spacing: { gap: 2 },
        theme: { primary: { fg: 2 } },
      },
      (root) => CheckboxGroup.Content(root, frame.rect),
    )
  },
})
