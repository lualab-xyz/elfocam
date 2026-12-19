import { APP_URL } from '../types'
import type { ElfGender, Language, PhotoCollection, VideoSettings } from '../types'
import { getCopy, HUD_MONTHS } from '../i18n'
import {
  createVideoPlan,
  elfPositionAt,
  randomGenerator,
} from './choreography'
import type { ElfActionEvent, PropActionEvent, VideoPlan } from './choreography'
import { propFile } from './props'
import {
  CLOSEUP_LAUGH_INDEX,
  SCENE_HEIGHT,
  SCENE_WIDTH,
  drawContained,
  drawCoverImage,
  drawSmokePuff,
  loadImage,
  loadSceneSprites,
} from './sceneAssets'
import type { SceneSprites } from './sceneAssets'

const WIDTH = SCENE_WIDTH
const HEIGHT = SCENE_HEIGHT
const PUBLIC_URL_LABEL = APP_URL.replace(/^https?:\/\//, '').replace(/\/$/, '')

function clamp(value: number, min = 0, max = 1) {
  return Math.min(max, Math.max(min, value))
}

function smooth(value: number) {
  const progress = clamp(value)
  return progress * progress * (3 - 2 * progress)
}

function makeNoise() {
  const canvas = document.createElement('canvas')
  canvas.width = 160
  canvas.height = 90
  const context = canvas.getContext('2d')!
  const image = context.createImageData(canvas.width, canvas.height)
  const random = randomGenerator(86)
  for (let index = 0; index < image.data.length; index += 4) {
    const value = random() * 255
    image.data[index] = value
    image.data[index + 1] = value
    image.data[index + 2] = value
    image.data[index + 3] = 90
  }
  context.putImageData(image, 0, 0)
  return canvas
}

function formatRecordingTimestamp(
  dateValue: string,
  timeValue: string,
  elapsed: number,
  language: Language,
): string {
  const [year, month, day] = dateValue.split('-').map(Number)
  const [hours = 0, minutes = 0, seconds = 0] = timeValue.split(':').map(Number)
  const date = new Date(year, month - 1, day, hours, minutes, seconds + Math.floor(elapsed))
  const dayLabel = String(date.getDate()).padStart(2, '0')
  const timeLabel = [date.getHours(), date.getMinutes(), date.getSeconds()]
    .map((value) => String(value).padStart(2, '0'))
    .join(':')
  return `${dayLabel} ${HUD_MONTHS[language][date.getMonth()]}  ${timeLabel}`
}

export class ElfoEngine {
  readonly duration: number
  readonly plan: VideoPlan
  private readonly context: CanvasRenderingContext2D
  private readonly outputContext: CanvasRenderingContext2D
  private readonly sceneCanvas: HTMLCanvasElement
  private readonly effectCanvas: HTMLCanvasElement
  private readonly effectContext: CanvasRenderingContext2D
  private readonly pixelCanvas: HTMLCanvasElement
  private readonly pixelContext: CanvasRenderingContext2D
  private readonly before: HTMLImageElement
  private readonly after: HTMLImageElement
  private readonly sprites: SceneSprites
  private readonly settings: VideoSettings
  private readonly noise: HTMLCanvasElement

  static async create(
    canvas: HTMLCanvasElement,
    photos: PhotoCollection,
    settings: VideoSettings,
    plan = createVideoPlan({ mode: 'standard' }),
  ) {
    const language = settings.language ?? 'es'
    if (!photos.before || !photos.after) {
      throw new Error(getCopy(language).engineMissingPhotos)
    }
    const [before, after, sprites] = await Promise.all([
      loadImage(photos.before.url, language),
      loadImage(photos.after.url, language),
      loadSceneSprites(language),
    ])
    return new ElfoEngine(canvas, before, after, sprites, settings, plan)
  }

  constructor(
    canvas: HTMLCanvasElement,
    before: HTMLImageElement,
    after: HTMLImageElement,
    sprites: SceneSprites,
    settings: VideoSettings,
    plan: VideoPlan,
  ) {
    canvas.width = WIDTH
    canvas.height = HEIGHT
    const outputContext = canvas.getContext('2d')
    if (!outputContext) {
      throw new Error(getCopy(settings.language ?? 'es').engineCanvasUnavailable)
    }
    this.outputContext = outputContext
    this.sceneCanvas = document.createElement('canvas')
    this.sceneCanvas.width = WIDTH
    this.sceneCanvas.height = HEIGHT
    this.context = this.sceneCanvas.getContext('2d')!
    this.effectCanvas = document.createElement('canvas')
    this.effectCanvas.width = WIDTH
    this.effectCanvas.height = HEIGHT
    this.effectContext = this.effectCanvas.getContext('2d')!
    this.pixelCanvas = document.createElement('canvas')
    this.pixelCanvas.width = 320
    this.pixelCanvas.height = 180
    this.pixelContext = this.pixelCanvas.getContext('2d')!
    this.before = before
    this.after = after
    this.sprites = sprites
    this.settings = settings
    this.plan = plan
    this.duration = plan.duration
    this.noise = makeNoise()
  }

  private drawCover(image: HTMLImageElement, time: number) {
    const context = this.context
    const zoom = 1.025 + Math.sin(time * 0.35) * 0.005
    drawCoverImage(context, image, WIDTH, HEIGHT, {
      zoom,
      offsetX: Math.sin(time * 0.23) * 5,
      offsetY: Math.cos(time * 0.19) * 4,
    })
  }

  private drawRoom(time: number) {
    if (time < this.plan.finalAt) {
      this.drawCover(this.before, time)
    } else {
      this.drawCover(this.after, time)
    }
    this.context.fillStyle = 'rgba(9, 48, 34, 0.14)'
    this.context.fillRect(0, 0, WIDTH, HEIGHT)
  }

  private drawProps(time: number) {
    if (time >= this.plan.finalAt) return
    const context = this.context
    const transition = this.plan.transition
    const inTransition = time >= transition.start && time < transition.end
    const transitionProgress = inTransition
      ? smooth((time - transition.start) / (transition.end - transition.start))
      : 0

    this.plan.props.forEach((event: PropActionEvent) => {
      if (time < event.start) return
      if (event.vanishAt !== undefined) {
        const disappear = clamp((time - event.vanishAt) / 0.34)
        if (disappear >= 1) return
      }
      const rawProgress = (time - event.start) / event.length
      const progress = clamp(rawProgress)
      const finalPhase = rawProgress >= 1

      let pushX = 0
      let pushY = 0
      let pushActive = 0
      event.pushes.forEach((push) => {
        const pushAt = Math.max(push.at, event.start + event.length * 0.55)
        const elapsed = time - pushAt
        if (elapsed < 0) return
        const pushProgress = smooth(elapsed / 0.3)
        pushX += push.dx * pushProgress
        pushY += push.dy * pushProgress
        if (elapsed < 0.55) pushActive = Math.max(pushActive, 1 - elapsed / 0.55)
      })

      let x = clamp(event.x + pushX, 50, WIDTH - 50)
      let y = clamp(event.y + pushY, 50, HEIGHT - 60)
      let rotation = event.rotation
      let scale = 1
      let alpha = finalPhase ? 0.97 : Math.min(smooth(rawProgress / 0.1), 1)

      if (!finalPhase) {
        if (event.entrance === 'fall') {
          y -= (1 - progress) * (1 - progress) * 420
          rotation += event.spin * (1 - progress)
          scale = 0.82 + smooth(progress) * 0.18
        } else if (event.entrance === 'spin') {
          y -= (1 - progress) * 230
          x += Math.sin(progress * Math.PI * 2) * 46 * (1 - progress)
          rotation += event.spin * (1 - progress)
          scale = 0.58 + smooth(progress) * 0.42
        } else if (event.entrance === 'slide') {
          const direction = event.spin >= 0 ? 1 : -1
          x -= direction * (1 - progress) * 360
          y += Math.sin(progress * Math.PI) * 28
          rotation += event.spin * (1 - progress) * 0.55
          scale = 0.88 + smooth(progress) * 0.12
        } else {
          scale = 0.18 + smooth(progress) * 0.88 + Math.sin(progress * Math.PI) * 0.08
          rotation += Math.sin(progress * Math.PI) * event.spin * 0.12
        }
      } else {
        rotation += Math.sin(time * 16 + event.id) * 0.025 * pushActive
        scale = 1 + 0.04 * pushActive
        x += Math.sin(time * 22 + event.id) * 2.2 * pushActive
        y += Math.cos(time * 19 + event.id) * 2.2 * pushActive
      }

      if (event.asset && event.openAt !== undefined && time >= event.openAt) {
        alpha *= 1 - smooth(clamp((time - event.openAt) / 0.18))
      }

      if (event.vanishAt !== undefined) {
        const disappear = smooth(clamp((time - event.vanishAt) / 0.34))
        alpha *= 1 - disappear
        y -= disappear * 42
        rotation += disappear * 0.45
        scale *= 1 - disappear * 0.18
      }

      if (inTransition) {
        const dx = event.x - WIDTH / 2
        const dy = event.y - HEIGHT / 2
        const length = Math.hypot(dx, dy) || 1
        const side = event.id % 2 === 0 ? 1 : -1
        x += ((dx / length) * 1.1 + side * 0.45) * transitionProgress * 1080
        y += ((dy / length) * 0.55 + 0.16) * transitionProgress * 760
        rotation += event.spin * transitionProgress * 4.5 + side * transitionProgress * 1.2
        scale *= 1 - transitionProgress * 0.18
        alpha *= 1 - smooth(clamp((transitionProgress - 0.5) / 0.5))
      }

      const image = event.asset === 'gift'
        ? this.sprites.props[9] ?? this.sprites.props[event.sprite - 1] ?? this.sprites.props[0]
        : event.asset === 'cup'
          ? this.sprites.props[10] ?? this.sprites.props[event.sprite - 1] ?? this.sprites.props[0]
          : this.sprites.propImages?.[propFile(event.sprite, event.variant)]
            ?? this.sprites.props[event.sprite - 1]
            ?? this.sprites.props[0]

      context.save()
      context.globalAlpha = alpha
      context.translate(x, y)
      context.rotate(rotation)
      context.scale(scale, scale)
      if (finalPhase || event.openAt !== undefined) {
        context.shadowColor = 'rgba(0, 0, 0, 0.32)'
        context.shadowBlur = 11
        context.shadowOffsetY = 7
      }
      drawContained(context, image, event.size)
      context.restore()
    })
  }

  private drawPuffs(time: number) {
    const context = this.context
    this.plan.elves.forEach((event: ElfActionEvent) => {
      event.puffs.forEach((puff) => {
        const age = time - (event.start + puff.at)
        if (age < 0 || age > 1.75) return
        drawSmokePuff(context, puff.x, puff.y, age, puff.size, 0.34)
      })
    })
  }

  private drawElf(event: ElfActionEvent, time: number) {
    const context = this.context
    const localTime = time - event.start
    if (localTime < 0 || localTime > event.length) return
    const progress = localTime / event.length
    if (event.action === 'appear') {
      const style = event.appearStyle ?? 'closeup'
      const alpha = Math.min(smooth(progress / 0.15), smooth((1 - progress) / 0.2))
      if (alpha <= 0.001) return

      if (style === 'closeup') {
        const enter = smooth(clamp(progress / 0.22))
        const size = event.size * (0.88 + smooth(progress) * 0.24)
        const cornerOffset = event.motion === 'corner'
          ? (event.mirror ? 1 : -1) * (1 - enter) * event.size * 0.18
          : 0
        const rise = event.motion === 'peek' || event.motion === 'corner'
          ? (1 - enter) * event.size * 0.46
          : 0
        const x = clamp(event.point.x + cornerOffset + Math.sin(localTime * 18) * event.sway, 140, WIDTH - 140)
        const restingCrop = event.phase === 'intro' ? 0.28 : 0.46
        const y = HEIGHT - size * restingCrop + rise + Math.sin(localTime * 16) * 3
        context.save()
        context.globalAlpha = alpha
        context.translate(x, y)
        context.rotate(event.rotation + Math.sin(progress * Math.PI * 4) * 0.025)
        if (event.mirror) context.scale(-1, 1)
        context.shadowColor = 'rgba(0, 0, 0, 0.5)'
        context.shadowBlur = 35
        drawContained(
          context,
          this.sprites.closeups[event.gender][CLOSEUP_LAUGH_INDEX] ?? this.sprites.closeups[event.gender][0],
          size,
        )
        context.restore()
        return
      }

      const enter = smooth(clamp(progress / 0.22))
      const settle = style === 'emerge'
        ? 0.22 + enter * 0.82 + Math.sin(enter * Math.PI) * 0.12
        : 0.55 + enter * 0.45
      const size = event.size * settle
      const restingMotion = style === 'emerge' ? 1 - enter : 1
      let x = event.point.x + Math.sin(localTime * 15) * event.sway * restingMotion
      let y = event.point.y
      if (style === 'peek') y += (1 - enter) * event.size * 0.48
      if (style === 'corner') {
        y += (1 - enter) * event.size * 0.28
        x += (event.mirror ? 1 : -1) * (1 - enter) * event.size * 0.18
      }
      if (style === 'emerge') {
        y += Math.sin(enter * Math.PI) * -12
      }
      x = clamp(x, 70, WIDTH - 70)

      context.save()
      context.globalAlpha = alpha
      context.translate(x, y)
      context.rotate(
        event.rotation +
        Math.sin(localTime * 12) * 0.04 * restingMotion +
        (style === 'emerge' ? Math.sin(enter * Math.PI) * 0.18 : 0),
      )
      if (event.mirror) context.scale(-1, 1)
      context.shadowColor = 'rgba(0, 0, 0, 0.42)'
      context.shadowBlur = 24
      context.shadowOffsetY = 12
      drawContained(
        context,
        this.sprites.elves[event.gender][event.pose] ?? this.sprites.elves[event.gender][0],
        size,
      )
      context.restore()
      return
    }

    const eased = event.action === 'cross' ? progress : smooth(progress)
    const point = elfPositionAt(event, eased)
    const size = event.size * (0.88 + Math.sin(progress * Math.PI) * 0.26)
    const alpha = Math.min(smooth(progress / 0.09), smooth((1 - progress) / 0.1))
    const rotation = event.rotation +
      Math.sin(progress * Math.PI * 2) * (event.action === 'cross' ? 0.16 : 0.24) +
      event.spin * progress

    if (event.rope || event.motion === 'hang') {
      context.save()
      context.globalAlpha = alpha * 0.85
      context.strokeStyle = '#d8c7a3'
      context.lineWidth = 4
      context.beginPath()
      context.moveTo(point.x + Math.sin(localTime * 7) * 4, -20)
      context.lineTo(point.x, point.y - size * 0.38)
      context.stroke()
      context.restore()
    }

    const draw = (x: number, y: number, ghostAlpha: number, ghostProgress: number) => {
      context.save()
      context.globalAlpha = ghostAlpha
      context.translate(x, y)
      context.rotate(event.rotation + Math.sin(ghostProgress * Math.PI * 2) * 0.2 + event.spin * ghostProgress)
      if (event.mirror) context.scale(-1, 1)
      if (ghostAlpha >= 0.5) {
        context.shadowColor = 'rgba(0, 0, 0, 0.36)'
        context.shadowBlur = 20
        context.shadowOffsetY = 12
      }
      drawContained(context, this.sprites.elves[event.gender][event.pose] ?? this.sprites.elves[event.gender][0], size)
      context.restore()
    }

    const ghosts = event.action === 'fly' ? 2 : 1
    for (let ghost = ghosts; ghost >= 1; ghost -= 1) {
      const ghostProgress = clamp(eased - ghost * 0.055)
      const ghostPoint = elfPositionAt(event, ghostProgress)
      draw(ghostPoint.x, ghostPoint.y, 0.12 * (ghosts + 1 - ghost), ghostProgress)
    }
    context.save()
    context.translate(point.x, point.y)
    context.rotate(rotation)
    if (event.mirror) context.scale(-1, 1)
    context.globalAlpha = alpha
    context.shadowColor = 'rgba(0, 0, 0, 0.36)'
    context.shadowBlur = 20
    context.shadowOffsetY = 12
    drawContained(context, this.sprites.elves[event.gender][event.pose] ?? this.sprites.elves[event.gender][0], size)
    context.restore()
  }

  private drawElves(time: number) {
    if (time >= this.plan.finalAt) return
    const transition = this.plan.transition
    const inTransition = time >= transition.start && time < transition.end
    const transitionProgress = inTransition
      ? smooth((time - transition.start) / (transition.end - transition.start))
      : 0

    this.plan.elves.forEach((event) => {
      this.context.save()
      if (inTransition && time >= event.start && time <= event.start + event.length) {
        const eventProgress = clamp((time - event.start) / event.length)
        const anchor = event.action === 'appear'
          ? event.point
          : elfPositionAt(event, event.action === 'cross' ? eventProgress : smooth(eventProgress))
        const side = event.id % 2 === 0 ? 1 : -1
        const dx = anchor.x - WIDTH / 2
        const dy = anchor.y - HEIGHT / 2
        const length = Math.hypot(dx, dy) || 1
        this.context.translate(
          ((dx / length) * 980 + side * 260) * transitionProgress,
          (dy / length) * 640 * transitionProgress,
        )
      }
      this.drawElf(event, time)
      this.context.restore()
    })
  }

  private drawTransition(time: number) {
    const transition = this.plan.transition
    if (time < transition.start || time > transition.end) return
    const progress = clamp((time - transition.start) / (transition.end - transition.start))
    const context = this.context

    const drawSprite = (
      image: HTMLImageElement,
      x: number,
      y: number,
      size: number,
      rotation: number,
      alpha: number,
    ) => {
      context.save()
      context.globalAlpha = alpha
      context.translate(x, y)
      context.rotate(rotation)
      context.shadowColor = 'rgba(0, 0, 0, 0.42)'
      context.shadowBlur = 28
      drawContained(context, image, size)
      context.restore()
    }

    const dustCount = transition.kind === 'powder' ? 34 : 14
    context.save()
    for (let index = 0; index < dustCount; index += 1) {
      const angle = (index / dustCount) * Math.PI * 2 + 0.5
      const distance = smooth(progress) * (170 + (index % 7) * 62)
      const radius = 18 + (index % 5) * 13 + Math.sin(progress * Math.PI) * 30
      context.globalAlpha = Math.sin(progress * Math.PI) * (transition.kind === 'powder' ? 0.5 : 0.24)
      context.fillStyle = index % 3 === 0 ? '#d3f48f' : '#e5eddb'
      context.beginPath()
      context.arc(
        WIDTH / 2 + Math.cos(angle) * distance * 1.65,
        HEIGHT / 2 + Math.sin(angle) * distance,
        radius,
        0,
        Math.PI * 2,
      )
      context.fill()
    }
    context.restore()

    const rolling = transition.kind === 'roll'
    const crossing = rolling || transition.kind === 'car'
    const gender: ElfGender = rolling ? 'boy' : transition.kind === 'car' ? 'girl' : transition.gender
    const image = crossing
      ? this.sprites.elves[gender][0]
      : this.sprites.closeups[gender][CLOSEUP_LAUGH_INDEX]
    const sourceWidth = image.naturalWidth || image.width
    const sourceHeight = image.naturalHeight || image.height
    const coverScale = Math.max(WIDTH / sourceWidth, HEIGHT / sourceHeight)
    const coverSize = Math.max(sourceWidth, sourceHeight) * coverScale * 1.16
    const baseSize = crossing ? 270 : 390

    const drawCoveringElf = (elfProgress: number, alpha: number) => {
      const enter = smooth(elfProgress)
      const size = baseSize + (coverSize - baseSize) * enter
      let x = WIDTH * 0.52 + (WIDTH * 0.5 - WIDTH * 0.52) * enter
      let y = HEIGHT + baseSize * 0.45 + (HEIGHT * 0.5 - HEIGHT - baseSize * 0.45) * enter
      let rotation = -0.04 * (1 - enter)

      if (crossing) {
        const startX = rolling ? -baseSize : WIDTH + baseSize
        x = startX + (WIDTH * 0.5 - startX) * enter
        y = HEIGHT * 0.58 + (HEIGHT * 0.5 - HEIGHT * 0.58) * enter
        rotation = rolling
          ? elfProgress * Math.PI * 4
          : Math.sin(elfProgress * Math.PI * 6) * 0.08
      } else if (transition.kind === 'powder') {
        const startX = gender === 'boy' ? WIDTH * 0.2 : WIDTH * 0.8
        x = startX + (WIDTH * 0.5 - startX) * enter
      }

      drawSprite(image, x, y, size, rotation, alpha)
    }

    if (crossing) {
      for (let ghost = 3; ghost >= 1; ghost -= 1) {
        const ghostProgress = clamp(progress - ghost * 0.03)
        drawCoveringElf(ghostProgress, 0.075 * (4 - ghost))
      }
    }
    drawCoveringElf(progress, smooth(progress / 0.12))
  }

  private renderScene(time: number) {
    const effect = this.effectContext
    effect.save()
    effect.clearRect(0, 0, WIDTH, HEIGHT)
    effect.filter = this.settings.monochrome ? 'grayscale(1)' : 'none'
    effect.imageSmoothingEnabled = !this.settings.pixelated
    if (this.settings.pixelated) {
      this.pixelContext.clearRect(0, 0, 320, 180)
      this.pixelContext.imageSmoothingEnabled = true
      this.pixelContext.drawImage(this.sceneCanvas, 0, 0, 320, 180)
      effect.drawImage(this.pixelCanvas, 0, 0, WIDTH, HEIGHT)
    } else {
      effect.drawImage(this.sceneCanvas, 0, 0)
    }
    effect.restore()

    const output = this.outputContext
    output.save()
    output.clearRect(0, 0, WIDTH, HEIGHT)
    output.drawImage(this.effectCanvas, 0, 0)
    const errorCycle = (time + 0.7) % 4.2
    const nearCut = Math.abs(time - this.plan.transition.end) < 0.28 ||
      Math.abs(time - this.plan.transition.start) < 0.28
    if (this.settings.cameraErrors && time < this.duration - 1.6 && (errorCycle < 0.3 || nearCut)) {
      for (let index = 0; index < 5; index += 1) {
        const y = (index * 137 + Math.floor(time * 610)) % (HEIGHT - 40)
        const height = 5 + (index % 3) * 6
        const offset = Math.sin(time * 47 + index * 1.7) * 22
        output.drawImage(this.effectCanvas, 0, y, WIDTH, height, offset, y, WIDTH, height)
      }
      output.fillStyle = 'rgba(187, 255, 209, 0.12)'
      output.fillRect(0, (time * 97) % HEIGHT, WIDTH, 3)
    }
    output.restore()
  }

  private drawSecurityOverlay(context: CanvasRenderingContext2D, time: number) {
    const language = this.settings.language ?? 'es'
    const copy = getCopy(language)
    const errorCycle = (time + 0.7) % 4.2
    const nearCut = Math.abs(time - this.plan.transition.end) < 0.28 ||
      Math.abs(time - this.plan.transition.start) < 0.28
    const lowSignal = this.settings.cameraErrors &&
      time < this.duration - 1.6 &&
      (errorCycle < 0.3 || nearCut)

    context.save()
    context.save()
    context.globalAlpha = 0.075
    context.drawImage(this.noise, 0, 0, WIDTH, HEIGHT)
    context.restore()

    context.fillStyle = 'rgba(4, 19, 14, 0.12)'
    for (let y = 0; y < HEIGHT; y += 5) context.fillRect(0, y, WIDTH, 1)

    const vignette = context.createRadialGradient(
      WIDTH / 2,
      HEIGHT / 2,
      HEIGHT * 0.2,
      WIDTH / 2,
      HEIGHT / 2,
      WIDTH * 0.65,
    )
    vignette.addColorStop(0, 'rgba(2, 15, 10, 0)')
    vignette.addColorStop(1, 'rgba(2, 15, 10, 0.62)')
    context.fillStyle = vignette
    context.fillRect(0, 0, WIDTH, HEIGHT)

    context.fillStyle = time % 1 < 0.55 ? '#ff6b56' : '#a13c34'
    context.beginPath()
    context.arc(44, 46, 8, 0, Math.PI * 2)
    context.fill()
    context.fillStyle = '#f4f6df'
    context.font = '800 22px ui-monospace, SFMono-Regular, monospace'
    context.textAlign = 'left'
    context.fillText('REC', 64, 54)

    const batteryWidth = 46
    const batteryHeight = 22
    const batteryX = WIDTH - 86
    const batteryY = 34
    const batteryLevel = clamp(1 - (time / this.duration) * 0.18, 0.55, 1)
    context.strokeStyle = '#f4f6df'
    context.lineWidth = 2
    context.strokeRect(batteryX, batteryY, batteryWidth, batteryHeight)
    context.fillStyle = '#f4f6df'
    context.fillRect(batteryX + batteryWidth + 2, batteryY + 6, 5, batteryHeight - 12)
    const fillWidth = Math.max(4, (batteryWidth - 8) * batteryLevel)
    context.fillStyle = batteryLevel < 0.25 ? '#ff6b56' : '#d9f28a'
    context.fillRect(batteryX + 4, batteryY + 4, fillWidth, batteryHeight - 8)

    const roomName = this.settings.roomName.trim().toLocaleUpperCase(language === 'en' ? 'en-US' : 'es-ES') ||
      copy.engineRoomFallback
    let labelSize = 20
    context.font = `700 ${labelSize}px ui-monospace, SFMono-Regular, monospace`
    while (context.measureText(roomName).width > 540 && labelSize > 12) {
      labelSize -= 1
      context.font = `700 ${labelSize}px ui-monospace, SFMono-Regular, monospace`
    }
    const labelWidth = context.measureText(roomName).width + 34
    context.fillStyle = 'rgba(4, 22, 16, 0.7)'
    context.fillRect(WIDTH / 2 - labelWidth / 2, 24, labelWidth, 42)
    context.fillStyle = '#f4f6df'
    context.textAlign = 'center'
    context.fillText(roomName, WIDTH / 2, 53)

    if (lowSignal) {
      context.fillStyle = 'rgba(4, 22, 16, 0.72)'
      context.font = '700 17px ui-monospace, SFMono-Regular, monospace'
      const signalWidth = context.measureText(copy.hudNoSignal).width + 26
      context.fillRect(WIDTH / 2 - signalWidth / 2, 76, signalWidth, 30)
      context.fillStyle = '#ff8c78'
      context.fillText(copy.hudNoSignal, WIDTH / 2, 97)
      context.font = '700 20px ui-monospace, SFMono-Regular, monospace'
    }

    context.fillStyle = '#f4f6df'
    context.font = '800 21px ui-monospace, SFMono-Regular, monospace'
    context.textAlign = 'left'
    context.fillText('#ElfoCam', 38, HEIGHT - 34)

    context.font = '600 19px ui-monospace, SFMono-Regular, monospace'
    const timestamp = formatRecordingTimestamp(
      this.settings.recordingDate,
      this.settings.recordingTime,
      time,
      language,
    )
    const timestampWidth = context.measureText(timestamp).width + 32
    context.fillStyle = 'rgba(4, 22, 16, 0.7)'
    context.fillRect(WIDTH / 2 - timestampWidth / 2, HEIGHT - 62, timestampWidth, 38)
    context.fillStyle = '#f4f6df'
    context.textAlign = 'center'
    context.fillText(timestamp, WIDTH / 2, HEIGHT - 36)

    const indicatorY = HEIGHT - 54
    const badgeWidth = 54
    const badgeHeight = 28
    const drawBadge = (x: number, labelText: string, active: boolean, filled: boolean) => {
      context.save()
      context.textAlign = 'center'
      context.font = '800 15px ui-monospace, SFMono-Regular, monospace'
      if (filled) {
        context.fillStyle = active ? '#d9f28a' : 'rgba(4, 22, 16, 0.55)'
        context.fillRect(x, indicatorY, badgeWidth, badgeHeight)
      }
      if (!filled || !active) {
        context.strokeStyle = active ? '#d9f28a' : 'rgba(244, 246, 223, 0.45)'
        context.lineWidth = 2
        context.strokeRect(x + 1, indicatorY + 1, badgeWidth - 2, badgeHeight - 2)
      }
      context.fillStyle = active ? (filled ? '#10261d' : '#d9f28a') : 'rgba(244, 246, 223, 0.5)'
      context.fillText(labelText, x + badgeWidth / 2, indicatorY + 19)
      context.restore()
    }

    const indicatorRight = WIDTH - 34
    const signalWidth = 38
    const signalX = indicatorRight - signalWidth
    const resolutionX = signalX - badgeWidth - 8
    const bwX = resolutionX - badgeWidth - 8
    drawBadge(bwX, 'B/W', this.settings.monochrome, this.settings.monochrome)
    drawBadge(resolutionX, this.settings.pixelated ? 'SD' : 'HD', !this.settings.pixelated, !this.settings.pixelated)

    const bars = 4
    const barWidth = 7
    const barGap = 3
    const activeBars = lowSignal ? 1 : bars
    for (let index = 0; index < bars; index += 1) {
      const height = 7 + index * 5
      const x = signalX + index * (barWidth + barGap)
      context.fillStyle = index < activeBars ? '#d9f28a' : 'rgba(244, 246, 223, 0.35)'
      context.fillRect(x, indicatorY + badgeHeight - height, barWidth, height)
    }

    context.strokeStyle = 'rgba(232, 247, 218, 0.78)'
    context.lineWidth = 4.5
    const horizontalCorner = 270
    const verticalCorner = 162
    const margin = 20
    context.beginPath()
    context.moveTo(margin, margin + verticalCorner)
    context.lineTo(margin, margin)
    context.lineTo(margin + horizontalCorner, margin)
    context.moveTo(WIDTH - margin - horizontalCorner, margin)
    context.lineTo(WIDTH - margin, margin)
    context.lineTo(WIDTH - margin, margin + verticalCorner)
    context.moveTo(margin, HEIGHT - margin - verticalCorner)
    context.lineTo(margin, HEIGHT - margin)
    context.lineTo(margin + horizontalCorner, HEIGHT - margin)
    context.moveTo(WIDTH - margin - horizontalCorner, HEIGHT - margin)
    context.lineTo(WIDTH - margin, HEIGHT - margin)
    context.lineTo(WIDTH - margin, HEIGHT - margin - verticalCorner)
    context.stroke()
    context.restore()
  }

  private drawEndCard(context: CanvasRenderingContext2D, time: number) {
    const start = this.duration - 1
    if (time < start) return
    const copy = getCopy(this.settings.language ?? 'es')
    const progress = smooth((time - start) / 0.18)
    context.save()
    context.globalAlpha = progress
    context.textAlign = 'center'
    context.shadowColor = 'rgba(0, 0, 0, 0.9)'
    context.shadowBlur = 14
    context.shadowOffsetY = 3
    context.fillStyle = '#fff5df'
    context.font = '900 58px Trebuchet MS, sans-serif'
    context.fillText('#ElfoCam', WIDTH / 2, HEIGHT - 132)
    context.fillStyle = '#f4f6df'
    context.font = '700 25px Trebuchet MS, sans-serif'
    context.fillText(`${copy.engineEndCardCta} ${PUBLIC_URL_LABEL}`, WIDTH / 2, HEIGHT - 90)
    context.restore()
  }

  draw(time: number) {
    this.context.clearRect(0, 0, WIDTH, HEIGHT)
    this.drawRoom(time)
    if (time < this.plan.finalAt) {
      this.drawProps(time)
      this.drawPuffs(time)
      this.drawElves(time)
    }
    if (time <= this.plan.finalAt) this.drawTransition(time)
    this.renderScene(time)
    this.drawSecurityOverlay(this.outputContext, time)
    this.drawEndCard(this.outputContext, time)
  }
}
