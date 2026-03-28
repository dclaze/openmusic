import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as Tone from 'tone'
import './App.css'

type DeckId = 'A' | 'B'
type Waveform = 'sine' | 'square' | 'triangle' | 'sawtooth'
type Mood = 'euphoric' | 'hypnotic' | 'cinematic' | 'warm'

type Track = {
  id: string
  title: string
  artist: string
  src: string
}

type Scene = {
  title: string
  notes: string
  tempo: number
  synth: Waveform
  synthMorph: number
  synthBend: number
  pattern: Array<string | null>
  filter: number
  release: number
  crossfader: number
  deckA: Track
  deckB: Track
  visuals: string
  sections: string[]
}

type PhysicsModel = {
  harmonicTilt: number
  bendResponse: number
  oddEvenBias: number
  cutoffTracking: number
  brightnessComp: number
  releaseScaling: number
  transientSharpness: number
}

type StoryScene = {
  id: string
  label: string
  bars: number
  tone: string
  layer: string
}

type LayerPatch = Partial<
  Pick<
    Scene,
    | 'notes'
    | 'synth'
    | 'synthMorph'
    | 'synthBend'
    | 'pattern'
    | 'filter'
    | 'release'
    | 'crossfader'
    | 'deckA'
    | 'deckB'
    | 'visuals'
  >
>

type LayerPatchMap = Record<string, LayerPatch>

type ProjectModel = {
  scoreName: string
  scene: Scene
  layers: LayerPatchMap
  story: {
    title: string
    scenes: StoryScene[]
  }
}

type FoldBlock = {
  id: string
  label: string
  startLine: number
  endLine: number
}

type Suggestion = {
  label: string
  patch: string
  reason: string
}

type Diagnostic = {
  tone: 'info' | 'warn'
  message: string
}

type Analysis = {
  mood: Mood
  density: number
  complexity: number
  patternEntropy: number
  intent: string
  diagnostics: Diagnostic[]
  suggestions: Suggestion[]
  genome: Array<{ label: string; value: string }>
  narrative: string[]
}

type CommandOption = {
  value: string
  description: string
}

type CommandInfo = {
  summary: string
  effect: string
  options?: CommandOption[]
}

type StoryChoice = {
  label: string
  hint: string
  action: () => void
}

type CompletionContext = {
  command: string
  query: string
  replaceFrom: number
  replaceTo: number
}

const demoTracks: Record<string, Track> = {
  midnight: {
    id: 'midnight',
    title: 'Midnight Run',
    artist: 'SoundHelix',
    src: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
  },
  bloom: {
    id: 'bloom',
    title: 'Coastline Bloom',
    artist: 'SoundHelix',
    src: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3',
  },
  skyline: {
    id: 'skyline',
    title: 'Neon Skyline',
    artist: 'SoundHelix',
    src: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3',
  },
}

const defaultScript = `score(neon_rooftop) {
  title("Neon Rooftop")
  notes("Late-night rooftop house cut that starts intimate, gathers pressure, then opens into a bright chorus.")

  tempo(124)
  synth(sawtooth, morph:0.41, bend:0.14)
  pattern("A3 - C4 E4 G4 - E4 C5 E4")
  filter(920)
  release(0.28)
  mix(42)

  deckA(demo:midnight)
  deckB(demo:bloom)

  visuals(prism bloom mist)
  section(intro)
  section(verse)
  section(pre_chorus)
  section(chorus)
  section(drop)
  section(breakdown)
  section(final_chorus)
}

story("Neon Rooftop Arc") {
  use(neon_rooftop)
  scene(intro, layer:intro_bed, bars:8, tone:ember_walk)
  scene(verse_a, layer:verse_drive, bars:8, tone:pulse_gather)
  scene(pre_chorus, layer:pre_chorus_lift, bars:8, tone:widening_sky)
  scene(chorus, layer:chorus_open, bars:16, tone:ignition)
  scene(verse_b, layer:verse_drive_b, bars:8, tone:pulse_gather)
  scene(breakdown, layer:breakdown_air, bars:8, tone:machine_dream)
  scene(final_chorus, layer:final_horizon, bars:16, tone:horizon_bloom)
}

layer(intro_bed) {
  filter(720)
  release(0.22)
  mix(20)
  pattern("A3 - - E4 - - C5 -")
  visuals(prism bloom mist haze)
}

layer(verse_drive) {
  filter(1020)
  mix(34)
  pattern("A3 - C4 E4 G4 - E4 C5 E4")
}

layer(pre_chorus_lift) {
  filter(1320)
  release(0.36)
  synth(sawtooth, morph:0.56, bend:0.08)
  visuals(prism bloom mist tunnel)
}

layer(chorus_open) {
  filter(1560)
  release(0.46)
  synth(sawtooth, morph:0.72, bend:0.02)
  mix(56)
  pattern("A3 E4 C4 E4 G4 E4 C5 E4")
  visuals(prism bloom mist laser)
}

layer(verse_drive_b) {
  filter(1100)
  mix(38)
  pattern("C4 - E4 G4 A4 - E4 C5 E4")
}

layer(breakdown_air) {
  filter(620)
  release(0.62)
  synth(triangle, morph:0.24, bend:-0.05)
  mix(72)
  pattern("A3 - - - G4 - - -")
  visuals(prism mist)
}

layer(final_horizon) {
  filter(1680)
  release(0.58)
  synth(sawtooth, morph:0.84, bend:-0.04)
  mix(64)
  pattern("A4 E4 C5 E4 G4 E4 C5 E5")
  visuals(prism bloom mist laser tunnel)
}`

const defaultPhysicsScript = `synthPhysics() {
  harmonicTilt(1.00)
  bendResponse(1.00)
  oddEvenBias(0.00)
}

filterPhysics() {
  cutoffTracking(1.00)
  brightnessComp(0.20)
}

envelopePhysics() {
  releaseScaling(1.00)
  transientSharpness(0.15)
}`

const fallbackScene: Scene = {
  title: 'Untitled Scene',
  notes: 'Type a music scene on the left. The preview compiles from text.',
  tempo: 120,
  synth: 'sawtooth',
  synthMorph: 0.35,
  synthBend: 0.12,
  pattern: ['A3', null, 'C4', 'E4', 'G4', null, 'E4', 'C4'],
  filter: 900,
  release: 0.3,
  crossfader: 50,
  deckA: demoTracks.midnight,
  deckB: demoTracks.skyline,
  visuals: 'prism',
  sections: ['intro', 'groove'],
}

const fallbackPhysics: PhysicsModel = {
  harmonicTilt: 1,
  bendResponse: 1,
  oddEvenBias: 0,
  cutoffTracking: 1,
  brightnessComp: 0.2,
  releaseScaling: 1,
  transientSharpness: 0.15,
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))

const INDENT_UNIT = '  '

const parseTrackValue = (value: string, fallback: Track): Track => {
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

const normalizeArgument = (value: string) => {
  const trimmed = value.trim()
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1)
  }

  return trimmed
}

