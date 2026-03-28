import type { LayerPatch } from '../lang/runtime'
import { INDENT_UNIT, knownCommands, physicsCommandTargets, quotedCommands } from '../lang/runtime'
import { normalizeArgument, parseCallLine } from '../lang/parser'

export type FoldBlock = {
  id: string
  label: string
  startLine: number
  endLine: number
}

export type CommandOption = {
  value: string
  description: string
}

export type CommandInfo = {
  summary: string
  effect: string
  options?: CommandOption[]
}

export type CompletionContext = {
  command: string
  query: string
  replaceFrom: number
  replaceTo: number
}

export const commandInfo: Record<string, CommandInfo> = {
  title: {
    summary: 'Names the scene.',
    effect: 'Changes the identity and labeling of the current musical sketch.',
  },
  notes: {
    summary: 'Describes your intent in plain language.',
    effect: 'Helps the interface infer mood, structure, and useful suggestions.',
  },
  tempo: {
    summary: 'Sets playback speed in BPM.',
    effect: 'Lower values feel slower and heavier; higher values feel more urgent and dance-forward.',
    options: [
      { value: '90', description: 'Loose, head-nod, half-time energy.' },
      { value: '110', description: 'Mid-tempo and groovy without rushing.' },
      { value: '124', description: 'Classic house pace with room to breathe.' },
      { value: '132', description: 'Club-forward and more driving.' },
      { value: '140', description: 'Fast, tense, and peak-energy.' },
    ],
  },
  synth: {
    summary: 'Chooses the oscillator shape.',
    effect: 'This changes the harmonic color of the generated voice. Add `morph` and `bend` to reshape the waveform.',
    options: [
      { value: 'sine', description: 'Pure and round, almost no edge.' },
      { value: 'triangle', description: 'Soft but slightly more present and airy.' },
      { value: 'sawtooth', description: 'Bright, buzzy, and classic synth-forward.' },
      { value: 'square', description: 'Hollow, punchy, and more rigid or mechanical.' },
    ],
  },
  pattern: {
    summary: 'Defines the repeating note phrase.',
    effect: '`-` means rest. More filled steps create denser motion and more visual energy.',
  },
  filter: {
    summary: 'Sets the lowpass cutoff frequency.',
    effect: 'Lower values sound darker and muffled; higher values feel brighter and more open.',
  },
  release: {
    summary: 'Controls how long notes ring out after release.',
    effect: 'Short release feels tight and percussive; long release feels smeared and cinematic.',
  },
  mix: {
    summary: 'Crossfades between deck A and deck B.',
    effect: '`0` leans hard to A, `100` leans hard to B, `50` keeps them centered.',
  },
  deckA: {
    summary: 'Assigns the audio source for deck A.',
    effect: 'Changing this swaps the left-side loop source.',
    options: [
      { value: 'demo:midnight', description: 'Steady and nocturnal, good base energy.' },
      { value: 'demo:bloom', description: 'Lighter and more open, useful contrast.' },
      { value: 'demo:skyline', description: 'Brighter and more elevated, good for lift.' },
    ],
  },
  deckB: {
    summary: 'Assigns the audio source for deck B.',
    effect: 'Changing this swaps the right-side loop source.',
    options: [
      { value: 'demo:midnight', description: 'Steady and nocturnal, good base energy.' },
      { value: 'demo:bloom', description: 'Lighter and more open, useful contrast.' },
      { value: 'demo:skyline', description: 'Brighter and more elevated, good for lift.' },
    ],
  },
  visuals: {
    summary: 'Feeds mood keywords into the visual engine.',
    effect: 'You can combine words here; different terms shift the stage look and perceived energy.',
    options: [
      { value: 'prism', description: 'Refraction, split light, and color spread.' },
      { value: 'laser', description: 'Sharper lines and more peak-time intensity.' },
      { value: 'bloom', description: 'Softer glow and warmer halos.' },
      { value: 'mist', description: 'Diffuse atmosphere and softer edges.' },
      { value: 'tunnel', description: 'Forward motion and club-like depth.' },
    ],
  },
  section: {
    summary: 'Names a structural moment in the arrangement.',
    effect: 'Sections help the system understand progression instead of just repetition.',
  },
}

export const summarizeOptions = (command: string) => {
  if (command === 'synth') {
    return 'sawtooth, morph:0.35, bend:0.12  |  square, morph:0.2, bend:-0.1'
  }

  const info = commandInfo[command]
  if (!info?.options?.length) {
    return ''
  }

  return info.options.map((option) => `${option.value}: ${option.description}`).join(INDENT_UNIT)
}

export const getLineIndexAtCursor = (source: string, cursor: number) =>
  source.slice(0, Math.max(cursor, 0)).split('\n').length - 1

