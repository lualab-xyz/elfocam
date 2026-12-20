import type { ActionPoint, ActionTool, ElfActionKind, ElfGender, ElfPose, Language, SandboxFilter, SandboxOrientation, SandboxTextFont } from '../types'
import { getCopy } from '../i18n'
import { elfActionForPose, randomPointForTool, resolveTool } from './actions'
import { effectUrl, EFFECT_FILES } from './audioAssets'
import { propFile, propVariantCount } from './props'
import {
  CLOSEUP_LAUGH_INDEX,
  SCENE_HEIGHT,
  SCENE_WIDTH,
  drawContained,
  drawCoverImage,
  drawSmokePuff,
  loadSceneSprites,
} from './sceneAssets'
import type { SceneSprites } from './sceneAssets'
import { releaseEffectAudio, routeEffectAudio } from './sandboxAudio'

const MAX_OBJECTS = 140
const MAX_CONCURRENT_EFFECTS = 10
const APPEAR_SCALES = [2, 1, 0.75, 0.5, 0.25] as const
const ELF_LOOP_DELAY = 1.1
const BURST_CLOSED_TIME = 0.85
const BURST_OPEN_POP = 0.28
const BURST_DURATION = 2.55
const BURST_CLOSED_SCALE = 0.75

type ElfMotion = 'appear' | 'fly' | 'cross' | 'fall' | 'climb' | 'roll' | 'slide' | 'hop' | 'swing' | 'pop' | 'burst'

const ELF_MOTION_BY_POSE: Record<ElfGender, readonly ElfMotion[]> = {
  boy: ['roll', 'fall', 'fly', 'slide', 'cross', 'swing', 'roll', 'climb', 'pop'],
  girl: ['cross', 'roll', 'hop', 'fall', 'climb', 'swing', 'climb', 'hop', 'slide'],
}

interface SandboxObject {
  id: number
  sprite: number
  variant: number
  x: number
  y: number
  size: number
  vx: number
  vy: number
  rotation: number
  spin: number
  age: number
  entrance: 'fall' | 'spin' | 'slide' | 'pop'
  enterFromX: number
  enterFromY: number
}

type SceneEdge = 'left' | 'right' | 'top' | 'bottom'

interface ActiveElf {
  id: number
  gender: ElfGender
  action: ElfActionKind
  point: ActionPoint
  from: ActionPoint
  to: ActionPoint
  arc: number
  pose: number
  size: number
  age: number
  duration: number
  mirror: boolean
  edge?: SceneEdge
  puffs: Array<{ at: number; x: number; y: number; size: number }>
  puffed: number
  motion: ElfMotion
  looping: boolean
  loopDelay: number
  pinned: boolean
  closedSprite: number | null
  burstOpened: boolean
}

export interface PoseElf {
  id: number
  gender: ElfGender
  x: number
  y: number
  pose: number
  size: number
  mirror: boolean
  edge?: SceneEdge
}

export interface SandboxText {
  id: number
  text: string
  x: number
  y: number
  size: number
  rotation: number
  font: SandboxTextFont
  color: string
  background: string | null
}

const TEXT_FONTS: Record<SandboxTextFont, (size: number) => string> = {
  0: (size) => `800 ${size}px system-ui, -apple-system, sans-serif`,
  1: (size) => `700 ${size}px Georgia, 'Times New Roman', serif`,
  2: (size) => `700 ${size}px 'Trebuchet MS', Verdana, sans-serif`,
  3: (size) => `900 ${size}px Impact, 'Arial Black', sans-serif`,
}

export interface SandboxActorHit {
  kind: 'object' | 'elf' | 'text'
  id: number
}

interface SandboxOptions {
  language?: Language
  background?: HTMLImageElement | HTMLVideoElement | null
  orientation?: SandboxOrientation
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function smooth(value: number) {
  const p = clamp(value, 0, 1)
  return p * p * (3 - 2 * p)
}

function randomUnit() {
  return Math.random()
}

function pointPx(point: ActionPoint, width: number, height: number) {
  return { x: point.x * width, y: point.y * height }
}

const activeEffects = new Set<HTMLAudioElement>()

export function getActiveEffectAudios() {
  return [...activeEffects]
}

function stopActiveEffects() {
  activeEffects.forEach((audio) => {
    releaseEffectAudio(audio)
    try {
      audio.pause()
    } catch {
      // Audio is a progressive enhancement in the sandbox.
    }
  })
  activeEffects.clear()
}

function playEffect(file: string, volume: number, rate = 1) {
  if (typeof Audio === 'undefined' || activeEffects.size >= MAX_CONCURRENT_EFFECTS) return
  let audio: HTMLAudioElement | null = null
  try {
    audio = new Audio(effectUrl(file))
    activeEffects.add(audio)
    const release = () => {
      if (!audio) return
      activeEffects.delete(audio)
      releaseEffectAudio(audio)
    }
    if (typeof audio.addEventListener === 'function') {
      audio.addEventListener('ended', release, { once: true })
      audio.addEventListener('error', release, { once: true })
    } else {
      audio.onended = release
      audio.onerror = release
    }
    audio.volume = volume
    audio.playbackRate = rate
    routeEffectAudio(audio, volume)
    const playback = audio.play()
    if (playback) {
      void playback.catch(() => {
        release()
        audio?.pause()
      })
    }
  } catch {
    if (audio) {
      activeEffects.delete(audio)
      releaseEffectAudio(audio)
    }
    // Audio is a progressive enhancement in the sandbox.
  }
}

export class SandboxEngine {
  readonly canvas: HTMLCanvasElement
  private readonly context: CanvasRenderingContext2D
  private readonly sprites: SceneSprites
  private background: HTMLImageElement | HTMLVideoElement | null
  private backgroundMirror = false
  private language: Language
  private width = SCENE_WIDTH
  private height = SCENE_HEIGHT
  private objects: SandboxObject[] = []
  private elves: ActiveElf[] = []
  private poseElves: PoseElf[] = []
  private texts: SandboxText[] = []
  private nextId = 1
  private lastFrame = 0
  private frozen = false
  private videoBranding = false
  private frame = 0
  private disposed = false
  private draggingPoseId: number | null = null
  private filter: SandboxFilter = { mode: 'normal', saturation: 1.4, hue: 0 }
  private frameEnabled = true
  private gravityEnabled = false
  private sceneBuffer: HTMLCanvasElement | null = null
  private sceneBufferContext: CanvasRenderingContext2D | null = null

  static async create(canvas: HTMLCanvasElement, options: SandboxOptions = {}) {
    const language = options.language ?? 'es'
    const sprites = await loadSceneSprites(language)
    return new SandboxEngine(canvas, sprites, options.background ?? null, language, options.orientation ?? 'horizontal')
  }

