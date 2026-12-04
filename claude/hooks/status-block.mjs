#!/usr/bin/env node
// Stop hook.
import { readFileSync } from 'node:fs'
import process from 'node:process'
import { readHookInput } from './hook-input.mjs'

const STATUS_HEADING = /^\*\*(?:Needs you|Done|Waiting on|Next)\*\*|^Nothing open\.?$/m
const SECTION_HEADING = /^\*\*(Needs you|Done|Waiting on|Next)\*\*/
// A backtick or a path.
const UNCLEAR_MARK = /`|(?:^|\s)(?:~|\.{1,2})?\/[\w.-]+\/|\b[\w-]+\/[\w./-]+\.[a-z]{1,4}\b/
// The `Q1 a/b` lines CLAUDE.md shapes; a skill's brief puts its own tables and tray items under the same heading.
const QUESTION_LINE = /^(?:[-*]|\d+\.)?\s*(?:\*\*)?Q\d/
// A block can't change the message already sent, and the app folds every message but the last.
const REWRITE = 'Write your final message again in full, the report included, so the last message stands on its own.'

const input = await readHookInput()

// One correction per turn: a second stop goes through.
if (input.stop_hook_active || !turnUsedTool(input.transcript_path))
  process.exit(0)

const message = String(input.last_assistant_message ?? '')
if (!STATUS_HEADING.test(message))
  block(`This turn did work, so it ends on the status block from CLAUDE.md: **Needs you**, **Done**, **Waiting on**, **Next**, or \`Nothing open.\` ${REWRITE}`)

const unclearLines = needsYouLines(message).filter(line => QUESTION_LINE.test(line) && UNCLEAR_MARK.test(line))
if (unclearLines.length > 0)
  block(`These Needs you lines carry a path or backticks:\n${unclearLines.join('\n')}\nPut them in plain words – the problem, then a recommendation. ${REWRITE}`)

function turnUsedTool(transcriptPath) {
  let rows
  try {
    rows = readFileSync(transcriptPath, 'utf8').trimEnd().split('\n')
  }
  catch {
    return false
  }
  // The turn starts at the last user row that isn't a tool result.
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

function needsYouLines(message) {
  const lines = []
  let isInNeedsYou = false
  for (const line of message.split('\n')) {
    const heading = line.match(SECTION_HEADING)?.[1]
    if (heading)
      isInNeedsYou = heading === 'Needs you'
    else if (isInNeedsYou && line.trim())
      lines.push(line.trim())
  }
  return lines
}
