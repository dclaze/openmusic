import { clamp, type PhysicsModel, type Scene } from '../lang/runtime'

export const buildSynthCall = (scene: Scene) =>
  `synth(${scene.synth}, morph:${scene.synthMorph.toFixed(2)}, bend:${scene.synthBend.toFixed(2)})`

export const buildCustomPartials = (scene: Scene, physics: PhysicsModel) => {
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
