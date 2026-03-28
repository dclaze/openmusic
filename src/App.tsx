import { useEffect, useMemo, useRef, useState } from 'react'
import * as Tone from 'tone'
import './App.css'

type DeckId = 'A' | 'B'

type Track = {
  id: string
  title: string
  artist: string
  src: string
  sourceType: 'demo' | 'url' | 'file'
}

type DeckState = {
  trackId: string
  isPlaying: boolean
  volume: number
  currentTime: number
  duration: number
}

type Waveform = 'sine' | 'square' | 'triangle' | 'sawtooth'

type SynthPreset = {
  name: string
  waveform: Waveform
  tempo: number
  notes: string[]
  release: number
  detune: number
  filter: number
  pattern: Array<string | null>
  accent: string
  description: string
}

type SynthKeyword = {
  name: string
  accent: string
  matches: string[]
  preset: Omit<SynthPreset, 'name' | 'accent'>
}

const demoTracks: Track[] = [
  {
    id: 'midnight-run',
    title: 'Midnight Run',
    artist: 'SoundHelix',
    src: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
    sourceType: 'demo',
  },
  {
    id: 'coastline-bloom',
    title: 'Coastline Bloom',
    artist: 'SoundHelix',
    src: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3',
    sourceType: 'demo',
  },
  {
    id: 'neon-skyline',
    title: 'Neon Skyline',
    artist: 'SoundHelix',
    src: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3',
    sourceType: 'demo',
  },
]

const defaultPrompt =
  'Make a glossy house groove with warm chords, punchy bass, and a late-night rooftop energy.'

const synthKeywords: SynthKeyword[] = [
  {
    name: 'Night Drive',
    accent: 'Neon house',
    matches: ['house', 'dance', 'club', 'rooftop', 'night'],
    preset: {
      waveform: 'sawtooth',
      tempo: 124,
      notes: ['A3', 'C4', 'E4', 'G4'],
      release: 0.32,
      detune: 6,
      filter: 980,
      pattern: ['A3', null, 'C4', 'E4', 'G4', null, 'E4', 'C4'],
      description: 'A steady four-on-the-floor flavored pulse with glossy top chords.',
    },
  },
  {
    name: 'Cloud Drift',
    accent: 'Ambient wash',
    matches: ['ambient', 'float', 'dream', 'cinematic', 'atmospheric'],
    preset: {
      waveform: 'triangle',
      tempo: 86,
      notes: ['D4', 'F4', 'A4', 'C5'],
      release: 1.4,
      detune: 2,
      filter: 640,
      pattern: ['D4', null, 'F4', null, 'A4', 'C5', null, 'F4'],
      description: 'Longer notes, slower pulses, and an airy pad-like movement.',
    },
  },
  {
    name: 'Warehouse Punch',
    accent: 'Industrial pulse',
    matches: ['techno', 'warehouse', 'industrial', 'dark', 'punchy'],
    preset: {
      waveform: 'square',
      tempo: 132,
      notes: ['F2', 'F3', 'Ab3', 'C4'],
      release: 0.18,
      detune: 10,
      filter: 1280,
      pattern: ['F2', 'F3', null, 'Ab3', 'F2', 'C4', null, 'F3'],
      description: 'Sharper transients and a more mechanical groove for heavier mixing.',
    },
  },
  {
    name: 'Sunset Bounce',
    accent: 'Funky bounce',
    matches: ['funk', 'groove', 'bounce', 'soul', 'disco'],
    preset: {
      waveform: 'sine',
      tempo: 108,
      notes: ['C3', 'E3', 'G3', 'Bb3'],
      release: 0.45,
      detune: 0,
      filter: 720,
      pattern: ['C3', 'E3', null, 'G3', 'Bb3', 'G3', null, 'E3'],
      description: 'Rounder tones and syncopated accents that sit well under a vocal sample.',
    },
  },
]

const formatTime = (value: number) => {
  if (!Number.isFinite(value) || value < 0) {
    return '0:00'
  }

  const minutes = Math.floor(value / 60)
  const seconds = Math.floor(value % 60)
  return `${minutes}:${seconds.toString().padStart(2, '0')}`
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))

