import { createKeyReader } from "tui"

const reader = createKeyReader({ escapeDelay: 25, sequenceDelay: 250 })

const wheel = [...reader.read("\x1b[<64;3;7"), ...reader.read("M")]
console.log(wheel[0]?.mouse?.action)

reader.read("\x1b")
setTimeout(() => {
  for (const key of reader.flush()) {
    console.log(key.name)
  }
}, reader.flushDelay())
