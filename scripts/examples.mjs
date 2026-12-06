// Runs the examples in examples/ through scriptc, either the static-coverage
// check, a native build, or a strict native build. Examples are discovered from
// the directory, work is sharded across CI jobs by name, and each shard runs its
// examples with bounded concurrency. On a pull request, --changed-base limits
// the run to the examples the pull request changed plus a small smoke set; a
// change to the library, the shared example code or the build tooling builds
// everything. The strict mode always builds every example and the package's
// three entry points, and asks scriptc to fail on every strict finding.
//
//   node scripts/examples.mjs build [options]
//   node scripts/examples.mjs coverage [options]
//   node scripts/examples.mjs strict [options]
//
// Options:
//   --concurrency N     examples to run at once (default: from the CPU count)
//   --shard I/N         run shard I of N (default: 1/1)
//   --changed-base REF  select examples changed since REF (default: all)
//   --list              print the selected examples and exit

import { spawn, spawnSync } from "node:child_process"
import { createHash } from "node:crypto"
import { mkdirSync, readdirSync } from "node:fs"
import { availableParallelism } from "node:os"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")

// Always checked, so a pull request that touches one example still builds
// something that covers the app loop, keys, the table and the dashboard.
const SMOKE = ["hello", "keys", "table", "dashboard"]

// A change here can affect any example, so every example runs.
const FULL_PATHS = [
  "packages/",
  "examples/shared/",
  "scripts/",
  ".github/",
  "package.json",
  "pnpm-lock.yaml",
  "pnpm-workspace.yaml",
  "tsconfig.json",
  "tsconfig.build.json",
  ".node-version",
  ".oxlintrc.json",
  ".oxfmtrc.json",
]

// The package's entry points, built alongside the examples in strict mode.
const ENTRY_POINTS = [
  { name: "entry-index", file: "packages/tui/scriptc/index.ts" },
  { name: "entry-agent", file: "packages/tui/scriptc/agent/index.ts" },
  { name: "entry-prompt", file: "packages/tui/scriptc/prompt/prompt.ts" },
]

function usage(message) {
  if (message) {
    console.error(`examples: ${message}`)
  }
  console.error(
    "usage: node scripts/examples.mjs <build|coverage|strict> [--concurrency N] [--shard I/N] [--changed-base REF] [--list]",
  )
  process.exit(message ? 2 : 0)
}

function positive(value, flag) {
  if (!value || !/^\d+$/.test(value) || Number(value) < 1) {
    usage(`${flag} takes a positive integer`)
  }
  return Number(value)
}

function parse(argv) {
  const options = {
    mode: "build",
    concurrency: null,
    shard: 1,
    shards: 1,
    changedBase: "",
    list: false,
  }
  let modeSet = false
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === "--") {
      continue
    } else if (arg === "--help" || arg === "-h") {
      usage()
    } else if (arg === "--list") {
      options.list = true
    } else if (arg === "build" || arg === "coverage" || arg === "strict") {
      if (modeSet) {
        usage("give one mode")
      }
      options.mode = arg
      modeSet = true
    } else if (arg === "--concurrency") {
      options.concurrency = positive(argv[++i], "--concurrency")
    } else if (arg.startsWith("--concurrency=")) {
      options.concurrency = positive(arg.slice(14), "--concurrency")
    } else if (arg === "--shard") {
      const value = argv[++i] ?? ""
      const match = /^(\d+)\/(\d+)$/.exec(value)
      if (!match) {
        usage("--shard takes I/N, e.g. 1/3")
      }
      options.shard = Number(match[1])
      options.shards = Number(match[2])
      if (options.shard < 1 || options.shards < 1 || options.shard > options.shards) {
        usage("--shard is outside its range")
      }
    } else if (arg === "--changed-base") {
      options.changedBase = argv[++i] ?? ""
    } else if (arg.startsWith("--changed-base=")) {
      options.changedBase = arg.slice(15)
    } else {
      usage(`unknown argument ${arg}`)
    }
  }
  return options
}

function examples() {
  const entries = readdirSync(join(ROOT, "examples"), { withFileTypes: true })
  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith(".ts"))
    .map((entry) => entry.name.slice(0, -3))
    .toSorted()
}

function changedFiles(base) {
  const diff = spawnSync("git", ["diff", "--name-only", `${base}...HEAD`], {
    cwd: ROOT,
    encoding: "utf8",
  })
  if (diff.status === 0) {
    return diff.stdout.split("\n").filter(Boolean)
  }
  const twoDot = spawnSync("git", ["diff", "--name-only", base, "HEAD"], {
    cwd: ROOT,
    encoding: "utf8",
  })
  if (twoDot.status === 0) {
    return twoDot.stdout.split("\n").filter(Boolean)
  }
  // A shallow clone cannot compare against the base; run everything.
  return null
}

function select(names, base) {
  if (!base) {
    return names
  }
  const changed = changedFiles(base)
  if (changed === null) {
    console.log(`examples: cannot diff against ${base}, running every example`)
    return names
  }
  if (changed.some((file) => FULL_PATHS.some((path) => file === path || file.startsWith(path)))) {
    return names
  }
  const picked = new Set(SMOKE)
  for (const file of changed) {
    const match = /^examples\/([^/]+)\.ts$/.exec(file)
    if (match) {
      picked.add(match[1])
    }
  }
  return names.filter((name) => picked.has(name))
}

