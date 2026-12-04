import process from 'node:process'
import { text } from 'node:stream/consumers'

// A hook that can't read its input lets the event through.
export async function readHookInput() {
  try {
    return JSON.parse(await text(process.stdin))
  }
  catch {
    process.exit(0)
  }
}
