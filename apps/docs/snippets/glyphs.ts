import { asciiGlyphs, CheckboxGroup, runApp, split } from "tui"

const toppings = [
  { value: "basil", label: "Basil" },
  { value: "olives", label: "Olives" },
]

runApp({
  glyphs: process.env.TERM === "linux" ? asciiGlyphs : { checked: "✓", unchecked: "·" },
  view: (frame) => {
    const [left, right] = split(frame.rect, "columns", [20, -1])
    CheckboxGroup.Root(frame, { id: "app", items: toppings, defaultValue: ["basil"] }, (root) =>
      CheckboxGroup.Content(root, left),
    )
    CheckboxGroup.Root(
      frame,
      {
        id: "own",
        items: toppings,
        defaultValue: ["basil"],
        glyphs: { checked: "[x]", unchecked: "[ ]" },
      },
      (root) => CheckboxGroup.Content(root, right),
    )
  },
})
