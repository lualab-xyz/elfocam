import type { ElfGender, Language } from '../types'
import { getCopy } from '../i18n'
import { assetUrl } from './assets'
import { PROP_LOAD_FILES } from './props'
import { SCENE_HEIGHT, SCENE_WIDTH } from './choreography'

export { SCENE_WIDTH, SCENE_HEIGHT }

export const ELF_POSE_COUNT = 9
export const CLOSEUP_LAUGH_INDEX = 1

export interface SceneSprites {
  elves: Record<ElfGender, HTMLImageElement[]>
  closeups: Record<ElfGender, HTMLImageElement[]>
  props: HTMLImageElement[]
  propImages: Record<string, HTMLImageElement>
}

export function loadImage(url: string, language: Language = 'es'): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(getCopy(language).engineImageLoadError(url)))
    image.src = url
  })
}

export async function loadSceneSprites(language: Language = 'es'): Promise<SceneSprites> {
  const [boyElves, girlElves, boyCloseups, girlCloseups, propImages] = await Promise.all([
    Promise.all(Array.from({ length: ELF_POSE_COUNT }, (_, index) =>
      loadImage(assetUrl(`sprites/elves/boy-${String(index + 1).padStart(2, '0')}.png`), language),
    )),
    Promise.all(Array.from({ length: ELF_POSE_COUNT }, (_, index) =>
      loadImage(assetUrl(`sprites/elves/girl-${String(index + 1).padStart(2, '0')}.png`), language),
    )),
    Promise.all(Array.from({ length: 2 }, (_, index) =>
      loadImage(assetUrl(`sprites/closeups/boy-${String(index + 1).padStart(2, '0')}.png`), language),
    )),
    Promise.all(Array.from({ length: 2 }, (_, index) =>
      loadImage(assetUrl(`sprites/closeups/girl-${String(index + 1).padStart(2, '0')}.png`), language),
    )),
    Promise.all(PROP_LOAD_FILES.map(async (file) => {
      const image = await loadImage(assetUrl(`sprites/props/${file}`), language)
      return [file, image] as const
    })).then((entries) => Object.fromEntries(entries)),
  ])
  const elves = { boy: boyElves, girl: girlElves } as Record<ElfGender, HTMLImageElement[]>
  const closeups = { boy: boyCloseups, girl: girlCloseups } as Record<ElfGender, HTMLImageElement[]>
  const props = Array.from({ length: 11 }, (_, index) =>
    propImages[`prop-${String(index + 1).padStart(2, '0')}.png`],
  )
  return { elves, closeups, props, propImages }
}

function sourceDimensions(image: CanvasImageSource) {
  const source = image as unknown as {
    naturalWidth?: number
    naturalHeight?: number
    videoWidth?: number
    videoHeight?: number
    width?: number
    height?: number
  }
  return {
    width: Number(source.videoWidth || source.naturalWidth || source.width || 0),
    height: Number(source.videoHeight || source.naturalHeight || source.height || 0),
  }
}

export function drawContained(
  context: CanvasRenderingContext2D,
  image: CanvasImageSource,
  size: number,
) {
  const { width: sourceWidth, height: sourceHeight } = sourceDimensions(image)
  if (!sourceWidth || !sourceHeight) return
  const ratio = sourceWidth / sourceHeight
  const width = ratio >= 1 ? size : size * ratio
  const height = ratio >= 1 ? size / ratio : size
  context.drawImage(image, -width / 2, -height / 2, width, height)
}

export function drawCoverImage(
  context: CanvasRenderingContext2D,
  image: CanvasImageSource,
  width: number,
  height: number,
  options: { zoom?: number; offsetX?: number; offsetY?: number; mirror?: boolean } = {},
) {
  const { width: sourceWidth, height: sourceHeight } = sourceDimensions(image)
  if (!sourceWidth || !sourceHeight) return
  const scale = Math.max(width / sourceWidth, height / sourceHeight) * (options.zoom ?? 1)
  const drawWidth = sourceWidth * scale
  const drawHeight = sourceHeight * scale
  const x = (width - drawWidth) / 2 + (options.offsetX ?? 0)
  const y = (height - drawHeight) / 2 + (options.offsetY ?? 0)
  if (options.mirror) {
    context.save()
    context.translate(width, 0)
    context.scale(-1, 1)
    context.drawImage(image, x, y, drawWidth, drawHeight)
    context.restore()
    return
  }
  context.drawImage(image, x, y, drawWidth, drawHeight)
}

export function drawSmokePuff(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  age: number,
  size: number,
  strength = 0.36,
) {
  const life = 1.75
  if (age < 0 || age > life) return
  const alpha = (1 - age / life) * strength
  const radius = size + age * 33
  const driftX = x + age * 14
  const driftY = y - age * 10
  const gradient = context.createRadialGradient(driftX, driftY, 0, driftX, driftY, radius)
  gradient.addColorStop(0, `rgba(226, 241, 216, ${alpha})`)
  gradient.addColorStop(0.45, `rgba(180, 208, 178, ${alpha * 0.65})`)
  gradient.addColorStop(1, 'rgba(150, 185, 160, 0)')
  context.fillStyle = gradient
  context.beginPath()
  context.arc(driftX, driftY, radius, 0, Math.PI * 2)
  context.fill()
}
