import { homedir } from 'node:os'
import { resolve } from 'node:path'

const GIT_OPTIONS_WITH_VALUE = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--exec-path'])
const PUSH_OPTIONS_WITH_VALUE = new Set(['-o', '--push-option', '--repo', '--receive-pack', '--exec'])
const NO_OP_PUSH_FLAGS = new Set(['--delete', '-d', '--dry-run', '-n'])

/**
 * Splits a Bash call into its commands, each a list of unquoted words, marking a command after `|` as piped.
 * Redirections are dropped.
 */
export function parseCommands(command) {
  const commands = [{ words: [], isPiped: false }]
  const comments = []
  const heredocDelimiters = []
  let word = null
  let quote = null
  const endWord = () => {
    if (word !== null)
      commands.at(-1).words.push(word)
    word = null
  }
  const startCommand = isPiped => commands.push({ words: [], isPiped })
  for (let index = 0; index < command.length; index++) {
    const character = command[index]
    if (quote) {
      if (character === quote)
        quote = null
      else if (character === '\\' && quote === '"')
        word += command[++index] ?? ''
      else
        word += character
    }
    else if (character === '"' || character === '\'') {
      quote = character
      word ??= ''
    }
    else if (character === '\\') {
      if (command[index + 1] === '\n')
        index++
      else
        word = (word ?? '') + (command[++index] ?? '')
    }
    else if (character === '#' && word === null) {
      const lineEnd = command.indexOf('\n', index)
      comments.push(command.slice(index, lineEnd === -1 ? undefined : lineEnd))
      index = (lineEnd === -1 ? command.length : lineEnd) - 1
    }
    else if (command.startsWith('<<', index) && command[index + 2] !== '<') {
      endWord()
      const delimiterMatch = command.slice(index).match(/^<<-?\s*(['"]?)([\w-]+)\1/)
      if (delimiterMatch) {
        heredocDelimiters.push(delimiterMatch[2])
        index += delimiterMatch[0].length - 1
      }
    }
    else if (/[<>]/.test(character) && (word === null || /^\d+$/.test(word))) {
      word = null
      const operatorStart = index
      while (/[<>&\d]/.test(command[index + 1] ?? ''))
        index++
      // `>&1` duplicates a descriptor and takes no file.
      if (!/&\d+$/.test(command.slice(operatorStart, index + 1))) {
        while (command[index + 1] === ' ')
          index++
        while (index + 1 < command.length && !/[\s;&|()]/.test(command[index + 1]))
          index++
      }
    }
    else if (character === '\n' && heredocDelimiters.length > 0) {
      endWord()
      for (const delimiter of heredocDelimiters.splice(0)) {
        const end = command.slice(index + 1).search(new RegExp(`^\\s*${delimiter}$`, 'm'))
        // An unclosed `<<` may be an arithmetic shift, so the lines after it stay commands.
        if (end === -1)
          continue
        index = command.indexOf('\n', index + 1 + end)
        if (index === -1)
          index = command.length
      }
      startCommand(false)
    }
    else if (character === '|' && command[index + 1] !== '|') {
      endWord()
      if (command[index + 1] === '&')
        index++
      startCommand(true)
    }
    else if (/[\s;&|()]/.test(character)) {
      endWord()
      if (character !== ' ' && character !== '\t')
        startCommand(false)
      if (command[index + 1] === character && (character === '&' || character === '|'))
        index++
    }
    else {
      word = (word ?? '') + character
    }
  }
  endWord()
  return { commands: commands.filter(({ words }) => words.length > 0), comments }
}

export function findGitPushes(commands, cwd) {
  const pushes = []
  for (const { words } of commands) {
    const argv = words.slice(words.findIndex(word => !/^\w+=/.test(word)))
    if (argv[0] !== 'git')
      continue
    let directory = cwd
    let index = 1
    while (argv[index]?.startsWith('-')) {
      if (argv[index] === '-C')
        directory = resolve(directory, (argv[index + 1] ?? '').replace(/^~(?=\/|$)/, homedir()))
      index += GIT_OPTIONS_WITH_VALUE.has(argv[index]) ? 2 : 1
    }
    if (argv[index] === 'push')
      pushes.push({ directory, args: argv.slice(index + 1) })
  }
  return pushes
}

// A deletion or a dry run sends no commits.
export function isNoOpPush(args) {
  const refspecs = pushRefspecs(args)
  return args.some(arg => NO_OP_PUSH_FLAGS.has(arg)) || (refspecs.length > 0 && refspecs.every(refspec => refspec.startsWith(':')))
}

export function pushRefspecs(args) {
  const positionalArgs = []
  for (let index = 0; index < args.length; index++) {
    if (PUSH_OPTIONS_WITH_VALUE.has(args[index]))
      index++
    else if (!args[index].startsWith('-'))
      positionalArgs.push(args[index])
  }
  return positionalArgs.slice(1)
}
