# OpenMusic v0.1 Spec Proposal

## Purpose

OpenMusic is a text-first language for building music as inspectable structure. It aims to separate musical intent, signal generation, and timeline control while remaining simple enough for humans and AI systems to generate and edit.

## Design Goals

- Text-first, declarative authoring
- Explicit signal causality: `source -> filter -> envelope -> modulation -> output`
- Clear separation between symbolic music, signal structure, and arrangement
- Additive concurrency instead of a single mutable-scene model
- Small, stable grammar with explicit references
- Extensible enough for synth, sample, and remix workflows later

## Core Ontology

OpenMusic v0.1 is oriented around:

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

## Top-Level Constructs

```openmusic
project(neon_rooftop)

physics source { ... }
physics filter { ... }
physics envelope { ... }

bus(master) {}

instrument(neon_lead) { ... }
pattern(hook) { ... }
track(lead) { ... }
section(intro) { ... }
story("Neon Rooftop Arc") { ... }
```

## Instrument Philosophy

An instrument should be a reusable sound recipe, not just a preset label. The outer grammar should stay stable while detailed controls remain nested inside the block they affect.

## Pattern / Track / Section / Story Model

- `pattern` holds symbolic musical material
- `track` combines an instrument with playable content
- `section` groups tracks additively for concurrency
- `story` defines the arrangement timeline
- `scene` activates sections over time

This moves the language away from patching one mutable live scene and toward compiling a graph of reusable objects.

## Modulation

Modulation should be first-class, but explicit. Parameter movement belongs in the language, not hidden inside runtime conditionals.

## Remix Readiness Direction

The foundational model should be broad enough to support:

- multiple simultaneous voices
- sample-based sources
- signal-graph inspection
- future stem/slicing/remix workflows

## AI-Friendliness Requirements

- Stable, low-ambiguity grammar
- Explicit references like `use instrument:lead`
- Predictable defaults
- Named blocks with clear types
- Easy local edits without rewriting the whole file

## Non-Goals

OpenMusic v0.1 is not trying to solve:

- DAW parity
- full orchestral notation
- advanced mixing/mastering
- complete sampler semantics
- full live-coding semantics

## Open Questions

- When should polyphonic `pattern` syntax arrive?
- Should `track` allow multiple patterns in v0.1 or later?
- What is the smallest useful `mutate` form?
- How should sample slicing and time-stretch be represented later?
- Which metadata should be first-class for AI generation?
