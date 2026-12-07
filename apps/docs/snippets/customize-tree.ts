import { runApp, Tree } from "tui"

const files = [
  { value: "src", label: "src", children: [{ value: "app", label: "app.ts" }] },
  { value: "docs", label: "docs", children: [{ value: "guide", label: "guide.md" }] },
]

runApp({
  view: (frame) => {
    Tree.Root(
      frame,
      {
        id: "files",
        items: files,
        defaultExpanded: ["src"],
        glyphs: { expanded: "−", collapsed: "+" },
        spacing: { indent: 3 },
      },
      (root) => Tree.Content(root, frame.rect),
    )
  },
})
