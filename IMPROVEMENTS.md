# OpenMusic Improvements

This file is the running backlog for product and UX ideas that should not get lost between iterations.

Rule:
- If an idea comes up in discussion and we do not implement it in the same pass, add it here.
- Keep items concrete and grouped by theme.
- Prefer items that preserve the text-first OpenMusic direction.

## Current UI Analysis

### What is working

- The editor is now text-first instead of form-first.
- The code surface has meaningful IDE behaviors: folding, completion, active states, and navigation.
- The right side is no longer overloaded with dashboard chrome.
- The language/compiler split gives us a much better foundation for making the editor smarter.

### Current UX weaknesses

#### 1. Guidance is still too passive

The editor can highlight and autocomplete, but it does not yet guide composition the way a strong creative IDE should.

What is missing:
- clearer “what should I add next?” guidance
- context-aware suggestions based on where the cursor is
- stronger understanding of whether the user is authoring sound design, musical material, or arrangement

#### 2. The file is still conceptually too large

The current one-file model is useful, but it will become hard to navigate as the language grows toward:
- instruments
- patterns
- tracks
- sections
- scenes
- mutations

We need a better way to break text into reusable units without losing the feeling of “just editing text.”

#### 3. Relationships are not visible enough

The language already has references like:
- `use(neon_rooftop)`
- `scene(... layer:chorus_open ...)`

But the editor does not yet make these relationships feel spatially obvious.

#### 4. Editor guidance is not yet “musically intelligent”

The editor understands syntax, but it does not yet act like a composition partner that can:
- suggest what kind of construct belongs next
- explain what is currently missing in a composition
- distinguish between “add a sound,” “add a phrase,” and “add a scene”

#### 5. Performance should remain a first-class constraint

OpenMusic needs to feel lightning fast.

This should influence future UI/editor work:
- incremental parsing
- targeted invalidation
- patch-based runtime updates
- minimal React involvement in hot audio paths

## Near-Term Editor Improvements

### Smart guidance

- Add context-aware “next construct” suggestions based on cursor location.
- When inside a `score(...)`, suggest likely next authoring moves such as `pattern(...)`, `filter(...)`, or `section(...)`.
- When inside `story(...)`, suggest missing arrangement concepts such as scenes or references.
- Distinguish syntax help from musical help.

### Better compositional guidance

- Show what the current composition is missing:
  - no story
  - no variation
  - no section progression
  - no contrasting layer
- Give guidance in a subtle IDE-like way, not a form-like panel.

### Stronger relationship visibility

- Show visual relationships between references and definitions.
- Add a visible thread from `use(...)` to the referenced block/file.
- Add the same for `scene(... layer:...)`.

### Better structure inside text

- Add inline summaries for folded blocks.
- Add better block shading / indent guides for nested structures.
- Make active paths more visible without turning the editor into a graph UI.

## Open Ideas Not Yet Implemented

### Split giant text file into linked text modules

Idea:
- allow extracting a block/function into a new file or box
- preserve explicit references between the caller and the extracted definition
- show a visual relationship back to where that function is used

Possible UX:
- `Move To File`
- `Extract Block`
- open related text boxes as linked companions

Important constraint:
- this should still feel like text editing, not a node graph editor

### Enable / mute / disable states for text boxes or extracted modules

Idea:
- once blocks/files can be separated, let them have states like:
  - enabled
  - muted
  - disabled

Why this may be useful:
- preserve alternate ideas without deleting code
- experiment with arrangements quickly
- compare variants

Open question:
- keep this minimal so it feels musical rather than “enterprise settings”

### Lightning-fast language/runtime

Idea:
- OpenMusic should be architected for very fast iteration and feedback

Implications:
- incremental parsing
- cached compilation per unit
- dependency graph between modules
- targeted runtime patching
- minimal full recompiles

### Smarter editor guidance

Idea:
- the editor should guide building music more intelligently

Examples:
- suggest what kind of construct belongs next
- explain the role of the current block
- help move from sound design to musical structure to arrangement

## Suggested Next Build Steps

1. Add `IMPROVEMENTS.md` maintenance as a standing rule for unimplemented feedback.
2. Add lightweight composer guidance in the editor:
   - “next likely construct”
   - “missing structure”
   - “reference target”
3. Prototype extracted text modules for one safe construct first:
   - `layer(...)`
4. Add visible relationship lines between references and definitions.
5. Only after that, explore `enabled / muted / disabled` state for extracted modules.
