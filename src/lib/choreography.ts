import type {
  CreationMode,
  ElfActionKind,
  ElfGender,
} from '../types'
import { DICE_PROP_COUNT, propVariantCount } from './props'

export type ScriptId = 'assault' | 'workshop' | 'paper'
export type TransitionKind = 'roll' | 'car' | 'closeup' | 'powder'
export type MiniScriptId =
  | 'hangDrop'
  | 'sideThrow'
  | 'bagFall'
  | 'spinScatter'
  | 'gigglePeek'
  | 'giftRain'
  | 'shelfSweep'

export const SCRIPTS: readonly ScriptId[] = ['assault', 'workshop', 'paper']
export const TRANSITION_KINDS: readonly TransitionKind[] = ['roll', 'car', 'closeup', 'powder']
export const MINI_SCRIPTS: readonly MiniScriptId[] = [
  'hangDrop',
  'sideThrow',
  'bagFall',
  'spinScatter',
  'gigglePeek',
  'giftRain',
  'shelfSweep',
]

export const SCRIPT_LABELS: Record<ScriptId, string> = {
  assault: 'Asalto exprés',
  workshop: 'Taller caótico',
  paper: 'Fiesta del papel',
}

export const SCENE_WIDTH = 1280
export const SCENE_HEIGHT = 720
export const VIDEO_DURATION = 30
export const FINAL_PHOTO_SECONDS = 3
export const TRANSITION_DURATION = 1.1
export const STANDARD_ACTION_TARGET = 75
export const TOTAL_ACTION_TARGET = 105
export const MUSIC_ENTRY_TIME = 5.4

export interface PointPx {
  x: number
  y: number
}

export interface TransitionSpec {
  kind: TransitionKind
  start: number
  end: number
  at: number
  gender: ElfGender
}

export interface MusicCue {
  enterAt: number
  fastAt: number
  turboAt?: number
}

export interface PropPush {
  at: number
  dx: number
  dy: number
}

export interface SmokePuff {
  at: number
  x: number
  y: number
  size: number
}

export interface PropActionEvent {
  type: 'prop'
  id: number
  start: number
  length: number
  x: number
  y: number
  sprite: number
  variant: number
  size: number
  entrance: 'fall' | 'spin' | 'slide' | 'pop'
  rotation: number
  spin: number
  pushes: PropPush[]
  asset?: 'object' | 'gift' | 'cup'
  openAt?: number
  vanishAt?: number
  phase?: 'intro' | 'gag'
  script?: MiniScriptId | 'intro'
}

export type ElfMotion =
  | 'peek'
  | 'corner'
  | 'emerge'
  | 'hang'
  | 'throw'
  | 'bag'
  | 'spin'
  | 'dash'
  | 'fly'
  | 'cross'

export interface ElfActionEvent {
  type: 'elf'
  id: number
  start: number
  length: number
  gender: ElfGender
  action: ElfActionKind
  motion?: ElfMotion
  appearStyle?: 'closeup' | 'corner' | 'peek' | 'emerge'
  point: PointPx
  from: PointPx
  to: PointPx
  arc: number
  sway: number
  size: number
  pose: number
  rotation: number
  spin: number
  mirror: boolean
  rope?: boolean
  puffs: SmokePuff[]
  phase?: 'intro' | 'gag'
  script?: MiniScriptId | 'intro'
}

export type VideoAction = PropActionEvent | ElfActionEvent

export interface VideoPlan {
  seed: number
  duration: number
  mode: CreationMode
  script: ScriptId
  actions: VideoAction[]
  props: PropActionEvent[]
  elves: ElfActionEvent[]
  transition: TransitionSpec
  finalAt: number
  music: MusicCue
}

export interface VideoPlanInput {
  mode: CreationMode
}

const ENTRANCES: readonly PropActionEvent['entrance'][] = ['fall', 'spin', 'slide', 'pop']
const ELF_POSES = 9

