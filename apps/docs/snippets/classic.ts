import { classic, Listbox, runApp } from "tui"

const files = [
  { value: "src", label: "src" },
  { value: "docs", label: "docs" },
]

runApp({
  ...classic,
  view: (frame) => {
    Listbox.Root(frame, { id: "files", items: files }, (root) => Listbox.Content(root, frame.rect))
  },
})
