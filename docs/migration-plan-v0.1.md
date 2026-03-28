# Migration Plan Toward OpenMusic v0.1

## Goal

Move from the current legacy DSL and mutable-scene runtime toward an additive, inspectable OpenMusic language without breaking the current prototype.

## Phase 1: Extract the Compiler Boundary

Status: complete in this refactor.

- Move parsing, AST, validation, compile, and derivation logic out of `src/App.tsx`
- Keep current syntax and current playback behavior intact
- Add tests around the current legacy DSL

## Phase 2: Introduce a Parallel OpenMusic AST

- Add AST nodes for `project`, `physics`, `bus`, `instrument`, `pattern`, `track`, `section`, `story`, `scene`, `mutate`
- Do not expose the new syntax yet as the default path
- Keep the legacy compiler target as the behavior-preserving output

## Phase 3: Add a Compatibility Compiler

- Compile current legacy constructs into the newer graph model
- Example mappings:
  - `score(...)` -> split across instrument/pattern/track/section concepts
  - `layer(...)` -> section fragment or explicit mutation
  - `story(...)` -> story/scene timeline
  - physics blocks -> `physics <domain>`

## Phase 4: Expose Small Safe v0.1 Footholds

- Introduce only tiny syntax footholds that do not change current behavior
- Example candidates:
  - `project(name)` metadata-only support
  - internal-only AST support for `pattern(...)`/`track(...)`

## Phase 5: Shift Runtime to Additive Concurrency

- Replace the single mutable live scene assumption
- Support multiple simultaneous symbolic voices
- Support explicit routing/buses

## Phase 6: Prepare for Remix / Sample Workflows

- Add source types beyond oscillator-only modeling
- Introduce sample-oriented nodes without overfitting the architecture to synths

## Guardrails

- Preserve current behavior unless explicitly changing product behavior
- Prefer explicit language constructs over hidden runtime transforms
- Keep grammar small and AI-friendly
- Avoid adding new long-term features directly onto the mutable-scene model