const parseCallLine = (rawLine: string) => {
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

const parsePhysicsScript = (script: string): PhysicsModel => {
  const physics = { ...fallbackPhysics }

  script.split('\n').forEach((rawLine) => {
    const line = rawLine.trim()
    if (!line || line.startsWith('//') || line.endsWith('{') || line === '}') {
      return
    }

    const { command, value } = parseCallLine(line)
    const numeric = Number(value)
    if (!Number.isFinite(numeric)) {
      return
    }

    switch (command) {
      case 'harmonicTilt':
        physics.harmonicTilt = clamp(numeric, 0, 2)
        break
      case 'bendResponse':
        physics.bendResponse = clamp(numeric, 0, 2)
        break
      case 'oddEvenBias':
        physics.oddEvenBias = clamp(numeric, -1, 1)
        break
      case 'cutoffTracking':
        physics.cutoffTracking = clamp(numeric, 0.25, 2)
        break
      case 'brightnessComp':
        physics.brightnessComp = clamp(numeric, 0, 1)
        break
      case 'releaseScaling':
        physics.releaseScaling = clamp(numeric, 0.25, 2)
        break
      case 'transientSharpness':
        physics.transientSharpness = clamp(numeric, 0, 1)
        break
      default:
        break
    }
  })

  return physics
}

const parseStorySceneArgs = (value: string) => {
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

const parseLayerPatch = (script: string): LayerPatch => {
  const patch: LayerPatch = {}

  script.split('\n').forEach((rawLine) => {
    const line = rawLine.trim()
    if (!line || line.startsWith('//')) {
      return
    }

    const { command, value: rest } = parseCallLine(line)
    switch (command) {
      case 'notes':
        patch.notes = rest
        break
      case 'synth': {
        const synthArgs = parseSynthArgs(rest)
        patch.synth = synthArgs.waveform
        patch.synthMorph = synthArgs.morph
        patch.synthBend = synthArgs.bend
        break
      }
      case 'pattern':
        patch.pattern = rest
          .split(/\s+/)
          .map((token) => (token === '-' ? null : token))
          .slice(0, 16)
        break
      case 'filter':
        patch.filter = clamp(Number(rest) || fallbackScene.filter, 180, 2400)
        break
      case 'release':
        patch.release = clamp(Number(rest) || fallbackScene.release, 0.08, 1.8)
        break
      case 'mix':
        patch.crossfader = clamp(Number(rest) || fallbackScene.crossfader, 0, 100)
        break
      case 'deckA':
        patch.deckA = parseTrackValue(rest, fallbackScene.deckA)
        break
      case 'deckB':
        patch.deckB = parseTrackValue(rest, fallbackScene.deckB)
        break
      case 'visuals':
        patch.visuals = rest
        break
      default:
        break
    }
  })

  return patch
}

const extractBlock = (script: string, headerPattern: RegExp) => {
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
  }
}

const parseProjectScript = (script: string): ProjectModel => {
  const scoreBlock = extractBlock(script, /^score\(/)
  const storyBlock = extractBlock(script, /^story\(/)
  const scoreHeader = scoreBlock ? parseCallLine(scoreBlock.header.slice(0, -1).trim()) : null
  const storyHeader = storyBlock ? parseCallLine(storyBlock.header.slice(0, -1).trim()) : null

  const parsedScene = parseScript(scoreBlock?.body ?? script)
  const scenes: StoryScene[] = []
  const layers: LayerPatchMap = {}
  let scoreName = normalizeArgument(scoreHeader?.value ?? parsedScene.title).trim() || 'main_score'

  storyBlock?.body.split('\n').forEach((rawLine) => {
    const line = rawLine.trim()
    if (!line || line.startsWith('//')) {
      return
    }

    const { command, value } = parseCallLine(line)
    if (command === 'use' && value) {
      scoreName = normalizeArgument(value).trim() || scoreName
    }
    if (command === 'scene') {
      scenes.push(parseStorySceneArgs(value))
    }
  })

  script.split('\n').forEach((rawLine) => {
    const trimmed = rawLine.trim()
    if (!trimmed.startsWith('layer(') || !trimmed.endsWith('{')) {
      return
    }

    const header = parseCallLine(trimmed.slice(0, -1).trim())
    const block = extractBlock(script, new RegExp(`^layer\\(${header.value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\)`))
    if (block) {
      layers[header.value] = parseLayerPatch(block.body)
    }
  })

  return {
    scoreName,
    scene: parsedScene,
    layers,
    story: {
      title: storyHeader?.value || 'Story Arc',
      scenes: scenes.length
        ? scenes
        : [
            { id: 'intro', label: 'intro', bars: 8, tone: 'ember_walk', layer: 'intro_bed' },
            { id: 'drop', label: 'drop', bars: 16, tone: 'ignition', layer: 'chorus_open' },
          ],
    },
  }
}

const getStoryTimeline = (story: ProjectModel['story']) => {
  const timeline: Array<StoryScene & { start: number; end: number }> = []
  let cursor = 0
  story.scenes.forEach((storyScene) => {
    timeline.push({ ...storyScene, start: cursor, end: cursor + storyScene.bars })
    cursor += storyScene.bars
  })
  return timeline
}

const getActiveStoryState = (story: ProjectModel['story'], transportBars: number) => {
  const timeline = getStoryTimeline(story)
  const activeScene = timeline.find((entry) => transportBars >= entry.start && transportBars < entry.end)
    ?? timeline.at(-1)
    ?? { id: 'intro', label: 'intro', bars: 8, tone: 'ember_walk', layer: 'intro_bed', start: 0, end: 8 }
  const totalBars = Math.max(timeline.at(-1)?.end ?? activeScene.end, 1)
  const localBar = clamp(transportBars - activeScene.start, 0, Math.max(activeScene.bars - 1, 0))
  const sceneProgress = activeScene.bars > 1 ? localBar / (activeScene.bars - 1) : 1
  const songProgress = clamp(transportBars / totalBars, 0, 1)
  return { timeline, activeScene, totalBars, localBar, sceneProgress, songProgress }
}

const rotatePattern = (pattern: Array<string | null>, shift: number) => {
  if (!pattern.length) {
    return pattern
  }

  const normalizedShift = ((shift % pattern.length) + pattern.length) % pattern.length
  return pattern.map((_, index) => pattern[(index - normalizedShift + pattern.length) % pattern.length] ?? null)
}

const liftPattern = (pattern: Array<string | null>, amount: number) =>
  pattern.map((step) => {
    if (!step) {
      return step
    }

    const match = step.match(/^([A-G]#?)(\d)$/)
    if (!match) {
      return step
    }

    const octave = clamp(Number(match[2]) + amount, 1, 7)
    return `${match[1]}${octave}`
  })

const deriveSceneForStory = (
  baseScene: Scene,
  activeScene: StoryScene & { start: number; end: number },
  layers: LayerPatchMap,
  sceneProgress: number,
) => {
  const nextScene: Scene = {
    ...baseScene,
    pattern: [...baseScene.pattern],
    sections: [...baseScene.sections],
  }

  const layerPatch = layers[activeScene.layer]
  if (layerPatch) {
    if (layerPatch.notes) nextScene.notes = layerPatch.notes
    if (layerPatch.synth) nextScene.synth = layerPatch.synth
    if (typeof layerPatch.synthMorph === 'number') nextScene.synthMorph = layerPatch.synthMorph
    if (typeof layerPatch.synthBend === 'number') nextScene.synthBend = layerPatch.synthBend
    if (layerPatch.pattern) nextScene.pattern = [...layerPatch.pattern]
    if (typeof layerPatch.filter === 'number') nextScene.filter = layerPatch.filter
    if (typeof layerPatch.release === 'number') nextScene.release = layerPatch.release
    if (typeof layerPatch.crossfader === 'number') nextScene.crossfader = layerPatch.crossfader
    if (layerPatch.deckA) nextScene.deckA = layerPatch.deckA
    if (layerPatch.deckB) nextScene.deckB = layerPatch.deckB
    if (layerPatch.visuals) nextScene.visuals = layerPatch.visuals
  }

  if (activeScene.label.toLowerCase().includes('verse_b')) {
    nextScene.pattern = rotatePattern(nextScene.pattern, 1)
  }

  if (activeScene.label.toLowerCase().includes('chorus')) {
    nextScene.filter = clamp(nextScene.filter + sceneProgress * 120, 180, 2400)
  }

  if (activeScene.label.toLowerCase().includes('final')) {
    nextScene.pattern = liftPattern(nextScene.pattern, 1)
  }

  nextScene.notes = `${baseScene.notes} Now in ${activeScene.label}, using ${activeScene.layer}.`
  return nextScene
}

function parseNamedArgs(value: string) {
  return value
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
}

const parseSynthArgs = (value: string) => {
  const parts = value
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)

  const base = parts[0]
  const named = parseNamedArgs(parts.slice(1).join(','))

  return {
    waveform:
      base === 'sine' || base === 'square' || base === 'triangle' || base === 'sawtooth'
        ? base
        : fallbackScene.synth,
    morph: clamp(Number(named.morph) || fallbackScene.synthMorph, 0, 1),
    bend: clamp(Number(named.bend) || fallbackScene.synthBend, -1, 1),
  }
}

const parseScript = (script: string): Scene => {
  const scene: Scene = { ...fallbackScene }
  const sections: string[] = []

  script.split('\n').forEach((rawLine) => {
    const line = rawLine.trim()
    if (!line || line.startsWith('//')) {
      return
    }

    const { command, value: rest } = parseCallLine(line)

    switch (command) {
      case 'title':
        scene.title = rest || scene.title
        break
      case 'notes':
        scene.notes = rest || scene.notes
        break
      case 'tempo':
        scene.tempo = clamp(Number(rest) || scene.tempo, 60, 180)
        break
      case 'synth':
        {
          const synthArgs = parseSynthArgs(rest)
          scene.synth = synthArgs.waveform
          scene.synthMorph = synthArgs.morph
          scene.synthBend = synthArgs.bend
        }
        break
      case 'pattern':
        scene.pattern = rest
          .split(/\s+/)
          .map((token) => (token === '-' ? null : token))
          .slice(0, 16)
        break
      case 'filter':
        scene.filter = clamp(Number(rest) || scene.filter, 180, 2400)
        break
      case 'release':
        scene.release = clamp(Number(rest) || scene.release, 0.08, 1.8)
        break
      case 'mix':
        scene.crossfader = clamp(Number(rest) || scene.crossfader, 0, 100)
        break
      case 'deckA':
        scene.deckA = parseTrackValue(rest, scene.deckA)
        break
      case 'deckB':
        scene.deckB = parseTrackValue(rest, scene.deckB)
        break
      case 'visuals':
        scene.visuals = rest || scene.visuals
        break
      case 'section':
        if (rest) {
          sections.push(rest)
        }
        break
      default:
        break
    }
  })

  scene.sections = sections.length ? sections : scene.sections
  return scene
}

const knownCommands = new Set([
  'score',
  'story',
  'use',
  'scene',
  'title',
  'notes',
  'tempo',
  'synth',
  'pattern',
  'filter',
  'release',
  'mix',
  'deckA',
  'deckB',
  'visuals',
  'section',
])

const commandInfo: Record<string, CommandInfo> = {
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

const summarizeOptions = (command: string) => {
  if (command === 'synth') {
    return 'sawtooth, morph:0.35, bend:0.12  |  square, morph:0.2, bend:-0.1'
  }

  const info = commandInfo[command]
  if (!info?.options?.length) {
    return ''
  }

  return info.options
    .map((option) => `${option.value}: ${option.description}`)
    .join(INDENT_UNIT)
}

const replaceOrAppendCall = (source: string, command: string, value: string) => {
  const needsQuotes = quotedCommands.has(command)
  const renderedValue = needsQuotes ? `"${value}"` : value
  const replacement = `${command}(${renderedValue})`
  const matcher = new RegExp(`^\\s*${command}\\((.*)\\)\\s*$`, 'm')

  if (matcher.test(source)) {
    return source.replace(matcher, replacement)
  }

  return `${source.trimEnd()}\n${replacement}`
}

const buildSynthCall = (scene: Scene) =>
  `synth(${scene.synth}, morph:${scene.synthMorph.toFixed(2)}, bend:${scene.synthBend.toFixed(2)})`

const buildCustomPartials = (scene: Scene, physics: PhysicsModel) => {
  const partials = Array.from({ length: 12 }, (_, index) => {
    const harmonic = index + 1
    const base =
      scene.synth === 'sine'
        ? harmonic === 1
          ? 1
          : 0
        : scene.synth === 'triangle'
          ? harmonic % 2 === 1
            ? 1 / (harmonic * harmonic)
            : 0
          : scene.synth === 'square'
            ? harmonic % 2 === 1
              ? 1 / harmonic
              : 0
            : 1 / harmonic

    const oddEvenSkew =
      harmonic % 2 === 0
        ? 1 - physics.oddEvenBias * 0.45
        : 1 + physics.oddEvenBias * 0.45
    const morphBoost =
      scene.synth === 'sawtooth'
        ? scene.synthMorph * physics.harmonicTilt * (harmonic / 12)
        : scene.synthMorph * physics.harmonicTilt * 0.35
    const bendBias = 1 + scene.synthBend * physics.bendResponse * ((harmonic - 6) / 6)
    return clamp(base * oddEvenSkew * (1 + morphBoost) * bendBias, 0, 1)
  })

  partials[0] = Math.max(partials[0], 0.8)
  return partials
}

const quotedCommands = new Set(['title', 'notes', 'pattern'])

const physicsCommandTargets: Partial<Record<string, string>> = {
  synth: 'synthPhysics',
  filter: 'filterPhysics',
  release: 'envelopePhysics',
}

const getLineIndexAtCursor = (source: string, cursor: number) =>
  source.slice(0, Math.max(cursor, 0)).split('\n').length - 1

const getLineAtCursor = (source: string, cursor: number) => {
  const lines = source.split('\n')
  const lineIndex = getLineIndexAtCursor(source, cursor)
  return {
    lineIndex,
    rawLine: lines[lineIndex] ?? '',
  }
}

const getActiveCommandAtCursor = (source: string, cursor: number) => {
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

const getCompletionContextAtCursor = (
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
  const quoteOffset =
    argumentRaw.startsWith('"') || argumentRaw.startsWith("'") ? 1 : 0
  const query = normalizeArgument(argumentRaw).trim()

  return {
    command,
    query,
    replaceFrom: lineStart + openParen + 1 + quoteOffset,
    replaceTo: lineStart + argumentEnd - quoteOffset,
  }
}

const findBracePair = (source: string, cursor: number) => {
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

  for (
    let index = braceIndex;
    direction > 0 ? index < source.length : index >= 0;
    index += direction
  ) {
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

const getLineIndent = (line: string) => line.match(/^\s*/)?.[0] ?? ''

const insertEditorText = (
  value: string,
  selectionStart: number,
  selectionEnd: number,
  insertion: string,
) => {
  const nextValue = value.slice(0, selectionStart) + insertion + value.slice(selectionEnd)
  const nextCursor = selectionStart + insertion.length
  return { nextValue, nextCursor }
}

const replaceCallAtCursor = (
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

const renderIndent = (rawLine: string) => {
  const indent = rawLine.match(/^\s+/)?.[0]
  return indent ? <span className="code-indent">{indent}</span> : null
}

const formatMusicScript = (source: string) => {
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

const getFoldBlocks = (source: string) => {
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
        const label = command === 'layer' || command === 'score' ? `${command}(${value})` : command === 'story' ? `story(${value})` : command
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

const getCollapsedHiddenLines = (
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

const getLineUsage = (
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
        inUse = parseStorySceneArgs(value).id === activeSceneId
      } else {
        inUse = command === 'story'
      }
    }

    usage.set(index, inUse)
  })

  return usage
}

const renderCodeLine = (
  rawLine: string,
  index: number,
  activePatternStep: number | null,
  activeSceneId: string | null,
  lineStart: number,
  matchingBraces: Set<number> | null,
  activeLineIndex: number | null,
  hoveredLineIndex: number | null,
  jumpableLineIndex: number | null,
  lineUsage: Map<number, boolean>,
) => {
  const trimmed = rawLine.trim()
  const inUse = lineUsage.get(index) ?? false
  const isJumpable = index === jumpableLineIndex
  const lineStateClass = [
    inUse ? 'in-use' : 'out-of-use',
    index === activeLineIndex ? 'function-line active' : '',
    index === hoveredLineIndex ? 'function-line hovered' : '',
    isJumpable ? 'function-line jumpable' : '',
  ]
    .filter(Boolean)
    .join(' ')

  if (!trimmed) {
    return (
      <div key={`code-${index}`} className={`code-line ${lineStateClass}`}>
        <span className="code-faint">{' '}</span>
      </div>
    )
  }

  if (trimmed.startsWith('//')) {
    return (
      <div key={`code-${index}`} className={`code-line ${lineStateClass}`}>
        {renderIndent(rawLine)}
        <span className="code-comment">{rawLine}</span>
      </div>
    )
  }

  if (trimmed === '{' || trimmed === '}') {
    return (
      <div key={`code-${index}`} className={`code-line ${lineStateClass}`}>
        {renderIndent(rawLine)}
        <span className={`code-punct ${matchingBraces?.has(lineStart + rawLine.indexOf(trimmed)) ? 'brace-match' : ''}`}>
          {trimmed}
        </span>
      </div>
    )
  }

  if (trimmed.endsWith('{')) {
    const { command, value } = parseCallLine(trimmed.slice(0, -1).trim())
    const braceIndex = lineStart + rawLine.lastIndexOf('{')
    return (
      <div key={`code-${index}`} className={`code-line ${lineStateClass}`}>
        {renderIndent(rawLine)}
        <span className={`code-keyword ${command === 'layer' && isJumpable ? 'code-link' : ''}`}>
          {command}
        </span>
        <span className="code-punct">(</span>
        <span
          className={`${command === 'story' ? 'code-string' : 'code-value'} ${
            command === 'layer' && isJumpable ? 'code-link' : ''
          }`}
        >
          {value}
        </span>
        <span className="code-punct">) </span>
        <span className={`code-punct ${matchingBraces?.has(braceIndex) ? 'brace-match' : ''}`}>{'{'}</span>
      </div>
    )
  }

  const { command, value } = parseCallLine(rawLine)
  if (knownCommands.has(command)) {
    const needsQuotes = quotedCommands.has(command)
    const isPattern = command === 'pattern'
    const patternSegments = isPattern ? value.match(/\s+|[^\s]+/g) ?? [] : []
    const isStoryScene = command === 'scene'
    const parsedStoryScene = isStoryScene ? parseStorySceneArgs(value) : null
    return (
      <div
        key={`code-${index}`}
        className={`code-line ${parsedStoryScene?.id === activeSceneId ? 'story-line active' : ''} ${lineStateClass}`}
      >
        {renderIndent(rawLine)}
        <span
          className={`code-keyword ${
            isJumpable && Boolean(physicsCommandTargets[command]) ? 'code-link' : ''
          }`}
        >
          {command}
        </span>
        <span className="code-punct">(</span>
        {needsQuotes ? <span className="code-string">"</span> : null}
        {isPattern ? (
          <span className="code-pattern">
            {(() => {
              let noteIndex = 0
              return patternSegments.map((segment, segmentIndex) => {
                if (/^\s+$/.test(segment)) {
                  return <span key={`pattern-space-${segmentIndex}`}>{segment}</span>
                }

                const isActive = inUse && activePatternStep === noteIndex
                noteIndex += 1
                return (
                  <span
                    key={`${segment}-${segmentIndex}`}
                    className={`code-pattern-token ${isActive ? 'active' : ''} ${
                      segment === '-' ? 'rest' : ''
                    }`}
                  >
                    {segment}
                  </span>
                )
              })
            })()}
          </span>
        ) : command === 'use' ? (
          <span className={`${needsQuotes ? 'code-string' : 'code-value'} ${isJumpable ? 'code-link' : ''}`}>
            {value}
          </span>
        ) : command === 'scene' && parsedStoryScene ? (
          <>
            <span className="code-value">{parsedStoryScene.label}</span>
            <span className="code-punct">, </span>
            <span className={`code-value ${isJumpable ? 'code-link' : ''}`}>
              {`layer:${parsedStoryScene.layer}`}
            </span>
            <span className="code-punct">, </span>
            <span className="code-value">{`bars:${parsedStoryScene.bars}`}</span>
            <span className="code-punct">, </span>
            <span className="code-value">{`tone:${parsedStoryScene.tone}`}</span>
          </>
        ) : (
          <span className={needsQuotes ? 'code-string' : 'code-value'}>{value}</span>
        )}
        {needsQuotes ? <span className="code-string">"</span> : null}
        <span className="code-punct">)</span>
      </div>
    )
  }

  return (
    <div key={`code-${index}`} className={`code-line ${lineStateClass}`}>
      {renderIndent(rawLine)}
      <span className="code-plain">{rawLine.trimStart()}</span>
    </div>
  )
}

const renderDefinitionLine = (rawLine: string, index: number) => {
  const trimmed = rawLine.trim()

  if (!trimmed) {
    return (
      <div key={`def-${index}`} className="code-line">
        <span className="code-faint">{' '}</span>
      </div>
    )
  }

  if (trimmed === '{' || trimmed === '}') {
    return (
      <div key={`def-${index}`} className="code-line">
        {renderIndent(rawLine)}
        <span className="code-punct">{trimmed}</span>
      </div>
    )
  }

  if (trimmed.endsWith('{')) {
    const header = trimmed.slice(0, -1).trim()
    return (
      <div key={`def-${index}`} className="code-line">
        {renderIndent(rawLine)}
        <span className="code-keyword">{header}</span>
        <span className="code-punct"> {'{'}</span>
      </div>
    )
  }

  const { command, value } = parseCallLine(rawLine)
  return (
    <div key={`def-${index}`} className="code-line">
      {renderIndent(rawLine)}
      {command ? (
        <>
          <span className="code-keyword">{command}</span>
          <span className="code-punct">(</span>
          <span className="code-value">{value}</span>
          <span className="code-punct">)</span>
        </>
      ) : (
        <span className="code-plain">{rawLine.trimStart()}</span>
      )}
    </div>
  )
}

const FunctionViz = ({
  command,
  scene,
  physics,
  onSynthShapeChange,
}: {
  command: string
  scene: Scene
  physics: PhysicsModel
  onSynthShapeChange?: (nextMorph: number, nextBend: number) => void
}) => {
  if (command === 'pattern') {
    return (
      <div className="function-viz pattern-viz" aria-hidden="true">
        {scene.pattern.map((step, index) => (
          <span
            key={`${step ?? 'rest'}-${index}`}
            className={step ? 'viz-step-on' : 'viz-step-off'}
            style={{
              height: step
                ? `calc(26px + var(--synth-level, 0) * 34px + ${(index % 3) * 10}px)`
                : '10px',
            }}
          />
        ))}
      </div>
    )
  }

  if (command === 'filter') {
    return (
      <div className="function-viz filter-viz" aria-hidden="true">
        <div className="filter-band" />
        <div
          className="filter-marker"
          style={{
            left: `${((scene.filter - 180) / (2400 - 180)) * 100}%`,
            height: 'calc(28px + var(--synth-level, 0) * 24px)',
          }}
        />
      </div>
    )
  }

  if (command === 'release') {
    return (
      <div className="function-viz release-viz" aria-hidden="true">
        <div className="release-hit" />
        <div
          className="release-tail"
          style={{
            width: `${20 + (scene.release / 1.8) * 80}%`,
            opacity: 'calc(0.45 + var(--synth-level, 0) * 0.55)',
          }}
        />
      </div>
    )
  }

  if (command === 'mix') {
    return (
      <div className="function-viz mix-viz" aria-hidden="true">
        <div
          style={{
            width: `${100 - scene.crossfader}%`,
            opacity: 'calc(0.35 + var(--deck-a-level, 0) * 0.9)',
          }}
        >
          A
        </div>
        <div
          style={{
            width: `${scene.crossfader}%`,
            opacity: 'calc(0.35 + var(--deck-b-level, 0) * 0.9)',
          }}
        >
          B
        </div>
      </div>
    )
  }

  if (command === 'synth') {
    const partials = buildCustomPartials(scene, physics)
    const points = Array.from({ length: 48 }, (_, index) => {
      const x = index / 47
      let y = 0
      partials.forEach((amplitude, harmonicIndex) => {
        y += amplitude * Math.sin(2 * Math.PI * (harmonicIndex + 1) * x)
      })
      return `${(x * 100).toFixed(2)}%, ${(50 - y * 12).toFixed(2)}%`
    }).join(', ')
    const harmonicPoints = partials.map((amplitude, index) => {
      const x = index / Math.max(partials.length - 1, 1)
      const y = 1 - amplitude
      return `${(x * 100).toFixed(2)},${(y * 100).toFixed(2)}`
    }).join(' ')
    const shapeX = ((scene.synthBend + 1) / 2) * 100
    const shapeY = (1 - scene.synthMorph) * 100

    const updateShapeFromPointer = (clientX: number, clientY: number, element: HTMLDivElement) => {
      const rect = element.getBoundingClientRect()
      const normalizedX = clamp((clientX - rect.left) / rect.width, 0, 1)
      const normalizedY = clamp((clientY - rect.top) / rect.height, 0, 1)
      const nextMorph = clamp(1 - normalizedY, 0, 1)
      const nextBend = clamp(normalizedX * 2 - 1, -1, 1)
      onSynthShapeChange?.(Number(nextMorph.toFixed(2)), Number(nextBend.toFixed(2)))
    }

    return (
      <div className="function-viz synth-viz">
        <div className="synth-wave-shell" aria-hidden="true">
          <span
            className={`wave wave-${scene.synth}`}
            style={{
              transform: 'scaleY(calc(0.72 + var(--synth-level, 0) * 0.9))',
              opacity: 'calc(0.5 + var(--synth-level, 0) * 0.5)',
              clipPath: `polygon(0 100%, ${points}, 100% 100%)`,
            }}
          ></span>
        </div>
        <div
          className="harmonic-shaper"
          role="slider"
          aria-label="Morph and bend shaper"
          aria-valuetext={`morph ${scene.synthMorph.toFixed(2)}, bend ${scene.synthBend.toFixed(2)}`}
          tabIndex={0}
          onPointerDown={(event) => {
            const element = event.currentTarget
            element.setPointerCapture(event.pointerId)
            updateShapeFromPointer(event.clientX, event.clientY, element)
          }}
          onPointerMove={(event) => {
            if ((event.buttons & 1) !== 1) {
              return
            }
            updateShapeFromPointer(event.clientX, event.clientY, event.currentTarget)
          }}
          onKeyDown={(event) => {
            if (!onSynthShapeChange) {
              return
            }

            const step = event.shiftKey ? 0.08 : 0.03
            if (event.key === 'ArrowUp') {
              event.preventDefault()
              onSynthShapeChange(clamp(scene.synthMorph + step, 0, 1), scene.synthBend)
            } else if (event.key === 'ArrowDown') {
              event.preventDefault()
              onSynthShapeChange(clamp(scene.synthMorph - step, 0, 1), scene.synthBend)
            } else if (event.key === 'ArrowRight') {
              event.preventDefault()
              onSynthShapeChange(scene.synthMorph, clamp(scene.synthBend + step * 2, -1, 1))
            } else if (event.key === 'ArrowLeft') {
              event.preventDefault()
              onSynthShapeChange(scene.synthMorph, clamp(scene.synthBend - step * 2, -1, 1))
            }
          }}
        >
          <div className="harmonic-grid" aria-hidden="true" />
          <svg
            className="harmonic-plot"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <polyline
              className="harmonic-curve"
              points={harmonicPoints}
            />
          </svg>
          <div
            className="shape-handle"
            style={{ left: `${shapeX}%`, top: `${shapeY}%` }}
            aria-hidden="true"
          />
          <div className="shape-readout" aria-hidden="true">
            <span>{`morph ${scene.synthMorph.toFixed(2)}`}</span>
            <span>{`bend ${scene.synthBend.toFixed(2)}`}</span>
          </div>
        </div>
      </div>
    )
  }

  return null
}

const inferMood = (scene: Scene): Mood => {
  if (scene.tempo >= 126 || scene.visuals.includes('laser')) {
    return 'euphoric'
  }

  if (scene.release >= 0.8 || scene.synth === 'triangle') {
    return 'cinematic'
  }

  if (scene.synth === 'square' || scene.filter > 1200) {
    return 'hypnotic'
  }

  return 'warm'
}

const analyzeScene = (scene: Scene): Analysis => {
  const activeNotes = scene.pattern.filter(Boolean)
  const uniqueNotes = new Set(activeNotes)
  const density = activeNotes.length / Math.max(scene.pattern.length, 1)
  const patternEntropy = uniqueNotes.size / Math.max(activeNotes.length, 1)
  const complexity = clamp(
    Math.round(
      density * 40 +
        patternEntropy * 30 +
        Math.min(scene.sections.length, 5) * 8 +
        (scene.deckA.id !== scene.deckB.id ? 10 : 0),
    ),
    12,
    100,
  )

  const mood = inferMood(scene)
  const diagnostics: Diagnostic[] = []
  const suggestions: Suggestion[] = []

  if (scene.sections.length < 3) {
    diagnostics.push({
      tone: 'warn',
      message: 'The scene is structurally thin. Add more `section` blocks for a stronger performance arc.',
    })
    suggestions.push({
      label: 'Add arrangement arc',
      patch: '\nsection bridge\nsection finale',
      reason: 'More sections help the interface generate a richer narrative and transition map.',
    })
  }

  if (density < 0.45) {
    diagnostics.push({
      tone: 'info',
      message: 'The pattern is sparse. That can feel elegant, but a denser phrase would make the booth feel more alive.',
    })
    suggestions.push({
      label: 'Densify groove',
      patch: '\npattern A3 C4 E4 G4 A4 G4 E4 C4',
      reason: 'A denser pattern will increase visual energy and rhythmic motion.',
    })
  }

  if (scene.notes === fallbackScene.notes) {
    diagnostics.push({
      tone: 'info',
      message: 'The notes field still reads like a placeholder. Describing intent helps the UI infer mood and next moves.',
    })
    suggestions.push({
      label: 'Describe the set',
      patch: '\nnotes Late-night club pressure with a melodic lift in the drop.',
      reason: 'The system can surface more specific guidance when the scene has clearer intent.',
    })
  }

  if (scene.crossfader < 25 || scene.crossfader > 75) {
    diagnostics.push({
      tone: 'warn',
      message: 'The mix is heavily weighted to one deck. That is dramatic, but it reduces the blend intelligence.',
    })
  }

  if (scene.deckA.id === scene.deckB.id) {
    suggestions.push({
      label: 'Contrast the decks',
      patch: '\ndeckB demo:bloom',
      reason: 'Different source material gives the mixer a stronger identity.',
    })
  }

  if (!scene.visuals.includes('laser') && !scene.visuals.includes('prism')) {
    suggestions.push({
      label: 'Push the visuals',
      patch: '\nvisuals prism laser bloom',
      reason: 'Richer visual keywords give the generative panels a sharper personality.',
    })
  }

  const intent =
    mood === 'euphoric'
      ? 'Building a high-energy peak-time set with bright movement and forward momentum.'
      : mood === 'cinematic'
        ? 'Building a spacious scene with longer tails and a wider emotional frame.'
        : mood === 'hypnotic'
          ? 'Building a locked-in groove that favors repetition, pressure, and mechanical focus.'
          : 'Building a warm, melodic scene with gentle drive and approachable texture.'

  const narrative = [
    `${scene.title} reads as a ${mood} piece at ${scene.tempo} BPM.`,
    `The phrase uses ${activeNotes.length} active notes across ${scene.sections.length} named sections.`,
    `Deck balance is ${Math.round(clamp((100 - scene.crossfader) / 50, 0, 1) * 100)} / ${Math.round(
      clamp(scene.crossfader / 50, 0, 1) * 100,
    )}, so the mix leans ${scene.crossfader > 55 ? 'toward B' : scene.crossfader < 45 ? 'toward A' : 'centered'}.`,
  ]

  return {
    mood,
    density,
    complexity,
    patternEntropy,
    intent,
    diagnostics,
    suggestions,
    narrative,
    genome: [
      { label: 'Mood', value: mood },
      { label: 'Density', value: `${Math.round(density * 100)}%` },
      { label: 'Complexity', value: `${complexity}` },
      { label: 'Variation', value: `${Math.round(patternEntropy * 100)}%` },
      { label: 'Visual DNA', value: scene.visuals || 'minimal' },
      { label: 'Deck Pair', value: `${scene.deckA.title} / ${scene.deckB.title}` },
    ],
  }
}

function App() {
  const [script, setScript] = useState(defaultScript)
  const [physicsScript, setPhysicsScript] = useState(defaultPhysicsScript)
  const [isPlaying, setIsPlaying] = useState(false)
  const [activeCommand, setActiveCommand] = useState('tempo')
  const [cursorPosition, setCursorPosition] = useState(0)
  const [hoveredLineIndex, setHoveredLineIndex] = useState<number | null>(null)
  const [modifierPressed, setModifierPressed] = useState(false)
  const [editorFocused, setEditorFocused] = useState(false)
  const [collapsedScriptBlocks, setCollapsedScriptBlocks] = useState<Set<string>>(new Set())
  const [collapsedPhysicsBlocks, setCollapsedPhysicsBlocks] = useState<Set<string>>(new Set())
  const [transportReadout, setTransportReadout] = useState('1:1:0')
  const [sceneEvents, setSceneEvents] = useState<Array<{ bar: number; scene: string; layer: string }>>([])
  const [editorScrollTop, setEditorScrollTop] = useState(0)
  const [physicsScrollTop, setPhysicsScrollTop] = useState(0)
  const [completionIndex, setCompletionIndex] = useState(0)
  const [completionPinned, setCompletionPinned] = useState(false)
  const [currentPatternStep, setCurrentPatternStep] = useState<number | null>(null)
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [transportBars, setTransportBars] = useState(0)

  const visualizerRef = useRef<HTMLCanvasElement | null>(null)
  const editorRef = useRef<HTMLTextAreaElement | null>(null)
  const mirrorRef = useRef<HTMLPreElement | null>(null)
  const editorShellRef = useRef<HTMLDivElement | null>(null)
  const physicsEditorRef = useRef<HTMLTextAreaElement | null>(null)
  const physicsMirrorRef = useRef<HTMLPreElement | null>(null)
  const synthRef = useRef<Tone.PolySynth | null>(null)
  const filterRef = useRef<Tone.Filter | null>(null)
  const sequenceRef = useRef<Tone.Sequence<number> | null>(null)
  const deckAudioRef = useRef<Record<DeckId, HTMLAudioElement | null>>({ A: null, B: null })
  const deckSourceNodeRef = useRef<Record<DeckId, MediaElementAudioSourceNode | null>>({
    A: null,
    B: null,
  })
  const deckGainNodeRef = useRef<Record<DeckId, GainNode | null>>({ A: null, B: null })
  const deckAnalyserRef = useRef<Record<DeckId, AnalyserNode | null>>({ A: null, B: null })
  const synthAnalyserRef = useRef<Tone.Analyser | null>(null)
  const synthStepRef = useRef(0)
  const autoplayBlockedRef = useRef(false)
  const deckSourceRef = useRef<Record<DeckId, string>>({ A: '', B: '' })
  const engineReadyRef = useRef(false)
  const lastSceneEventRef = useRef<string>('')

  const project = useMemo(() => parseProjectScript(script), [script])
  const baseScene = project.scene
  const physics = useMemo(() => parsePhysicsScript(physicsScript), [physicsScript])
  const story = project.story
  const scriptFoldBlocks = useMemo(() => getFoldBlocks(script), [script])
  const physicsFoldBlocks = useMemo(() => getFoldBlocks(physicsScript), [physicsScript])
  const hiddenScriptLines = useMemo(
    () => getCollapsedHiddenLines(scriptFoldBlocks, collapsedScriptBlocks, editorFocused),
    [collapsedScriptBlocks, editorFocused, scriptFoldBlocks],
  )
  const hiddenPhysicsLines = useMemo(
    () => getCollapsedHiddenLines(physicsFoldBlocks, collapsedPhysicsBlocks, editorFocused),
    [collapsedPhysicsBlocks, editorFocused, physicsFoldBlocks],
  )
  const storyState = useMemo(() => getActiveStoryState(story, transportBars), [story, transportBars])
  const scene = useMemo(
    () => deriveSceneForStory(baseScene, storyState.activeScene, project.layers, storyState.sceneProgress),
    [baseScene, project.layers, storyState],
  )
  const analysis = useMemo(() => analyzeScene(scene), [scene])
  const matchingBraces = useMemo(() => findBracePair(script, cursorPosition), [cursorPosition, script])
  const lineUsage = useMemo(
    () =>
      getLineUsage(
        script,
        project.scoreName,
        storyState.activeScene.id,
        storyState.activeScene.layer,
        project.layers[storyState.activeScene.layer],
      ),
    [project.layers, project.scoreName, script, storyState.activeScene.id, storyState.activeScene.layer],
  )
  const activeLineIndex = useMemo(() => getLineIndexAtCursor(script, cursorPosition), [cursorPosition, script])
  const navigableLineIndex = useMemo(() => {
    const activeLine = hoveredLineIndex ?? activeLineIndex
    if (!modifierPressed || activeLine === null) {
      return null
    }

    const line = script.split('\n')[activeLine] ?? ''
    const { command } = parseCallLine(line.trim())
    return command === 'use' || command === 'scene' || Boolean(physicsCommandTargets[command])
      ? activeLine
      : null
  }, [activeLineIndex, hoveredLineIndex, modifierPressed, script])
  const editorProgress = useMemo(() => {
    const lines = script.split('\n')
    const totalLines = Math.max(lines.length - 1, 1)
    const scoreLineIndex = lines.findIndex((line) => line.trim().startsWith(`score(${project.scoreName})`))
    const activeSceneLineIndex = lines.findIndex((line) => {
      const trimmed = line.trim()
      return trimmed.startsWith(`scene(${storyState.activeScene.label},`) || trimmed.startsWith(`scene(${storyState.activeScene.id},`)
    })

    return {
      scoreTop: scoreLineIndex >= 0 ? scoreLineIndex / totalLines : 0,
      sceneTop: activeSceneLineIndex >= 0 ? activeSceneLineIndex / totalLines : 0.5,
      songProgress: storyState.songProgress,
    }
  }, [project.scoreName, script, storyState])
  const highlightedPhysics = useMemo(
    () =>
      physicsScript
        .split('\n')
        .filter((_, index) => !hiddenPhysicsLines.has(index))
        .map((line, index) => renderDefinitionLine(line, index)),
    [hiddenPhysicsLines, physicsScript],
  )
  const highlightedCode = useMemo(() => {
    const activeStorySceneId = storyState.activeScene.id
    let lineStart = 0
    return script.split('\n').flatMap((line, index) => {
      if (hiddenScriptLines.has(index)) {
        lineStart += line.length + 1
        return []
      }
      const rendered = renderCodeLine(
        line,
        index,
        currentPatternStep,
        activeStorySceneId,
        lineStart,
        matchingBraces,
        activeLineIndex,
        hoveredLineIndex,
        navigableLineIndex,
        lineUsage,
      )
      lineStart += line.length + 1
      return [rendered]
    })
  }, [activeLineIndex, currentPatternStep, hiddenScriptLines, hoveredLineIndex, lineUsage, matchingBraces, navigableLineIndex, script, storyState.activeScene.id])
  const sceneRef = useRef(scene)
  const activeInfo = activeCommand ? commandInfo[activeCommand] : null
  const completionContext = useMemo(() => {
    const editor = editorRef.current
    if (!editor) {
      return null
    }

    return getCompletionContextAtCursor(script, editor.selectionStart)
  }, [script, activeCommand])
  const completionOptions = useMemo(() => {
    const options = completionContext
      ? commandInfo[completionContext.command]?.options ?? []
      : []

    if (!completionContext?.query) {
      return options
    }

    const query = completionContext.query.toLowerCase()
    return options.filter((option) => option.value.toLowerCase().includes(query))
  }, [completionContext])
  const storyCopy = useMemo(() => {
    const { totalBars, activeScene, localBar } = storyState
    const chapter = `${story.title} · ${activeScene?.label ?? scene.title}`
    const line =
      activeScene?.tone === 'ignition'
        ? 'The room starts to lean forward. Light sharpens. Feet stop hesitating.'
        : activeScene?.tone === 'widening_sky'
          ? 'The scene opens wider than the room. Air gathers between each phrase.'
          : activeScene?.tone === 'machine_dream'
            ? 'Repetition becomes architecture. Small changes feel enormous.'
            : 'The set moves like a thought forming, warm and slightly restless.'

    const prompt = `Scene ${activeScene?.label ?? scene.title} · bar ${localBar + 1} of ${activeScene?.bars ?? 1} · journey ${Math.min(transportBars + 1, totalBars)}/${totalBars}`

    return { chapter, line, prompt, activeScene, totalBars, localBar }
  }, [scene.title, story, storyState, transportBars])

  const storyChoices = useMemo<StoryChoice[]>(() => {
    return [
      {
        label: 'Raise the stakes',
        hint: 'More drive, brighter scene, harder lift.',
        action: () => {
          setScript((current) =>
            replaceOrAppendCall(
              replaceOrAppendCall(current, 'tempo', String(clamp(scene.tempo + 6, 60, 180))),
              'visuals',
              'prism laser',
            ),
          )
        },
      },
      {
        label: 'Open the horizon',
        hint: 'Longer tail, softer air, more cinematic room.',
        action: () => {
          setScript((current) =>
            replaceOrAppendCall(
              replaceOrAppendCall(current, 'release', String(clamp(scene.release + 0.18, 0.08, 1.8))),
              'synth',
              buildSynthCall({
                ...scene,
                synth: 'triangle',
                synthMorph: 0.18,
                synthBend: -0.08,
              }).replace(/^synth\(|\)$/g, ''),
            ),
          )
        },
      },
      {
        label: 'Change the path',
        hint: 'Introduce a new section and shift the story beat.',
        action: () => {
          setScript((current) => `${current.trimEnd()}\nsection(turning_point)`)
        },
      },
    ]
  }, [scene.release, scene.tempo])

  const readAnalyserLevel = (analyser: AnalyserNode | Tone.Analyser | null) => {
    if (!analyser) {
      return 0
    }

    let values: ArrayLike<number>
    if (analyser instanceof Tone.Analyser) {
      values = analyser.getValue() as ArrayLike<number>
    } else {
      const buffer = new Float32Array(analyser.fftSize)
      analyser.getFloatTimeDomainData(buffer)
      values = buffer
    }

    let total = 0
    for (let index = 0; index < values.length; index += 1) {
      total += Math.abs(values[index])
    }

    return total / values.length
  }

  useEffect(() => {
    sceneRef.current = scene
  }, [scene])

  useEffect(() => {
    setCompletionIndex(0)
  }, [completionContext?.command, completionContext?.query])

  useEffect(() => {
    setCompletionPinned(false)
  }, [activeCommand])

  useEffect(() => {
    const handleKeyState = (event: KeyboardEvent) => {
      setModifierPressed(event.metaKey || event.ctrlKey)
    }

    const clearKeyState = () => setModifierPressed(false)

    window.addEventListener('keydown', handleKeyState)
    window.addEventListener('keyup', handleKeyState)
    window.addEventListener('blur', clearKeyState)

    return () => {
      window.removeEventListener('keydown', handleKeyState)
      window.removeEventListener('keyup', handleKeyState)
      window.removeEventListener('blur', clearKeyState)
    }
  }, [])

  useEffect(() => {
    let frame = 0

    const readProgress = () => {
      if (Tone.Transport.state === 'started') {
        const beats = (Tone.Transport.seconds * sceneRef.current.tempo) / 60
        const bars = Math.floor(beats / 4)
        const beatInBar = Math.floor(beats % 4)
        const sixteenths = Math.floor((beats % 1) * 4)
        setTransportBars(bars)
        setTransportReadout(`${bars + 1}:${beatInBar + 1}:${sixteenths}`)
      }
      frame = requestAnimationFrame(readProgress)
    }

    frame = requestAnimationFrame(readProgress)
    return () => cancelAnimationFrame(frame)
  }, [])

  useEffect(() => {
    return () => {
      void Tone.Transport.stop()
      Tone.Transport.cancel(0)
      sequenceRef.current?.dispose()
      synthRef.current?.dispose()
      filterRef.current?.dispose()
      synthAnalyserRef.current?.dispose()
      ;(['A', 'B'] as DeckId[]).forEach((deckId) => deckAudioRef.current[deckId]?.pause())
    }
  }, [])

  useEffect(() => {
    ;([
      ['A', scene.deckA.src],
      ['B', scene.deckB.src],
    ] as const).forEach(([deckId, src]) => {
      if (deckSourceRef.current[deckId] === src && deckAudioRef.current[deckId]) {
        return
      }

      const previousAudio = deckAudioRef.current[deckId]
      const wasPlaying = Boolean(previousAudio && !previousAudio.paused)

      previousAudio?.pause()
      deckSourceNodeRef.current[deckId]?.disconnect()
      deckGainNodeRef.current[deckId]?.disconnect()
      deckAnalyserRef.current[deckId]?.disconnect()

      const audio = new Audio(src)
      audio.crossOrigin = 'anonymous'
      audio.preload = 'auto'
      audio.loop = true
      audio.muted = true

      const context = Tone.getContext().rawContext as AudioContext
      const sourceNode = context.createMediaElementSource(audio)
      const gainNode = context.createGain()
      const analyserNode = context.createAnalyser()
      analyserNode.fftSize = 256

      sourceNode.connect(gainNode)
      gainNode.connect(analyserNode)
      gainNode.connect(context.destination)

      deckAudioRef.current[deckId] = audio
      deckSourceNodeRef.current[deckId] = sourceNode
      deckGainNodeRef.current[deckId] = gainNode
      deckAnalyserRef.current[deckId] = analyserNode
      deckSourceRef.current[deckId] = src

      if (isPlaying || wasPlaying) {
        void audio.play().catch(() => {
          autoplayBlockedRef.current = true
        })
      }
    })
  }, [isPlaying, scene.deckA.src, scene.deckB.src])

  useEffect(() => {
    const leftMix = clamp((100 - scene.crossfader) / 50, 0, 1)
    const rightMix = clamp(scene.crossfader / 50, 0, 1)

    if (deckGainNodeRef.current.A) {
      deckGainNodeRef.current.A.gain.value = 0.82 * leftMix
    }
    if (deckGainNodeRef.current.B) {
      deckGainNodeRef.current.B.gain.value = 0.82 * rightMix
    }
  }, [scene.crossfader, scene.deckA.src, scene.deckB.src])

  useEffect(() => {
    let frame = 0

    const draw = () => {
      const canvas = visualizerRef.current
      if (!canvas) {
        frame = requestAnimationFrame(draw)
        return
      }

      const context = canvas.getContext('2d')
      if (!context) {
        frame = requestAnimationFrame(draw)
        return
      }

      const dpr = window.devicePixelRatio || 1
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr
        canvas.height = height * dpr
      }

      context.setTransform(dpr, 0, 0, dpr, 0, 0)
      context.clearRect(0, 0, width, height)

      const synthLevel = readAnalyserLevel(synthAnalyserRef.current)
      const deckALevel = readAnalyserLevel(deckAnalyserRef.current.A)
      const deckBLevel = readAnalyserLevel(deckAnalyserRef.current.B)
      const totalEnergy = clamp((synthLevel + deckALevel + deckBLevel) * 3.6, 0.08, 1.4)

      const shell = editorShellRef.current
      if (shell) {
        shell.style.setProperty('--synth-level', String(clamp(synthLevel * 3.2, 0, 1)))
        shell.style.setProperty('--deck-a-level', String(clamp(deckALevel * 3.2, 0, 1)))
        shell.style.setProperty('--deck-b-level', String(clamp(deckBLevel * 3.2, 0, 1)))
      }

      const bg = context.createLinearGradient(0, 0, width, height)
      bg.addColorStop(0, analysis.mood === 'euphoric' ? 'rgba(255, 172, 93, 0.16)' : 'rgba(123, 109, 255, 0.16)')
      bg.addColorStop(0.5, analysis.mood === 'cinematic' ? 'rgba(132, 93, 255, 0.18)' : 'rgba(255, 86, 86, 0.14)')
      bg.addColorStop(1, analysis.mood === 'warm' ? 'rgba(255, 138, 91, 0.18)' : 'rgba(92, 72, 255, 0.16)')
      context.fillStyle = bg
      context.fillRect(0, 0, width, height)

      const bars = 42
      const energy = isPlaying ? totalEnergy : 0.22

      for (let index = 0; index < bars; index += 1) {
        const x = (width / bars) * index
        const phase = frame / 32 + index * 0.35 + scene.tempo / 40
        const patternWeight = scene.pattern[index % scene.pattern.length] ? 1 : 0.45
        const heightValue =
          (Math.abs(Math.sin(phase)) * 0.45 +
            Math.abs(Math.cos(phase * 0.6 + synthStepRef.current * 0.08)) * 0.4) *
            energy *
            (0.7 + analysis.density * 0.6) *
            patternWeight *
            height +
          14

        const gradient = context.createLinearGradient(x, height, x, height - heightValue)
        gradient.addColorStop(0, '#6536ff')
        gradient.addColorStop(0.45, '#ff7f50')
        gradient.addColorStop(1, '#ffe17a')
        context.fillStyle = gradient
        context.fillRect(x + 2, height - heightValue, width / bars - 5, heightValue)
      }

      frame = requestAnimationFrame(draw)
    }

    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [analysis.density, analysis.mood, isPlaying, scene.pattern, scene.tempo])

  const syncSynthParams = (nextScene: Scene) => {
    const shapedCutoff = clamp(
      nextScene.filter * physics.cutoffTracking + nextScene.synthMorph * 420 * physics.brightnessComp,
      180,
      2400,
    )
    const attack = clamp(0.018 - physics.transientSharpness * 0.012, 0.003, 0.04)
    const decay = clamp(0.22 - physics.transientSharpness * 0.09, 0.06, 0.28)
    const sustain = clamp(0.38 + physics.brightnessComp * 0.22, 0.2, 0.72)
    const release = clamp(nextScene.release * physics.releaseScaling, 0.08, 2.2)

    Tone.Transport.bpm.rampTo(nextScene.tempo, 0.08)
    filterRef.current?.frequency.rampTo(shapedCutoff, 0.08)
    synthRef.current?.set({
      oscillator: {
        type: 'custom',
        partials: buildCustomPartials(nextScene, physics),
      },
      envelope: {
        attack,
        decay,
        sustain,
        release,
      },
    })
  }

  const ensureEngine = async () => {
    await Tone.start()
    if (engineReadyRef.current && synthRef.current && filterRef.current && sequenceRef.current) {
      syncSynthParams(sceneRef.current)
      return
    }

    const analyser = new Tone.Analyser('waveform', 256)
    const initialCutoff = clamp(
      sceneRef.current.filter * physics.cutoffTracking +
        sceneRef.current.synthMorph * 420 * physics.brightnessComp,
      180,
      2400,
    )
    const filter = new Tone.Filter(initialCutoff, 'lowpass').toDestination()
    const synth = new Tone.PolySynth(Tone.Synth, {
      oscillator: {
        type: 'custom',
        partials: buildCustomPartials(sceneRef.current, physics),
      },
      envelope: {
        attack: clamp(0.018 - physics.transientSharpness * 0.012, 0.003, 0.04),
        decay: clamp(0.22 - physics.transientSharpness * 0.09, 0.06, 0.28),
        sustain: clamp(0.38 + physics.brightnessComp * 0.22, 0.2, 0.72),
        release: clamp(sceneRef.current.release * physics.releaseScaling, 0.08, 2.2),
      },
      volume: -8,
    })

    synth.connect(analyser)
    analyser.connect(filter)

    const sequence = new Tone.Sequence(
      (time, stepIndex) => {
        const liveScene = sceneRef.current
        const pattern = liveScene.pattern.length ? liveScene.pattern : [null]
        const activeIndex = Number(stepIndex) % pattern.length
        const note = pattern[activeIndex]
        synthStepRef.current += 1
        Tone.Draw.schedule(() => {
          setCurrentPatternStep(activeIndex)
        }, time)
        if (note) {
          synth.triggerAttackRelease(note, '8n', time, 0.8)
        }
      },
      Array.from({ length: 16 }, (_, index) => index),
      '8n',
    )

    filterRef.current = filter
    synthRef.current = synth
    synthAnalyserRef.current = analyser
    sequenceRef.current = sequence
    syncSynthParams(sceneRef.current)
    sequence.start(0)
    engineReadyRef.current = true
  }

  const syncDeckPlayback = async (shouldRestart: boolean) => {
    await Promise.all(
      (['A', 'B'] as DeckId[]).map(async (deckId) => {
        const audio = deckAudioRef.current[deckId]
        if (!audio) {
          return
        }

        if (shouldRestart) {
          audio.currentTime = 0
        }

        try {
          await audio.play()
        } catch {
          autoplayBlockedRef.current = true
        }
      }),
    )
  }

  const startScene = async (nextScene: Scene) => {
    try {
      sceneRef.current = nextScene
      await ensureEngine()
      await syncDeckPlayback(false)
      if (Tone.Transport.state !== 'started') {
        Tone.Transport.start()
      }
      setIsPlaying(true)
      autoplayBlockedRef.current = false
    } catch {
      autoplayBlockedRef.current = true
      setIsPlaying(false)
    }
  }

  const ensurePlayback = () => {
    if (!autoplayBlockedRef.current && isPlaying) {
      return
    }

    void startScene(scene)
  }

  useEffect(() => {
    void startScene(scene)
  }, [])

  useEffect(() => {
    const unlockAudio = () => {
      if (Tone.Transport.state === 'started' && isPlaying && !autoplayBlockedRef.current) {
        return
      }

      void startScene(sceneRef.current)
    }

    window.addEventListener('pointerdown', unlockAudio)
    window.addEventListener('keydown', unlockAudio)

    return () => {
      window.removeEventListener('pointerdown', unlockAudio)
      window.removeEventListener('keydown', unlockAudio)
    }
  }, [isPlaying])

  useEffect(() => {
    sceneRef.current = scene
    if (!engineReadyRef.current) {
      return
    }

    syncSynthParams(scene)
    setCurrentPatternStep((current) => {
      if (current === null) {
        return current
      }

      return current % Math.max(scene.pattern.length, 1)
    })
  }, [physics, scene])

  useEffect(() => {
    const eventKey = `${storyState.activeScene.id}-${transportBars}`
    if (lastSceneEventRef.current === eventKey) {
      return
    }

    lastSceneEventRef.current = eventKey
    setSceneEvents((current) => {
      const next = [
        { bar: transportBars + 1, scene: storyState.activeScene.label, layer: storyState.activeScene.layer },
        ...current,
      ]
      return next.slice(0, 8)
    })
  }, [storyState.activeScene.id, storyState.activeScene.label, storyState.activeScene.layer, transportBars])

  const syncEditorScroll = () => {
    if (!editorRef.current || !mirrorRef.current) {
      return
    }

    mirrorRef.current.scrollTop = editorRef.current.scrollTop
    mirrorRef.current.scrollLeft = editorRef.current.scrollLeft
    setEditorScrollTop(editorRef.current.scrollTop)
  }

  const syncPhysicsScroll = () => {
    if (!physicsEditorRef.current || !physicsMirrorRef.current) {
      return
    }

    physicsMirrorRef.current.scrollTop = physicsEditorRef.current.scrollTop
    physicsMirrorRef.current.scrollLeft = physicsEditorRef.current.scrollLeft
    setPhysicsScrollTop(physicsEditorRef.current.scrollTop)
  }

  const updateCursorContext = () => {
    const editor = editorRef.current
    if (!editor) {
      return
    }

    setActiveCommand(getActiveCommandAtCursor(editor.value, editor.selectionStart))
  }

  const jumpToMainDefinition = (pattern: RegExp, label: string) => {
    const definitionIndex = script.search(pattern)
    if (definitionIndex === -1) {
      return false
    }

    requestAnimationFrame(() => {
      const editor = editorRef.current
      if (!editor) {
        return
      }

      editor.focus()
      editor.setSelectionRange(definitionIndex, definitionIndex + label.length)
      setCursorPosition(definitionIndex)

      const lineHeight = parseFloat(window.getComputedStyle(editor).lineHeight) || 28
      const targetLine = script.slice(0, definitionIndex).split('\n').length - 1
      editor.scrollTop = Math.max(targetLine * lineHeight - lineHeight * 1.5, 0)
      syncEditorScroll()
    })

    return true
  }

  const jumpToDefinitionAtCursor = (cursor: number) => {
    const { rawLine } = getLineAtCursor(script, cursor)
    const { command, value } = parseCallLine(rawLine.trim())

    const physicsTarget = physicsCommandTargets[command]
    if (physicsTarget) {
      const definitionIndex = physicsScript.search(new RegExp(`^${physicsTarget}\\(\\)\\s*\\{`, 'm'))
      if (definitionIndex === -1) {
        return false
      }

      setShowAdvanced(true)

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const editor = physicsEditorRef.current
          if (!editor) {
            return
          }

          editor.focus()
          editor.setSelectionRange(definitionIndex, definitionIndex + physicsTarget.length)

          const lineHeight = parseFloat(window.getComputedStyle(editor).lineHeight) || 28
          const targetLine = physicsScript.slice(0, definitionIndex).split('\n').length - 1
          editor.scrollTop = Math.max(targetLine * lineHeight - lineHeight * 1.5, 0)
          syncPhysicsScroll()
        })
      })

      return true
    }

    if (command === 'use') {
      const scoreName = normalizeArgument(value)
      return jumpToMainDefinition(
        new RegExp(`^score\\(${scoreName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\)\\s*\\{`, 'm'),
        scoreName,
      )
    }

    if (command === 'scene') {
      const sceneArgs = parseStorySceneArgs(value)
      return jumpToMainDefinition(
        new RegExp(`^layer\\(${sceneArgs.layer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\)\\s*\\{`, 'm'),
        sceneArgs.layer,
      )
    }

    return false
  }

  const applyCompletion = (value: string) => {
    const editor = editorRef.current
    const context = completionContext
    if (!editor || !context) {
      return
    }

    const nextValue =
      context.command === 'synth'
        ? `${value}, morph:${scene.synthMorph.toFixed(2)}, bend:${scene.synthBend.toFixed(2)}`
        : value
    const nextScript =
      script.slice(0, context.replaceFrom) + nextValue + script.slice(context.replaceTo)
    setScript(nextScript)
    setActiveCommand(context.command)

    requestAnimationFrame(() => {
      const nextCursor = context.replaceFrom + nextValue.length
      editor.focus()
      editor.setSelectionRange(nextCursor, nextCursor)
      updateCursorContext()
    })
  }

  const updateActiveSynthShape = (nextMorph: number, nextBend: number) => {
    const editor = editorRef.current
    const cursor = editor?.selectionStart ?? cursorPosition
    const renderedValue = `${scene.synth}, morph:${nextMorph.toFixed(2)}, bend:${nextBend.toFixed(2)}`
    const { nextValue, nextCursor } = replaceCallAtCursor(script, cursor, 'synth', renderedValue)

    setScript(nextValue)
    setActiveCommand('synth')

    requestAnimationFrame(() => {
      const currentEditor = editorRef.current
      if (!currentEditor) {
        return
      }

      currentEditor.focus()
      currentEditor.setSelectionRange(nextCursor, nextCursor)
      setCursorPosition(nextCursor)
    })
  }

  const toggleCollapsedBlock = (
    blockId: string,
    setCollapsed: (updater: (current: Set<string>) => Set<string>) => void,
  ) => {
    editorRef.current?.blur()
    physicsEditorRef.current?.blur()
    setEditorFocused(false)
    setCollapsed((current) => {
      const next = new Set(current)
      if (next.has(blockId)) {
        next.delete(blockId)
      } else {
        next.add(blockId)
      }
      return next
    })
  }

  const handleStructuredEditorKeys = (
    event: ReactKeyboardEvent<HTMLTextAreaElement>,
    value: string,
    setValue: (nextValue: string) => void,
  ) => {
    const editor = event.currentTarget
    const selectionStart = editor.selectionStart
    const selectionEnd = editor.selectionEnd

    if (event.key === 'Tab') {
      event.preventDefault()
      const { nextValue, nextCursor } = insertEditorText(
        value,
        selectionStart,
        selectionEnd,
        INDENT_UNIT,
      )
      setValue(nextValue)
      requestAnimationFrame(() => {
        editor.focus()
        editor.setSelectionRange(nextCursor, nextCursor)
        setCursorPosition(nextCursor)
      })
      return true
    }

    if (event.key === '}') {
      const beforeCursor = value.slice(0, selectionStart)
      const lineStart = beforeCursor.lastIndexOf('\n') + 1
      const currentLine = value.slice(lineStart, selectionStart)
      if (/^\s*$/.test(currentLine)) {
        const dedented =
          currentLine.length >= INDENT_UNIT.length
            ? currentLine.slice(0, -INDENT_UNIT.length)
            : ''
        event.preventDefault()
        const nextValue =
          value.slice(0, lineStart) +
          dedented +
          '}' +
          value.slice(selectionEnd)
        const nextCursor = lineStart + dedented.length + 1
        setValue(nextValue)
        requestAnimationFrame(() => {
          editor.focus()
          editor.setSelectionRange(nextCursor, nextCursor)
          setCursorPosition(nextCursor)
        })
        return true
      }
    }

    if (event.key === 'Enter') {
      const beforeCursor = value.slice(0, selectionStart)
      const lineStart = beforeCursor.lastIndexOf('\n') + 1
      const currentLine = value.slice(lineStart, selectionStart)
      const baseIndent = getLineIndent(currentLine)
      const trimmedLine = currentLine.trimEnd()
      const nextChar = value[selectionStart]
      const indentUnit = trimmedLine.endsWith('{') ? INDENT_UNIT : ''
      const closingAdjustment =
        nextChar === '}'
          ? baseIndent.slice(0, Math.max(baseIndent.length - INDENT_UNIT.length, 0))
          : baseIndent

      event.preventDefault()
      const insertion = `\n${closingAdjustment}${indentUnit}`
      const { nextValue, nextCursor } = insertEditorText(value, selectionStart, selectionEnd, insertion)
      setValue(nextValue)
      requestAnimationFrame(() => {
        editor.focus()
        editor.setSelectionRange(nextCursor, nextCursor)
        setCursorPosition(nextCursor)
      })
      return true
    }

    return false
  }

  const showCompletionMenu = Boolean(
    completionContext && completionOptions.length > 0 && (completionPinned || completionContext),
  )

  return (
    <main className={`workbench mood-${analysis.mood}`}>
      <section className="editor-panel panel">
        <div className="ambient-head">
          <div className="ambient-title">
            <span className={`status-dot ${isPlaying ? 'live' : ''}`}></span>
            <p>{project.scoreName}</p>
          </div>
          <div className="ambient-meta">
            <span>{scene.tempo} BPM</span>
            <span>{analysis.mood}</span>
            <span>{scene.synth}</span>
            <button
              className={`advanced-toggle ${showAdvanced ? 'active' : ''}`}
              onClick={() => setShowAdvanced((current) => !current)}
            >
              {showAdvanced ? 'hide physics' : 'advanced physics'}
            </button>
          </div>
        </div>

        <section className="text-box">
          <div className="box-head">
            <p>{`use(${project.scoreName})`}</p>
            <span>{storyCopy.prompt}</span>
          </div>
          <div className="nested-path" aria-hidden="true">
            <span className="path-chip active">{`story(${story.title})`}</span>
            <span className="path-chip">{`use(${project.scoreName})`}</span>
            <span className="path-chip active">{storyState.activeScene.label}</span>
          </div>
          {scriptFoldBlocks.length ? (
            <div className="fold-strip">
              {scriptFoldBlocks.map((block) => {
                const collapsed = collapsedScriptBlocks.has(block.id)
                return (
                  <button
                    key={block.id}
                    className={`fold-chip ${collapsed ? 'collapsed' : ''}`}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => toggleCollapsedBlock(block.id, setCollapsedScriptBlocks)}
                  >
                    {collapsed ? '▸' : '▾'} {block.label}
                  </button>
                )
              })}
            </div>
          ) : null}
          <div ref={editorShellRef} className="editor-shell">
            <div className="editor-progress-rail" aria-hidden="true">
              <span
                className="editor-progress-fill"
                style={{ height: `${editorProgress.songProgress * 100}%` }}
              />
              <span
                className="editor-progress-marker score"
                style={{ top: `${editorProgress.scoreTop * 100}%` }}
              />
              <span
                className="editor-progress-marker scene"
                style={{ top: `${editorProgress.sceneTop * 100}%` }}
              />
            </div>
            <div className="editor-canvas">
              <div className="editor-fold-gutter" aria-hidden="true">
                {scriptFoldBlocks.map((block) => {
                  const collapsed = collapsedScriptBlocks.has(block.id)
                  return (
                    <button
                      key={`gutter-${block.id}`}
                      className={`gutter-fold-toggle ${collapsed ? 'collapsed' : ''}`}
                      style={{ top: `calc(18px + ${block.startLine} * 1.72em - ${editorScrollTop}px)` }}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => toggleCollapsedBlock(block.id, setCollapsedScriptBlocks)}
                      title={`${collapsed ? 'Expand' : 'Collapse'} ${block.label}`}
                      aria-label={`${collapsed ? 'Expand' : 'Collapse'} ${block.label}`}
                    >
                      {collapsed ? '▸' : '▾'}
                    </button>
                  )
                })}
              </div>
              <pre ref={mirrorRef} className="code-mirror" aria-hidden="true">
                {highlightedCode}
              </pre>
              <textarea
                ref={editorRef}
                className="code-textarea"
                spellCheck={false}
                value={script}
                onFocus={() => {
                  setEditorFocused(true)
                  ensurePlayback()
                  updateCursorContext()
                }}
                onBlur={(event) => {
                  setEditorFocused(false)
                  const formatted = formatMusicScript(event.target.value)
                  if (formatted !== event.target.value) {
                    setScript(formatted)
                  }
                }}
                onMouseLeave={() => setHoveredLineIndex(null)}
                onMouseMove={(event) => {
                  const editor = event.currentTarget
                  const lineHeight = parseFloat(window.getComputedStyle(editor).lineHeight) || 28
                  const paddingTop = 18
                  const relativeY = event.clientY - editor.getBoundingClientRect().top + editor.scrollTop - paddingTop
                  const lineIndex = Math.max(0, Math.floor(relativeY / lineHeight))
                  setHoveredLineIndex(lineIndex)
                  setModifierPressed(event.metaKey || event.ctrlKey)
                }}
                onClick={(event) => {
                  setCursorPosition(event.currentTarget.selectionStart)
                  updateCursorContext()
                  setModifierPressed(event.metaKey || event.ctrlKey)

                  if (!(event.metaKey || event.ctrlKey)) {
                    return
                  }

                  if (jumpToDefinitionAtCursor(event.currentTarget.selectionStart)) {
                    event.preventDefault()
                  }
                }}
                onKeyUp={(event) => {
                  setCursorPosition(event.currentTarget.selectionStart)
                  updateCursorContext()
                }}
                onKeyDown={(event) => {
                  if (completionOptions.length) {
                    if (event.key === 'ArrowDown') {
                      event.preventDefault()
                      setCompletionIndex((current) =>
                        Math.min(current + 1, completionOptions.length - 1),
                      )
                    }

                    if (event.key === 'ArrowUp') {
                      event.preventDefault()
                      setCompletionIndex((current) => Math.max(current - 1, 0))
                    }

                    if (event.key === 'Tab' || event.key === 'Enter') {
                      event.preventDefault()
                      applyCompletion(completionOptions[completionIndex].value)
                      return
                    }

                    if (event.key === 'Escape') {
                      event.preventDefault()
                      setCompletionIndex(0)
                      return
                    }
                  }

                  if (handleStructuredEditorKeys(event, script, setScript)) {
                    return
                  }
                }}
                onScroll={syncEditorScroll}
                onChange={(event) => {
                  setScript(event.target.value)
                  setCursorPosition(event.target.selectionStart)
                  setActiveCommand(
                    getActiveCommandAtCursor(event.target.value, event.target.selectionStart),
                  )
                }}
              />
            </div>
            {activeInfo?.options?.length ? (
              <button
                className="inline-dropdown-trigger"
                aria-label={`Show ${activeCommand} options`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  setCompletionPinned((current) => !current)
                  editorRef.current?.focus()
                }}
              >
                ▾
              </button>
            ) : null}
            {activeCommand ? (
              <FunctionViz
                command={activeCommand}
                scene={scene}
                physics={physics}
                onSynthShapeChange={activeCommand === 'synth' ? updateActiveSynthShape : undefined}
              />
            ) : null}
          </div>
          {showCompletionMenu ? (
            <div className="completion-panel">
              {completionOptions.map((option, index) => (
                <button
                  key={`${completionContext?.command ?? 'completion'}-${option.value}`}
                  className={`completion-item ${index === completionIndex ? 'active' : ''}`}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => applyCompletion(option.value)}
                >
                  <strong>{option.value}</strong>
                  <span>{option.description}</span>
                </button>
              ))}
            </div>
          ) : null}
          {activeInfo ? (
            <div className="line-help editor-help">
              <p className="line-summary">
                {activeCommand}
                {'()'}: {activeInfo.summary}
              </p>
              <p className="line-effect">{activeInfo.effect}</p>
              {activeInfo.options?.length ? (
                <p className="line-options">try: {summarizeOptions(activeCommand)}</p>
              ) : null}
              {physicsCommandTargets[activeCommand] ? (
                <p className="line-options">
                  Cmd+Click to jump into {physicsCommandTargets[activeCommand]}().
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="pattern-ribbon" aria-hidden="true">
            {scene.pattern.map((step, index) => (
              <span
                key={`${step ?? 'rest'}-${index}`}
                className={step ? 'step-on' : 'step-off'}
              />
            ))}
          </div>
          <div className="line-help editor-help">
            <p className="line-summary">One file, one editor, reusable score block.</p>
            <p className="line-effect">
              `score(...)` defines the reusable music function, `story(...)` is the parent flow,
              and the visuals are overlays on top of the text rather than separate editors.
            </p>
          </div>
          <div className="story-progress" aria-hidden="true">
            {story.scenes.map((storyScene) => {
              const start = story.scenes
                .slice(0, story.scenes.indexOf(storyScene))
                .reduce((sum, item) => sum + item.bars, 0)
              const end = start + storyScene.bars
              const active = transportBars >= start && transportBars < end
              const passed = transportBars >= end
              return (
                <span
                  key={storyScene.id}
                  className={`story-progress-step ${active ? 'active' : ''} ${passed ? 'passed' : ''}`}
                  style={{ flexGrow: storyScene.bars }}
                >
                  <strong>{storyScene.label}</strong>
                  <em>{storyScene.bars} bars</em>
                </span>
              )
            })}
          </div>
          <div className="line-help editor-help">
            <p className="line-summary">Each `scene(...)` is a timeline layer cue.</p>
            <p className="line-effect">
              The next step is letting each `scene(...)` inject musical layers like extra patterns,
              filter moves, deck emphasis, or breakdown behavior without leaving this single file.
            </p>
          </div>
          <div className="progress-debug">
            <span>{`transport: ${transportReadout}`}</span>
            <span>{`scene: ${storyState.activeScene.label}`}</span>
            <span>{`layer: ${storyState.activeScene.layer}`}</span>
            <span>{`bar: ${storyState.localBar + 1}/${storyState.activeScene.bars}`}</span>
            <span>{`song: ${Math.round(storyState.songProgress * 100)}%`}</span>
          </div>
          <div className="scene-event-log">
            {sceneEvents.map((event, index) => (
              <span key={`${event.scene}-${event.bar}-${index}`}>
                {`bar ${event.bar} -> ${event.scene} (${event.layer})`}
              </span>
            ))}
          </div>
        </section>

        {showAdvanced ? (
          <section className="advanced-panel">
            <div className="advanced-head">
              <p>Root physics</p>
              <span>These definitions shape harmonics, cutoff motion, and note contour.</span>
            </div>
            {physicsFoldBlocks.length ? (
              <div className="fold-strip">
                {physicsFoldBlocks.map((block) => {
                  const collapsed = collapsedPhysicsBlocks.has(block.id)
                  return (
                    <button
                      key={block.id}
                      className={`fold-chip ${collapsed ? 'collapsed' : ''}`}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => toggleCollapsedBlock(block.id, setCollapsedPhysicsBlocks)}
                    >
                      {collapsed ? '▸' : '▾'} {block.label}
                    </button>
                  )
                })}
              </div>
            ) : null}
            <div className="editor-shell physics-shell">
              <div className="editor-canvas physics-canvas">
                <div className="editor-fold-gutter" aria-hidden="true">
                  {physicsFoldBlocks.map((block) => {
                    const collapsed = collapsedPhysicsBlocks.has(block.id)
                    return (
                      <button
                        key={`physics-gutter-${block.id}`}
                        className={`gutter-fold-toggle ${collapsed ? 'collapsed' : ''}`}
                        style={{ top: `calc(18px + ${block.startLine} * 1.72em - ${physicsScrollTop}px)` }}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => toggleCollapsedBlock(block.id, setCollapsedPhysicsBlocks)}
                        title={`${collapsed ? 'Expand' : 'Collapse'} ${block.label}`}
                        aria-label={`${collapsed ? 'Expand' : 'Collapse'} ${block.label}`}
                      >
                        {collapsed ? '▸' : '▾'}
                      </button>
                    )
                  })}
                </div>
                <pre ref={physicsMirrorRef} className="code-mirror" aria-hidden="true">
                  {highlightedPhysics}
                </pre>
                <textarea
                  ref={physicsEditorRef}
                  className="code-textarea"
                  spellCheck={false}
                  value={physicsScript}
                  onFocus={() => {
                    setEditorFocused(true)
                    ensurePlayback()
                  }}
                  onBlur={(event) => {
                    setEditorFocused(false)
                    const formatted = formatMusicScript(event.target.value)
                    if (formatted !== event.target.value) {
                      setPhysicsScript(formatted)
                    }
                  }}
                  onScroll={syncPhysicsScroll}
                  onKeyDown={(event) => {
                    handleStructuredEditorKeys(event, physicsScript, setPhysicsScript)
                  }}
                  onChange={(event) => setPhysicsScript(event.target.value)}
                />
              </div>
            </div>
            <div className="line-help editor-help">
              <p className="line-summary">
                synthPhysics(), filterPhysics(), envelopePhysics(): root definitions for how the
                sound is physically shaped.
              </p>
              <p className="line-effect">
                `harmonicTilt` and `oddEvenBias` reshape the overtone stack, `cutoffTracking`
                decides how the filter follows the scene, and `transientSharpness` with
                `releaseScaling` control note contour.
              </p>
            </div>
          </section>
        ) : null}
      </section>

      <section className="preview-panel">
        <article className="panel scene-panel">
          <canvas ref={visualizerRef} className="visualizer" />
          <div className="story-hud">
          <div className="story-copy">
              <span className="story-chapter">{storyCopy.chapter}</span>
              <h2>{storyCopy.line}</h2>
              <p>{storyCopy.prompt}</p>
            </div>
            <div className="story-rail" aria-hidden="true">
              {story.scenes.map((storyScene) => {
                const start = story.scenes
                  .slice(0, story.scenes.indexOf(storyScene))
                  .reduce((sum, item) => sum + item.bars, 0)
                const end = start + storyScene.bars
                const active = transportBars >= start && transportBars < end
                const passed = transportBars >= end
                return (
                  <span
                    key={`overlay-${storyScene.id}`}
                    className={`story-rail-step ${active ? 'active' : ''} ${passed ? 'passed' : ''}`}
                    style={{ flexGrow: storyScene.bars }}
                  >
                    {storyScene.label}
                  </span>
                )
              })}
            </div>

            <div className="story-choices">
              {storyChoices.map((choice) => (
                <button
                  key={choice.label}
                  className="story-choice"
                  onClick={choice.action}
                >
                  <strong>{choice.label}</strong>
                  <span>{choice.hint}</span>
                </button>
              ))}
            </div>
          </div>
        </article>
      </section>
    </main>
  )
}

export default App
