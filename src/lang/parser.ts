import type {
  CallNode,
  LayerBlockNode,
  LegacyPhysicsAst,
  LegacyProjectAst,
  PhysicsBlockDomain,
  PhysicsBlockNode,
  ScoreBlockNode,
  StoryBlockNode,
  StorySceneNode,
} from './ast'
import { clamp, demoTracks, fallbackScene, type Track, type Waveform } from './runtime'

export const normalizeArgument = (value: string) => {
  const trimmed = value.trim()
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1)
  }

  return trimmed
}

export const parseCallLine = (rawLine: string) => {
  const trimmed = rawLine.trim()
  const match = trimmed.match(/^([A-Za-z][\w]*)\((.*)\)$/)

  if (match) {
    return {
      command: match[1],
      value: normalizeArgument(match[2]),
    }
  }

  const [command = '', ...restParts] = trimmed.split(/\s+/)
  return {
    command,
    value: restParts.join(' ').trim(),
  }
}

export const parseNamedArgs = (value: string) =>
  value
    .split(',')
    .map((part) => part.trim())
    .reduce<Record<string, string>>((acc, part) => {
      const [key, ...rest] = part.split(':')
      if (!key || rest.length === 0) {
        return acc
      }
      acc[key.trim()] = rest.join(':').trim()
      return acc
    }, {})

export const parseTrackValue = (value: string, fallback: Track): Track => {
  if (value.startsWith('demo:')) {
    const key = value.replace('demo:', '').trim().toLowerCase()
    return demoTracks[key] ?? fallback
  }

  if (/^https?:\/\//i.test(value)) {
    return {
      id: `remote-${value}`,
      title: 'Remote Stream',
      artist: 'Custom URL',
      src: value,
    }
  }

  return fallback
}

export const parseSynthArgs = (value: string) => {
  const parts = value
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)

  const base = parts[0]
  const named = parseNamedArgs(parts.slice(1).join(','))

  return {
    waveform:
      base === 'sine' || base === 'square' || base === 'triangle' || base === 'sawtooth'
        ? (base as Waveform)
        : fallbackScene.synth,
    morph: clamp(Number(named.morph) || fallbackScene.synthMorph, 0, 1),
    bend: clamp(Number(named.bend) || fallbackScene.synthBend, -1, 1),
  }
}

export const parseStorySceneArgs = (value: string) => {
  const parts = value
    .split(',')
    .map((part) => normalizeArgument(part).trim())
    .filter(Boolean)

  const named = parseNamedArgs(parts.slice(1).join(','))
  const label = parts[0] || 'scene'
  const bars = clamp(Number(named.bars || parts[1]) || 8, 1, 64)
  const tone = named.tone || parts[2] || label
  const layer = named.layer || `${label}_layer`

  return {
    id: label.toLowerCase().replace(/[^\w]+/g, '_'),
    label,
    bars,
    tone,
    layer,
  }
}

type ExtractedBlock = {
  header: string
  body: string
  startLine: number
}

export const extractBlock = (script: string, headerPattern: RegExp): ExtractedBlock | null => {
  const lines = script.split('\n')
  const startIndex = lines.findIndex((line) => headerPattern.test(line.trim()))
  if (startIndex === -1) {
    return null
  }

  let depth = 0
  const collected: string[] = []

  for (let index = startIndex; index < lines.length; index += 1) {
    const line = lines[index]
    const trimmed = line.trim()
    if (trimmed.endsWith('{')) {
      depth += 1
      if (depth === 1) {
        continue
      }
    }

    if (trimmed === '}') {
      depth -= 1
      if (depth === 0) {
        break
      }
    }

    if (depth >= 1) {
      collected.push(line)
    }
  }

  return {
    header: lines[startIndex].trim(),
    body: collected.join('\n'),
    startLine: startIndex,
  }
}

const parseCallNodes = (body: string, startLine: number) =>
  body
    .split('\n')
    .map((raw, index): CallNode | null => {
      const trimmed = raw.trim()
      if (!trimmed || trimmed.startsWith('//') || trimmed === '}') {
        return null
      }

      const { command, value } = parseCallLine(trimmed)
      return {
        kind: 'Call',
        command,
        value,
        raw: trimmed,
        line: startLine + index + 1,
      }
    })
    .filter((node): node is CallNode => node !== null)

const toScoreBlock = (script: string): ScoreBlockNode | undefined => {
  const block = extractBlock(script, /^score\(/)
  if (!block) {
    return undefined
  }

  const header = parseCallLine(block.header.slice(0, -1).trim())
  return {
    kind: 'ScoreBlock',
    name: normalizeArgument(header.value),
    headerLine: block.startLine,
    calls: parseCallNodes(block.body, block.startLine),
  }
}

const toStoryBlock = (script: string): StoryBlockNode | undefined => {
  const block = extractBlock(script, /^story\(/)
  if (!block) {
    return undefined
  }

  const header = parseCallLine(block.header.slice(0, -1).trim())
  const calls = parseCallNodes(block.body, block.startLine)
  const uses = calls
    .filter((call) => call.command === 'use' && call.value)
    .map((call) => normalizeArgument(call.value))
  const scenes: StorySceneNode[] = calls
    .filter((call) => call.command === 'scene')
    .map((call) => {
      const scene = parseStorySceneArgs(call.value)
      return {
        kind: 'StoryScene',
        label: scene.label,
        bars: scene.bars,
        tone: scene.tone,
        layer: scene.layer,
        call,
      }
    })

  return {
    kind: 'StoryBlock',
    title: normalizeArgument(header.value),
    headerLine: block.startLine,
    uses,
    scenes,
    calls,
  }
}

const toLayerBlocks = (script: string): LayerBlockNode[] => {
  const blocks: LayerBlockNode[] = []
  script.split('\n').forEach((rawLine) => {
    const trimmed = rawLine.trim()
    if (!trimmed.startsWith('layer(') || !trimmed.endsWith('{')) {
      return
    }

    const header = parseCallLine(trimmed.slice(0, -1).trim())
    const valuePattern = header.value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const block = extractBlock(script, new RegExp(`^layer\\(${valuePattern}\\)`))
    if (!block) {
      return
    }

    blocks.push({
      kind: 'LayerBlock',
      name: normalizeArgument(header.value),
      headerLine: block.startLine,
      calls: parseCallNodes(block.body, block.startLine),
    })
  })

  return blocks
}

export const parseLegacyProjectAst = (script: string): LegacyProjectAst => ({
  kind: 'LegacyProject',
  score: toScoreBlock(script),
  story: toStoryBlock(script),
  layers: toLayerBlocks(script),
})

const extractPhysicsBlocks = (script: string, domain: PhysicsBlockDomain): PhysicsBlockNode | null => {
  const block = extractBlock(script, new RegExp(`^${domain}\\(\\)\\s*\\{`))
  if (!block) {
    return null
  }

  return {
    kind: 'PhysicsBlock',
    domain,
    headerLine: block.startLine,
    calls: parseCallNodes(block.body, block.startLine),
  }
}

export const parseLegacyPhysicsAst = (script: string): LegacyPhysicsAst => ({
  kind: 'LegacyPhysicsProgram',
  blocks: (['synthPhysics', 'filterPhysics', 'envelopePhysics'] as const)
    .map((domain) => extractPhysicsBlocks(script, domain))
    .filter((block): block is PhysicsBlockNode => block !== null),
})
