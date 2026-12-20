export type PhotoKey = 'before' | 'after'

export interface PhotoAsset {
  url: string
  name: string
  width: number
  height: number
}

export type PhotoCollection = Record<PhotoKey, PhotoAsset | null>

export type AppMode = 'create' | 'play'
export type CreationMode = 'standard' | 'total'
export type ElfGender = 'boy' | 'girl'
export type ElfActionKind = 'fly' | 'cross' | 'appear'
export type ElfPose = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10
export type Language = 'es' | 'en'

export interface ActionPoint {
  x: number
  y: number
}

export type ActionTool =
  | { kind: 'prop'; sprite: number }
  | { kind: 'elf'; gender: ElfGender; action: ElfActionKind; pose?: ElfPose }
  | { kind: 'dice' }

export type SandboxTool = ActionTool | { kind: 'eraser' } | { kind: 'text' } | { kind: 'select' }
export type SandboxOrientation = 'horizontal' | 'vertical'
export type SandboxTextFont = 0 | 1 | 2 | 3

export interface SandboxTextStyle {
  font: SandboxTextFont
  color: string
  background: string | null
}

export type SandboxFilterMode = 'normal' | 'color'

export interface SandboxFilter {
  mode: SandboxFilterMode
  saturation: number
  hue: number
}

export type ActionRequest =
  | { kind: 'prop'; sprite: number; point?: ActionPoint; gapMs: number }
  | { kind: 'elf'; gender: ElfGender; action: ElfActionKind; pose?: ElfPose; point?: ActionPoint; gapMs: number }

export type MusicTrackId = 'deck-the-halls-b' | 'jingle-bells-3' | 'up-on-a-housetop'
export type MusicSelection = MusicTrackId | 'none'
export type MusicRate = 1 | 1.5 | 2

export interface VideoSettings {
  roomName: string
  recordingDate: string
  recordingTime: string
  monochrome: boolean
  pixelated: boolean
  cameraErrors: boolean
  language?: Language
}

export interface RecordedVideo {
  blob: Blob
  url: string
  extension: 'mp4' | 'webm'
  mimeType: string
}

export const ELF_GENDERS: readonly ElfGender[] = ['boy', 'girl']
export const ELF_ACTIONS: readonly ElfActionKind[] = ['fly', 'cross', 'appear']
export const ELF_POSES: readonly ElfPose[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]

export const EMPTY_PHOTOS: PhotoCollection = {
  before: null,
  after: null,
}

export const APP_URL = import.meta.env?.VITE_APP_URL || 'https://elfocam.lualab.xyz'
export const APP_HANDLE = import.meta.env?.VITE_SOCIAL_HANDLE || '@elfocam.ig'
export const INSTAGRAM_URL =
  import.meta.env?.VITE_INSTAGRAM_URL || 'https://www.instagram.com/elfocam.ig/'
export const REPOSITORY_URL = 'https://github.com/lualab-xyz/elfocam'
