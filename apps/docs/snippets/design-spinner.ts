import { spinner } from "tui/prompt"

const work = spinner({ message: "Scanning", output: process.stderr })
work.update("Writing the report")
work.stop("Done")
process.stdout.write('{"ok":true}\n')
