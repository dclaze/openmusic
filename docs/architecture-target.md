# Target Architecture

## Direction

OpenMusic should evolve toward an OpenSCAD-like language for music:

- text-first
- declarative
- inspectable
- signal-chain-aware
- AI-friendly
- extensible to new instruments and remix workflows

## Target Conceptual Layers

### Symbolic Layer

- `pattern`
- `track`
- `section`
- `story`
- `scene`

### Signal Layer

- `physics`
- `bus`
- `instrument`
- `source`
- `filter`
- `envelope`
- `modulation`
- `effect`
- `output`

### Mutation Layer

- `mutate`

Mutations should be explicit language constructs, not hidden runtime conditionals.

## Target Compile Outputs

The compiler should eventually produce distinct inspectable artifacts:

- symbolic event graph
- signal graph
- arrangement timeline
- routing graph
- visual-inspection graph

## Why This Matters

The current mutable `Scene` + `LayerPatch` model is useful as a compatibility target, but it is not the long-term architecture. The long-term model needs:

- additive concurrency
- reusable instruments
- reusable patterns
- explicit routing
- transparent causality
- future sample/remix support

## Target UI Boundary

The React UI should consume compiled artifacts, not own parsing or derivation logic. That keeps:

- language evolution independent from the UI
- editor evolution independent from the runtime
- future non-React renderers possible
