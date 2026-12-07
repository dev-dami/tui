import { text } from "../app/frame.ts"
import { instanceStyle, mergeStyles } from "../app/theme.ts"
import type { StyleInput } from "../cells/style.ts"
import {
  type ChangeDetails,
  controllable,
  definePrimitive,
  type PrimitiveContext,
  type RootProps,
} from "../primitive/primitive.ts"
import type { Key } from "../terminal/keys.ts"
import { widthOf } from "../text/text.ts"
import { skippable } from "./control.ts"

const NONE: StyleInput = {}
const FILLED = "━"
const EMPTY = "─"
const KNOB = "●"

/** @experimental */
interface SliderProps extends RootProps {
  /** The value, controlled. */
  value?: number
  defaultValue?: number
  /** Reasons: `list-navigation`, `item-press` or `imperative`. */
  onValueChange?: (value: number, details: ChangeDetails) => void
  /** The low end. 0 unless set. */
  min?: number
  /** The high end. 100 unless set. */
  max?: number
  /** How far a key moves it. 1 unless set. */
  step?: number
  /** Whether it takes keys and clicks. A disabled slider draws muted and Tab skips it. */
  disabled?: boolean
}

interface SliderTrack {
  label: string
  valueText: string
  start: number
  width: number
}

/** The range a slider moves in: `min`, `max` and a positive `step`. */
function bounds(props: SliderProps) {
  const min = Number.isFinite(props.min) ? (props.min as number) : 0
  const high = Number.isFinite(props.max) ? (props.max as number) : 100
  const max = high > min ? high : min + 1
  const step = typeof props.step === "number" && props.step > 0 ? props.step : 1
  return { min, max, step }
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

/** `value` moved to the nearest step in the range. The ends stay reachable at any step. */
function snap(value: number, min: number, max: number, step: number) {
  if (value <= min) {
    return min
  }
  if (value >= max) {
    return max
  }
  const rounded = Math.round((value - min) / step) * step + min
  return clamp(Math.round(rounded * 1e6) / 1e6, min, max)
}

function createSlider() {
  return definePrimitive({
    name: "slider",
    state: (context: PrimitiveContext<SliderProps>) => ({
      value: controllable(
        context,
        "value",
        (props) => props.value,
        context.props().defaultValue ?? bounds(context.props()).min,
        (props, value, details) => props.onValueChange?.(value, details),
      ),
    }),
    api: (context, state) => {
      function setValue(value: number, reason: string, key: Key | null) {
        if (context.props().disabled === true || !Number.isFinite(value)) {
          return false
        }
        const { min, max, step } = bounds(context.props())
        return state.value.set(snap(value, min, max, step), reason, key)
      }
      function navigate(key: Key) {
        if (context.props().disabled === true || key.ctrl || key.alt) {
          return false
        }
        const { min, max, step } = bounds(context.props())
        const current = clamp(state.value.get(), min, max)
        const page = step * 10
        let next = current
        if (key.name === "left" || key.name === "down") {
          next = current - step
        } else if (key.name === "right" || key.name === "up") {
          next = current + step
        } else if (key.name === "home") {
          next = min
        } else if (key.name === "end") {
          next = max
        } else if (key.name === "pageup") {
          next = current - page
        } else if (key.name === "pagedown") {
          next = current + page
        } else {
          return false
        }
        const value = snap(next, min, max, step)
        if (value !== current) {
          setValue(value, "list-navigation", key)
        }
        return true
      }
      return {
        /** The value now. */
        value: () => state.value.get(),
        /** Sets the value, moved to the nearest step and kept in the range. */
        setValue: (value: number, key: Key | null = null) =>
          setValue(value, key ? "item-press" : "imperative", key),
        /** Moves by `amount` steps. */
        stepBy: (amount: number) =>
          setValue(state.value.get() + amount * bounds(context.props()).step, "imperative", null),
        /** What a key does to the slider, as `Content` does with it. True when it did something. */
        navigate,
      }
    },
    agent: (root) => ({
      state: {
        value: root.state.value.get(),
        min: bounds(root.props).min,
        max: bounds(root.props).max,
        disabled: root.props.disabled === true,
      },
      items: [],
      actions: {
        setValue: (args) => {
          const value = Number(args[0] ?? "")
          if (!Number.isFinite(value)) {
            return `not a number "${args[0] ?? ""}"`
          }
          if (root.props.disabled === true) {
            return "it is disabled"
          }
          root.api.setValue(value)
          return ""
        },
        stepBy: (args) => {
          const amount = Number(args[0] ?? "1")
          if (!Number.isFinite(amount)) {
            return `not a number "${args[0] ?? ""}"`
          }
          if (root.props.disabled === true) {
            return "it is disabled"
          }
          root.api.stepBy(amount)
          return ""
        },
      },
    }),
    slots: (slot, Root) => {
      const live = slot("content", {
        focusable: true,
        keys: (key, part) => part.api.navigate(key),
        mouse: (key, part) => {
          const mouse = key.mouse
          const drags = mouse?.action === "press" || mouse?.action === "drag"
          if (!drags || mouse.button !== "left") {
            return false
          }
          const value = valueAt(part, mouse.x)
          if (value === null) {
            return false
          }
          part.api.setValue(value, key)
          return true
        },
        draw: (part) => drawSlider(part),
      })
      const off = slot("content", { draw: (part) => drawSlider(part) })
      type SliderPart = Parameters<typeof live>[0]
      /** Where the label, the track and the value sit in a slider's rect. */
      function layout(part: SliderPart): SliderTrack {
        const label = part.props.label ? `${part.props.label} ` : ""
        const valueText = ` ${String(part.state.value.get())}`
        const columns = Math.max(0, part.rect.columns)
        const labelWidth = Math.min(widthOf(label), columns)
        const valueWidth = Math.min(widthOf(valueText), Math.max(0, columns - labelWidth))
        const end = part.rect.x + columns - valueWidth
        return {
          label,
          valueText,
          start: part.rect.x + labelWidth,
          width: Math.max(0, end - part.rect.x - labelWidth),
        }
      }
      function drawSlider(part: SliderPart) {
        const theme = part.theme
        const styleOf = (role: StyleInput) =>
          part.props.style ? instanceStyle(role, part.props.style) : role
        const disabled = part.props.disabled === true
        const { min, max } = bounds(part.props)
        const value = clamp(part.state.value.get(), min, max)
        const { label, valueText, start, width } = layout(part)
        const { x, y } = part.rect
        text(part.frame, x, y, label, styleOf(theme.muted), part.rect)
        if (width > 0) {
          const fraction = max > min ? (value - min) / (max - min) : 0
          const knob = Math.min(width - 1, Math.max(0, Math.round(fraction * (width - 1))))
          const filledStyle = styleOf(disabled ? theme.muted : theme.primary)
          const knobStyle = styleOf(
            disabled
              ? theme.muted
              : part.focused
                ? mergeStyles(theme.primary, theme.highlight)
                : theme.primary,
          )
          let at = start
          if (knob > 0) {
            at = text(part.frame, at, y, FILLED.repeat(knob), filledStyle, part.rect)
          }
          at = text(part.frame, at, y, KNOB, knobStyle, part.rect)
          text(
            part.frame,
            at,
            y,
            EMPTY.repeat(Math.max(0, width - knob - 1)),
            styleOf(theme.muted),
            part.rect,
          )
        }
        const valueStyle = styleOf(
          disabled ? theme.muted : part.focused ? mergeStyles(NONE, theme.highlight) : NONE,
        )
        text(
          part.frame,
          x + part.rect.columns - widthOf(valueText),
          y,
          valueText,
          valueStyle,
          part.rect,
        )
      }
      /** The value a click at `column` sets, or null when it isn't on the track. */
      function valueAt(part: SliderPart, column: number) {
        const { start, width } = layout(part)
        if (column < start || column >= start + width || width <= 0) {
          return null
        }
        const { min, max, step } = bounds(part.props)
        const fraction = width === 1 ? 0 : clamp((column - start) / (width - 1), 0, 1)
        return snap(min + fraction * (max - min), min, max, step)
      }
      return { Root, Content: skippable(live, off) }
    },
  })
}

type SliderComponent = ReturnType<typeof createSlider>

let sliderInstance: SliderComponent | undefined

function sliderComponent(): SliderComponent {
  return (sliderInstance ??= createSlider())
}

/**
 * A number in a range. Left and Down lower it, Right and Up raise it, Home and End go to
 * either end, and the page keys move by ten steps. A click on the track sets it.
 * @experimental
 */
const Slider: SliderComponent = {
  Root(...args: Parameters<SliderComponent["Root"]>) {
    return sliderComponent().Root(...args)
  },
  Content(...args: Parameters<SliderComponent["Content"]>) {
    return sliderComponent().Content(...args)
  },
}

export { Slider, type SliderProps }