export const getLineAtCursor = (source: string, cursor: number) => {
  const lines = source.split('\n')
  const lineIndex = getLineIndexAtCursor(source, cursor)
  return {
    lineIndex,
    rawLine: lines[lineIndex] ?? '',
  }
}

export const getActiveCommandAtCursor = (source: string, cursor: number) => {
  const lineStart = source.lastIndexOf('\n', Math.max(0, cursor - 1)) + 1
  const nextBreak = source.indexOf('\n', cursor)
  const lineEnd = nextBreak === -1 ? source.length : nextBreak
  const line = source.slice(lineStart, lineEnd).trim()
  if (!line || line.startsWith('//')) {
    return ''
  }

  const { command } = parseCallLine(line)
  return knownCommands.has(command) ? command : ''
}

export const getCompletionContextAtCursor = (
  source: string,
  cursor: number,
): CompletionContext | null => {
  const lineStart = source.lastIndexOf('\n', Math.max(0, cursor - 1)) + 1
  const nextBreak = source.indexOf('\n', cursor)
  const lineEnd = nextBreak === -1 ? source.length : nextBreak
  const rawLine = source.slice(lineStart, lineEnd)
  const openParen = rawLine.indexOf('(')
  const closeParen = rawLine.lastIndexOf(')')

  if (openParen === -1) {
    return null
  }

  const command = rawLine.slice(0, openParen).trim()
  if (!knownCommands.has(command)) {
    return null
  }

  const localCursor = cursor - lineStart
  const argumentEnd = closeParen === -1 ? rawLine.length : closeParen
  if (localCursor < openParen + 1 || localCursor > argumentEnd) {
    return null
  }

  const argumentRaw = rawLine.slice(openParen + 1, argumentEnd)
  const quoteOffset = argumentRaw.startsWith('"') || argumentRaw.startsWith("'") ? 1 : 0
  const query = normalizeArgument(argumentRaw).trim()

  return {
    command,
    query,
    replaceFrom: lineStart + openParen + 1 + quoteOffset,
    replaceTo: lineStart + argumentEnd - quoteOffset,
  }
}

export const findBracePair = (source: string, cursor: number) => {
  const candidateIndexes = [cursor - 1, cursor]
  let braceIndex = -1

  for (const index of candidateIndexes) {
    const char = source[index]
    if (char === '{' || char === '}') {
      braceIndex = index
      break
    }
  }

  if (braceIndex === -1) {
    return null
  }

  const brace = source[braceIndex]
  const direction = brace === '{' ? 1 : -1
  const openBrace = brace === '{' ? '{' : '}'
  const closeBrace = brace === '{' ? '}' : '{'
  let depth = 0

  for (let index = braceIndex; direction > 0 ? index < source.length : index >= 0; index += direction) {
    const char = source[index]
    if (char === openBrace) {
      depth += 1
    } else if (char === closeBrace) {
      depth -= 1
      if (depth === 0) {
        return new Set([braceIndex, index])
      }
    }
  }

  return new Set([braceIndex])
}

export const getLineIndent = (line: string) => line.match(/^\s*/)?.[0] ?? ''

export const insertEditorText = (
  value: string,
  selectionStart: number,
  selectionEnd: number,
  insertion: string,
) => {
  const nextValue = value.slice(0, selectionStart) + insertion + value.slice(selectionEnd)
  const nextCursor = selectionStart + insertion.length
  return { nextValue, nextCursor }
}

export const replaceCallAtCursor = (
  source: string,
  cursor: number,
  command: string,
  renderedValue: string,
) => {
  const lineStart = source.lastIndexOf('\n', Math.max(0, cursor - 1)) + 1
  const nextBreak = source.indexOf('\n', cursor)
  const lineEnd = nextBreak === -1 ? source.length : nextBreak
  const rawLine = source.slice(lineStart, lineEnd)
  const indent = getLineIndent(rawLine)
  const replacement = `${indent}${command}(${renderedValue})`
  const nextValue = `${source.slice(0, lineStart)}${replacement}${source.slice(lineEnd)}`
  const nextCursor = lineStart + replacement.length

  return { nextValue, nextCursor }
}

export const formatMusicScript = (source: string) => {
  let depth = 0
  return source
    .split('\n')
    .map((line) => {
      const trimmed = line.trim()
      if (!trimmed) {
        return ''
      }

      if (trimmed === '}') {
        depth = Math.max(depth - 1, 0)
      }

      const formatted = `${INDENT_UNIT.repeat(depth)}${trimmed}`

      if (trimmed.endsWith('{')) {
        depth += 1
      }

      return formatted
    })
    .join('\n')
}

