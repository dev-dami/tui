import { runApp, Slider, text } from "tui"

runApp({
  mouse: true,
  view: (frame) => {
    Slider.Root(frame, { id: "volume", defaultValue: 40, glyphs: { sliderKnob: "◆" } }, (root) =>
      Slider.Content(root, { x: 0, y: 0, columns: 30, rows: 2 }, (content) => {
        // The value above the track: the track keeps its clicks and drags.
        text(content.frame, 0, 0, `Volume ${content.api.value()}%`, content.theme.muted)
        Slider.Track(content, { x: 0, y: 1, columns: 30, rows: 1 })
      }),
    )
  },
})