  private constructor(
    canvas: HTMLCanvasElement,
    sprites: SceneSprites,
    background: HTMLImageElement | HTMLVideoElement | null,
    language: Language,
    orientation: SandboxOrientation,
  ) {
    this.canvas = canvas
    this.width = orientation === 'horizontal' ? SCENE_WIDTH : SCENE_HEIGHT
    this.height = orientation === 'horizontal' ? SCENE_HEIGHT : SCENE_WIDTH
    this.canvas.width = this.width
    this.canvas.height = this.height
    this.context = canvas.getContext('2d')!
    this.sprites = sprites
    this.background = background
    this.language = language
    this.frame = requestAnimationFrame(this.loop)
  }

  setBackground(background: HTMLImageElement | HTMLVideoElement | null, options: { mirror?: boolean } = {}) {
    this.background = background
    this.backgroundMirror = options.mirror ?? false
    this.draw()
  }

  setLanguage(language: Language) {
    this.language = language
  }

  setFilter(filter: Partial<SandboxFilter>) {
    this.filter = { ...this.filter, ...filter }
    this.draw()
  }

  get currentFilter() {
    return { ...this.filter }
  }

  setFrameEnabled(enabled: boolean) {
    this.frameEnabled = enabled
    this.draw()
  }

  get frameVisible() {
    return this.frameEnabled
  }

  setGravityEnabled(enabled: boolean) {
    this.gravityEnabled = enabled
    this.draw()
  }

  get gravityOn() {
    return this.gravityEnabled
  }

  setOrientation(orientation: SandboxOrientation) {
    const width = orientation === 'horizontal' ? SCENE_WIDTH : SCENE_HEIGHT
    const height = orientation === 'horizontal' ? SCENE_HEIGHT : SCENE_WIDTH
    if (width === this.width && height === this.height) return
    const scaleX = width / this.width
    const scaleY = height / this.height
    const scaleSize = Math.min(scaleX, scaleY)
    this.objects.forEach((object) => {
      object.x *= scaleX
      object.y *= scaleY
      object.enterFromX *= scaleX
      object.enterFromY *= scaleY
      object.size *= scaleSize
    })
    this.elves.forEach((elf) => {
      elf.point.x *= scaleX
      elf.point.y *= scaleY
      elf.from.x *= scaleX
      elf.from.y *= scaleY
      elf.to.x *= scaleX
      elf.to.y *= scaleY
      elf.arc *= scaleY
      elf.size *= scaleSize
      elf.puffs.forEach((puff) => {
        puff.x *= scaleX
        puff.y *= scaleY
        puff.size *= scaleSize
      })
    })
    this.poseElves.forEach((elf) => {
      elf.x *= scaleX
      elf.y *= scaleY
      elf.size *= scaleSize
    })
    this.texts.forEach((text) => {
      text.x *= scaleX
      text.y *= scaleY
      text.size *= scaleSize
    })
    this.width = width
    this.height = height
    this.canvas.width = width
    this.canvas.height = height
    this.draw()
  }

  get dimensions() {
    return { width: this.width, height: this.height }
  }

  get actorCount() {
    return this.objects.length + this.elves.length + this.poseElves.length + this.texts.length
  }

  get textList() {
    return this.texts.map((text) => ({ ...text }))
  }

  start() {
    if (this.frame) cancelAnimationFrame(this.frame)
    this.lastFrame = performance.now()
    this.frame = requestAnimationFrame(this.loop)
  }

  dispose() {
    stopActiveEffects()
    this.disposed = true
    cancelAnimationFrame(this.frame)
  }

  reset() {
    stopActiveEffects()
    this.objects = []
    this.elves = []
    this.poseElves = []
    this.texts = []
    this.frozen = false
    this.drawingPose(null)
    this.draw()
  }

  private loop = (now: number) => {
    if (this.disposed) return
    const delta = Math.min(0.05, Math.max(0, (now - (this.lastFrame || now)) / 1000))
    this.lastFrame = now
    if (!this.frozen) {
      this.update(delta)
    }
    this.draw()
    this.frame = requestAnimationFrame(this.loop)
  }

  private update(delta: number) {
    const friction = Math.pow(0.985, delta * 60)
    const spinFriction = Math.pow(0.972, delta * 60)
    const groundFriction = Math.pow(0.955, delta * 60)
    const groundSpinFriction = Math.pow(0.93, delta * 60)
    this.objects.forEach((object) => {
      object.age += delta
      const entering = object.age < 0.5
      if (!entering) {
        if (this.gravityEnabled) object.vy += 0.12 * delta * 60
        object.x += object.vx * delta * 60
        object.y += object.vy * delta * 60
        object.vx *= friction
        object.vy *= friction
        object.rotation += object.spin * delta
        object.spin *= spinFriction
        if (Math.abs(object.spin) < 0.015) object.spin = 0
        const half = object.size * 0.42
        if (object.x < half) {
          object.x = half
          object.vx = Math.abs(object.vx) * 0.45
        } else if (object.x > this.width - half) {
          object.x = this.width - half
          object.vx = -Math.abs(object.vx) * 0.45
        }
        if (object.y < half) {
          object.y = half
          object.vy = Math.abs(object.vy) * 0.45
        } else if (object.y > this.height - half) {
          object.y = this.height - half
          object.vy = -Math.abs(object.vy) * 0.45
          if (Math.abs(object.vy) < 0.9) object.vy = 0
        }
        const grounded = object.y >= this.height - half - 0.5
        if (grounded) {
          object.vx *= groundFriction
          object.spin *= groundSpinFriction
          if (Math.abs(object.spin) < 0.03) object.spin = 0
          if (Math.abs(object.vx) < 0.04) object.vx = 0
        }
        if (Math.hypot(object.vx, object.vy) < 0.02 && object.spin === 0) {
          object.vx = 0
          object.vy = 0
        }
      }
    })
    this.collideObjects()
    this.elves.forEach((elf) => {
      elf.age += delta
      if (elf.looping) {
        if (elf.age > elf.duration + 0.25 + elf.loopDelay) this.resetElfCycle(elf)
      } else if (elf.age > elf.duration + 0.2) {
        return
      }
      if (elf.motion === 'burst' && !elf.burstOpened && elf.age >= BURST_CLOSED_TIME) {
        elf.burstOpened = true
        playEffect(EFFECT_FILES.pop, 0.4)
        playEffect(EFFECT_FILES.giggles[3], 0.26)
      }
      const visible = elf.motion === 'appear'
        ? elf.age <= elf.duration
        : elf.age <= elf.duration * 1.08
      if (!visible) return
      if (elf.motion === 'burst' && elf.age < BURST_CLOSED_TIME) return
      const pos = this.elfPosition(elf)
      const reach = elf.size * 0.42
      this.objects.forEach((object) => {
        const dx = object.x - pos.x
        const dy = object.y - pos.y
        const distance = Math.hypot(dx, dy)
        if (distance < reach + object.size * 0.34) {
          const force = (1 - distance / (reach + object.size * 0.34)) * 5.5
          const angle = Math.atan2(dy || 0.01, dx || 0.01)
          object.vx += Math.cos(angle) * force
          object.vy += Math.sin(angle) * force
          const spinKick = force * 0.55 * (dx >= 0 ? 1 : -1) * (elf.mirror ? -1 : 1)
          object.spin = clamp(object.spin + spinKick, -5, 5)
        }
      })
    })
    this.elves = this.elves.filter((elf) => elf.looping || elf.age < elf.duration + 0.2)
  }

