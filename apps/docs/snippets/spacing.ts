import { Listbox, runApp, split, Tree } from "tui"

const files = [
  { value: "src", label: "src", children: [{ value: "app", label: "app.ts" }] },
  { value: "docs", label: "docs" },
]

runApp({
  spacing: { padding: 2 },
  view: (frame) => {
    const [left, right] = split(frame.rect, "columns", [24, -1])
    Listbox.Root(frame, { id: "list", items: files }, (root) => Listbox.Content(root, left))
    Tree.Root(
      frame,
      { id: "tree", items: files, defaultExpanded: ["src"], spacing: { indent: 4, gap: 2 } },
      (root) => Tree.Content(root, right),
    )
  },
})
