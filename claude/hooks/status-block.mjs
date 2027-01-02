#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import process from 'node:process'
import { readHookInput } from './hook-input.mjs'

const STATUS_HEADING = /^(?:\*\*(?:Needs you|Done|Waiting on|Next)\*\*|#{1,6}[ \t]+(?:Needs you|Done|Waiting on|Next)[ \t]*$|`?Nothing open\.?`?$)/m
// A question round is a **Needs you** of its own.
const QUESTION_ROUND = /^❓ \*\*[A-Z]\d/m
// CLAUDE.md asks the status block of the main session only.
const DELEGATED_PROMPT = /^\[T3 Code: the agent in T3 thread "[^"]*" sent this message, not the user\.\]/
// A block can't change the message already sent, and the app folds every message but the last.
const REWRITE = 'Write your final message again in full, the report included, so the last message stands on its own.'

const input = await readHookInput()

// One correction per turn: a second stop goes through.
if (input.stop_hook_active)
  process.exit(0)
const lines = readLines(input.transcript_path)
if (isDelegatedSession(lines) || !isWorkingTurn(lines))
  process.exit(0)

const message = String(input.last_assistant_message ?? '')
if (!STATUS_HEADING.test(message) && !QUESTION_ROUND.test(message))
  block(`This turn did work, so it ends on the status block from CLAUDE.md: **Needs you**, **Done**, **Waiting on**, **Next**, or \`Nothing open.\` ${REWRITE}`)

function readLines(transcriptPath) {
  try {
    return readFileSync(transcriptPath, 'utf8').trimEnd().split('\n')
  }
  catch {
    return []
  }
}

function isDelegatedSession(lines) {
  for (const line of lines) {
    const row = parseRow(line)
    if (row?.type === 'user' && !row.isMeta)
      return DELEGATED_PROMPT.test(promptText(row.message?.content))
  }
  return false
}

function isWorkingTurn(lines) {
  for (const line of lines.toReversed()) {
    const row = parseRow(line)
    const content = row?.message?.content
    const blocks = Array.isArray(content) ? content : []
    if (row?.type === 'assistant' && blocks.some(contentBlock => contentBlock.type === 'tool_use'))
      return true
    if (row?.type === 'user' && !row.isMeta && !blocks.some(contentBlock => contentBlock.type === 'tool_result'))
      return false
  }
  return false
}

function promptText(content) {
  return Array.isArray(content) ? content.map(contentBlock => contentBlock.text ?? '').join('') : String(content ?? '')
}

function parseRow(line) {
  try {
    return JSON.parse(line)
  }
  catch {
    return null
  }
}

function block(reason) {
  process.stdout.write(JSON.stringify({ decision: 'block', reason }))
  process.exit(0)
}