  private collideObjects() {
    const list = this.objects
    for (let i = 0; i < list.length; i += 1) {
      const a = list[i]
      if (a.age < 0.5) continue
      for (let j = i + 1; j < list.length; j += 1) {
        const b = list[j]
        if (b.age < 0.5) continue
        const dx = b.x - a.x
        const dy = b.y - a.y
        const min = (a.size + b.size) * 0.27
        const distance = Math.hypot(dx, dy)
        if (distance > 0 && distance < min) {
          const overlap = (min - distance) / min
          const nx = dx / distance
          const ny = dy / distance
          const aOnFloor = a.y >= this.height - a.size * 0.42 - 1.5
          const bOnFloor = b.y >= this.height - b.size * 0.42 - 1.5
          const bothOnFloor = aOnFloor && bOnFloor
          const relativeSpeedBefore = Math.hypot(b.vx - a.vx, b.vy - a.vy)
          const separation = overlap * (bothOnFloor ? 4 : 9)
          a.x -= nx * separation
          a.y -= ny * separation
          b.x += nx * separation
          b.y += ny * separation
          if (bothOnFloor && relativeSpeedBefore < 0.5) {
            a.vx *= 0.88
            b.vx *= 0.88
            a.spin *= 0.88
            b.spin *= 0.88
            if (Math.abs(a.spin) < 0.03) a.spin = 0
            if (Math.abs(b.spin) < 0.03) b.spin = 0
            continue
          }
          const impulse = overlap * (bothOnFloor ? 0.65 : 2.2)
          a.vx -= nx * impulse
          a.vy -= ny * impulse
          b.vx += nx * impulse
          b.vy += ny * impulse
          const relativeSpeed = Math.hypot(b.vx - a.vx, b.vy - a.vy)
          const torque = clamp(overlap * 1.35 + relativeSpeed * 0.12, 0, 2.6)
          if (torque > 0.04) {
            const cross = dx * (b.vy - a.vy) - dy * (b.vx - a.vx)
            const direction = Math.sign(cross) || (a.id < b.id ? 1 : -1)
            a.spin = clamp(a.spin - torque * direction, -5, 5)
            b.spin = clamp(b.spin + torque * direction, -5, 5)
          }
          if (bothOnFloor) {
            a.vx *= 0.9
            b.vx *= 0.9
            a.spin *= 0.9
            b.spin *= 0.9
          }
        }
      }
    }
  }

  private filterCss() {
    if (this.filter.mode === 'normal') return 'none'
    const saturation = Math.max(0, this.filter.saturation)
    if (saturation <= 0.01) return 'grayscale(1)'
    if (Math.abs(this.filter.hue) < 1) return `saturate(${saturation.toFixed(2)})`
    return `grayscale(1) sepia(1) saturate(${clamp(saturation * 3.5, 1, 8).toFixed(2)}) hue-rotate(${Math.round(this.filter.hue)}deg)`
  }

  private edgeForPoint(x: number, y: number): SceneEdge {
    const distances: Array<{ edge: SceneEdge; value: number }> = [
      { edge: 'left', value: x },
      { edge: 'right', value: this.width - x },
      { edge: 'top', value: y },
      { edge: 'bottom', value: this.height - y },
    ]
    distances.sort((a, b) => a.value - b.value)
    return distances[0].edge
  }

  spawn(tool: ActionTool, point?: ActionPoint) {
    const resolved = resolveTool(tool)
    const target = point ?? randomPointForTool(resolved)
    if (resolved.kind === 'prop') {
      this.spawnProp(resolved.sprite, target)
    } else if (this.frozen) {
      this.addPoseElf(resolved.gender, target, resolved.pose)
    } else {
      this.spawnElf(resolved.gender, resolved.action, target, resolved.pose)
    }
  }

  private spawnProp(sprite: number, point: ActionPoint) {
    const { x, y } = pointPx(point, this.width, this.height)
    const variants = propVariantCount(sprite)
    const variant = Math.floor(randomUnit() * variants)
    const entrances: SandboxObject['entrance'][] = ['fall', 'spin', 'slide', 'pop']
    const entrance = entrances[Math.floor(randomUnit() * entrances.length)]
    const size = 112 + randomUnit() * 68
    const object: SandboxObject = {
      id: this.nextId++,
      sprite,
      variant,
      x: clamp(x, size * 0.45, this.width - size * 0.45),
      y: clamp(y, size * 0.45, this.height - size * 0.45),
      size,
      vx: this.frozen ? 0 : (randomUnit() - 0.5) * 5,
      vy: this.frozen ? 0 : (randomUnit() - 0.5) * 5,
      rotation: (randomUnit() - 0.5) * 0.8,
      spin: this.frozen ? 0 : (randomUnit() - 0.5) * 1.6,
      age: this.frozen ? 0.6 : 0,
      entrance,
      enterFromX: entrance === 'slide' ? (randomUnit() < 0.5 ? -size : this.width + size) : x,
      enterFromY: entrance === 'fall' ? -size : y,
    }
    this.objects.push(object)
    if (this.objects.length > MAX_OBJECTS) this.objects.shift()
    this.pushNear(object, 10)
    playEffect(EFFECT_FILES.movement[Math.floor(randomUnit() * EFFECT_FILES.movement.length)], 0.34)
    if (entrance === 'fall') playEffect(EFFECT_FILES.pop, 0.24)
  }

  private pushNear(source: SandboxObject, strength: number) {
    this.objects.forEach((other) => {
      if (other.id === source.id || other.age < 0.5) return
      const dx = other.x - source.x
      const dy = other.y - source.y
      const distance = Math.hypot(dx, dy)
      const min = (other.size + source.size) * 0.3
      if (distance > 0 && distance < min) {
        const force = (1 - distance / min) * strength
        other.vx += (dx / distance) * force
        other.vy += (dy / distance) * force
      }
    })
  }

