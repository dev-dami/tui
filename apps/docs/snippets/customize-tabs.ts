import { runApp, Tabs, text } from "tui"

const pages = [
  { value: "files", label: "Files" },
  { value: "search", label: "Search" },
]

runApp({
  mouse: true,
  view: (frame) => {
    Tabs.Root(frame, { id: "pages", items: pages }, (root) =>
      Tabs.List(root, { x: 0, y: 0, columns: 12, rows: pages.length }, (list) => {
        // A column of tabs down the side, with a bar beside the open one.
        pages.forEach((page, index) => {
          const rect = { x: 0, y: index, columns: 12, rows: 1 }
          Tabs.Item(
            list,
            rect,
            (item) => {
              const bar = item.api.value() === item.value ? "▌" : " "
              text(item.frame, 0, index, `${bar} ${item.label}`, item.style, rect)
            },
            page,
          )
        })
      }),
    )
  },
})
