#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import process from 'node:process'
import { readHookInput } from './hook-input.mjs'

const STATUS_HEADING = /^(?:\*\*(?:Needs you|Done|Waiting on|Next)\*\*|#{1,6}[ \t]+(?:Needs you|Done|Waiting on|Next)[ \t]*$|`?Nothing open\.?`?$)/m
// A block can't change the message already sent, and the app folds every message but the last.
const REWRITE = 'Write your final message again in full, the report included, so the last message stands on its own.'

const input = await readHookInput()

// One correction per turn: a second stop goes through.
if (input.stop_hook_active || !isWorkingTurn(input.transcript_path))
  process.exit(0)

const message = String(input.last_assistant_message ?? '')
if (!STATUS_HEADING.test(message))
  block(`This turn did work, so it ends on the status block from CLAUDE.md: **Needs you**, **Done**, **Waiting on**, **Next**, or \`Nothing open.\` ${REWRITE}`)

function isWorkingTurn(transcriptPath) {
  let rows
  try {
    rows = readFileSync(transcriptPath, 'utf8').trimEnd().split('\n')
  }
  catch {
    return false
  }
  for (let index = rows.length - 1; index >= 0; index--) {
    let row
    try {
      row = JSON.parse(rows[index])
    }
    catch {
      continue
    }
    const content = row.message?.content
    const blocks = Array.isArray(content) ? content : []
    if (row.type === 'assistant' && blocks.some(contentBlock => contentBlock.type === 'tool_use'))
      return true
    if (row.type === 'user' && !row.isMeta && !blocks.some(contentBlock => contentBlock.type === 'tool_result'))
      return false
  }
  return false
}

function block(reason) {
  process.stdout.write(JSON.stringify({ decision: 'block', reason }))
  process.exit(0)
}