  private configureElf(elf: ActiveElf, fixedSize?: number, forcedEdge?: SceneEdge) {
    const { x, y } = pointPx(elf.point, this.width, this.height)
    const isAppear = elf.motion === 'appear'
    const appearScale = APPEAR_SCALES[Math.floor(randomUnit() * APPEAR_SCALES.length)]
    const size = fixedSize ?? (isAppear ? 460 * appearScale : 205)
    const from = { x, y }
    const to = { x, y }
    let arc = 0
    let duration = 1.9
    let edge: SceneEdge | undefined
    if (elf.motion === 'cross' || elf.motion === 'slide') {
      const leftToRight = elf.point.x <= 0.5
      from.x = leftToRight ? -140 : this.width + 140
      from.y = y
      to.x = leftToRight ? this.width + 140 : -140
      to.y = y - 60
      duration = elf.motion === 'slide' ? 1.85 : 1.65
    } else if (elf.motion === 'fly') {
      from.x = x - 220
      from.y = y + 60
      to.x = x + 220
      to.y = y - 60
      arc = -70
      duration = 1.55
    } else if (elf.motion === 'appear') {
      edge = forcedEdge ?? this.edgeForPoint(x, y)
      const insetX = Math.min(size * 0.42, this.width * 0.42)
      const insetY = Math.min(size * 0.42, this.height * 0.42)
      const fromOffset = Math.min(size * 0.52, 460 * 0.52)
      const horizontal = clamp(x, insetX, this.width - insetX)
      const vertical = clamp(y, insetY, this.height - insetY)
      if (edge === 'left') {
        to.x = insetX
        to.y = vertical
        from.x = -fromOffset
        from.y = vertical
      } else if (edge === 'right') {
        to.x = this.width - insetX
        to.y = vertical
        from.x = this.width + fromOffset
        from.y = vertical
      } else if (edge === 'top') {
        to.x = horizontal
        to.y = insetY
        from.x = horizontal
        from.y = -fromOffset
      } else {
        to.x = horizontal
        to.y = this.height - insetY
        from.x = horizontal
        from.y = this.height + fromOffset
      }
      duration = 2.1
    } else if (elf.motion === 'fall' || elf.motion === 'swing') {
      from.x = x + (randomUnit() - 0.5) * 150
      from.y = -170
      to.x = x
      to.y = y
      arc = elf.motion === 'swing' ? -90 : -35
      duration = elf.motion === 'swing' ? 2.45 : 2.05
    } else if (elf.motion === 'climb') {
      from.x = x
      from.y = this.height + 160
      to.x = x
      to.y = y
      duration = 2.1
    } else if (elf.motion === 'roll') {
      const direction = x <= this.width / 2 ? 1 : -1
      const distance = Math.min(240, this.width * 0.26)
      from.x = x - direction * distance
      from.y = y
      to.x = x + direction * distance
      to.y = y
      arc = -55
      duration = 1.9
    } else if (elf.motion === 'hop') {
      const direction = x <= this.width / 2 ? 1 : -1
      const distance = Math.min(200, this.width * 0.2)
      from.x = x - direction * distance
      from.y = y
      to.x = x + direction * distance
      to.y = y
      duration = 1.8
    } else if (elf.motion === 'pop') {
      from.x = x
      from.y = y + 135
      to.x = x
      to.y = y
      duration = 1.9
    } else if (elf.motion === 'burst') {
      from.x = x
      from.y = y
      to.x = x
      to.y = y
      duration = BURST_DURATION
    }
    elf.size = size
    elf.from = from
    elf.to = to
    elf.arc = arc
    elf.edge = edge
    elf.duration = duration
    elf.burstOpened = false
    elf.puffs = []
    elf.puffed = 0
    if (elf.motion === 'burst') {
      elf.puffs = [
        { at: BURST_CLOSED_TIME, x: x - 34, y: y + 10, size: 34 },
        { at: BURST_CLOSED_TIME + 0.07, x: x + 36, y: y - 4, size: 42 },
        { at: BURST_CLOSED_TIME + 0.14, x: x + 4, y: y - 34, size: 28 },
      ]
      return
    }
    const puffCount = isAppear ? 3 : 5
    for (let index = 0; index < puffCount; index += 1) {
      const t = index / puffCount
      const pos = isAppear
        ? { x: from.x + (to.x - from.x) * (0.35 + t * 0.4), y: from.y + (to.y - from.y) * (0.35 + t * 0.4) }
        : { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }
      elf.puffs.push({ at: t * duration * 0.75, x: pos.x, y: pos.y, size: 26 + randomUnit() * 24 })
    }
  }

  private resetElfCycle(elf: ActiveElf) {
    elf.age = 0
    elf.pinned = false
    elf.mirror = randomUnit() < 0.5
    this.configureElf(elf, elf.size)
    this.playElfSound(elf)
  }

  private playElfSound(elf: ActiveElf) {
    playEffect(EFFECT_FILES.movement[Math.floor(randomUnit() * EFFECT_FILES.movement.length)], 0.38)
    if (elf.motion === 'appear') {
      playEffect(EFFECT_FILES.giggles[3], 0.34)
    } else if (randomUnit() < 0.55) {
      playEffect(EFFECT_FILES.giggles[Math.floor(randomUnit() * EFFECT_FILES.giggles.length)], 0.28)
    }
  }

  private spawnElf(gender: ElfGender, action: ElfActionKind, point: ActionPoint, forcedPose?: number) {
    const pose = forcedPose ? forcedPose - 1 : Math.floor(randomUnit() * 9)
    const closedSprite = gender === 'boy' && forcedPose === 9
      ? 11
      : gender === 'girl' && forcedPose === 7
        ? 10
        : null
    const motion: ElfMotion = closedSprite
      ? 'burst'
      : action === 'appear' || pose === 9
        ? 'appear'
        : forcedPose && forcedPose >= 1 && forcedPose <= 9
          ? ELF_MOTION_BY_POSE[gender][forcedPose - 1]
          : action
    const elf: ActiveElf = {
      id: this.nextId++,
      gender,
      action,
      point,
      from: { x: 0, y: 0 },
      to: { x: 0, y: 0 },
      arc: 0,
      pose,
      size: 205,
      age: 0,
      duration: 1.9,
      mirror: randomUnit() < 0.5,
      puffs: [],
      puffed: 0,
      motion,
      looping: true,
      loopDelay: ELF_LOOP_DELAY + randomUnit() * 0.5,
      pinned: false,
      closedSprite,
      burstOpened: false,
    }
    this.configureElf(elf)
    this.elves.push(elf)
    this.playElfSound(elf)
  }

  private elfPosition(elf: ActiveElf) {
    if (elf.pinned) return pointPx(elf.point, this.width, this.height)
    if (elf.motion === 'appear') {
      const enter = smooth(Math.min(1, elf.age / 0.28))
      const exitStart = Math.max(0.28, elf.duration - 0.3)
      const exit = smooth(clamp((elf.age - exitStart) / 0.3, 0, 1))
      const t = enter * (1 - exit)
      return { x: elf.from.x + (elf.to.x - elf.from.x) * t, y: elf.from.y + (elf.to.y - elf.from.y) * t }
    }
    const progress = clamp(elf.age / elf.duration, 0, 1)
    const t = smooth(progress)
    const baseX = elf.from.x + (elf.to.x - elf.from.x) * t
    const baseY = elf.from.y + (elf.to.y - elf.from.y) * t
    if (elf.motion === 'swing') {
      return {
        x: baseX + Math.sin(progress * Math.PI * 3) * 95,
        y: baseY + Math.sin(t * Math.PI) * elf.arc,
      }
    }
    if (elf.motion === 'fall') {
      return {
        x: baseX + Math.sin(progress * Math.PI * 2.5) * 38,
        y: baseY + Math.sin(t * Math.PI) * elf.arc,
      }
    }
    if (elf.motion === 'climb') {
      return { x: baseX + Math.sin(progress * Math.PI * 6) * 12, y: baseY }
    }
    if (elf.motion === 'hop') {
      return { x: baseX, y: baseY - Math.abs(Math.sin(progress * Math.PI * 3)) * 80 }
    }
    return { x: baseX, y: baseY + Math.sin(t * Math.PI) * elf.arc }
  }