function selectPrograms(programs, names) {
  const picked = new Set(names)
  return programs.filter((target) => picked.has(target.name))
}

function hashOf(name) {
  return createHash("sha256").update(name).digest().readUInt32BE(0)
}

// The programs a mode runs: one per example, plus the package's entry points
// in strict mode.
function targets(mode) {
  const programs = examples().map((name) => ({
    name,
    file: join("examples", `${name}.ts`),
    out: join("build", name),
  }))
  if (mode !== "strict") {
    return programs
  }
  return [
    ...programs,
    ...ENTRY_POINTS.map((entry) => ({
      name: entry.name,
      file: entry.file,
      out: join("build", entry.name),
    })),
  ]
}

// Deal the programs out in a name-hash order so every shard gets about the same
// number of them, and the same programs land together from one run to the next.
function shardTargets(programs, index, shards) {
  return programs
    .toSorted((a, b) => hashOf(a.name) - hashOf(b.name) || a.name.localeCompare(b.name))
    .filter((_, position) => position % shards === index - 1)
    .toSorted((a, b) => a.name.localeCompare(b.name))
}

function defaultConcurrency(mode) {
  const cores = availableParallelism()
  // Coverage runs on one core. A native build uses about one and a half cores
  // (the frontend and the LLVM codegen), so run fewer builds than cores.
  return mode === "coverage" ? Math.max(1, cores) : Math.max(1, Math.ceil(cores / 1.5))
}

function commandFor(mode, target) {
  const bin = join(
    ROOT,
    "node_modules",
    ".bin",
    process.platform === "win32" ? "scriptc.cmd" : "scriptc",
  )
  const args =
    mode === "coverage"
      ? ["coverage", target.file, "--fail-on", "dynamic"]
      : ["build", target.file, "-o", target.out, ...(mode === "strict" ? ["--strict"] : [])]
  return { bin, args }
}

function seconds(ms) {
  return `${(ms / 1000).toFixed(1)}s`
}

function runExample(mode, target) {
  const { bin, args } = commandFor(mode, target)
  const started = Date.now()
  return new Promise((done) => {
    const child = spawn(bin, args, { cwd: ROOT, shell: process.platform === "win32" })
    let output = ""
    child.stdout.on("data", (data) => {
      output += data
    })
    child.stderr.on("data", (data) => {
      output += data
    })
    child.on("error", (error) => {
      done({
        name: target.name,
        args,
        ok: false,
        ms: Date.now() - started,
        output: `${output}${error.message}\n`,
      })
    })
    child.on("close", (code, signal) => {
      done({ name: target.name, args, ok: code === 0, ms: Date.now() - started, output, signal })
    })
  })
}

async function runPool(programs, concurrency, mode) {
  const results = []
  let next = 0
  async function worker() {
    const target = programs[next++]
    if (target === undefined) {
      return
    }
    const result = await runExample(mode, target)
    results.push(result)
    console.log(`${result.ok ? "ok  " : "FAIL"} ${target.name} (${seconds(result.ms)})`)
    return worker()
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, programs.length) }, worker))
  return results
}

async function main() {
  const options = parse(process.argv.slice(2))
  const all = targets(options.mode)
  if (all.length === 0) {
    console.error("examples: no examples found in examples/")
    process.exitCode = 1
    return
  }

  // Strict mode always covers every program, so a changed-base selection does
  // not apply to it.
  const selected =
    options.mode === "strict" ? all : selectPrograms(all, select(examples(), options.changedBase))
  const programs = shardTargets(selected, options.shard, options.shards)
  const concurrency = options.concurrency ?? defaultConcurrency(options.mode)

  if (options.list) {
    for (const target of programs) {
      console.log(target.name)
    }
    return
  }

  const total = programs.length
  if (total === 0) {
    console.log(`No programs in shard ${options.shard}/${options.shards} for this run.`)
    return
  }

  const unit = options.mode === "strict" ? "program" : "example"
  mkdirSync(join(ROOT, "build"), { recursive: true })
  console.log(
    `${options.mode === "coverage" ? "Checking coverage of" : "Building"} ${total} ${unit}${total === 1 ? "" : "s"} ` +
      `(shard ${options.shard}/${options.shards}, ${concurrency} at a time)`,
  )

  const started = Date.now()
  const results = await runPool(programs, concurrency, options.mode)
  const elapsed = Date.now() - started
  const failed = results.filter((result) => !result.ok)

  if (failed.length > 0) {
    for (const result of failed) {
      console.log(`\n--- ${result.name} failed (${seconds(result.ms)})`)
      console.log(`--- scriptc ${result.args.join(" ")}`)
      console.log(result.output.trimEnd() || `exited with ${result.signal ?? "an error"}`)
      console.log("---")
    }
    console.log(
      `\n${failed.length} of ${total} failed: ${failed.map((result) => result.name).join(", ")}`,
    )
    process.exitCode = 1
    return
  }

  console.log(
    `\n${options.mode === "coverage" ? "Checked" : "Built"} ${total} ${unit}${total === 1 ? "" : "s"} in ${seconds(elapsed)}.`,
  )
}

await main()
