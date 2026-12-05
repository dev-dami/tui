import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { test } from "node:test"
import { runApp, text, type TerminalInput, type TerminalOutput } from "../src/index.ts"

const moduleUrl = JSON.stringify(new URL("../src/index.ts", import.meta.url).href)

function streams() {
  const output: TerminalOutput = {
    isTTY: false,
    columns: 30,
    rows: 4,
    write() {
      return true
    },
  }
  const input: TerminalInput = {
    isTTY: false,
    on() {
      return input
    },
    resume() {
      return input
    },
    pause() {
      return input
    },
  }
  return { input, output }
}

// Runs an app in its own process, whose input sends Ctrl+C once it's drawn.
function interrupt(body: string) {
  const code = `
    import { runApp, text } from ${moduleUrl}
    let send = () => {}
    const input = {
      isTTY: false,
      on(event, listener) {
        send = () => listener(new Uint8Array([3]))
        return input
      },
      resume() {
        return input
      },
      pause() {
        return input
      },
    }
    const output = { isTTY: false, columns: 30, rows: 4, write: () => true }
    ${body}
  `
  return spawnSync(process.execPath, ["--input-type=module", "--eval", code], {
    encoding: "utf8",
    timeout: 15000,
  })
}

test("wait settles with 0 when the app stops, asked before or after", async () => {
  const before = runApp({ ...streams(), view: (frame) => text(frame, 0, 0, "x") })
  const waited = before.wait()
  before.stop()
  assert.equal(await waited, 0)

  const after = runApp({ ...streams(), view: (frame) => text(frame, 0, 0, "x") })
  after.stop()
  assert.equal(await after.wait(), 0)
})

test("once an app is waited on, a Ctrl+C nothing takes stops it and settles with 130", () => {
  const result = interrupt(`
    const app = runApp({ input, output, view: (frame) => text(frame, 0, 0, "x") })
    const ended = app.wait()
    setTimeout(send, 10)
    const code = await ended
    console.log("RESULT " + code)
  `)
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /RESULT 130/)
})

test("an app nobody waits on still exits with 130 on a Ctrl+C nothing takes", () => {
  const result = interrupt(`
    runApp({ input, output, view: (frame) => text(frame, 0, 0, "x") })
    setTimeout(send, 10)
    setTimeout(() => console.log("STILL RUNNING"), 2000)
  `)
  assert.equal(result.status, 130, result.stderr)
  assert.doesNotMatch(result.stdout, /STILL RUNNING/)
})

test("a Ctrl+C the app takes doesn't end it", () => {
  const result = interrupt(`
    const app = runApp({ input, output, view: (frame) => text(frame, 0, 0, "x"), keys: () => true })
    let settled = false
    app.wait().then(() => {
      settled = true
    })
    setTimeout(send, 10)
    setTimeout(() => {
      console.log("SETTLED " + settled)
      app.stop()
    }, 100)
  `)
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /SETTLED false/)
})