  private renderScene(context: CanvasRenderingContext2D) {
    if (this.background) {
      drawCoverImage(context, this.background, this.width, this.height, { mirror: this.backgroundMirror })
    } else {
      const gradient = context.createLinearGradient(0, 0, this.width, this.height)
      gradient.addColorStop(0, '#16251f')
      gradient.addColorStop(1, '#2b1d22')
      context.fillStyle = gradient
      context.fillRect(0, 0, this.width, this.height)
    }
    this.drawObjects(context)
    this.drawElves(context)
    this.drawPoseElves(context)
    this.drawTexts(context)
    this.drawCloseups(context)
  }

  private renderFilteredScene(context: CanvasRenderingContext2D) {
    const filter = this.filterCss()
    if (filter === 'none') {
      this.renderScene(context)
      return
    }
    if (!this.sceneBuffer || !this.sceneBufferContext) {
      this.sceneBuffer = document.createElement('canvas')
      this.sceneBufferContext = this.sceneBuffer.getContext('2d')
    }
    if (this.sceneBuffer.width !== this.width || this.sceneBuffer.height !== this.height) {
      this.sceneBuffer.width = this.width
      this.sceneBuffer.height = this.height
    }
    const bufferContext = this.sceneBufferContext
    if (!bufferContext) {
      this.renderScene(context)
      return
    }
    bufferContext.clearRect(0, 0, this.width, this.height)
    this.renderScene(bufferContext)
    context.save()
    context.filter = filter
    context.drawImage(this.sceneBuffer, 0, 0)
    context.restore()
  }

  private draw() {
    const context = this.context
    context.clearRect(0, 0, this.width, this.height)
    this.renderFilteredScene(context)
    this.drawFrame(context)
    if (this.frozen || this.videoBranding) this.drawCaptureBranding(context)
  }

  private drawFrame(context: CanvasRenderingContext2D) {
    if (!this.frameEnabled) return
    const scale = Math.min(this.width, this.height) / 720
    context.save()
    context.strokeStyle = 'rgba(232, 247, 218, 0.78)'
    context.lineWidth = 4.5 * scale
    const horizontalCorner = 270 * scale
    const verticalCorner = 162 * scale
    const margin = 20 * scale
    context.beginPath()
    context.moveTo(margin, margin + verticalCorner)
    context.lineTo(margin, margin)
    context.lineTo(margin + horizontalCorner, margin)
    context.moveTo(this.width - margin - horizontalCorner, margin)
    context.lineTo(this.width - margin, margin)
    context.lineTo(this.width - margin, margin + verticalCorner)
    context.moveTo(margin, this.height - margin - verticalCorner)
    context.lineTo(margin, this.height - margin)
    context.lineTo(margin + horizontalCorner, this.height - margin)
    context.moveTo(this.width - margin - horizontalCorner, this.height - margin)
    context.lineTo(this.width - margin, this.height - margin)
    context.lineTo(this.width - margin, this.height - margin - verticalCorner)
    context.stroke()
    context.fillStyle = '#ff6b56'
    context.beginPath()
    context.arc(44 * scale, 46 * scale, 8 * scale, 0, Math.PI * 2)
    context.fill()
    context.fillStyle = '#f4f6df'
    context.font = `800 ${22 * scale}px ui-monospace, SFMono-Regular, monospace`
    context.textAlign = 'left'
    context.textBaseline = 'alphabetic'
    context.fillText('REC', 64 * scale, 54 * scale)
    const batteryWidth = 46 * scale
    const batteryHeight = 22 * scale
    const batteryX = this.width - 86 * scale
    const batteryY = 34 * scale
    context.strokeStyle = '#f4f6df'
    context.lineWidth = 2 * scale
    context.strokeRect(batteryX, batteryY, batteryWidth, batteryHeight)
    context.fillStyle = '#f4f6df'
    context.fillRect(batteryX + batteryWidth + 2 * scale, batteryY + 6 * scale, 5 * scale, batteryHeight - 12 * scale)
    context.fillStyle = '#d9f28a'
    context.fillRect(batteryX + 4 * scale, batteryY + 4 * scale, (batteryWidth - 8 * scale) * 0.92, batteryHeight - 8 * scale)
    context.restore()
  }

  private drawObjects(context: CanvasRenderingContext2D) {
    this.objects.forEach((object) => {
      const image = this.sprites.propImages?.[propFile(object.sprite, object.variant ?? 0)]
        ?? this.sprites.props[object.sprite - 1]
      if (!image) return
      let scale = 1
      let alpha = 1
      let x = object.x
      let y = object.y
      if (object.age < 0.5) {
        const t = smooth(object.age / 0.5)
        if (object.entrance === 'fall') {
          x = object.x
          y = object.enterFromY + (object.y - object.enterFromY) * t
        } else if (object.entrance === 'slide') {
          x = object.enterFromX + (object.x - object.enterFromX) * t
          y = object.y
        } else if (object.entrance === 'pop') {
          scale = 0.25 + t * 0.75
          alpha = t
        } else {
          scale = 0.4 + t * 0.6
        }
      }
      context.save()
      context.globalAlpha = alpha
      context.translate(x, y)
      context.rotate(object.rotation)
      context.scale(scale, scale)
      drawContained(context, image, object.size)
      context.restore()
    })
  }

