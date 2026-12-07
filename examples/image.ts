import {
  center,
  createImage,
  drawImage,
  type Frame,
  freeImage,
  type Image,
  type Rect,
  runApp,
  split,
  text,
} from "../packages/tui/src/index.ts"

// The most rows or columns a kitty graphics placeholder can name.
const MOST_CELLS = 297
// A quick image shown while a larger one is worked out: the size this example always drew.
const PREVIEW = 384
// The most images kept for sizes the window has had.
const CACHED = 4
// How long one step of a render may take, in milliseconds.
const STEP = 10

/** A render in progress: its pixels, and how many rows are done. */
interface Job {
  width: number
  height: number
  pixels: Uint8Array
  row: number
}

/** The largest square of the body, in cells and in device pixels. */
interface Fit {
  width: number
  height: number
  columns: number
  rows: number
}

const cache = new Map<string, Image>()
let job: Job | null = null
let timer: ReturnType<typeof setTimeout> | null = null
let current: Frame | null = null
let preview: Image | null = null

const previewPixels = new Uint8Array(PREVIEW * PREVIEW * 4)
render({ width: PREVIEW, height: PREVIEW, pixels: previewPixels, row: 0 }, 0, PREVIEW)

/** The Mandelbrot set, colored by how fast each point escapes, for rows `from` to `to`. */
function render(target: Job, from: number, to: number) {
  const scale = 2.8 / Math.max(target.width, target.height)
  const left = -0.7 - (target.width * scale) / 2
  const top = -(target.height * scale) / 2
  for (let y = from; y < to; y++) {
    const imaginary = top + y * scale
    for (let x = 0; x < target.width; x++) {
      const real = left + x * scale
      let a = 0
      let b = 0
      let step = 0
      while (step < 64 && a * a + b * b < 4) {
        const next = a * a - b * b + real
        b = 2 * a * b + imaginary
        a = next
        step++
      }
      const at = (y * target.width + x) * 4
      const share = step / 64
      target.pixels[at] = step === 64 ? 10 : Math.round(255 * Math.sqrt(share))
      target.pixels[at + 1] = step === 64 ? 10 : Math.round(120 * share)
      target.pixels[at + 2] = step === 64 ? 30 : Math.round(255 * (1 - share) * 0.8 + 40)
      target.pixels[at + 3] = 255
    }
  }
}

function previewImage() {
  if (!preview) {
    preview = createImage(previewPixels, PREVIEW, PREVIEW)
  }
  return preview
}

/** The body's largest physically square area, at the terminal's real pixel size. */
function fit(frame: Frame, body: Rect): Fit | null {
  const cell = frame.cellSize
  if (!cell || !body.columns || !body.rows) {
    return null
  }
  const side = Math.min(body.columns * cell.width, body.rows * cell.height)
  let columns = Math.max(1, Math.min(body.columns, Math.round(side / cell.width)))
  let rows = Math.max(1, Math.min(body.rows, Math.round(side / cell.height)))
  const widest = Math.max(columns, rows)
  if (widest > MOST_CELLS) {
    const shrink = MOST_CELLS / widest
    columns = Math.max(1, Math.floor(columns * shrink))
    rows = Math.max(1, Math.floor(rows * shrink))
  }
  return {
    width: columns * cell.width,
    height: rows * cell.height,
    columns,
    rows,
  }
}

function keyOf(width: number, height: number) {
  return `${width}x${height}`
}

function stop() {
  job = null
  if (timer !== null) {
    clearTimeout(timer)
    timer = null
  }
}

/** Starts a render for a size the window has, one row at a time. */
function start(size: Fit) {
  job = {
    width: size.width,
    height: size.height,
    pixels: new Uint8Array(size.width * size.height * 4),
    row: 0,
  }
}

/** Keeps a finished image for its size, dropping the oldest when the cache is full. */
function keep(image: Image, width: number, height: number) {
  cache.set(keyOf(width, height), image)
  const oldest = cache.keys().next().value
  if (cache.size > CACHED && oldest !== undefined) {
    const dropped = cache.get(oldest)
    if (dropped && current) {
      freeImage(current, dropped)
    }
    cache.delete(oldest)
  }
}

/** Renders for a step's budget, and settles the image when every row is done. */
function pump() {
  if (!job) {
    return
  }
  const started = performance.now()
  while (job.row < job.height) {
    render(job, job.row, job.row + 1)
    job.row++
    if ((job.row & 7) === 0 && performance.now() - started >= STEP) {
      break
    }
  }
  if (job.row >= job.height) {
    const done = job
    keep(createImage(done.pixels, done.width, done.height), done.width, done.height)
    stop()
  }
}

function schedule() {
  if (timer !== null) {
    return
  }
  timer = setTimeout(() => {
    timer = null
    pump()
    if (job) {
      schedule()
    }
    current?.redraw()
  }, 0)
}

function view(frame: Frame) {
  current = frame
  const [body, footer] = split(frame.rect, "rows", [-1, 1])
  const size = fit(frame, body)
  if (!size) {
    const image = previewImage()
    drawImage(frame, body, image)
    text(
      frame,
      0,
      footer.y,
      `${image.width}×${image.height} pixels · cell size unknown · ctrl+c quits`,
      frame.theme.muted,
    )
    return
  }
  const rect = center(body, size.columns, size.rows)
  const key = keyOf(size.width, size.height)
  let image = cache.get(key)
  let note = ""
  if (image) {
    // Back at a size already drawn: nothing left to render for it.
    if (job && (job.width !== size.width || job.height !== size.height)) {
      stop()
    }
  } else {
    if (!job || job.width !== size.width || job.height !== size.height) {
      start(size)
    }
    pump()
    image = cache.get(key)
    if (!image) {
      image = previewImage()
      const done = job ? job.row : 0
      note = ` · rendering ${Math.floor((100 * done) / Math.max(1, size.height))}%`
      schedule()
    }
  }
  drawImage(frame, rect, image)
  const cell = frame.cellSize
  const cells = `${size.columns}×${size.rows} cells`
  const cellPixels = cell ? ` · ${cell.width}×${cell.height} px cells` : ""
  text(
    frame,
    0,
    footer.y,
    `${size.width}×${size.height} pixels · ${cells}${cellPixels}${note} · ctrl+c quits`,
    frame.theme.muted,
  )
}

runApp({ view })
