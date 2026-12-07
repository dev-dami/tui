import { runApp, Table } from "tui"

const columns = [{ label: "Name" }, { label: "Size", width: 8, align: "right" as const }]

const rows = [
  { value: "app", cells: ["app.ts", "12 kB"] },
  { value: "theme", cells: ["theme.ts", "3 kB"] },
]

runApp({
  view: (frame) => {
    Table.Root(
      frame,
      {
        id: "files",
        columns,
        rows,
        spacing: { columnGap: 3 },
        theme: { heading: { fg: 4, bold: true }, highlight: { bg: 8 } },
      },
      (root) => Table.Content(root, frame.rect),
    )
  },
})