const createPresetFromPrompt = (prompt: string): SynthPreset => {
  const text = prompt.toLowerCase()
  const selected =
    synthKeywords.find((keyword) =>
      keyword.matches.some((match) => text.includes(match)),
    ) ?? synthKeywords[0]

  const extraTempo =
    (text.includes('fast') ? 8 : 0) -
    (text.includes('slow') || text.includes('downtempo') ? 10 : 0)

  const brighter = text.includes('bright') || text.includes('sparkly')
  const deeper = text.includes('bass') || text.includes('deep')

  return {
    name: selected.name,
    accent: selected.accent,
    waveform: selected.preset.waveform,
    tempo: clamp(selected.preset.tempo + extraTempo, 70, 150),
    notes: selected.preset.notes,
    release: selected.preset.release + (text.includes('long') ? 0.5 : 0),
    detune: selected.preset.detune + (brighter ? 4 : 0),
    filter: clamp(
      selected.preset.filter + (brighter ? 220 : 0) - (deeper ? 120 : 0),
      220,
      2200,
    ),
    pattern: selected.preset.pattern,
    description: selected.preset.description,
  }
}

function App() {
  const [prompt, setPrompt] = useState(defaultPrompt)
  const [preset, setPreset] = useState<SynthPreset>(
    createPresetFromPrompt(defaultPrompt),
  )
  const [synthPlaying, setSynthPlaying] = useState(false)
  const [crossfader, setCrossfader] = useState(50)
  const [tracks, setTracks] = useState<Track[]>(demoTracks)
  const [urlInput, setUrlInput] = useState('')
  const [statusMessage, setStatusMessage] = useState(
    'Prompt a synth texture, load tracks into either deck, and blend them on the left side of your screen.',
  )
  const [decks, setDecks] = useState<Record<DeckId, DeckState>>({
    A: {
      trackId: demoTracks[0].id,
      isPlaying: false,
      volume: 0.86,
      currentTime: 0,
      duration: 0,
    },
    B: {
      trackId: demoTracks[1].id,
      isPlaying: false,
      volume: 0.86,
      currentTime: 0,
      duration: 0,
    },
  })

  const deckAudioRef = useRef<Record<DeckId, HTMLAudioElement | null>>({
    A: null,
    B: null,
  })
  const fileUrlsRef = useRef<string[]>([])
  const visualizerRef = useRef<HTMLCanvasElement | null>(null)
  const synthRef = useRef<Tone.PolySynth | null>(null)
  const filterRef = useRef<Tone.Filter | null>(null)
  const sequenceRef = useRef<Tone.Sequence<string | null> | null>(null)
  const synthStepRef = useRef(0)

  const deckAssignments = useMemo(() => {
    return {
      A: tracks.find((track) => track.id === decks.A.trackId) ?? tracks[0],
      B: tracks.find((track) => track.id === decks.B.trackId) ?? tracks[1] ?? tracks[0],
    }
  }, [decks.A.trackId, decks.B.trackId, tracks])

  const applyDeckVolumes = () => {
    const leftMix = clamp((100 - crossfader) / 50, 0, 1)
    const rightMix = clamp(crossfader / 50, 0, 1)

    ;(['A', 'B'] as DeckId[]).forEach((deckId) => {
      const audio = deckAudioRef.current[deckId]
      if (!audio) {
        return
      }

      const deckMix = deckId === 'A' ? leftMix : rightMix
      audio.volume = clamp(decks[deckId].volume * deckMix, 0, 1)
    })
  }

  useEffect(() => {
    applyDeckVolumes()
  }, [crossfader, decks.A.volume, decks.B.volume, decks.A.trackId, decks.B.trackId])

  useEffect(() => {
    return () => {
      fileUrlsRef.current.forEach((url) => URL.revokeObjectURL(url))
      void Tone.Transport.stop()
      sequenceRef.current?.dispose()
      synthRef.current?.dispose()
      filterRef.current?.dispose()
    }
  }, [])

  useEffect(() => {
    const audios: HTMLAudioElement[] = []

    ;(['A', 'B'] as DeckId[]).forEach((deckId) => {
      const audio = new Audio(deckAssignments[deckId]?.src ?? '')
      audio.crossOrigin = 'anonymous'
      audio.preload = 'auto'
      audios.push(audio)

      const syncState = () => {
        setDecks((current) => ({
          ...current,
          [deckId]: {
            ...current[deckId],
            duration: Number.isFinite(audio.duration) ? audio.duration : current[deckId].duration,
            currentTime: audio.currentTime,
            isPlaying: !audio.paused,
          },
        }))
      }

      audio.addEventListener('loadedmetadata', syncState)
      audio.addEventListener('timeupdate', syncState)
      audio.addEventListener('play', syncState)
      audio.addEventListener('pause', syncState)
      audio.addEventListener('ended', syncState)

      deckAudioRef.current[deckId]?.pause()
      deckAudioRef.current[deckId] = audio
      applyDeckVolumes()

    })
    return () => {
      audios.forEach((audio) => {
        audio.pause()
        audio.removeAttribute('src')
        audio.load()
      })
    }
  }, [deckAssignments.A?.src, deckAssignments.B?.src])

  useEffect(() => {
    let frame = 0

    const draw = () => {
      const canvas = visualizerRef.current
      if (!canvas) {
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

      const context = canvas.getContext('2d')
      if (!context) {
        frame = requestAnimationFrame(draw)
        return
      }

      context.setTransform(dpr, 0, 0, dpr, 0, 0)
      context.clearRect(0, 0, width, height)

      const gradient = context.createLinearGradient(0, 0, width, height)
      gradient.addColorStop(0, 'rgba(255, 151, 79, 0.18)')
      gradient.addColorStop(0.5, 'rgba(255, 80, 80, 0.14)')
      gradient.addColorStop(1, 'rgba(32, 10, 80, 0.35)')
      context.fillStyle = gradient
      context.fillRect(0, 0, width, height)

      const leftEnergy =
        (decks.A.isPlaying ? 0.4 : 0.08) *
        decks.A.volume *
        clamp((100 - crossfader) / 50, 0, 1)
      const rightEnergy =
        (decks.B.isPlaying ? 0.4 : 0.08) *
        decks.B.volume *
        clamp(crossfader / 50, 0, 1)
      const synthEnergy = synthPlaying ? 0.55 : 0.12
      const pulse = synthPlaying ? 0.24 + (synthStepRef.current % 2) * 0.12 : 0.08

      const bars = 36
      const gap = width / bars

      for (let index = 0; index < bars; index += 1) {
        const phase = frame / 28 + index * 0.42
        const wobble =
          Math.sin(phase + decks.A.currentTime * 1.2) * leftEnergy +
          Math.cos(phase * 1.1 + decks.B.currentTime * 0.8) * rightEnergy +
          Math.sin(phase * 0.6 + pulse * 12) * synthEnergy

        const magnitude = Math.abs(wobble) * (height * 0.65) + 18
        const x = index * gap + 4
        const barHeight = clamp(magnitude, 16, height - 16)
        const y = (height - barHeight) / 2

        const barGradient = context.createLinearGradient(x, y, x, y + barHeight)
        barGradient.addColorStop(0, '#ffe08a')
        barGradient.addColorStop(0.5, '#ff7f50')
        barGradient.addColorStop(1, '#8d4bff')

        context.fillStyle = barGradient
        context.fillRect(x, y, gap - 8, barHeight)
      }

      context.strokeStyle = 'rgba(255, 255, 255, 0.14)'
      context.lineWidth = 1
      context.beginPath()
      context.moveTo(0, height / 2)
      context.lineTo(width, height / 2)
      context.stroke()

      frame = requestAnimationFrame(draw)
    }

    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [
    crossfader,
    decks.A.currentTime,
    decks.A.isPlaying,
    decks.A.volume,
    decks.B.currentTime,
    decks.B.isPlaying,
    decks.B.volume,
    synthPlaying,
  ])

  const rebuildSynth = async (nextPreset: SynthPreset) => {
    await Tone.start()

    sequenceRef.current?.dispose()
    synthRef.current?.dispose()
    filterRef.current?.dispose()
    void Tone.Transport.stop()
    Tone.Transport.cancel()

    const filter = new Tone.Filter(nextPreset.filter, 'lowpass').toDestination()
    const synth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: nextPreset.waveform },
      envelope: {
        attack: 0.02,
        decay: 0.12,
        sustain: 0.4,
        release: nextPreset.release,
      },
      detune: nextPreset.detune,
      volume: -8,
    }).connect(filter)

    const sequence = new Tone.Sequence(
      (time, note) => {
        synthStepRef.current += 1
        if (note) {
          synth.triggerAttackRelease(note, '8n', time, 0.82)
        }
      },
      nextPreset.pattern,
      '8n',
    )

    filterRef.current = filter
    synthRef.current = synth
    sequenceRef.current = sequence

    Tone.Transport.bpm.value = nextPreset.tempo
    sequence.start(0)
  }

  const handleInterpretPrompt = async () => {
    const nextPreset = createPresetFromPrompt(prompt)
    setPreset(nextPreset)
    await rebuildSynth(nextPreset)
    setStatusMessage(
      `${nextPreset.name} is ready at ${nextPreset.tempo} BPM with a ${nextPreset.accent.toLowerCase()} profile.`,
    )
  }

  const toggleSynth = async () => {
    const nextPlaying = !synthPlaying
    if (!synthRef.current || !sequenceRef.current) {
      await handleInterpretPrompt()
    }

    await Tone.start()

    if (nextPlaying) {
      Tone.Transport.start()
      setStatusMessage(
        `Synth jam running: ${preset.name}, ${preset.waveform} wave, ${preset.tempo} BPM.`,
      )
    } else {
      Tone.Transport.pause()
      setStatusMessage('Synth jam paused. Your deck setup remains live.')
    }

    setSynthPlaying(nextPlaying)
  }

  const setDeckTrack = (deckId: DeckId, trackId: string) => {
    setDecks((current) => ({
      ...current,
      [deckId]: {
        ...current[deckId],
        trackId,
        currentTime: 0,
        duration: 0,
        isPlaying: false,
      },
    }))
  }

  const toggleDeck = async (deckId: DeckId) => {
    const audio = deckAudioRef.current[deckId]
    if (!audio) {
      return
    }

    if (audio.paused) {
      await audio.play()
      setStatusMessage(
        `Deck ${deckId} is live with ${deckAssignments[deckId]?.title ?? 'your track'}.`,
      )
    } else {
      audio.pause()
      setStatusMessage(`Deck ${deckId} paused.`)
    }
  }

  const seekDeck = (deckId: DeckId, nextTime: number) => {
    const audio = deckAudioRef.current[deckId]
    if (!audio) {
      return
    }

    audio.currentTime = nextTime
    setDecks((current) => ({
      ...current,
      [deckId]: {
        ...current[deckId],
        currentTime: nextTime,
      },
    }))
  }

  const updateDeckVolume = (deckId: DeckId, nextVolume: number) => {
    setDecks((current) => ({
      ...current,
      [deckId]: {
        ...current[deckId],
        volume: nextVolume,
      },
    }))
  }

  const addUrlTrack = () => {
    if (!urlInput.trim()) {
      return
    }

    const nextTrack: Track = {
      id: `url-${Date.now()}`,
      title: 'Remote stream',
      artist: 'Custom URL',
      src: urlInput.trim(),
      sourceType: 'url',
    }

    setTracks((current) => [nextTrack, ...current])
    setDeckTrack('B', nextTrack.id)
    setUrlInput('')
    setStatusMessage('Remote URL added to your library and loaded into Deck B.')
  }

  const handleFileImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) {
      return
    }

    const url = URL.createObjectURL(file)
    fileUrlsRef.current.push(url)

    const nextTrack: Track = {
      id: `file-${Date.now()}`,
      title: file.name.replace(/\.[^.]+$/, ''),
      artist: 'Local file',
      src: url,
      sourceType: 'file',
    }

    setTracks((current) => [nextTrack, ...current])
    setDeckTrack('A', nextTrack.id)
    setStatusMessage(`Imported ${file.name} and dropped it into Deck A.`)
    event.target.value = ''
  }

  return (
    <main className="studio-shell">
      <section className="studio-panel">
        <header className="hero-panel">
          <div>
            <p className="eyebrow">Left-Side Live Build</p>
            <h1>Music Maker DJ Lab</h1>
            <p className="hero-copy">
              Prompt a synth, blend two decks, and shape a software-engineer-built DJ booth
              with visual energy on top.
            </p>
          </div>
          <div className="hero-note">
            <span>Workflow</span>
            <strong>Keep this app on the left half of the screen.</strong>
            <p>
              I can’t move the Codex window directly, but this layout is tuned for a left-docked
              workspace while we keep iterating live.
            </p>
          </div>
        </header>

        <section className="top-grid">
          <article className="panel prompt-panel">
            <div className="panel-header">
              <div>
                <p className="eyebrow">Text To Sound</p>
                <h2>Prompt Synth Engine</h2>
              </div>
              <div className="pill">{preset.tempo} BPM</div>
            </div>

            <textarea
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              placeholder="Describe the vibe, groove, or mood you want to hear..."
            />

            <div className="action-row">
              <button className="primary" onClick={() => void handleInterpretPrompt()}>
                Interpret Prompt
              </button>
              <button className="secondary" onClick={() => void toggleSynth()}>
                {synthPlaying ? 'Pause Jam' : 'Start Jam'}
              </button>
            </div>

            <div className="preset-card">
              <div>
                <span className="mini-label">Mode</span>
                <strong>{preset.name}</strong>
              </div>
              <div>
                <span className="mini-label">Wave</span>
                <strong>{preset.waveform}</strong>
              </div>
              <div>
                <span className="mini-label">Accent</span>
                <strong>{preset.accent}</strong>
              </div>
            </div>

            <p className="panel-copy">{preset.description}</p>
          </article>

          <article className="panel visualizer-panel">
            <div className="panel-header">
              <div>
                <p className="eyebrow">Visual Energy</p>
                <h2>Stage Visualizer</h2>
              </div>
              <div className="pill live">Live</div>
            </div>
            <canvas ref={visualizerRef} className="visualizer" />
            <p className="panel-copy">
              This first pass reacts to synth motion, deck playback, and crossfader energy so the
              booth feels alive while we build out deeper audio analysis.
            </p>
          </article>
        </section>

        <section className="decks-grid">
          {(['A', 'B'] as DeckId[]).map((deckId) => {
            const deck = decks[deckId]
            const track = deckAssignments[deckId]

            return (
              <article key={deckId} className="panel deck-panel">
                <div className="panel-header">
                  <div>
                    <p className="eyebrow">Deck {deckId}</p>
                    <h2>{track?.title ?? 'Load a track'}</h2>
                  </div>
                  <div className="pill">{track?.artist ?? 'No source'}</div>
                </div>

                <label className="field-label">
                  Source
                  <select
                    value={deck.trackId}
                    onChange={(event) => setDeckTrack(deckId, event.target.value)}
                  >
                    {tracks.map((trackOption) => (
                      <option key={trackOption.id} value={trackOption.id}>
                        {trackOption.title} · {trackOption.artist}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="deck-controls">
                  <button className="primary" onClick={() => void toggleDeck(deckId)}>
                    {deck.isPlaying ? 'Pause' : 'Play'}
                  </button>
                  <div className="time-readout">
                    {formatTime(deck.currentTime)} / {formatTime(deck.duration)}
                  </div>
                </div>

                <label className="field-label">
                  Scrub
                  <input
                    type="range"
                    min={0}
                    max={deck.duration || 1}
                    step={0.1}
                    value={Math.min(deck.currentTime, deck.duration || 1)}
                    onChange={(event) => seekDeck(deckId, Number(event.target.value))}
                  />
                </label>

                <label className="field-label">
                  Deck Volume
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={deck.volume}
                    onChange={(event) =>
                      updateDeckVolume(deckId, Number(event.target.value))
                    }
                  />
                </label>

                <div className="deck-badges">
                  <span>{track?.sourceType.toUpperCase() ?? 'SOURCE'}</span>
                  <span>{deck.isPlaying ? 'PLAYING' : 'CUE'}</span>
                </div>
              </article>
            )
          })}
        </section>

        <section className="panel mixer-panel">
          <div className="panel-header">
            <div>
              <p className="eyebrow">Mixer</p>
              <h2>Crossfader And Library</h2>
            </div>
            <div className="pill">
              A {Math.round(clamp((100 - crossfader) / 50, 0, 1) * 100)}% · B{' '}
              {Math.round(clamp(crossfader / 50, 0, 1) * 100)}%
            </div>
          </div>

          <label className="field-label">
            Crossfader
            <input
              type="range"
              min={0}
              max={100}
              value={crossfader}
              onChange={(event) => setCrossfader(Number(event.target.value))}
            />
          </label>

          <div className="library-tools">
            <label className="field-label">
              Add Remote Audio URL
              <div className="inline-input">
                <input
                  type="url"
                  value={urlInput}
                  onChange={(event) => setUrlInput(event.target.value)}
                  placeholder="https://example.com/track.mp3"
                />
                <button className="secondary" onClick={addUrlTrack}>
                  Load URL
                </button>
              </div>
            </label>

            <label className="field-label">
              Import Local Audio
              <input type="file" accept="audio/*" onChange={handleFileImport} />
            </label>
          </div>

          <div className="track-list">
            {tracks.map((track) => (
              <div key={track.id} className="track-row">
                <div>
                  <strong>{track.title}</strong>
                  <p>
                    {track.artist} · {track.sourceType}
                  </p>
                </div>
                <div className="track-actions">
                  <button className="secondary" onClick={() => setDeckTrack('A', track.id)}>
                    To A
                  </button>
                  <button className="secondary" onClick={() => setDeckTrack('B', track.id)}>
                    To B
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="bottom-grid">
          <article className="panel note-panel">
            <p className="eyebrow">Reality Check</p>
            <h2>Popular Music Integrations</h2>
            <p className="panel-copy">
              Subscription services like Amazon Music usually do not expose a browser API that lets
              a custom app decode and remix your private stream directly. The buildable route is:
              local files, direct audio URLs, open stems, licensed partner SDKs, or embeds.
            </p>
          </article>

          <article className="panel status-panel">
            <p className="eyebrow">Booth Status</p>
            <h2>Live Notes</h2>
            <p className="panel-copy">{statusMessage}</p>
          </article>
        </section>
      </section>
    </main>
  )
}

export default App
