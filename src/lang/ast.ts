export type CallNode = {
  kind: 'Call'
  command: string
  value: string
  raw: string
  line: number
}

export type ScoreBlockNode = {
  kind: 'ScoreBlock'
  name: string
  headerLine: number
  calls: CallNode[]
}

export type StorySceneNode = {
  kind: 'StoryScene'
  label: string
  bars: number
  tone: string
  layer: string
  call: CallNode
}

export type StoryBlockNode = {
  kind: 'StoryBlock'
  title: string
  headerLine: number
  uses: string[]
  scenes: StorySceneNode[]
  calls: CallNode[]
}

export type LayerBlockNode = {
  kind: 'LayerBlock'
  name: string
  headerLine: number
  calls: CallNode[]
}

export type PhysicsBlockDomain = 'synthPhysics' | 'filterPhysics' | 'envelopePhysics'

export type PhysicsBlockNode = {
  kind: 'PhysicsBlock'
  domain: PhysicsBlockDomain
  headerLine: number
  calls: CallNode[]
}

export type LegacyProjectAst = {
  kind: 'LegacyProject'
  score?: ScoreBlockNode
  story?: StoryBlockNode
  layers: LayerBlockNode[]
}

export type LegacyPhysicsAst = {
  kind: 'LegacyPhysicsProgram'
  blocks: PhysicsBlockNode[]
}

export type FutureProjectNode = {
  kind: 'ProjectNode'
  name: string
}

export type FuturePhysicsNode = {
  kind: 'PhysicsNode'
  domain: string
}

export type FutureBusNode = {
  kind: 'BusNode'
  name: string
}

export type FutureInstrumentNode = {
  kind: 'InstrumentNode'
  name: string
}

export type FuturePatternNode = {
  kind: 'PatternNode'
  name: string
}

export type FutureTrackNode = {
  kind: 'TrackNode'
  name: string
}

export type FutureSectionNode = {
  kind: 'SectionNode'
  name: string
}

export type FutureSceneNode = {
  kind: 'SceneNode'
  name: string
}

export type FutureMutateNode = {
  kind: 'MutateNode'
  target: string
}

export type OpenMusicNode =
  | LegacyProjectAst
  | LegacyPhysicsAst
  | FutureProjectNode
  | FuturePhysicsNode
  | FutureBusNode
  | FutureInstrumentNode
  | FuturePatternNode
  | FutureTrackNode
  | FutureSectionNode
  | FutureSceneNode
  | FutureMutateNode
