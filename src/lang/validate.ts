import type { LegacyPhysicsAst, LegacyProjectAst } from './ast'

export type ValidationIssue = {
  severity: 'info' | 'warn'
  message: string
  line?: number
}

export const validateLegacyProjectAst = (ast: LegacyProjectAst): ValidationIssue[] => {
  const issues: ValidationIssue[] = []
  const layerNames = new Set(ast.layers.map((layer) => layer.name))

  if (!ast.score) {
    issues.push({
      severity: 'warn',
      message: 'No score(...) block found; the compiler will fall back to the legacy scene parser.',
    })
  }

  if (!ast.story) {
    issues.push({
      severity: 'info',
      message: 'No story(...) block found; playback will use the default fallback story timeline.',
    })
  }

  ast.story?.scenes.forEach((scene) => {
    if (!layerNames.has(scene.layer)) {
      issues.push({
        severity: 'warn',
        message: `Scene "${scene.label}" references missing layer "${scene.layer}".`,
        line: scene.call.line,
      })
    }
  })

  return issues
}

export const validateLegacyPhysicsAst = (ast: LegacyPhysicsAst): ValidationIssue[] => {
  const issues: ValidationIssue[] = []
  const domains = new Set(ast.blocks.map((block) => block.domain))

  ;(['synthPhysics', 'filterPhysics', 'envelopePhysics'] as const).forEach((domain) => {
    if (!domains.has(domain)) {
      issues.push({
        severity: 'info',
        message: `Missing ${domain}() block; compiler defaults will be used.`,
      })
    }
  })

  return issues
}
