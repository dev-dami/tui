import { createTestApp, ScrollArea, type Frame } from "tui"

const messages = Array.from({ length: 100 }, (_, index) => `Message ${index}`)

const app = createTestApp({
  columns: 40,
  rows: 6,
  mouse: true,
  // Three rows a wheel report, unless a view sets its own count.
  wheelRows: 3,
  view: (frame: Frame) => {
    ScrollArea.Root(frame, { id: "chat", lines: messages, wheelRows: 5 }, (root) =>
      ScrollArea.Viewport(root, frame.rect),
    )
  },
})

app.wheel(1, 1, "down")
console.log(app.screen().join("\n"))
