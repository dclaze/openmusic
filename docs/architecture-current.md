# Current Architecture

## Stack

- Vite + React + TypeScript
- Tone.js for playback
- Single-screen text editor + visualization UI

## Current Language Model

The current user-facing DSL remains:

- `score(...)`
- `story(...)`
- `layer(...)`
- `synthPhysics()`
- `filterPhysics()`
- `envelopePhysics()`

## Current Compiler Boundary

The runtime model is still behavior-preserving from the prototype:

1. Parse the legacy DSL into an AST
2. Validate references
3. Compile into the current runtime model:
   - base `Scene`
   - `LayerPatchMap`
   - story scene timeline
   - `PhysicsModel`
4. Derive the live scene from:
   - base score
   - active story scene
   - referenced layer patch
   - existing behavior-preserving runtime transforms

## Module Layout

- `src/lang/ast.ts`
  Legacy AST nodes plus room for future OpenMusic node kinds
- `src/lang/parser.ts`
  Legacy DSL parsing into AST
- `src/lang/validate.ts`
  Reference validation for current scripts
- `src/lang/compile.ts`
  Compilation into the current runtime model and story derivation
- `src/lang/runtime.ts`
  Shared runtime types, defaults, and legacy script constants
- `src/audio/signal.ts`
  Signal-shaping helpers shared by playback and visualization
- `src/editor/model.ts`
  Editor parsing/completion/folding helpers

## Remaining UI Responsibilities in `src/App.tsx`

`src/App.tsx` still owns:

- React state
- Tone.js node lifecycle
- playback transport updates
- visual rendering
- code mirror rendering
- editor interaction wiring

That is intentional for now. The goal of this refactor is to extract language/compiler concerns first without changing product behavior.