  private drawElves(context: CanvasRenderingContext2D) {
    this.elves.forEach((elf) => {
      const image = this.sprites.elves[elf.gender][elf.pose % 9]
      if (!image) return
      const pos = this.elfPosition(elf)
      elf.puffs.forEach((puff) => {
        if (elf.age >= puff.at) {
          const age = (elf.age - puff.at) * 0.55
          if (age < 1.75) drawSmokePuff(context, puff.x, puff.y, age, puff.size)
        }
      })
      if (elf.motion === 'burst') {
        const progress = elf.age / elf.duration
        if (!elf.pinned && (progress < 0 || progress > 1.08)) return
        const closedImage = elf.closedSprite ? this.sprites.props[elf.closedSprite - 1] : null
        const open = elf.pinned || elf.age >= BURST_CLOSED_TIME
        if (!open) {
          if (!closedImage) return
          const enter = smooth(clamp(elf.age / 0.16, 0, 1))
          const vibration = smooth(clamp((elf.age - 0.22) / Math.max(0.01, BURST_CLOSED_TIME - 0.22), 0, 1))
          const shakeX = Math.sin(elf.age * 68) * vibration * 5
          const shakeY = -Math.abs(Math.sin(elf.age * 54)) * vibration * 4
          const wobble = Math.sin(elf.age * 48) * vibration * 0.12
          const closedSize = elf.size * BURST_CLOSED_SCALE
          const closedY = pos.y + (elf.size - closedSize) / 2
          const popScale = 0.62 + enter * 0.38
          context.save()
          context.translate(pos.x + shakeX, closedY + shakeY)
          context.rotate(wobble)
          context.scale((elf.mirror ? -1 : 1) * popScale, popScale)
          drawContained(context, closedImage, closedSize)
          context.restore()
          return
        }
        const since = elf.pinned ? BURST_CLOSED_TIME + BURST_OPEN_POP : Math.max(0, elf.age - BURST_CLOSED_TIME)
        const popT = clamp(since / BURST_OPEN_POP, 0, 1)
        const pop = smooth(popT)
        const scale = 0.6 + 0.4 * pop + Math.sin(popT * Math.PI) * 0.16
        const bottomY = pos.y + elf.size / 2
        context.save()
        context.globalAlpha = elf.pinned ? 1 : progress > 1 ? Math.max(0, 1 - (progress - 1) / 0.08) : 1
        context.translate(pos.x, bottomY - (elf.size * scale) / 2 - Math.sin(popT * Math.PI) * 8)
        context.scale((elf.mirror ? -1 : 1) * scale, scale)
        drawContained(context, image, elf.size)
        context.restore()
        return
      }
      if (elf.motion === 'appear') return
      if (elf.pinned) {
        context.save()
        context.translate(pos.x, pos.y)
        context.scale(elf.mirror ? -1 : 1, 1)
        drawContained(context, image, elf.size)
        context.restore()
        return
      }
      const progress = elf.age / elf.duration
      if (progress < 0 || progress > 1.08) return
      const popScale = elf.motion === 'pop'
        ? 0.55 + 0.45 * smooth(Math.min(1, progress / 0.22))
        : 1
      const rotation = elf.motion === 'roll'
        ? (progress - 0.5) * 0.9
        : elf.motion === 'fall' || elf.motion === 'swing'
          ? Math.sin(progress * Math.PI * 3) * 0.18
          : (progress - 0.5) * 0.24
      context.save()
      context.globalAlpha = progress > 1 ? Math.max(0, 1 - (progress - 1) / 0.08) : 1
      context.translate(pos.x, pos.y)
      context.scale(elf.mirror ? -popScale : popScale, popScale)
      context.rotate(rotation)
      drawContained(context, image, elf.size)
      context.restore()
    })
  }

  private drawPoseElves(context: CanvasRenderingContext2D) {
    this.poseElves.forEach((elf) => {
      if (elf.pose === 9) return
      const image = this.sprites.elves[elf.gender][elf.pose % 9]
      if (!image) return
      context.save()
      context.translate(elf.x, elf.y)
      context.scale(elf.mirror ? -1 : 1, 1)
      context.shadowColor = 'rgba(0, 0, 0, 0.35)'
      context.shadowBlur = 18
      context.shadowOffsetY = 8
      drawContained(context, image, elf.size)
      context.restore()
    })
  }

  private drawCloseups(context: CanvasRenderingContext2D) {
    const closeups: Array<{ size: number; draw: () => void }> = []
    this.elves.forEach((elf) => {
      if (elf.motion !== 'appear') return
      const image = this.sprites.closeups[elf.gender][CLOSEUP_LAUGH_INDEX]
      if (!image) return
      const pos = this.elfPosition(elf)
      if (elf.pinned) {
        closeups.push({
          size: elf.size,
          draw: () => {
            context.save()
            context.translate(pos.x, pos.y)
            context.scale(elf.mirror ? -1 : 1, 1)
            drawContained(context, image, elf.size)
            context.restore()
          },
        })
        return
      }
      const enter = smooth(Math.min(1, elf.age / 0.28))
      const exitStart = Math.max(0.28, elf.duration - 0.3)
      const exit = smooth(clamp((elf.age - exitStart) / 0.3, 0, 1))
      const t = enter * (1 - exit)
      if (t <= 0.001) return
      const rotation = elf.edge === 'left'
        ? Math.PI / 2
        : elf.edge === 'right'
          ? -Math.PI / 2
          : elf.edge === 'top'
            ? Math.PI
            : 0
      const flipX = elf.mirror ? -1 : 1
      const scale = 0.9 + enter * 0.1
      closeups.push({
        size: elf.size,
        draw: () => {
          context.save()
          context.translate(pos.x, pos.y)
          context.rotate(rotation)
          context.scale(scale * flipX, scale)
          drawContained(context, image, elf.size)
          context.restore()
        },
      })
    })
    this.poseElves.forEach((elf) => {
      if (elf.pose !== 9) return
      const image = this.sprites.closeups[elf.gender][CLOSEUP_LAUGH_INDEX]
      if (!image) return
      const rotation = elf.edge === 'left'
        ? Math.PI / 2
        : elf.edge === 'right'
          ? -Math.PI / 2
          : elf.edge === 'top'
            ? Math.PI
            : 0
      closeups.push({
        size: elf.size,
        draw: () => {
          context.save()
          context.translate(elf.x, elf.y)
          context.rotate(rotation)
          context.scale(elf.mirror ? -1 : 1, 1)
          context.shadowColor = 'rgba(0, 0, 0, 0.35)'
          context.shadowBlur = 18
          context.shadowOffsetY = 8
          drawContained(context, image, elf.size)
          context.restore()
        },
      })
    })
    closeups.sort((a, b) => a.size - b.size).forEach((item) => item.draw())
  }

  private drawTexts(context: CanvasRenderingContext2D) {
    this.texts.forEach((item) => {
      const fontFactory = TEXT_FONTS[item.font] ?? TEXT_FONTS[0]
      context.save()
      context.font = fontFactory(item.size)
      context.textAlign = 'center'
      context.textBaseline = 'middle'
      const metrics = context.measureText(item.text)
      const paddingX = item.size * 0.34
      const paddingY = item.size * 0.26
      const boxWidth = Math.min(this.width * 0.9, metrics.width + paddingX * 2)
      const boxHeight = item.size + paddingY * 2
      const radius = Math.min(18, boxHeight * 0.28)
      context.translate(item.x, item.y)
      context.rotate(item.rotation * Math.PI / 180)
      if (item.background) {
        context.fillStyle = item.background
        context.beginPath()
        context.roundRect(-boxWidth / 2, -boxHeight / 2, boxWidth, boxHeight, radius)
        context.fill()
      }
      context.fillStyle = item.color
      context.shadowColor = item.background ? 'rgba(0, 0, 0, 0.25)' : 'rgba(0, 0, 0, 0.75)'
      context.shadowBlur = 10
      context.shadowOffsetY = 3
      context.fillText(item.text, 0, 0, this.width * 0.86)
      context.restore()
    })
  }

  addText(text: string, point: ActionPoint, options: Partial<Pick<SandboxText, 'font' | 'color' | 'background' | 'size' | 'rotation'>> = {}) {
    const value = text.trim()
    if (!value) return null
    const defaultSize = Math.max(30, this.width * 0.038)
    const item: SandboxText = {
      id: this.nextId++,
      text: value,
      x: clamp(point.x * this.width, 40, this.width - 40),
      y: clamp(point.y * this.height, 40, this.height - 40),
      size: clamp(options.size ?? defaultSize, 22, Math.max(36, this.width * 0.12)),
      rotation: clamp(options.rotation ?? 0, -180, 180),
      font: (options.font ?? 0) as SandboxTextFont,
      color: options.color ?? '#fff8e8',
      background: options.background ?? null,
    }
    this.texts.push(item)
    this.draw()
    return item.id
  }

