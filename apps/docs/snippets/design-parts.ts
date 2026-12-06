import { drawMeter, drawSparkline, type Frame, runApp, split, Table } from "tui"

const history = [3, 5, 4, 8, 6, 9, 7]
const rows = [
  { value: "build", cells: ["build", "ready", "1.2 s"] },
  { value: "test", cells: ["test", "passed", "8.4 s"] },
]

function view(frame: Frame) {
  const [top, bottom] = split(frame.rect, "rows", [-1, 3])
  const [meter, trend] = split(top, "rows", [1, 1])
  drawMeter(frame, meter, 0.72, { style: frame.theme.success })
  drawSparkline(frame, trend, history, { min: 0, max: 10 })
  Table.Root(
    frame,
    {
      id: "runs",
      label: "Runs",
      columns: [{ label: "Step" }, { label: "Result" }, { label: "Time", align: "right" }],
      rows,
    },
    (root) => Table.Content(root, bottom),
  )
}

runApp({ view })
