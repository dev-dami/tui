import { type Frame, runApp, split, text, Tree } from "tui"

const files = [
  {
    value: "src",
    label: "src",
    children: [
      { value: "app", label: "app.ts" },
      { value: "tree", label: "tree.ts" },
    ],
  },
  { value: "readme", label: "README.md" },
]
let picked = ""

function view(frame: Frame) {
  const [body, footer] = split(frame.rect, "rows", [-1, 1])
  Tree.Root(
    frame,
    {
      id: "files",
      label: "Files",
      items: files,
      defaultExpanded: ["src"],
      onValueChange: (value) => {
        picked = value
      },
    },
    (root) => Tree.Content(root, body),
  )
  text(
    frame,
    0,
    footer.y,
    picked ? `Opened ${picked}` : "Right expands, Left collapses, Enter selects",
    frame.theme.muted,
  )
}

runApp({ view })
