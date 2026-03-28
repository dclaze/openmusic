export type DeckId = 'A' | 'B'
export type Waveform = 'sine' | 'square' | 'triangle' | 'sawtooth'

export type Track = {
  id: string
  title: string
  artist: string
  src: string
}

export type Scene = {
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

export type PhysicsModel = {
  harmonicTilt: number
  bendResponse: number
  oddEvenBias: number
  cutoffTracking: number
  brightnessComp: number
  releaseScaling: number
  transientSharpness: number
}

export type StoryScene = {
  id: string
  label: string
  bars: number
  tone: string
  layer: string
}

export type LayerPatch = Partial<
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

export type LayerPatchMap = Record<string, LayerPatch>

export type ProjectModel = {
  scoreName: string
  scene: Scene
  layers: LayerPatchMap
  story: {
    title: string
    scenes: StoryScene[]
  }
}

export const demoTracks: Record<string, Track> = {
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

export const defaultScript = `score(neon_rooftop) {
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

export const defaultPhysicsScript = `synthPhysics() {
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

export const fallbackScene: Scene = {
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

export const fallbackPhysics: PhysicsModel = {
  harmonicTilt: 1,
  bendResponse: 1,
  oddEvenBias: 0,
  cutoffTracking: 1,
  brightnessComp: 0.2,
  releaseScaling: 1,
  transientSharpness: 0.15,
}

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))

export const INDENT_UNIT = '  '

export const quotedCommands = new Set(['title', 'notes', 'pattern'])

export const physicsCommandTargets: Partial<Record<string, string>> = {
  synth: 'synthPhysics',
  filter: 'filterPhysics',
  release: 'envelopePhysics',
}

export const knownCommands = new Set([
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
