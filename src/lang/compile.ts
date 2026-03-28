import type { CallNode, LayerBlockNode, LegacyPhysicsAst, LegacyProjectAst } from './ast'
import {
  clamp,
  fallbackPhysics,
  fallbackScene,
  type LayerPatch,
  type LayerPatchMap,
  type PhysicsModel,
  type ProjectModel,
  type Scene,
  type StoryScene,
} from './runtime'
import { parseSynthArgs, parseTrackValue } from './parser'

const buildPattern = (value: string) =>
  value
    .split(/\s+/)
    .map((token) => (token === '-' ? null : token))
    .slice(0, 16)

const compileSceneCalls = (calls: CallNode[]): Scene => {
  const scene: Scene = { ...fallbackScene }
  const sections: string[] = []

  calls.forEach(({ command, value }) => {
    switch (command) {
      case 'title':
        scene.title = value || scene.title
        break
      case 'notes':
        scene.notes = value || scene.notes
        break
      case 'tempo':
        scene.tempo = clamp(Number(value) || scene.tempo, 60, 180)
        break
      case 'synth': {
        const synthArgs = parseSynthArgs(value)
        scene.synth = synthArgs.waveform
        scene.synthMorph = synthArgs.morph
        scene.synthBend = synthArgs.bend
        break
      }
      case 'pattern':
        scene.pattern = buildPattern(value)
        break
      case 'filter':
        scene.filter = clamp(Number(value) || scene.filter, 180, 2400)
        break
      case 'release':
        scene.release = clamp(Number(value) || scene.release, 0.08, 1.8)
        break
      case 'mix':
        scene.crossfader = clamp(Number(value) || scene.crossfader, 0, 100)
        break
      case 'deckA':
        scene.deckA = parseTrackValue(value, scene.deckA)
        break
      case 'deckB':
        scene.deckB = parseTrackValue(value, scene.deckB)
        break
      case 'visuals':
        scene.visuals = value || scene.visuals
        break
      case 'section':
        if (value) {
          sections.push(value)
        }
        break
      default:
        break
    }
  })

  scene.sections = sections.length ? sections : scene.sections
  return scene
}

const compileLayerPatch = (layer: LayerBlockNode): LayerPatch => {
  const patch: LayerPatch = {}

  layer.calls.forEach(({ command, value }) => {
    switch (command) {
      case 'notes':
        patch.notes = value
        break
      case 'synth': {
        const synthArgs = parseSynthArgs(value)
        patch.synth = synthArgs.waveform
        patch.synthMorph = synthArgs.morph
        patch.synthBend = synthArgs.bend
        break
      }
      case 'pattern':
        patch.pattern = buildPattern(value)
        break
      case 'filter':
        patch.filter = clamp(Number(value) || fallbackScene.filter, 180, 2400)
        break
      case 'release':
        patch.release = clamp(Number(value) || fallbackScene.release, 0.08, 1.8)
        break
      case 'mix':
        patch.crossfader = clamp(Number(value) || fallbackScene.crossfader, 0, 100)
        break
      case 'deckA':
        patch.deckA = parseTrackValue(value, fallbackScene.deckA)
        break
      case 'deckB':
        patch.deckB = parseTrackValue(value, fallbackScene.deckB)
        break
      case 'visuals':
        patch.visuals = value
        break
      default:
        break
    }
  })

  return patch
}

export const compileLegacyPhysicsAst = (ast: LegacyPhysicsAst): PhysicsModel => {
  const physics = { ...fallbackPhysics }

  ast.blocks.forEach((block) => {
    block.calls.forEach(({ command, value }) => {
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
  })

  return physics
}

export const compileLegacyProjectAst = (ast: LegacyProjectAst): ProjectModel => {
  const baseScene = ast.score ? compileSceneCalls(ast.score.calls) : { ...fallbackScene }
  const scoreName = ast.story?.uses[0] || ast.score?.name || baseScene.title.trim() || 'main_score'
  const layers = ast.layers.reduce<LayerPatchMap>((acc, layer) => {
    acc[layer.name] = compileLayerPatch(layer)
    return acc
  }, {})
  const storyScenes: StoryScene[] = ast.story?.scenes.length
    ? ast.story.scenes.map((scene) => ({
        id: scene.label.toLowerCase().replace(/[^\w]+/g, '_'),
        label: scene.label,
        bars: scene.bars,
        tone: scene.tone,
        layer: scene.layer,
      }))
    : [
        { id: 'intro', label: 'intro', bars: 8, tone: 'ember_walk', layer: 'intro_bed' },
        { id: 'drop', label: 'drop', bars: 16, tone: 'ignition', layer: 'chorus_open' },
      ]

  return {
    scoreName,
    scene: baseScene,
    layers,
    story: {
      title: ast.story?.title || 'Story Arc',
      scenes: storyScenes,
    },
  }
}

export const getStoryTimeline = (story: ProjectModel['story']) => {
  const timeline: Array<StoryScene & { start: number; end: number }> = []
  let cursor = 0
  story.scenes.forEach((storyScene) => {
    timeline.push({ ...storyScene, start: cursor, end: cursor + storyScene.bars })
    cursor += storyScene.bars
  })
  return timeline
}

export const getActiveStoryState = (story: ProjectModel['story'], transportBars: number) => {
  const timeline = getStoryTimeline(story)
  const activeScene =
    timeline.find((entry) => transportBars >= entry.start && transportBars < entry.end) ??
    timeline.at(-1) ?? {
      id: 'intro',
      label: 'intro',
      bars: 8,
      tone: 'ember_walk',
      layer: 'intro_bed',
      start: 0,
      end: 8,
    }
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

export const deriveSceneForStory = (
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
