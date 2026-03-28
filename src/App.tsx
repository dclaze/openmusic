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

const lineNumbers = (source: string) =>
  source
    .split('\n')
    .map((_, index) => `${index + 1}`.padStart(2, ' '))
    .join('\n')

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

  const visualizerRef = useRef<HTMLCanvasElement | null>(null)
  const synthRef = useRef<Tone.PolySynth | null>(null)
  const filterRef = useRef<Tone.Filter | null>(null)
  const sequenceRef = useRef<Tone.Sequence<string | null> | null>(null)
  const deckAudioRef = useRef<Record<DeckId, HTMLAudioElement | null>>({ A: null, B: null })
  const synthStepRef = useRef(0)
  const autoplayBlockedRef = useRef(false)

  const scene = useMemo(() => parseScript(script), [script])
  const analysis = useMemo(() => analyzeScene(scene), [scene])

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
    const audios: HTMLAudioElement[] = []

    ;([
      ['A', scene.deckA],
      ['B', scene.deckB],
    ] as const).forEach(([deckId, track]) => {
      const audio = new Audio(track.src)
      audio.crossOrigin = 'anonymous'
      audio.preload = 'auto'
      audio.loop = true
      deckAudioRef.current[deckId] = audio
      audios.push(audio)
    })

    return () => {
      audios.forEach((audio) => {
        audio.pause()
        audio.removeAttribute('src')
        audio.load()
      })
    }
  }, [scene.deckA, scene.deckB])

  useEffect(() => {
    const leftMix = clamp((100 - scene.crossfader) / 50, 0, 1)
    const rightMix = clamp(scene.crossfader / 50, 0, 1)

    if (deckAudioRef.current.A) {
      deckAudioRef.current.A.volume = 0.82 * leftMix
    }
    if (deckAudioRef.current.B) {
      deckAudioRef.current.B.volume = 0.82 * rightMix
    }
  }, [scene.crossfader, scene.deckA, scene.deckB])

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

  const buildSynth = async (nextScene: Scene) => {
    await Tone.start()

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
    sequence.start(0)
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
      await syncDeckPlayback(true)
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
      await buildSynth(scene)
      if (cancelled) {
        return
      }

      await syncDeckPlayback(true)
      if (cancelled) {
        return
      }

      Tone.Transport.start()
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
        <div className="panel-topline">
          <div>
            <p className="eyebrow">Music CAD</p>
            <h1>{scene.title}</h1>
          </div>
          <div className="transport">
            <button className="secondary" onClick={handleStop}>
              Stop
            </button>
          </div>
        </div>

        <p className="supporting-copy">{analysis.intent}</p>

        <div className="editor-shell">
          <pre className="gutter" aria-hidden="true">
            {lineNumbers(script)}
          </pre>
          <textarea
            className="code-editor"
            spellCheck={false}
            value={script}
            onFocus={ensurePlayback}
            onKeyDown={ensurePlayback}
            onChange={(event) => setScript(event.target.value)}
          />
        </div>

        <div className="command-strip">
          {['tempo 128', 'synth triangle', 'pattern A3 - C4 E4', 'deckA demo:midnight', 'visuals prism laser'].map(
            (command) => (
              <span key={command}>`{command}`</span>
            ),
          )}
        </div>
      </section>

      <section className="preview-panel">
        <article className="panel scene-panel">
          <div className="panel-topline compact">
            <div>
              <p className="eyebrow">Compiler Brain</p>
              <h2>Live Inference</h2>
            </div>
            <div className={`status-pill ${isPlaying ? 'live' : ''}`}>{analysis.mood}</div>
          </div>

          <p className="notes">{scene.notes}</p>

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
                <span className="mini-label">Read</span>
                <p>{line}</p>
              </div>
            ))}
          </div>
        </article>

        <div className="preview-stack">
          <article className="panel side-panel">
            <div className="panel-topline compact">
              <div>
                <p className="eyebrow">Generated Guidance</p>
                <h2>Next Moves</h2>
              </div>
              <div className="status-pill">{analysis.complexity}</div>
            </div>

            <div className="suggestion-list">
              {analysis.suggestions.map((suggestion) => (
                <button
                  key={suggestion.label}
                  className="suggestion-card"
                  onClick={() => applySuggestion(suggestion.patch)}
                >
                  <span className="mini-label">{suggestion.label}</span>
                  <strong>{suggestion.patch.trim()}</strong>
                  <p>{suggestion.reason}</p>
                </button>
              ))}
              {analysis.suggestions.length === 0 ? (
                <div className="thought-card">
                  <span className="mini-label">Healthy Scene</span>
                  <p>The script already has a balanced structure, clear identity, and enough contrast to perform well.</p>
                </div>
              ) : null}
            </div>
          </article>

          <article className="panel side-panel">
            <div className="panel-topline compact">
              <div>
                <p className="eyebrow">Diagnostics</p>
                <h2>Compiler Notes</h2>
              </div>
              <div className="status-pill">{analysis.diagnostics.length}</div>
            </div>

            <div className="diagnostic-list">
              {analysis.diagnostics.map((diagnostic) => (
                <div
                  key={diagnostic.message}
                  className={`diagnostic-card diagnostic-${diagnostic.tone}`}
                >
                  <span className="mini-label">{diagnostic.tone}</span>
                  <p>{diagnostic.message}</p>
                </div>
              ))}
              {analysis.diagnostics.length === 0 ? (
                <div className="diagnostic-card diagnostic-info">
                  <span className="mini-label">clear</span>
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
              <p className="mini-label">Runtime</p>
              <p>{status}</p>
              <p>
                Commands: `title`, `notes`, `tempo`, `synth`, `pattern`, `filter`, `release`,
                `mix`, `deckA`, `deckB`, `visuals`, `section`.
              </p>
            </div>
          </article>
        </div>
      </section>
    </main>
  )
}

export default App
