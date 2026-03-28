import { describe, expect, it } from 'vitest'
import { compileLegacyPhysicsAst, compileLegacyProjectAst, deriveSceneForStory, getActiveStoryState } from './compile'
import { parseLegacyPhysicsAst, parseLegacyProjectAst } from './parser'
import { defaultPhysicsScript, defaultScript } from './runtime'

describe('legacy language compiler boundary', () => {
  it('parses the current default project script into block AST', () => {
    const ast = parseLegacyProjectAst(defaultScript)

    expect(ast.score?.name).toBe('neon_rooftop')
    expect(ast.story?.title).toBe('Neon Rooftop Arc')
    expect(ast.layers.map((layer) => layer.name)).toContain('chorus_open')
    expect(ast.story?.scenes).toHaveLength(7)
  })

  it('compiles the current default project into the current runtime model', () => {
    const project = compileLegacyProjectAst(parseLegacyProjectAst(defaultScript))

    expect(project.scoreName).toBe('neon_rooftop')
    expect(project.scene.tempo).toBe(124)
    expect(project.scene.synth).toBe('sawtooth')
    expect(project.scene.pattern).toEqual(['A3', null, 'C4', 'E4', 'G4', null, 'E4', 'C5', 'E4'].slice(0, 16))
    expect(project.layers.chorus_open?.filter).toBe(1560)
    expect(project.story.scenes.at(-1)?.layer).toBe('final_horizon')
  })

  it('derives story timeline and active scene behavior-preservingly', () => {
    const project = compileLegacyProjectAst(parseLegacyProjectAst(defaultScript))
    const storyState = getActiveStoryState(project.story, 32)

    expect(storyState.activeScene.label).toBe('chorus')
    expect(storyState.localBar).toBe(8)

    const liveScene = deriveSceneForStory(
      project.scene,
      storyState.activeScene,
      project.layers,
      storyState.sceneProgress,
    )

    expect(liveScene.release).toBe(0.46)
    expect(liveScene.crossfader).toBe(56)
    expect(liveScene.pattern).toEqual(['A3', 'E4', 'C4', 'E4', 'G4', 'E4', 'C5', 'E4'])
    expect(liveScene.filter).toBeGreaterThan(1560)
  })

  it('compiles legacy physics defaults into the current runtime model', () => {
    const physics = compileLegacyPhysicsAst(parseLegacyPhysicsAst(defaultPhysicsScript))

    expect(physics.harmonicTilt).toBe(1)
    expect(physics.bendResponse).toBe(1)
    expect(physics.cutoffTracking).toBe(1)
    expect(physics.releaseScaling).toBe(1)
  })
})