export function randomGenerator(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

export function randomSeed() {
  const values = new Uint32Array(1)
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(values)
    return values[0]
  }
  return Math.floor(Math.random() * 4294967296)
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function round1(value: number) {
  return Math.round(value * 10) / 10
}

function randomSprite(random: () => number, offset: number) {
  return ((offset + Math.floor(random() * DICE_PROP_COUNT)) % DICE_PROP_COUNT) + 1
}

function deterministicVariant(seed: number, id: number, sprite: number) {
  const count = propVariantCount(sprite)
  if (count <= 1) return 0
  const hash = Math.imul(seed ^ Math.imul(id, 2654435761) ^ Math.imul(sprite, 40503), 2246822519) >>> 0
  return Math.floor((hash / 4294967296) * count)
}

interface Draft {
  seed: number
  random: () => number
  propId: number
  elfId: number
  props: PropActionEvent[]
  elves: ElfActionEvent[]
  scriptOffset: number
}

function createProp(
  draft: Draft,
  options: {
    start: number
    length?: number
    sprite: number
    x: number
    y: number
    size?: number
    entrance?: PropActionEvent['entrance']
    rotation?: number
    spin?: number
    asset?: PropActionEvent['asset']
    openAt?: number
    vanishAt?: number
    phase?: PropActionEvent['phase']
    script?: PropActionEvent['script']
  },
): PropActionEvent {
  const random = draft.random
  const id = draft.propId++
  const sprite = clamp(Math.round(options.sprite), 1, DICE_PROP_COUNT)
  const event: PropActionEvent = {
    type: 'prop',
    id,
    start: round1(options.start),
    length: options.length ?? 0.6 + random() * 0.5,
    x: clamp(options.x, 60, SCENE_WIDTH - 60),
    y: clamp(options.y, 70, SCENE_HEIGHT - 80),
    sprite,
    variant: deterministicVariant(draft.seed, id, sprite),
    size: options.size ?? 82 + random() * 52,
    entrance: options.entrance ?? ENTRANCES[Math.floor(random() * ENTRANCES.length)],
    rotation: options.rotation ?? (random() - 0.5) * 0.75,
    spin: options.spin ?? (random() < 0.5 ? -1 : 1) * (2.5 + random() * 4.5),
    pushes: [],
    asset: options.asset,
    openAt: options.openAt,
    vanishAt: options.vanishAt,
    phase: options.phase,
    script: options.script,
  }
  draft.props.push(event)
  return event
}

function createElf(
  draft: Draft,
  options: {
    start: number
    length: number
    gender: ElfGender
    action: ElfActionKind
    motion: ElfMotion
    appearStyle?: ElfActionEvent['appearStyle']
    point?: PointPx
    from?: PointPx
    to?: PointPx
    arc?: number
    sway?: number
    size?: number
    pose?: number
    rotation?: number
    spin?: number
    mirror?: boolean
    rope?: boolean
    phase?: ElfActionEvent['phase']
    script?: ElfActionEvent['script']
  },
): ElfActionEvent {
  const random = draft.random
  const point = options.point ?? {
    x: SCENE_WIDTH * (0.28 + random() * 0.44),
    y: SCENE_HEIGHT * (0.42 + random() * 0.22),
  }
  const event: ElfActionEvent = {
    type: 'elf',
    id: draft.elfId++,
    start: round1(options.start),
    length: options.length,
    gender: options.gender,
    action: options.action,
    motion: options.motion,
    appearStyle: options.appearStyle,
    point: { ...point },
    from: options.from ? { ...options.from } : { ...point },
    to: options.to ? { ...options.to } : { ...point },
    arc: options.arc ?? 0,
    sway: options.sway ?? 14 + random() * 24,
    size: options.size ?? 185 + random() * 45,
    pose: options.pose ?? Math.floor(random() * ELF_POSES),
    rotation: options.rotation ?? (random() - 0.5) * 0.32,
    spin: options.spin ?? (random() < 0.5 ? -1 : 1) * (0.7 + random() * 1.1),
    mirror: options.mirror ?? random() < 0.5,
    rope: options.rope,
    puffs: [],
    phase: options.phase,
    script: options.script,
  }
  event.puffs = buildPuffs(event, random)
  draft.elves.push(event)
  return event
}

function buildPuffs(action: ElfActionEvent, random: () => number): SmokePuff[] {
  const count = action.action === 'appear' ? 7 : action.motion === 'hang' ? 4 : 6
  return Array.from({ length: count }, (_, index) => {
    const progress = (index + 0.4) / count
    const at = action.action === 'appear'
      ? (index / count) * action.length * 0.55
      : progress * action.length * 0.85
    if (action.action === 'appear') {
      const angle = (index / count) * Math.PI * 2 + random() * 0.4
      const radius = action.size * (0.22 + random() * 0.28)
      return {
        at,
        x: action.point.x + Math.cos(angle) * radius,
        y: action.point.y + Math.sin(angle) * radius * 0.5 + action.size * 0.08,
        size: 34 + random() * 36,
      }
    }
    const position = elfPositionAt(action, clamp(progress, 0, 1))
    return {
      at,
      x: position.x + (random() - 0.5) * 34,
      y: position.y + (random() - 0.5) * 26,
      size: 30 + random() * 34,
    }
  })
}

export function elfPositionAt(action: ElfActionEvent, progress: number): PointPx {
  const p = clamp(progress, 0, 1)
  const arc = Math.sin(p * Math.PI) * action.arc
  const sway = Math.sin(p * Math.PI * 3) * action.sway
  return {
    x: action.from.x + (action.to.x - action.from.x) * p,
    y: action.from.y + (action.to.y - action.from.y) * p - arc + sway,
  }
}

function addIntro(draft: Draft) {
  const random = draft.random

  createElf(draft, {
    start: 0.25,
    length: 1.35,
    gender: 'boy',
    action: 'appear',
    motion: 'peek',
    appearStyle: 'closeup',
    point: { x: SCENE_WIDTH * 0.14, y: SCENE_HEIGHT * 0.88 },
    size: 225,
    pose: 0,
    rotation: -0.1,
    sway: 5,
    mirror: true,
    phase: 'intro',
    script: 'intro',
  })

  createElf(draft, {
    start: 1.65,
    length: 1.3,
    gender: 'girl',
    action: 'appear',
    motion: 'corner',
    appearStyle: 'closeup',
    point: { x: SCENE_WIDTH * 0.86, y: SCENE_HEIGHT * 0.88 },
    size: 240,
    pose: 0,
    rotation: 0.22,
    sway: 4,
    phase: 'intro',
    script: 'intro',
  })

  createElf(draft, {
    start: 4,
    length: 1.55,
    gender: 'boy',
    action: 'cross',
    motion: 'dash',
    from: { x: -150, y: SCENE_HEIGHT * 0.68 },
    to: { x: SCENE_WIDTH + 150, y: SCENE_HEIGHT * 0.63 },
    pose: 3,
    size: 190,
    rotation: 0.05,
    sway: 12,
    phase: 'intro',
    script: 'intro',
  })

  const giftX = SCENE_WIDTH * 0.36
  const giftY = SCENE_HEIGHT * 0.62
  const cupX = SCENE_WIDTH * 0.66
  const cupY = SCENE_HEIGHT * 0.64

  createProp(draft, {
    start: 4.75,
    length: 0.32,
    sprite: 10,
    x: giftX,
    y: giftY,
    size: 148,
    entrance: 'pop',
    rotation: -0.06,
    asset: 'gift',
    openAt: MUSIC_ENTRY_TIME,
    vanishAt: 7.15,
    phase: 'intro',
    script: 'intro',
  })

  createProp(draft, {
    start: 4.9,
    length: 0.32,
    sprite: 9,
    x: cupX,
    y: cupY,
    size: 132,
    entrance: 'pop',
    rotation: 0.08,
    asset: 'cup',
    openAt: 5.65,
    vanishAt: 7.4,
    phase: 'intro',
    script: 'intro',
  })

  createElf(draft, {
    start: MUSIC_ENTRY_TIME,
    length: 1.75,
    gender: 'girl',
    action: 'appear',
    motion: 'emerge',
    appearStyle: 'emerge',
    point: { x: giftX, y: giftY },
    size: 235,
    pose: 6,
    rotation: 0.04,
    sway: 3,
    phase: 'intro',
    script: 'intro',
  })

  createElf(draft, {
    start: 5.65,
    length: 1.75,
    gender: 'boy',
    action: 'appear',
    motion: 'emerge',
    appearStyle: 'emerge',
    point: { x: cupX, y: cupY },
    size: 220,
    pose: 8,
    rotation: -0.04,
    sway: 3,
    phase: 'intro',
    script: 'intro',
  })

  createElf(draft, {
    start: 7.05,
    length: 1.15,
    gender: 'girl',
    action: 'cross',
    motion: 'dash',
    from: { x: giftX, y: SCENE_HEIGHT * 0.65 },
    to: { x: -150, y: SCENE_HEIGHT * 0.58 },
    size: 195,
    pose: 6,
    rotation: 0.16,
    sway: 9,
    phase: 'intro',
    script: 'intro',
  })

  createElf(draft, {
    start: 7.3,
    length: 1.15,
    gender: 'boy',
    action: 'cross',
    motion: 'dash',
    from: { x: cupX, y: SCENE_HEIGHT * 0.66 },
    to: { x: SCENE_WIDTH + 150, y: SCENE_HEIGHT * 0.58 },
    size: 190,
    pose: 8,
    rotation: -0.16,
    sway: 9,
    phase: 'intro',
    script: 'intro',
  })

  const trailStarts = [7.15, 7.4, 7.65, 7.9]
  trailStarts.forEach((start, index) => {
    createProp(draft, {
      start,
      length: 0.62,
      sprite: randomSprite(random, index + draft.scriptOffset),
      x: SCENE_WIDTH * (0.25 + random() * 0.5),
      y: SCENE_HEIGHT * (0.38 + random() * 0.32),
      size: 84 + random() * 46,
      entrance: ENTRANCES[(index + 1) % ENTRANCES.length],
      phase: 'intro',
      script: 'intro',
    })
  })
}

function addHangDrop(draft: Draft, base: number, extra: number) {
  const random = draft.random
  const x = SCENE_WIDTH * (0.24 + random() * 0.52)
  const script = 'hangDrop'
  createElf(draft, {
    start: base,
    length: 1.85,
    gender: 'boy',
    action: 'fly',
    motion: 'hang',
    from: { x, y: -170 },
    to: { x: clamp(x + (random() - 0.5) * 110, 170, SCENE_WIDTH - 170), y: SCENE_HEIGHT * 0.46 },
    arc: 0,
    sway: 16,
    size: 215 + random() * 35,
    pose: 5,
    rotation: (random() - 0.5) * 0.25,
    rope: true,
    phase: 'gag',
    script,
  })
  const count = 3 + extra
  for (let index = 0; index < count; index += 1) {
    createProp(draft, {
      start: base + 0.88 + index * 0.24,
      length: 0.55 + random() * 0.3,
      sprite: randomSprite(random, index + draft.scriptOffset),
      x: x + (index - (count - 1) / 2) * 82 + (random() - 0.5) * 26,
      y: SCENE_HEIGHT * (0.55 + random() * 0.2),
      size: 92 + random() * 44,
      entrance: 'fall',
      phase: 'gag',
      script,
    })
  }
}

function addSideThrow(draft: Draft, base: number, extra: number) {
  const random = draft.random
  const direction = random() < 0.5 ? 1 : -1
  const y = SCENE_HEIGHT * (0.36 + random() * 0.22)
  const script = 'sideThrow'
  const gender: ElfGender = random() < 0.5 ? 'boy' : 'girl'
  createElf(draft, {
    start: base,
    length: 1.08,
    gender,
    action: 'cross',
    motion: 'throw',
    from: { x: direction > 0 ? -150 : SCENE_WIDTH + 150, y: y - 45 },
    to: { x: direction > 0 ? SCENE_WIDTH + 150 : -150, y: y + 35 },
    size: 185 + random() * 35,
    pose: gender === 'boy' ? 6 : 3,
    rotation: direction * 0.14,
    sway: 8,
    mirror: direction < 0,
    phase: 'gag',
    script,
  })
  const count = 3 + extra
  for (let index = 0; index < count; index += 1) {
    createProp(draft, {
      start: base + 0.4 + index * 0.14,
      length: 0.48 + random() * 0.24,
      sprite: randomSprite(random, index + 4 + draft.scriptOffset),
      x: SCENE_WIDTH * 0.5 + direction * (90 + index * 115) + (random() - 0.5) * 40,
      y: y + (random() - 0.5) * 150,
      size: 82 + random() * 48,
      entrance: index % 2 === 0 ? 'spin' : 'slide',
      spin: direction * (5 + random() * 4),
      phase: 'gag',
      script,
    })
  }
}

function addBagFall(draft: Draft, base: number, extra: number) {
  const random = draft.random
  const direction = random() < 0.5 ? 1 : -1
  const startX = direction > 0 ? -140 : SCENE_WIDTH + 140
  const startY = -120
  const endX = direction > 0 ? SCENE_WIDTH * 0.78 : SCENE_WIDTH * 0.22
  const endY = SCENE_HEIGHT * 0.7
  const script = 'bagFall'
  const gender: ElfGender = random() < 0.5 ? 'boy' : 'girl'
  createElf(draft, {
    start: base,
    length: 1.48,
    gender,
    action: 'fly',
    motion: 'bag',
    from: { x: startX, y: startY },
    to: { x: endX, y: endY },
    arc: 0,
    sway: 18,
    size: 205 + random() * 35,
    pose: gender === 'boy' ? 7 : 3,
    rotation: direction * 0.26,
    spin: direction * 1.1,
    mirror: direction < 0,
    phase: 'gag',
    script,
  })
  const count = 3 + extra
  for (let index = 0; index < count; index += 1) {
    const progress = 0.36 + (index / count) * 0.52
    createProp(draft, {
      start: base + progress * 1.48,
      length: 0.52 + random() * 0.25,
      sprite: randomSprite(random, index + 2 + draft.scriptOffset),
      x: startX + (endX - startX) * progress + (random() - 0.5) * 90,
      y: startY + (endY - startY) * progress + (random() - 0.5) * 64,
      size: 86 + random() * 46,
      entrance: index % 2 === 0 ? 'fall' : 'spin',
      phase: 'gag',
      script,
    })
  }
}

function addSpinScatter(draft: Draft, base: number, extra: number) {
  const random = draft.random
  const direction = random() < 0.5 ? 1 : -1
  const y = SCENE_HEIGHT * (0.35 + random() * 0.28)
  const script = 'spinScatter'
  const gender: ElfGender = random() < 0.5 ? 'boy' : 'girl'
  createElf(draft, {
    start: base,
    length: 1.2,
    gender,
    action: 'fly',
    motion: 'spin',
    from: { x: direction > 0 ? -130 : SCENE_WIDTH + 130, y },
    to: { x: direction > 0 ? SCENE_WIDTH + 130 : -130, y: y + (random() - 0.5) * 70 },
    arc: 60 + random() * 55,
    sway: 28,
    size: 175 + random() * 38,
    pose: gender === 'boy' ? 2 : 5,
    rotation: direction * 0.2,
    spin: direction * 2.2,
    phase: 'gag',
    script,
  })
  const count = 3 + extra
  for (let index = 0; index < count; index += 1) {
    createProp(draft, {
      start: base + 0.45 + index * 0.13,
      length: 0.5 + random() * 0.25,
      sprite: randomSprite(random, index + 6 + draft.scriptOffset),
      x: SCENE_WIDTH * 0.5 + (index - (count - 1) / 2) * 125 + (random() - 0.5) * 60,
      y: y + (random() - 0.5) * 130,
      size: 84 + random() * 46,
      entrance: index % 2 === 0 ? 'spin' : 'pop',
      spin: direction * (4 + random() * 4),
      phase: 'gag',
      script,
    })
  }
}

function addGigglePeek(draft: Draft, base: number, extra: number) {
  const random = draft.random
  const side = random() < 0.5 ? 0 : 1
  const x = side === 0 ? SCENE_WIDTH * 0.16 : SCENE_WIDTH * 0.84
  const script = 'gigglePeek'
  createElf(draft, {
    start: base,
    length: 1.35,
    gender: random() < 0.5 ? 'boy' : 'girl',
    action: 'appear',
    motion: 'corner',
    appearStyle: 'closeup',
    point: { x, y: SCENE_HEIGHT * 0.84 },
    size: 215 + random() * 30,
    pose: 0,
    rotation: side === 0 ? 0.24 : -0.24,
    sway: 5,
    mirror: side === 1,
    phase: 'gag',
    script,
  })
  const count = 2 + extra
  for (let index = 0; index < count; index += 1) {
    createProp(draft, {
      start: base + 0.5 + index * 0.2,
      length: 0.5 + random() * 0.22,
      sprite: randomSprite(random, index + 1 + draft.scriptOffset),
      x: x + (side === 0 ? 1 : -1) * (120 + index * 95) + (random() - 0.5) * 45,
      y: SCENE_HEIGHT * (0.5 + random() * 0.28),
      size: 86 + random() * 42,
      entrance: index % 2 === 0 ? 'pop' : 'fall',
      phase: 'gag',
      script,
    })
  }
}

function addGiftRain(draft: Draft, base: number, extra: number) {
  const random = draft.random
  const direction = random() < 0.5 ? 1 : -1
  const script = 'giftRain'
  const gender: ElfGender = random() < 0.5 ? 'boy' : 'girl'
  createElf(draft, {
    start: base,
    length: 1.25,
    gender,
    action: 'cross',
    motion: 'fly',
    from: { x: direction > 0 ? -130 : SCENE_WIDTH + 130, y: SCENE_HEIGHT * 0.3 },
    to: { x: direction > 0 ? SCENE_WIDTH + 130 : -130, y: SCENE_HEIGHT * 0.42 },
    arc: 75 + random() * 50,
    sway: 18,
    size: 185 + random() * 35,
    pose: 0,
    rotation: direction * 0.1,
    phase: 'gag',
    script,
  })
  const count = 3 + extra
  for (let index = 0; index < count; index += 1) {
    createProp(draft, {
      start: base + 0.48 + index * 0.13,
      length: 0.55 + random() * 0.24,
      sprite: randomSprite(random, index + 3 + draft.scriptOffset),
      x: SCENE_WIDTH * (0.16 + (index + 0.5) / count * 0.68) + (random() - 0.5) * 50,
      y: SCENE_HEIGHT * (0.4 + random() * 0.34),
      size: 88 + random() * 46,
      entrance: 'fall',
      phase: 'gag',
      script,
    })
  }
}

function addShelfSweep(draft: Draft, base: number, extra: number) {
  const random = draft.random
  const direction = random() < 0.5 ? 1 : -1
  const y = SCENE_HEIGHT * (0.5 + random() * 0.16)
  const script = 'shelfSweep'
  const gender: ElfGender = random() < 0.5 ? 'boy' : 'girl'
  createElf(draft, {
    start: base,
    length: 1.1,
    gender,
    action: 'cross',
    motion: 'dash',
    from: { x: direction > 0 ? -140 : SCENE_WIDTH + 140, y },
    to: { x: direction > 0 ? SCENE_WIDTH + 140 : -140, y: y - 45 },
    size: 182 + random() * 34,
    pose: gender === 'boy' ? 3 : 1,
    rotation: direction * 0.12,
    sway: 10,
    phase: 'gag',
    script,
  })
  const count = 3 + extra
  for (let index = 0; index < count; index += 1) {
    createProp(draft, {
      start: base + 0.38 + index * 0.14,
      length: 0.46 + random() * 0.22,
      sprite: randomSprite(random, index + 5 + draft.scriptOffset),
      x: SCENE_WIDTH * (0.2 + (index + 0.5) / count * 0.6) + (random() - 0.5) * 40,
      y: y + (random() - 0.5) * 120,
      size: 82 + random() * 44,
      entrance: 'slide',
      spin: direction * (4 + random() * 3),
      phase: 'gag',
      script,
    })
  }
}

function addGag(script: MiniScriptId, draft: Draft, base: number, extra: number) {
  const builders: Record<MiniScriptId, (draft: Draft, base: number, extra: number) => void> = {
    hangDrop: addHangDrop,
    sideThrow: addSideThrow,
    bagFall: addBagFall,
    spinScatter: addSpinScatter,
    gigglePeek: addGigglePeek,
    giftRain: addGiftRain,
    shelfSweep: addShelfSweep,
  }
  builders[script](draft, base, extra)
}

function pickMiniScript(random: () => number, previous: MiniScriptId | null) {
  let picked = MINI_SCRIPTS[Math.floor(random() * MINI_SCRIPTS.length)]
  for (let attempt = 0; picked === previous && attempt < 4; attempt += 1) {
    picked = MINI_SCRIPTS[Math.floor(random() * MINI_SCRIPTS.length)]
  }
  if (picked === previous) {
    const index = MINI_SCRIPTS.indexOf(picked)
    picked = MINI_SCRIPTS[(index + 1) % MINI_SCRIPTS.length]
  }
  return picked
}

function addGagSequence(draft: Draft, mode: CreationMode, transitionStart: number) {
  const random = draft.random
  const count = mode === 'standard' ? 26 : 36
  const windowStart = 7.75
  const windowEnd = 24
  const span = Math.max(1, windowEnd - windowStart)
  let previous: MiniScriptId | null = null

  for (let index = 0; index < count; index += 1) {
    const isFinalSweep = index === count - 1
    let script: MiniScriptId = isFinalSweep ? 'shelfSweep' : pickMiniScript(random, previous)
    if (isFinalSweep && previous === 'shelfSweep') script = 'sideThrow'
    previous = script
    const progress = index / Math.max(1, count - 2)
    const accelerated = 1 - Math.pow(1 - progress, 1.05)
    const base = isFinalSweep ? transitionStart - 0.9 : windowStart + span * accelerated
    const lateStart = mode === 'standard' ? 13 : 18
    const fullDensityStart = count - (mode === 'standard' ? 4 : 6)
    const extra = index >= fullDensityStart ? 0 : index >= lateStart ? -1 : -2
    addGag(script, draft, base, extra)
  }
}

function distributeGagProps(draft: Draft) {
  const random = draft.random
  const props = draft.props.filter((prop) => prop.phase === 'gag')
    .sort((a, b) => a.start - b.start || a.id - b.id)
  if (props.length === 0) return

  const columns = Math.ceil(Math.sqrt(props.length * SCENE_WIDTH / SCENE_HEIGHT))
  const rows = Math.ceil(props.length / columns)
  const usableWidth = SCENE_WIDTH - 160
  const usableHeight = SCENE_HEIGHT - 180
  const cellWidth = usableWidth / columns
  const cellHeight = usableHeight / rows
  const slots = Array.from({ length: props.length }, (_, index) => index)
  for (let index = slots.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1))
    ;[slots[index], slots[other]] = [slots[other], slots[index]]
  }

  props.forEach((prop, index) => {
    const slot = slots[index]
    const column = slot % columns
    const row = Math.floor(slot / columns)
    prop.x = clamp(
      80 + (column + 0.5) * cellWidth + (random() - 0.5) * cellWidth * 0.7,
      60,
      SCENE_WIDTH - 60,
    )
    prop.y = clamp(
      90 + (row + 0.5) * cellHeight + (random() - 0.5) * cellHeight * 0.65,
      70,
      SCENE_HEIGHT - 80,
    )
  })
}

