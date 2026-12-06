import assert from "node:assert/strict"
import { existsSync, mkdirSync, rmSync } from "node:fs"
import { createConnection } from "node:net"
import { test } from "node:test"
import { agentSocketPath, ask, listenForAgents } from "../src/agent/serve.ts"

// The longest path a Unix socket takes, without the trailing NUL: 104 bytes on macOS, 108 on
// Linux. The socket has to fit under the smaller one on every platform.
const LIMIT = process.platform === "darwin" ? 104 : 108

// A name like one built from a UUID, long enough to overflow the path on macOS.
const LONG_NAME = `workspace-files-${"a".repeat(17)}-3f2a9c1e-7b4d-4e2a-9c3f-5d6e7f8a9b0c`

const SKIP = process.platform === "win32" ? "no Unix socket paths on Windows" : false

function soon(check: () => boolean, attempts = 200) {
  return new Promise<boolean>((resolve) => {
    let left = attempts
    function poll() {
      if (check()) {
        resolve(true)
      } else if (left <= 0) {
        resolve(false)
      } else {
        left--
        setTimeout(poll, 10)
      }
    }
    poll()
  })
}

async function listening(path: string) {
  if (!(await soon(() => existsSync(path)))) {
    throw new Error(`no socket at ${path}`)
  }
}

function request(path: string, body: string) {
  return new Promise<string>((resolve, reject) => {
    const socket = createConnection(path)
    let answer = ""
    socket.on("data", (chunk: Uint8Array) => {
      answer += new TextDecoder().decode(chunk)
      if (answer.includes("\n")) {
        socket.end()
        resolve(answer.trim())
      }
    })
    socket.on("error", reject)
    socket.write(`${body}\n`)
  })
}

test(
  "a long agent name keeps its socket under the path limit and its client finds it",
  { skip: SKIP },
  async () => {
    assert.ok(LONG_NAME.length > 40, "the name is long enough to overflow the path")
    const path = agentSocketPath(LONG_NAME)
    assert.ok(path.length < LIMIT, `${path} is ${path.length} bytes`)
    assert.ok(path.includes("-"), "a long name gets a short hashed directory")

    const stop = listenForAgents(LONG_NAME, () => JSON.stringify({ ok: true }))
    try {
      await listening(path)
      assert.equal(
        await request(path, JSON.stringify({ tool: "snapshot", input: { steps: [] } })),
        '{"ok":true}',
      )
      assert.equal(
        await ask(LONG_NAME, JSON.stringify({ tool: "snapshot", input: { steps: [] } })),
        '{"ok":true}',
        "the client's lookup reaches the same directory",
      )
    } finally {
      stop()
    }
    assert.equal(existsSync(path), false, "stopping removes the socket")
  },
)

test("a name that fits keeps its own directory", { skip: SKIP }, () => {
  const path = agentSocketPath("files")
  assert.match(path, /[\\/]files[\\/]/)
})

test(
  "a socket that can't be made is reported instead of crashing the app",
  { skip: SKIP },
  async () => {
    // A directory where the socket file goes makes listen fail with EADDRINUSE.
    const name = `blocked-${process.pid}-${Date.now()}`
    const path = agentSocketPath(name)
    mkdirSync(path, { recursive: true })
    const errors: unknown[] = []
    const stop = listenForAgents(
      name,
      () => "",
      (error) => errors.push(error),
    )
    try {
      assert.ok(await soon(() => errors.length > 0, 100), "the error reached the reporter")
      assert.match(
        String(errors[0] instanceof Error ? errors[0].message : errors[0]),
        /EADDRINUSE|EACCES|EEXIST|EISDIR/,
      )
    } finally {
      stop()
      rmSync(path, { recursive: true, force: true })
    }
  },
)
