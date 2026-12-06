import type { Frame } from "../app/frame.ts"
import { text } from "../app/frame.ts"
import type { Rect } from "../cells/cells.ts"
import type { StyleInput } from "../cells/style.ts"
import { type Key, matchesShortcut } from "../terminal/keys.ts"
import { truncate } from "../text/text.ts"

/**
 * One action and the keys that run it. A binding without a scope applies everywhere; one with
 * a scope applies only while that scope is active.
 * @experimental
 */
interface KeyBinding {
  /** One shortcut like `"ctrl+k"`, or several for the same action. */
  keys: string | readonly string[]
  /** What the key does. `handle` returns it. */
  action: string
  /** What `help` and `drawHelp` show. A binding without one is left out of `help`. */
  description?: string
  /** Whether the binding applies now. False lets the key fall through to the next binding. */
  when?: () => boolean
  /** The scope it applies in, such as `"editor"` or a widget's id. Omitted for every scope. */
  scope?: string
}

/** @experimental */
interface KeymapOptions {
  /** The bindings, in declaration order. */
  bindings: readonly KeyBinding[]
  /** Scopes that start disabled. Their bindings are skipped until `setScopeEnabled` turns them on. */
  disabledScopes?: readonly string[]
}

/**
 * An active binding, as `help` reports it: its action, every key that runs it, and its
 * description.
 * @experimental
 */
interface KeyHelpEntry {
  action: string
  keys: readonly string[]
  description: string
  /** The binding's scope, when it has one. */
  scope?: string
}

/**
 * What a key does in the active scopes. Pass scopes innermost first: a binding in the first
 * scope wins over one in a later scope, and global bindings come after every scope.
 * @experimental
 */
interface Keymap {
  /** The action a key runs, or null. */
  handle: (key: Key, scope?: string | readonly string[]) => string | null
  /** The active bindings with descriptions, in declaration order. */
  help: (scope?: string | readonly string[]) => readonly KeyHelpEntry[]
  /** Turns a scope on or off. A disabled scope's bindings are skipped. */
  setScopeEnabled: (scope: string, enabled: boolean) => void
  /** Whether a scope is enabled. */
  isScopeEnabled: (scope: string) => boolean
}

/** @experimental */
interface DrawHelpOptions {
  /** What's drawn between two hints. `" · "` unless set. */
  separator?: string
  /** What the line is drawn in. `frame.theme.muted` unless set. */
  style?: StyleInput
  /** What's drawn when there are no entries. Nothing unless set. */
  empty?: string
}

function scopesOf(scope?: string | readonly string[]) {
  if (scope === undefined) {
    return []
  }
  return typeof scope === "string" ? [scope] : scope
}

function keysOf(binding: KeyBinding) {
  return typeof binding.keys === "string" ? [binding.keys] : binding.keys
}

/**
 * Collects key bindings into named actions. `handle` resolves a key against the active scopes:
 * the first scope with a matching binding wins, then global bindings, each in declaration order.
 * `help` lists the active bindings that have descriptions, and `drawHelp` draws them in one line.
 *
 * ```ts
 * const keymap = createKeymap([
 *   { keys: ["ctrl+k", "f1"], action: "palette", description: "commands" },
 *   { keys: "ctrl+s", action: "save", description: "save", scope: "editor" },
 * ])
 *
 * keymap.handle(key, editing ? "editor" : undefined) // "save", "palette" or null
 * ```
 * @experimental
 */
function createKeymap(input: readonly KeyBinding[] | KeymapOptions): Keymap {
  const options: KeymapOptions = Array.isArray(input)
    ? { bindings: input as readonly KeyBinding[] }
    : (input as KeymapOptions)
  const bindings = options.bindings
  const disabled = [...(options.disabledScopes ?? [])]

  function isScopeEnabled(scope: string) {
    return disabled.indexOf(scope) < 0
  }

  function applies(binding: KeyBinding, active: readonly string[]) {
    if (binding.scope !== undefined) {
      if (active.indexOf(binding.scope) < 0 || !isScopeEnabled(binding.scope)) {
        return false
      }
    }
    return binding.when ? binding.when() : true
  }

  function find(binding: KeyBinding, key: Key) {
    for (const shortcut of keysOf(binding)) {
      if (matchesShortcut(key, shortcut)) {
        return true
      }
    }
    return false
  }

  function handle(key: Key, scope?: string | readonly string[]) {
    const active = scopesOf(scope)
    for (const name of active) {
      if (!isScopeEnabled(name)) {
        continue
      }
      for (const binding of bindings) {
        if (binding.scope === name && find(binding, key) && applies(binding, active)) {
          return binding.action
        }
      }
    }
    for (const binding of bindings) {
      if (binding.scope === undefined && find(binding, key) && applies(binding, active)) {
        return binding.action
      }
    }
    return null
  }

  function help(scope?: string | readonly string[]) {
    const active = scopesOf(scope)
    const entries: KeyHelpEntry[] = []
    for (const binding of bindings) {
      if (!binding.description) {
        continue
      }
      if (!applies(binding, active)) {
        continue
      }
      const entry: KeyHelpEntry = {
        action: binding.action,
        keys: [...keysOf(binding)],
        description: binding.description,
      }
      if (binding.scope !== undefined) {
        entry.scope = binding.scope
      }
      entries.push(entry)
    }
    return entries
  }

  function setScopeEnabled(scope: string, enabled: boolean) {
    const at = disabled.indexOf(scope)
    if (!enabled && at < 0) {
      disabled.push(scope)
    } else if (enabled && at >= 0) {
      disabled.splice(at, 1)
    }
  }

  return { handle, help, setScopeEnabled, isScopeEnabled }
}

/**
 * Draws help entries on one line at `rect`, in the muted style, with an ellipsis when the line
 * is wider than the rect. A character wider than the room is never split. Returns the column
 * after the drawn text.
 * @experimental
 */
function drawHelp(
  frame: Frame,
  rect: Rect,
  entries: readonly KeyHelpEntry[],
  options: DrawHelpOptions = {},
) {
  if (rect.columns <= 0 || rect.rows <= 0) {
    return rect.x
  }
  let value = options.empty ?? ""
  if (entries.length > 0) {
    const separator = options.separator ?? " · "
    const hints: string[] = []
    for (const entry of entries) {
      hints.push(`${entry.keys.join(" / ")} ${entry.description}`)
    }
    value = hints.join(separator)
  }
  if (value === "") {
    return rect.x
  }
  return text(
    frame,
    rect.x,
    rect.y,
    truncate(value, rect.columns),
    options.style ?? frame.theme.muted,
    rect,
  )
}

export {
  createKeymap,
  drawHelp,
  type DrawHelpOptions,
  type KeyBinding,
  type KeyHelpEntry,
  type Keymap,
  type KeymapOptions,
}