  updateText(id: number, patch: Partial<Pick<SandboxText, 'text' | 'font' | 'color' | 'background' | 'size' | 'rotation'>>) {
    const item = this.texts.find((text) => text.id === id)
    if (!item) return false
    if (patch.text !== undefined) item.text = patch.text.trim()
    if (patch.font !== undefined) item.font = patch.font
    if (patch.color !== undefined) item.color = patch.color
    if (patch.background !== undefined) item.background = patch.background
    if (patch.size !== undefined) item.size = clamp(patch.size, 22, Math.max(36, this.width * 0.12))
    if (patch.rotation !== undefined) item.rotation = clamp(patch.rotation, -180, 180)
    this.draw()
    return true
  }

  removeText(id: number) {
    const before = this.texts.length
    this.texts = this.texts.filter((text) => text.id !== id)
    this.draw()
    return this.texts.length !== before
  }

  setVideoBranding(enabled: boolean) {
    if (this.videoBranding === enabled) return
    this.videoBranding = enabled
    this.draw()
  }

  startCapture() {
    this.frozen = true
    this.drawingPose(null)
    this.draw()
  }

  stopCapture() {
    this.frozen = false
    this.convertPoseElves()
    this.lastFrame = performance.now()
    this.draw()
  }

  private convertPoseElves() {
    if (this.poseElves.length === 0) return
    const posed = this.poseElves
    this.poseElves = []
    this.draggingPoseId = null
    posed.forEach((poseElf) => {
      const forcedPose = (poseElf.pose + 1) as ElfPose
      const action = elfActionForPose(forcedPose)
      const closedSprite = poseElf.gender === 'boy' && forcedPose === 9
        ? 11
        : poseElf.gender === 'girl' && forcedPose === 7
          ? 10
          : null
      const motion: ElfMotion = closedSprite
        ? 'burst'
        : poseElf.pose === 9
          ? 'appear'
          : ELF_MOTION_BY_POSE[poseElf.gender][poseElf.pose] ?? action
      const point = { x: poseElf.x / this.width, y: poseElf.y / this.height }
      const elf: ActiveElf = {
        id: poseElf.id,
        gender: poseElf.gender,
        action,
        point,
        from: { x: poseElf.x, y: poseElf.y },
        to: { x: poseElf.x, y: poseElf.y },
        arc: 0,
        pose: poseElf.pose,
        size: poseElf.size,
        age: 0,
        duration: 1.9,
        mirror: poseElf.mirror,
        puffs: [],
        puffed: 0,
        motion,
        looping: true,
        loopDelay: ELF_LOOP_DELAY + randomUnit() * 0.5,
        pinned: false,
        closedSprite,
        burstOpened: false,
      }
      this.configureElf(elf, poseElf.size, poseElf.pose === 9 ? poseElf.edge : undefined)
      this.elves.push(elf)
    })
  }

  get isFrozen() {
    return this.frozen
  }

  get poseList() {
    return this.poseElves
  }

  private attachPoseElfToEdge(elf: PoseElf, x: number, y: number) {
    const edge = this.edgeForPoint(x, y)
    const insetX = Math.min(elf.size * 0.42, this.width * 0.42)
    const insetY = Math.min(elf.size * 0.42, this.height * 0.42)
    const horizontal = clamp(x, insetX, this.width - insetX)
    const vertical = clamp(y, insetY, this.height - insetY)
    if (edge === 'left') {
      elf.x = insetX
      elf.y = vertical
    } else if (edge === 'right') {
      elf.x = this.width - insetX
      elf.y = vertical
    } else if (edge === 'top') {
      elf.x = horizontal
      elf.y = insetY
    } else {
      elf.x = horizontal
      elf.y = this.height - insetY
    }
    elf.edge = edge
  }

  addPoseElf(gender: ElfGender, point?: ActionPoint, forcedPose?: number) {
    const offset = this.poseElves.length * 26
    const rawX = point ? point.x * this.width : this.width * 0.5 + (gender === 'boy' ? -120 : 120) + offset
    const rawY = point ? point.y * this.height : this.height * 0.62
    const pose = forcedPose ? forcedPose - 1 : Math.floor(randomUnit() * 9)
    const appearScale = APPEAR_SCALES[Math.floor(randomUnit() * APPEAR_SCALES.length)]
    const elf: PoseElf = {
      id: this.nextId++,
      gender,
      x: rawX,
      y: rawY,
      pose,
      size: pose === 9 ? 460 * appearScale : 205,
      mirror: randomUnit() < 0.5,
    }
    if (pose === 9) {
      this.attachPoseElfToEdge(elf, rawX, rawY)
    } else {
      elf.x = clamp(rawX, 100, this.width - 100)
      elf.y = clamp(rawY, 120, this.height - 100)
    }
    this.poseElves.push(elf)
    return elf.id
  }

  removeLastPoseElf() {
    this.poseElves.pop()
  }

  clearPoseElves() {
    this.poseElves = []
    this.draggingPoseId = null
  }

  hitPoseElf(point: { x: number; y: number }) {
    const px = point.x * this.width
    const py = point.y * this.height
    for (let index = this.poseElves.length - 1; index >= 0; index -= 1) {
      const elf = this.poseElves[index]
      const halfWidth = elf.size * 0.28
      const halfHeight = elf.size * 0.5
      if (Math.abs(px - elf.x) <= halfWidth && Math.abs(py - elf.y) <= halfHeight) {
        return elf.id
      }
    }
    return null
  }

  drawingPose(id: number | null) {
    this.draggingPoseId = id
  }

  movePoseElf(id: number, point: ActionPoint) {
    const elf = this.poseElves.find((item) => item.id === id)
    if (!elf) return
    if (elf.pose === 9) {
      this.attachPoseElfToEdge(elf, point.x * this.width, point.y * this.height)
      return
    }
    elf.x = clamp(point.x * this.width, 80, this.width - 80)
    elf.y = clamp(point.y * this.height, 100, this.height - 90)
  }

  clearPoseById(id: number) {
    this.poseElves = this.poseElves.filter((elf) => elf.id !== id)
    if (this.draggingPoseId === id) this.draggingPoseId = null
  }

