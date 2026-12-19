import type { Language, PhotoAsset, PhotoCollection } from '../types'
import { getCopy } from '../i18n'
import { assetUrl } from './assets'

const MAX_FILE_SIZE = 15 * 1024 * 1024
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp']

function loadImage(url: string, language: Language): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(getCopy(language).photoReadError))
    image.src = url
  })
}

export async function createPhotoAsset(
  file: Blob,
  name: string,
  validate = true,
  language: Language = 'es',
): Promise<PhotoAsset> {
  const copy = getCopy(language)
  if (validate && !ACCEPTED_TYPES.includes(file.type)) {
    throw new Error(copy.photoTypeError)
  }
  if (file.size > MAX_FILE_SIZE) {
    throw new Error(copy.photoSizeError)
  }

  const url = URL.createObjectURL(file)
  try {
    const image = await loadImage(url, language)
    return { url, name, width: image.naturalWidth, height: image.naturalHeight }
  } catch (error) {
    URL.revokeObjectURL(url)
    throw error
  }
}

const SAMPLE_FILES = {
  before: 'samples/salon-papel-ordenado.jpeg',
  after: 'samples/salon-papel-trastada.jpeg',
  cushionsBefore: 'samples/salon-cojines-ordenado.jpeg',
  cushionsAfter: 'samples/salon-cojines-trastada.jpeg',
  ribbonsBefore: 'samples/entrada-cintas-ordenado.jpeg',
  ribbonsAfter: 'samples/entrada-cintas-trastada.jpeg',
} as const

const SAMPLE_NAMES = {
  before: 'salon-papel-ordenado.jpeg',
  after: 'salon-papel-trastada.jpeg',
  cushionsBefore: 'salon-cojines-ordenado.jpeg',
  cushionsAfter: 'salon-cojines-trastada.jpeg',
  ribbonsBefore: 'entrada-cintas-ordenado.jpeg',
  ribbonsAfter: 'entrada-cintas-trastada.jpeg',
} as const

type SampleKey = keyof typeof SAMPLE_FILES

async function loadSampleByKey(key: SampleKey, language: Language): Promise<PhotoAsset> {
  const response = await fetch(assetUrl(SAMPLE_FILES[key]))
  if (!response.ok) throw new Error(getCopy(language).sampleLoadError)
  const blob = await response.blob()
  return createPhotoAsset(blob, SAMPLE_NAMES[key], false, language)
}

export async function loadSamplePhoto(
  variant: 'before' | 'after',
  language: Language = 'es',
): Promise<PhotoAsset> {
  return loadSampleByKey(variant, language)
}

export async function loadRandomSamplePhoto(
  language: Language = 'es',
  excludeName?: string,
): Promise<PhotoAsset> {
  const keys: SampleKey[] = [
    'before',
    'after',
    'cushionsBefore',
    'cushionsAfter',
    'ribbonsBefore',
    'ribbonsAfter',
  ]
  const candidates = keys
    .filter((key) => SAMPLE_NAMES[key] !== excludeName)
    .sort(() => Math.random() - 0.5)
  for (const key of candidates) {
    try {
      return await loadSampleByKey(key, language)
    } catch {
      // Try another local sample before surfacing the error.
    }
  }
  throw new Error(getCopy(language).sampleLoadError)
}

const SAMPLE_SCENES: Array<{ before: SampleKey; after: SampleKey }> = [
  { before: 'before', after: 'after' },
  { before: 'cushionsBefore', after: 'cushionsAfter' },
  { before: 'ribbonsBefore', after: 'ribbonsAfter' },
]

export async function loadSamplePhotos(language: Language = 'es'): Promise<PhotoCollection> {
  const [before, after] = await Promise.all([
    loadSamplePhoto('before', language),
    loadSamplePhoto('after', language),
  ])
  return { before, after }
}

export async function loadRandomSamplePhotos(language: Language = 'es'): Promise<PhotoCollection> {
  const scene = SAMPLE_SCENES[Math.floor(Math.random() * SAMPLE_SCENES.length)] ?? SAMPLE_SCENES[0]
  const [before, after] = await Promise.all([
    loadSampleByKey(scene.before, language),
    loadSampleByKey(scene.after, language),
  ])
  return { before, after }
}

export function releasePhotos(photos: PhotoCollection) {
  Object.values(photos).forEach((photo) => {
    if (photo) URL.revokeObjectURL(photo.url)
  })
}
