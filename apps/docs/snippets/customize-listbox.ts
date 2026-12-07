import { Listbox, runApp, text } from "tui"

const people = [
  { value: "ada", label: "Ada", role: "Compilers" },
  { value: "lin", label: "Lin", role: "Design" },
]

runApp({
  mouse: true,
  view: (frame) => {
    Listbox.Root(frame, { id: "people", items: people, theme: { highlight: { bg: 8 } } }, (root) =>
      Listbox.Content(root, frame.rect, (content) => {
        people.forEach((person, index) => {
          // Two rows for each item: the item keeps its click and its style.
          const rect = { x: 0, y: index * 2, columns: content.rect.columns, rows: 2 }
          Listbox.Item(
            content,
            rect,
            (item) => {
              text(item.frame, 1, rect.y, item.label, item.style, rect)
              text(item.frame, 1, rect.y + 1, person.role, item.theme.muted, rect)
            },
            person,
          )
        })
      }),
    )
  },
})
