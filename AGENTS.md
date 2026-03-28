# OpenMusic Repo Rules

OpenMusic is an OpenSCAD-like language for music: text-first, declarative, inspectable, signal-chain-aware, AI-friendly, and extensible.

Project rules:
- Separate symbolic music, signal generation, and timeline control into distinct layers.
- Preserve current behavior unless the task explicitly changes product behavior.
- Do not reintroduce a single mutable-scene architecture as the long-term model.
- Prefer explicit language constructs over implicit runtime behavior.
- Do not add hidden runtime transforms for new language features; encode them in the language/compiler model instead.
- Keep the grammar simple, named, and AI-friendly.
- Keep detailed controls nested inside the block they affect.
- Design modules and names so they can grow beyond synth-only workflows into sample/remix use cases.
