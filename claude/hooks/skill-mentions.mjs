#!/usr/bin/env node
// UserPromptSubmit hook: turns a `/skill` on its own line after the start of a prompt into a real invocation.
// Claude Code expands a slash command only at the very start of a message; a dictated prompt usually ends with it.
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { readHookInput } from './hook-input.mjs'

const input = await readHookInput()

// Pasted text and code fences quote a skill rather than invoke it.
const prompt = String(input.prompt ?? '')
  .replace(/\r\n/g, '\n')
  .replace(/<pasted_content\b[\s\S]*?<\/pasted_content[^>]*>/g, '')
  .replace(/^[ \t]*```[\s\S]*?\n[ \t]*```/gm, '')
const skillRoots = [join(homedir(), '.claude/skills'), join(input.cwd ?? process.cwd(), '.claude/skills')]

// A mention is a `/name` opening any line but the first, which Claude Code has already expanded; the rest of its line is its args.
const argsByName = new Map()
for (const [, name, args] of prompt.trimStart().matchAll(/\n[ \t]*\/([a-z][\w-]*(?::[a-z][\w-]*)?)(?:[ \t]([^\n]*))?(?=\n|$)/g)) {
  if (!argsByName.has(name))
    argsByName.set(name, args?.trim() ?? '')
}

// A plugin skill, `plugin:skill`, lives outside the skill roots.
const instructions = [...argsByName]
  .filter(([name]) => name.includes(':') || skillRoots.some(root => existsSync(join(root, name, 'SKILL.md'))))
  .map(([name, args]) => `The user invoked /${name}${args ? ` with the args "${args}"` : ''} in this message: call the Skill tool with "${name}"${args ? ' and those args' : ''} before anything else.`)

if (instructions.length > 0)
  process.stdout.write(instructions.join('\n'))