  hitActor(point: ActionPoint): SandboxActorHit | null {
    const px = point.x * this.width
    const py = point.y * this.height
    for (let index = this.texts.length - 1; index >= 0; index -= 1) {
      const item = this.texts[index]
      const width = Math.min(this.width * 0.86, Math.max(70, item.text.length * item.size * 0.55))
      const radians = item.rotation * Math.PI / 180
      const dx = px - item.x
      const dy = py - item.y
      const localX = dx * Math.cos(radians) + dy * Math.sin(radians)
      const localY = -dx * Math.sin(radians) + dy * Math.cos(radians)
      if (Math.abs(localX) <= width / 2 && Math.abs(localY) <= item.size * 0.7) {
        return { kind: 'text', id: item.id }
      }
    }
    const poseId = this.hitPoseElf(point)
    if (poseId !== null) return { kind: 'elf', id: poseId }
    for (let index = this.elves.length - 1; index >= 0; index -= 1) {
      const elf = this.elves[index]
      const hidden = elf.motion === 'appear'
        ? elf.age > elf.duration
        : elf.age > elf.duration * 1.08
      if (hidden) continue
      const position = this.elfPosition(elf)
      const reach = Math.min(elf.size * 0.36, 180)
      const atPosition = Math.abs(px - position.x) <= reach && Math.abs(py - position.y) <= reach
      const anchor = pointPx(elf.point, this.width, this.height)
      const idle = elf.looping && elf.age > elf.duration
      const atAnchor = idle && Math.abs(px - anchor.x) <= reach && Math.abs(py - anchor.y) <= reach
      if (atPosition || atAnchor) {
        return { kind: 'elf', id: elf.id }
      }
    }
    for (let index = this.objects.length - 1; index >= 0; index -= 1) {
      const object = this.objects[index]
      if (Math.abs(px - object.x) <= object.size * 0.45 && Math.abs(py - object.y) <= object.size * 0.45) {
        return { kind: 'object', id: object.id }
      }
    }
    return null
  }

  moveActor(hit: SandboxActorHit, point: ActionPoint) {
    if (hit.kind === 'object') {
      const object = this.objects.find((item) => item.id === hit.id)
      if (!object) return
      object.x = clamp(point.x * this.width, object.size * 0.35, this.width - object.size * 0.35)
      object.y = clamp(point.y * this.height, object.size * 0.35, this.height - object.size * 0.35)
      object.vx = 0
      object.vy = 0
      this.draw()
      return
    }
    if (hit.kind === 'text') {
      const item = this.texts.find((text) => text.id === hit.id)
      if (!item) return
      item.x = clamp(point.x * this.width, 40, this.width - 40)
      item.y = clamp(point.y * this.height, 40, this.height - 40)
      this.draw()
      return
    }
    const pose = this.poseElves.find((item) => item.id === hit.id)
    if (pose) {
      this.movePoseElf(hit.id, point)
      this.draw()
      return
    }
    const elf = this.elves.find((item) => item.id === hit.id)
    if (!elf) return
    const position = pointPx(point, this.width, this.height)
    elf.point = { ...point }
    elf.pinned = true
    elf.from = { ...position }
    elf.to = { ...position }
    elf.arc = 0
    this.draw()
  }

  eraseAt(point: ActionPoint) {
    const hit = this.hitActor(point)
    if (!hit) return false
    if (hit.kind === 'object') this.objects = this.objects.filter((item) => item.id !== hit.id)
    if (hit.kind === 'text') this.texts = this.texts.filter((item) => item.id !== hit.id)
    if (hit.kind === 'elf') {
      this.elves = this.elves.filter((item) => item.id !== hit.id)
      this.poseElves = this.poseElves.filter((item) => item.id !== hit.id)
    }
    this.draw()
    return true
  }

  private drawBrandLogo(context: CanvasRenderingContext2D, x: number, y: number, size: number) {
    const scale = size / 128
    context.save()
    context.translate(x, y)
    context.scale(scale, scale)
    context.fillStyle = '#122620'
    context.beginPath()
    context.arc(64, 64, 60, 0, Math.PI * 2)
    context.fill()
    context.save()
    context.translate(8, 7)
    context.scale(0.88, 0.88)
    context.fillStyle = '#e6ecd9'
    context.strokeStyle = '#122620'
    context.lineWidth = 4.5
    context.beginPath()
    context.roundRect(16, 50, 82, 62, 18)
    context.fill()
    context.stroke()
    context.fillStyle = '#eb6b56'
    context.beginPath()
    context.arc(57, 81, 21, 0, Math.PI * 2)
    context.fill()
    context.fillStyle = '#122620'
    context.beginPath()
    context.arc(57, 81, 11, 0, Math.PI * 2)
    context.fill()
    context.fillStyle = '#faf7f2'
    context.beginPath()
    context.arc(53, 76.5, 3.5, 0, Math.PI * 2)
    context.fill()
    context.fillStyle = '#eb6b56'
    context.beginPath()
    context.moveTo(32, 46)
    context.bezierCurveTo(36, 16, 76, 12, 98, 30)
    context.bezierCurveTo(103, 34, 102, 41, 95, 43)
    context.bezierCurveTo(88, 45, 81, 40, 74, 39)
    context.bezierCurveTo(59, 37, 46, 42, 32, 46)
    context.closePath()
    context.fill()
    context.save()
    context.translate(57, 45.5)
    context.rotate(-0.105)
    context.fillStyle = '#faf7f2'
    context.strokeStyle = '#122620'
    context.lineWidth = 4.5
    context.beginPath()
    context.roundRect(-30, -7.5, 60, 15, 7.5)
    context.fill()
    context.stroke()
    context.restore()
    context.fillStyle = '#faf7f2'
    context.strokeStyle = '#122620'
    context.lineWidth = 4.5
    context.beginPath()
    context.arc(101, 40, 10.5, 0, Math.PI * 2)
    context.fill()
    context.stroke()
    context.restore()
    context.restore()
  }

  private drawCaptureBranding(context: CanvasRenderingContext2D) {
    const copy = getCopy(this.language)
    const scale = Math.min(1.35, Math.max(0.72, Math.min(this.width, this.height) / 720))
    const margin = 34 * scale
    const logoSize = 40 * scale
    const brandFont = Math.max(25, this.width * 0.025)
    const brandBaseline = this.height - 34 * scale
    this.drawBrandLogo(context, margin, brandBaseline - brandFont * 0.34 - logoSize / 2, logoSize)
    context.save()
    context.fillStyle = '#fff8e8'
    context.shadowColor = 'rgba(0, 0, 0, 0.7)'
    context.shadowBlur = 8
    context.textAlign = 'left'
    context.textBaseline = 'alphabetic'
    context.font = `800 ${brandFont}px system-ui, sans-serif`
    const brandX = margin + logoSize + 10 * scale
    context.fillText('#ElfoCam', brandX, brandBaseline)
    context.globalAlpha = 0.88
    context.textAlign = 'right'
    const rightX = this.width - margin
    const ctaFont = Math.max(16, this.width * 0.014)
    const urlFont = Math.max(18, this.width * 0.018)
    const ctaBaseline = this.height - 26 * scale
    context.font = `500 ${ctaFont}px system-ui, sans-serif`
    context.fillText(copy.sandboxExportCta, rightX, ctaBaseline - (ctaFont + 11 * scale), this.width * 0.55)
    context.font = `700 ${urlFont}px system-ui, sans-serif`
    context.fillText(copy.sandboxExportUrl, rightX, ctaBaseline, this.width * 0.55)
    context.restore()
  }

  exportPng() {
    const canvas = document.createElement('canvas')
    canvas.width = this.width
    canvas.height = this.height
    const context = canvas.getContext('2d')!
    this.renderFilteredScene(context)
    this.drawFrame(context)
    this.drawCaptureBranding(context)
    return canvas.toDataURL('image/png')
  }
}