function chooseTransition(random: () => number): Omit<TransitionSpec, 'start' | 'end' | 'at'> {
  const chosen = TRANSITION_KINDS[Math.floor(random() * TRANSITION_KINDS.length)]
  const gender: ElfGender = chosen === 'roll'
    ? 'boy'
    : chosen === 'car'
      ? 'girl'
      : random() < 0.5 ? 'boy' : 'girl'
  return { kind: chosen, gender }
}

function applyCollisions(actions: VideoAction[], random: () => number) {
  const props = actions.filter((action): action is PropActionEvent => action.type === 'prop')
    .sort((a, b) => a.start - b.start)
  const elves = actions.filter((action): action is ElfActionEvent => action.type === 'elf')

  for (let index = 0; index < props.length; index += 1) {
    const current = props[index]
    for (let previousIndex = 0; previousIndex < index; previousIndex += 1) {
      const previous = props[previousIndex]
      if (current.vanishAt !== undefined || previous.vanishAt !== undefined) continue
      if (current.pushes.length >= 8 || previous.pushes.length >= 8) continue
      const dx = current.x - previous.x
      const dy = current.y - previous.y
      const distance = Math.hypot(dx, dy)
      const threshold = (current.size + previous.size) * 0.35
      if (distance > threshold) continue
      const angle = distance < 1 ? random() * Math.PI * 2 : Math.atan2(dy, dx)
      const magnitude = 18 + random() * 18
      const pushX = Math.cos(angle) * magnitude
      const pushY = Math.sin(angle) * magnitude
      previous.pushes.push({ at: current.start + current.length * 0.6, dx: pushX, dy: pushY })
      current.pushes.push({
        at: current.start + current.length * 0.75,
        dx: -pushX * 0.55,
        dy: -pushY * 0.55,
      })
    }
  }

  for (const elf of elves) {
    if (elf.action === 'appear') continue
    const direction = Math.sign(elf.to.x - elf.from.x) || 1
    let drivenProps = 0
    for (const prop of props) {
      if (drivenProps >= 6) break
      if (prop.vanishAt !== undefined || prop.start > elf.start + elf.length || prop.pushes.length >= 8) continue
      let closestProgress = -1
      let closestDistance = Infinity
      for (let sample = 1; sample <= 6; sample += 1) {
        const progress = 0.12 + (sample / 6) * 0.76
        const position = elfPositionAt(elf, progress)
        const distance = Math.hypot(position.x - prop.x, position.y - prop.y)
        if (distance < closestDistance) {
          closestDistance = distance
          closestProgress = progress
        }
      }
      if (closestDistance > 150 + prop.size * 0.45) continue
      prop.pushes.push({
        at: elf.start + elf.length * closestProgress,
        dx: direction * (34 + random() * 26),
        dy: (random() - 0.5) * 20,
      })
      drivenProps += 1
    }
  }
}

