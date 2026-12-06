import assert from "node:assert/strict"
import { Button, createTestApp, type Frame, RadioGroup, Select, Slider, split, Switch } from "tui"

const modes = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
]
const fruits = [
  { value: "apple", label: "Apple" },
  { value: "banana", label: "Banana" },
]
const settings = { mode: "", large: false, zoom: 2, fruit: "" }

function view(frame: Frame) {
  const [mode, large, zoom, fruit, save] = split(frame.rect, "rows", [2, 1, 1, 2, 1])
  RadioGroup.Root(
    frame,
    {
      id: "mode",
      label: "Mode",
      items: modes,
      onValueChange: (value) => {
        settings.mode = value
      },
    },
    (root) => RadioGroup.Content(root, mode),
  )
  Switch.Root(
    frame,
    {
      id: "large",
      label: "Large text",
      onCheckedChange: (on) => {
        settings.large = on
      },
    },
    (root) => Switch.Content(root, large),
  )
  Slider.Root(
    frame,
    {
      id: "zoom",
      label: "Zoom",
      defaultValue: 2,
      min: 1,
      max: 4,
      onValueChange: (value) => {
        settings.zoom = value
      },
    },
    (root) => Slider.Content(root, zoom),
  )
  Select.Root(
    frame,
    {
      id: "fruit",
      label: "Fruit",
      items: fruits,
      placeholder: "Pick one",
      onValueChange: (value) => {
        settings.fruit = value
      },
    },
    (root) => Select.Content(root, fruit),
  )
  Button.Root(
    frame,
    {
      id: "save",
      label: "Save",
      onPress: () => {
        console.log(settings)
      },
    },
    (root) => Button.Content(root, save),
  )
}

const app = createTestApp({ columns: 30, rows: 7, view })
app.press("down")
app.press("tab")
app.press("space")
app.press("tab")
app.press("right")
app.press("tab")
app.press("enter")
app.press("down")
app.press("enter")
app.press("tab")
app.press("enter")
assert.deepEqual(settings, { mode: "dark", large: true, zoom: 3, fruit: "banana" })
console.log(app.screen().join("\n"))