export const getFoldBlocks = (source: string) => {
  const lines = source.split('\n')
  const stack: Array<{ id: string; label: string; startLine: number }> = []
  const blocks: FoldBlock[] = []

  lines.forEach((rawLine, index) => {
    const trimmed = rawLine.trim()
    if (trimmed.endsWith('{')) {
      const header = trimmed.slice(0, -1).trim()
      const { command, value } = parseCallLine(header)
      const isFoldable =
        command === 'score' ||
        command === 'story' ||
        command === 'layer' ||
        command === 'synthPhysics' ||
        command === 'filterPhysics' ||
        command === 'envelopePhysics'

      if (isFoldable) {
        const label =
          command === 'layer' || command === 'score'
            ? `${command}(${value})`
            : command === 'story'
              ? `story(${value})`
              : command
        stack.push({
          id: `${command}:${value || index}:${index}`,
          label,
          startLine: index,
        })
      }
      return
    }

    if (trimmed === '}') {
      const current = stack.pop()
      if (current && index > current.startLine + 1) {
        blocks.push({
          ...current,
          endLine: index,
        })
      }
    }
  })

  return blocks
}

export const getCollapsedHiddenLines = (
  blocks: FoldBlock[],
  collapsedBlockIds: Set<string>,
  suspensionEnabled: boolean,
) => {
  const hidden = new Set<number>()
  if (suspensionEnabled) {
    return hidden
  }

  blocks.forEach((block) => {
    if (!collapsedBlockIds.has(block.id)) {
      return
    }

    for (let line = block.startLine + 1; line < block.endLine; line += 1) {
      hidden.add(line)
    }
  })

  return hidden
}

export const getLineUsage = (
  script: string,
  scoreName: string,
  activeSceneId: string,
  activeLayer: string,
  activeLayerPatch: LayerPatch | undefined,
) => {
  const usage = new Map<number, boolean>()
  const lines = script.split('\n')
  const blockStack: Array<{ type: 'score' | 'story' | 'layer'; name: string }> = []
  const overriddenCommands = new Set<string>()

  if (activeLayerPatch) {
    if (activeLayerPatch.notes) overriddenCommands.add('notes')
    if (activeLayerPatch.synth) overriddenCommands.add('synth')
    if (activeLayerPatch.pattern) overriddenCommands.add('pattern')
    if (typeof activeLayerPatch.filter === 'number') overriddenCommands.add('filter')
    if (typeof activeLayerPatch.release === 'number') overriddenCommands.add('release')
    if (typeof activeLayerPatch.crossfader === 'number') overriddenCommands.add('mix')
    if (activeLayerPatch.deckA) overriddenCommands.add('deckA')
    if (activeLayerPatch.deckB) overriddenCommands.add('deckB')
    if (activeLayerPatch.visuals) overriddenCommands.add('visuals')
  }

  lines.forEach((rawLine, index) => {
    const trimmed = rawLine.trim()
    let inUse = false

    if (!trimmed) {
      usage.set(index, blockStack.some((block) => block.type === 'score' && block.name === scoreName))
      return
    }

    if (trimmed.endsWith('{')) {
      const { command, value } = parseCallLine(trimmed.slice(0, -1).trim())
      if (command === 'score') {
        const name = normalizeArgument(value)
        blockStack.push({ type: 'score', name })
        inUse = name === scoreName
      } else if (command === 'story') {
        blockStack.push({ type: 'story', name: normalizeArgument(value) })
        inUse = true
      } else if (command === 'layer') {
        const name = normalizeArgument(value)
        blockStack.push({ type: 'layer', name })
        inUse = name === activeLayer
      }
      usage.set(index, inUse)
      return
    }

    if (trimmed === '}') {
      const current = blockStack.at(-1)
      usage.set(
        index,
        current?.type === 'score'
          ? current.name === scoreName
          : current?.type === 'layer'
            ? current.name === activeLayer
            : current?.type === 'story',
      )
      blockStack.pop()
      return
    }

    const current = blockStack.at(-1)
    const { command, value } = parseCallLine(trimmed)

    if (current?.type === 'score') {
      inUse = current.name === scoreName && !overriddenCommands.has(command)
    } else if (current?.type === 'layer') {
      inUse = current.name === activeLayer
    } else if (current?.type === 'story') {
      if (command === 'use') {
        inUse = normalizeArgument(value) === scoreName
      } else if (command === 'scene') {
        inUse = value.startsWith(activeSceneId) || value.includes(`${activeSceneId},`)
      } else {
        inUse = command === 'story'
      }
    }

    usage.set(index, inUse)
  })

  return usage
}

export { knownCommands, physicsCommandTargets, quotedCommands }