export function createVideoPlan(input: VideoPlanInput, seed = randomSeed()): VideoPlan {
  const random = randomGenerator(seed)
  const script = SCRIPTS[Math.floor(random() * SCRIPTS.length)]
  const scriptOffset = script === 'workshop' ? 3 : script === 'paper' ? 7 : 0
  const transitionBase = chooseTransition(random)
  const draft: Draft = {
    seed,
    random,
    propId: 1,
    elfId: 1000,
    props: [],
    elves: [],
    scriptOffset,
  }
  const duration = VIDEO_DURATION
  const finalAt = round1(duration - FINAL_PHOTO_SECONDS)
  const transitionStart = round1(finalAt - TRANSITION_DURATION)

  addIntro(draft)
  addGagSequence(draft, input.mode, transitionStart)
  distributeGagProps(draft)
  const actions: VideoAction[] = [...draft.props, ...draft.elves]
    .sort((a, b) => a.start - b.start || a.id - b.id)
  applyCollisions(actions, random)

  const transition: TransitionSpec = {
    ...transitionBase,
    start: transitionStart,
    end: finalAt,
    at: finalAt,
  }
  const music: MusicCue = input.mode === 'total'
    ? { enterAt: MUSIC_ENTRY_TIME, fastAt: 12.4, turboAt: 18.8 }
    : { enterAt: MUSIC_ENTRY_TIME, fastAt: 14.1 }

  return {
    seed,
    duration,
    mode: input.mode,
    script,
    actions,
    props: actions.filter((action): action is PropActionEvent => action.type === 'prop'),
    elves: actions.filter((action): action is ElfActionEvent => action.type === 'elf'),
    transition,
    finalAt,
    music,
  }
}
