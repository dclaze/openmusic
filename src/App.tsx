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
  pattern: Array<string | null>
  filter: number
  release: number
  crossfader: number
  deckA: Track
  deckB: Track
  visuals: string
  sections: string[]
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

type ScriptLine = {
  raw: string
  command: string
  value: string
  kind: 'blank' | 'comment' | 'known' | 'free'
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

const defaultScript = `title Neon Rooftop
notes OpenSCAD for music: edit the scene, then perform it.

tempo 124
synth sawtooth
pattern A3 - C4 E4 G4 - E4 C4
filter 980
release 0.32
mix 58

deckA demo:midnight
deckB demo:skyline

visuals prism
section intro
section drop
section breakdown`

const fallbackScene: Scene = {
  title: 'Untitled Scene',
  notes: 'Type a music scene on the left. The preview compiles from text.',
  tempo: 120,
  synth: 'sawtooth',
  pattern: ['A3', null, 'C4', 'E4', 'G4', null, 'E4', 'C4'],
  filter: 900,
  release: 0.3,
  crossfader: 50,
  deckA: demoTracks.midnight,
  deckB: demoTracks.skyline,
  visuals: 'prism',
  sections: ['intro', 'groove'],
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))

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

const parseScript = (script: string): Scene => {
  const scene: Scene = { ...fallbackScene }
  const sections: string[] = []

  script.split('\n').forEach((rawLine) => {
    const line = rawLine.trim()
    if (!line || line.startsWith('//')) {
      return
    }

    const [command, ...restParts] = line.split(/\s+/)
    const rest = restParts.join(' ').trim()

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
        if (
          rest === 'sine' ||
          rest === 'square' ||
          rest === 'triangle' ||
          rest === 'sawtooth'
        ) {
          scene.synth = rest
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
    effect: 'This changes the harmonic color of the generated voice.',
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

const parseScriptLines = (script: string): ScriptLine[] =>
  script.split('\n').map((raw) => {
    const trimmed = raw.trim()

    if (!trimmed) {
      return { raw, command: '', value: '', kind: 'blank' as const }
    }

    if (trimmed.startsWith('//')) {
      return { raw, command: '//', value: trimmed.slice(2).trim(), kind: 'comment' as const }
    }

    const [command = '', ...restParts] = raw.split(/\s+/)
    const value = restParts.join(' ').trim()

    if (knownCommands.has(command)) {
      return { raw, command, value, kind: 'known' as const }
    }

    return { raw, command, value, kind: 'free' as const }
  })

const rebuildScriptLine = (line: ScriptLine) => {
  if (line.kind === 'blank') {
    return ''
  }

  if (line.kind === 'comment') {
    return `// ${line.value}`.trimEnd()
  }

  return line.value ? `${line.command} ${line.value}` : line.command
}

const getCommandOptions = (command: string): string[] =>
  commandInfo[command]?.options?.map((option) => option.value) ?? []

const describeCurrentValue = (command: string, value: string) => {
  const info = commandInfo[command]
  if (!info?.options?.length) {
    return info?.effect ?? ''
  }

  const match = info.options.find((option) => option.value === value)
  return match?.description ?? info.effect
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
  const [isPlaying, setIsPlaying] = useState(false)
  const [status, setStatus] = useState('Scene compiled from text. Press play when you are ready.')
  const [activeLine, setActiveLine] = useState(3)

  const visualizerRef = useRef<HTMLCanvasElement | null>(null)
  const synthRef = useRef<Tone.PolySynth | null>(null)
  const filterRef = useRef<Tone.Filter | null>(null)
  const sequenceRef = useRef<Tone.Sequence<string | null> | null>(null)
  const deckAudioRef = useRef<Record<DeckId, HTMLAudioElement | null>>({ A: null, B: null })
  const synthStepRef = useRef(0)
  const autoplayBlockedRef = useRef(false)
  const deckSourceRef = useRef<Record<DeckId, string>>({ A: '', B: '' })

  const scene = useMemo(() => parseScript(script), [script])
  const analysis = useMemo(() => analyzeScene(scene), [scene])
  const scriptLines = useMemo(() => parseScriptLines(script), [script])

  const updateLine = (index: number, nextLine: ScriptLine) => {
    const nextLines = [...scriptLines]
    nextLines[index] = nextLine
    setScript(nextLines.map(rebuildScriptLine).join('\n'))
  }

  const insertBlankLine = (index: number) => {
    const nextLines = [...scriptLines]
    nextLines.splice(index + 1, 0, { raw: '', command: '', value: '', kind: 'blank' })
    setScript(nextLines.map(rebuildScriptLine).join('\n'))
  }

  useEffect(() => {
    if (!isPlaying) {
      setStatus(`Compiled ${scene.title}. Mood: ${analysis.mood}. Complexity: ${analysis.complexity}.`)
    }
  }, [analysis.complexity, analysis.mood, isPlaying, scene.title])

  useEffect(() => {
    return () => {
      void Tone.Transport.stop()
      Tone.Transport.cancel()
      sequenceRef.current?.dispose()
      synthRef.current?.dispose()
      filterRef.current?.dispose()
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

      const audio = new Audio(src)
      audio.crossOrigin = 'anonymous'
      audio.preload = 'auto'
      audio.loop = true

      deckAudioRef.current[deckId] = audio
      deckSourceRef.current[deckId] = src

      if (isPlaying || wasPlaying) {
        void audio.play().catch(() => {
          setStatus(`Deck ${deckId} changed sources, but the browser blocked autoplay.`)
        })
      }
    })
  }, [isPlaying, scene.deckA.src, scene.deckB.src])

  useEffect(() => {
    const leftMix = clamp((100 - scene.crossfader) / 50, 0, 1)
    const rightMix = clamp(scene.crossfader / 50, 0, 1)

    if (deckAudioRef.current.A) {
      deckAudioRef.current.A.volume = 0.82 * leftMix
    }
    if (deckAudioRef.current.B) {
      deckAudioRef.current.B.volume = 0.82 * rightMix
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

      const bg = context.createLinearGradient(0, 0, width, height)
      bg.addColorStop(0, analysis.mood === 'euphoric' ? 'rgba(255, 172, 93, 0.16)' : 'rgba(123, 109, 255, 0.16)')
      bg.addColorStop(0.5, analysis.mood === 'cinematic' ? 'rgba(132, 93, 255, 0.18)' : 'rgba(255, 86, 86, 0.14)')
      bg.addColorStop(1, analysis.mood === 'warm' ? 'rgba(255, 138, 91, 0.18)' : 'rgba(92, 72, 255, 0.16)')
      context.fillStyle = bg
      context.fillRect(0, 0, width, height)

      const bars = 42
      const energy = isPlaying ? 1 : 0.34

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

  const buildSynth = async (
    nextScene: Scene,
    options?: { preserveTransport?: boolean },
  ) => {
    await Tone.start()

    const transportSeconds = Tone.Transport.seconds
    const wasStarted = Tone.Transport.state === 'started'

    sequenceRef.current?.dispose()
    synthRef.current?.dispose()
    filterRef.current?.dispose()
    Tone.Transport.cancel()

    const filter = new Tone.Filter(nextScene.filter, 'lowpass').toDestination()
    const synth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: nextScene.synth },
      envelope: {
        attack: 0.02,
        decay: 0.15,
        sustain: 0.42,
        release: nextScene.release,
      },
      volume: -8,
    }).connect(filter)

    const sequence = new Tone.Sequence(
      (time, note) => {
        synthStepRef.current += 1
        if (note) {
          synth.triggerAttackRelease(note, '8n', time, 0.8)
        }
      },
      nextScene.pattern,
      '8n',
    )

    filterRef.current = filter
    synthRef.current = synth
    sequenceRef.current = sequence
    Tone.Transport.bpm.value = nextScene.tempo

    if (options?.preserveTransport) {
      sequence.start(0, transportSeconds)
      if (wasStarted) {
        Tone.Transport.start(undefined, transportSeconds)
      }
    } else {
      sequence.start(0)
    }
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
          setStatus(`Deck ${deckId} could not autoplay. The source may block playback or CORS.`)
        }
      }),
    )
  }

  const startScene = async (nextScene: Scene, origin: 'auto' | 'gesture') => {
    try {
      await buildSynth(nextScene)
      await syncDeckPlayback(false)
      Tone.Transport.start()
      setIsPlaying(true)
      autoplayBlockedRef.current = false
      setStatus(
        origin === 'auto'
          ? `Auto-performing ${nextScene.title}. The script is driving the booth live.`
          : `Audio unlocked. ${nextScene.title} is now performing live.`,
      )
    } catch {
      autoplayBlockedRef.current = true
      setIsPlaying(false)
      setStatus('Autoplay is blocked by the browser right now. Typing or focusing the editor will retry audio automatically.')
    }
  }

  const handleStop = () => {
    void Tone.Transport.stop()
    ;(['A', 'B'] as DeckId[]).forEach((deckId) => {
      const audio = deckAudioRef.current[deckId]
      if (!audio) {
        return
      }
      audio.pause()
      audio.currentTime = 0
    })
    setIsPlaying(false)
    setStatus(`Stopped ${scene.title}. Keep shaping the scene from the editor.`)
  }

  const ensurePlayback = () => {
    if (!autoplayBlockedRef.current && isPlaying) {
      return
    }

    void startScene(scene, 'gesture')
  }

  useEffect(() => {
    void startScene(scene, 'auto')
  }, [])

  useEffect(() => {
    if (!isPlaying) {
      return
    }

    let cancelled = false

    const syncLiveScene = async () => {
      await buildSynth(scene, { preserveTransport: true })
      if (cancelled) {
        return
      }
      setStatus(`Live updated ${scene.title}. Intent now reads as ${analysis.mood}.`)
    }

    void syncLiveScene()
    return () => {
      cancelled = true
    }
  }, [analysis.mood, isPlaying, scene])

  const applySuggestion = (patch: string) => {
    setScript((current) => `${current.trimEnd()}${patch}`.trimStart())
  }

  return (
    <main className={`workbench mood-${analysis.mood}`}>
      <section className="editor-panel panel">
        <div className="ambient-head">
          <div className="ambient-title">
            <span className={`status-dot ${isPlaying ? 'live' : ''}`}></span>
            <p>{scene.title}</p>
          </div>
          <div className="ambient-meta">
            <span>{scene.tempo} BPM</span>
            <span>{analysis.mood}</span>
            <span>{scene.synth}</span>
          </div>
        </div>

        <div className="editor-shell">
          <div className="line-editor" onFocus={ensurePlayback}>
            {scriptLines.map((line, index) => {
              const lineNumber = `${index + 1}`.padStart(2, ' ')
              const info = commandInfo[line.command]

              if (line.kind === 'blank') {
                return (
                  <div key={`line-${index}`} className="editor-line editor-line-blank">
                    <span className="line-number">{lineNumber}</span>
                    <button
                      className="blank-line-button"
                      onFocus={() => setActiveLine(index)}
                      onClick={() =>
                        updateLine(index, {
                          raw: '',
                          command: 'section',
                          value: 'new-part',
                          kind: 'known',
                        })
                      }
                    >
                      +
                    </button>
                  </div>
                )
              }

              if (line.kind === 'comment') {
                return (
                  <div key={`line-${index}`} className="editor-row">
                    <div className="editor-line">
                      <span className="line-number">{lineNumber}</span>
                      <span className="comment-token">//</span>
                      <input
                        className="value-input"
                        value={line.value}
                        onFocus={() => setActiveLine(index)}
                        onKeyDown={(event) => {
                          ensurePlayback()
                          if (event.key === 'Enter') {
                            event.preventDefault()
                            insertBlankLine(index)
                          }
                        }}
                        onChange={(event) =>
                          updateLine(index, { ...line, value: event.target.value })
                        }
                      />
                    </div>
                    {activeLine === index ? (
                      <div className="line-help">
                        <p className="line-summary">Comment line</p>
                        <p className="line-effect">
                          Use comments to leave notes to yourself without changing the sound.
                        </p>
                      </div>
                    ) : null}
                  </div>
                )
              }

              const commandOptions = getCommandOptions(line.command)

              const datalistId = commandOptions.length
                ? `line-options-${index}-${line.command}`
                : undefined

              return (
                <div key={`line-${index}`} className="editor-row">
                  <div className="editor-line">
                    <span className="line-number">{lineNumber}</span>
                    <input
                      className="command-input"
                      value={line.command}
                      list="command-list"
                      onFocus={() => setActiveLine(index)}
                      onKeyDown={(event) => {
                        ensurePlayback()
                        if (event.key === 'Enter') {
                          event.preventDefault()
                          insertBlankLine(index)
                        }
                      }}
                      onChange={(event) => {
                        const nextCommand = event.target.value
                        updateLine(index, {
                          ...line,
                          command: nextCommand,
                          kind: knownCommands.has(nextCommand) ? 'known' : 'free',
                        })
                      }}
                    />
                    {commandOptions.length > 0 ? (
                      <div className="value-picker">
                        <input
                          className="value-input"
                          value={line.value}
                          list={datalistId}
                          onFocus={() => setActiveLine(index)}
                          onKeyDown={(event) => {
                            ensurePlayback()
                            if (event.key === 'Enter') {
                              event.preventDefault()
                              insertBlankLine(index)
                            }
                          }}
                          onChange={(event) =>
                            updateLine(index, { ...line, value: event.target.value })
                          }
                        />
                        <select
                          className="value-select"
                          aria-label={`${line.command} presets`}
                          value={commandOptions.includes(line.value) ? line.value : ''}
                          onFocus={() => setActiveLine(index)}
                          onChange={(event) =>
                            updateLine(index, { ...line, value: event.target.value })
                          }
                        >
                          <option value="">...</option>
                          {commandOptions.map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </select>
                        <datalist id={datalistId}>
                          {commandOptions.map((option) => (
                            <option key={option} value={option} />
                          ))}
                        </datalist>
                      </div>
                    ) : (
                      <input
                        className="value-input"
                        value={line.value}
                        onFocus={() => setActiveLine(index)}
                        onKeyDown={(event) => {
                          ensurePlayback()
                          if (event.key === 'Enter') {
                            event.preventDefault()
                            insertBlankLine(index)
                          }
                        }}
                        onChange={(event) =>
                          updateLine(index, { ...line, value: event.target.value })
                        }
                      />
                    )}
                  </div>
                  {info && activeLine === index ? (
                    <div className="line-help">
                      <p className="line-summary">{info.summary}</p>
                      <p className="line-effect">{describeCurrentValue(line.command, line.value)}</p>
                      {info.options?.length ? (
                        <div className="option-guide">
                          {info.options.map((option) => (
                            <button
                              key={`${line.command}-${option.value}`}
                              className={`option-chip ${line.value === option.value ? 'active' : ''}`}
                              onClick={() => updateLine(index, { ...line, value: option.value })}
                            >
                              <strong>{option.value}</strong>
                              <span>{option.description}</span>
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              )
            })}
          </div>
        </div>

        <datalist id="command-list">
          {[...knownCommands].map((command) => (
            <option key={command} value={command} />
          ))}
        </datalist>

        <div className="pattern-ribbon" aria-hidden="true">
          {scene.pattern.map((step, index) => (
            <span
              key={`${step ?? 'rest'}-${index}`}
              className={step ? 'step-on' : 'step-off'}
            />
          ))}
        </div>
      </section>

      <section className="preview-panel">
        <article className="panel scene-panel">
          <div className="scene-whisper">
            <p>{analysis.intent}</p>
            <span>{status}</span>
          </div>

          <div className="digest-row">
            {analysis.genome.map((entry) => (
              <div key={entry.label} className="genome-chip">
                <span className="mini-label">{entry.label}</span>
                <strong>{entry.value}</strong>
              </div>
            ))}
          </div>

          <canvas ref={visualizerRef} className="visualizer" />

          <div className="narrative-grid">
            {analysis.narrative.map((line) => (
              <div key={line} className="thought-card">
                <p>{line}</p>
              </div>
            ))}
          </div>
        </article>

        <div className="preview-stack">
          <article className="panel side-panel">
            <div className="side-heading">
              <p>suggestions</p>
              <span>{analysis.complexity}</span>
            </div>

            <div className="suggestion-list">
              {analysis.suggestions.map((suggestion) => (
                <button
                  key={suggestion.label}
                  className="suggestion-card"
                  onClick={() => applySuggestion(suggestion.patch)}
                >
                  <strong>{suggestion.patch.trim()}</strong>
                  <p>{suggestion.reason}</p>
                </button>
              ))}
              {analysis.suggestions.length === 0 ? (
                <div className="thought-card">
                  <p>The script already has a balanced structure, clear identity, and enough contrast to perform well.</p>
                </div>
              ) : null}
            </div>
          </article>

          <article className="panel side-panel">
            <div className="side-heading">
              <p>structure</p>
              <span>{scene.sections.length}</span>
            </div>

            <div className="diagnostic-list">
              {analysis.diagnostics.map((diagnostic) => (
                <div
                  key={diagnostic.message}
                  className={`diagnostic-card diagnostic-${diagnostic.tone}`}
                >
                  <p>{diagnostic.message}</p>
                </div>
              ))}
              {analysis.diagnostics.length === 0 ? (
                <div className="diagnostic-card diagnostic-info">
                  <p>No structural warnings right now. The compiler thinks this scene is coherent.</p>
                </div>
              ) : null}
            </div>

            <div className="section-atlas">
              {scene.sections.map((section, index) => (
                <div key={`${section}-${index}`} className="section-node">
                  <span>{String(index + 1).padStart(2, '0')}</span>
                  <strong>{section}</strong>
                </div>
              ))}
            </div>

            <div className="help-block">
              <p>{scene.notes}</p>
              <p className="quiet-line">
                `title` `notes` `tempo` `synth` `pattern` `filter` `release` `mix` `deckA`
                `deckB` `visuals` `section`
              </p>
              <button className="ghost-button" onClick={handleStop}>
                hush
              </button>
            </div>
          </article>
        </div>
      </section>
    </main>
  )
}

export default App
