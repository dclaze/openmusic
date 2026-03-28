# OpenMusic

OpenMusic is a text-first music workstation prototype and language playground. The current app is a React + TypeScript + Tone.js prototype, and the repo is now being split around a stable language/compiler boundary so it can evolve into an OpenSCAD-like language for music.

## Current Syntax

The current behavior-preserving DSL is centered around:

- `score(...)`
- `story(...)`
- `layer(...)`
- `synthPhysics()`
- `filterPhysics()`
- `envelopePhysics()`

Example:

```txt
score(neon_rooftop) {
  tempo(124)
  synth(sawtooth, morph:0.41, bend:0.14)
  pattern("A3 - C4 E4 G4 - E4 C5 E4")
}

story("Neon Rooftop Arc") {
  use(neon_rooftop)
  scene(intro, layer:intro_bed, bars:8, tone:ember_walk)
}
```

## Target Syntax Direction

The target OpenMusic v0.1 direction is a more explicit model built around:

- `project`
- `physics`
- `bus`
- `instrument`
- `pattern`
- `track`
- `section`
- `story`
- `scene`
- `mutate`

See [docs/OpenMusic-v0.1-spec.md](/Users/dclaze/Development/music-maker/docs/OpenMusic-v0.1-spec.md).

## Why The Architecture Is Splitting Now

The original prototype kept parsing, compile/derivation logic, editor helpers, and playback concerns tangled inside `src/App.tsx`. That made it hard to:

- preserve behavior while evolving the language
- test the language/compiler separately from React
- prepare for additive concurrency and richer signal graphs

The repo now has a dedicated `src/lang` compiler boundary so the current DSL can remain stable while the language grows toward OpenMusic v0.1.

## Docs

- [docs/architecture-current.md](/Users/dclaze/Development/music-maker/docs/architecture-current.md)
- [docs/architecture-target.md](/Users/dclaze/Development/music-maker/docs/architecture-target.md)
- [docs/migration-plan-v0.1.md](/Users/dclaze/Development/music-maker/docs/migration-plan-v0.1.md)
- [docs/OpenMusic-v0.1-spec.md](/Users/dclaze/Development/music-maker/docs/OpenMusic-v0.1-spec.md)
