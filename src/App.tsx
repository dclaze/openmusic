import { useEffect, useMemo, useRef, useState } from 'react'
import * as Tone from 'tone'
import './App.css'

type DeckId = 'A' | 'B'
type Waveform = 'sine' | 'square' | 'triangle' | 'sawtooth'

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

const formatTime = (value: number) => {
  if (!Number.isFinite(value) || value < 0) {
    return '0:00'
  }

  const minutes = Math.floor(value / 60)
  const seconds = Math.floor(value % 60)
  return `${minutes}:${seconds.toString().padStart(2, '0')}`
}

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
  const scene = useMemo(() => parseScript(script), [script])

  const sceneDigest = useMemo(() => {
    return [
      `${scene.tempo} BPM`,
      `${scene.synth} synth`,
      `${scene.pattern.filter(Boolean).length} active notes`,
      `${scene.visuals} visuals`,
    ]
  }, [scene])

  useEffect(() => {
    if (!isPlaying) {
      setStatus(`Compiled ${scene.title} with ${scene.sections.length} sections.`)
    }
  }, [isPlaying, scene])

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
      bg.addColorStop(0, 'rgba(255, 172, 93, 0.16)')
      bg.addColorStop(0.5, 'rgba(255, 86, 86, 0.14)')
      bg.addColorStop(1, 'rgba(92, 72, 255, 0.16)')
      context.fillStyle = bg
      context.fillRect(0, 0, width, height)

      const bars = 42
      const energy = isPlaying ? 1 : 0.34
      const visualBias =
        scene.visuals.includes('prism') || scene.visuals.includes('laser') ? 1.2 : 0.9

      for (let index = 0; index < bars; index += 1) {
        const x = (width / bars) * index
        const phase = frame / 32 + index * 0.35 + scene.tempo / 40
        const patternWeight = scene.pattern[index % scene.pattern.length] ? 1 : 0.45
        const heightValue =
          (Math.abs(Math.sin(phase)) * 0.45 +
            Math.abs(Math.cos(phase * 0.6 + synthStepRef.current * 0.08)) * 0.4) *
            energy *
            visualBias *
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

      context.strokeStyle = 'rgba(255,255,255,0.12)'
      context.beginPath()
      context.moveTo(0, height * 0.6)
      context.lineTo(width, height * 0.6)
      context.stroke()

      frame = requestAnimationFrame(draw)
    }

    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [isPlaying, scene])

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

  const handlePlay = async () => {
    await buildSynth(scene)
    await syncDeckPlayback(true)

    Tone.Transport.start()
    setIsPlaying(true)
    setStatus(`Playing ${scene.title}. Script is the source of truth.`)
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
    setStatus(`Stopped ${scene.title}. Edit the code and compile by typing.`)
  }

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
      setStatus(`Live updated ${scene.title} from the editor.`)
    }

    void syncLiveScene()

    return () => {
      cancelled = true
    }
  }, [isPlaying, scene])

  return (
    <main className="workbench">
      <section className="editor-panel panel">
        <div className="panel-topline">
          <div>
            <p className="eyebrow">Music CAD</p>
            <h1>{scene.title}</h1>
          </div>
          <div className="transport">
            <button className="primary" onClick={() => void handlePlay()}>
              Play Scene
            </button>
            <button className="secondary" onClick={handleStop}>
              Stop
            </button>
          </div>
        </div>

        <p className="supporting-copy">
          Less dashboard, more instrument code. Edit the script and the booth recompiles itself.
        </p>

        <div className="editor-shell">
          <pre className="gutter" aria-hidden="true">
            {lineNumbers(script)}
          </pre>
          <textarea
            className="code-editor"
            spellCheck={false}
            value={script}
            onChange={(event) => setScript(event.target.value)}
          />
        </div>

        <div className="command-strip">
          <span>`tempo 128`</span>
          <span>`synth triangle`</span>
          <span>`pattern A3 - C4 E4`</span>
          <span>`deckA demo:midnight`</span>
          <span>`deckB https://...mp3`</span>
        </div>
      </section>

      <section className="preview-panel">
        <article className="panel scene-panel">
          <div className="panel-topline compact">
            <div>
              <p className="eyebrow">Compiled Scene</p>
              <h2>Live Output</h2>
            </div>
            <div className={`status-pill ${isPlaying ? 'live' : ''}`}>
              {isPlaying ? 'Live' : 'Idle'}
            </div>
          </div>

          <p className="notes">{scene.notes}</p>

          <div className="digest-row">
            {sceneDigest.map((entry) => (
              <span key={entry}>{entry}</span>
            ))}
          </div>

          <canvas ref={visualizerRef} className="visualizer" />

          <div className="scene-grid">
            <div className="scene-card">
              <span className="mini-label">Pattern</span>
              <strong>{scene.pattern.map((step) => step ?? '·').join(' ')}</strong>
            </div>
            <div className="scene-card">
              <span className="mini-label">Deck A</span>
              <strong>{scene.deckA.title}</strong>
              <p>{scene.deckA.artist}</p>
            </div>
            <div className="scene-card">
              <span className="mini-label">Deck B</span>
              <strong>{scene.deckB.title}</strong>
              <p>{scene.deckB.artist}</p>
            </div>
            <div className="scene-card">
              <span className="mini-label">Mixer</span>
              <strong>
                {Math.round(clamp((100 - scene.crossfader) / 50, 0, 1) * 100)} /{' '}
                {Math.round(clamp(scene.crossfader / 50, 0, 1) * 100)}
              </strong>
              <p>A/B blend</p>
            </div>
          </div>
        </article>

        <article className="panel side-panel">
          <div className="panel-topline compact">
            <div>
              <p className="eyebrow">Structure</p>
              <h2>Program Notes</h2>
            </div>
            <div className="status-pill">{formatTime(Tone.Transport.seconds)}</div>
          </div>

          <div className="sections-list">
            {scene.sections.map((section, index) => (
              <div key={`${section}-${index}`} className="section-row">
                <span>{String(index + 1).padStart(2, '0')}</span>
                <strong>{section}</strong>
              </div>
            ))}
          </div>

          <div className="help-block">
            <p className="mini-label">Mini DSL</p>
            <p>
              Commands supported right now: `title`, `notes`, `tempo`, `synth`, `pattern`,
              `filter`, `release`, `mix`, `deckA`, `deckB`, `visuals`, `section`.
            </p>
            <p>{status}</p>
          </div>
        </article>
      </section>
    </main>
  )
}

export default App
