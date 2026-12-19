import type { MusicSelection, MusicTrackId } from '../types'
import { assetUrl } from './assets'

export const MUSIC_TRACKS = [
  { id: 'deck-the-halls-b', title: 'Deck the Halls', file: 'deck-the-halls-b.mp3' },
  { id: 'jingle-bells-3', title: 'Jingle Bells', file: 'jingle-bells-3.mp3' },
  { id: 'up-on-a-housetop', title: 'Up on a Housetop', file: 'up-on-a-housetop.mp3' },
] as const satisfies ReadonlyArray<{ id: MusicTrackId, title: string, file: string }>

export const EFFECT_FILES = {
  giggles: ['giggle-1.wav', 'giggle-2.mp3', 'giggle-cute.wav', 'giggle-long.wav'],
  pop: 'pop-explosion.mp3',
  glass: 'glass-break.ogg',
  movement: [
    'cartoon-pop.wav',
    'cartoon-jump.wav',
    'cartoon-boing.wav',
    'cartoon-zip.wav',
    'slide-down.wav',
    'cartoon-spin.wav',
  ],
} as const

export const EFFECT_PATHS = [
  ...EFFECT_FILES.giggles,
  EFFECT_FILES.pop,
  EFFECT_FILES.glass,
  ...EFFECT_FILES.movement,
]

export function findMusicTrack(selection: MusicSelection) {
  return MUSIC_TRACKS.find((track) => track.id === selection)
}

export function randomMusicTrack(random = Math.random) {
  return MUSIC_TRACKS[Math.floor(random() * MUSIC_TRACKS.length)]
}

export function musicUrl(track: (typeof MUSIC_TRACKS)[number]) {
  return assetUrl(`audio/music/${track.file}`)
}

export function effectUrl(file: string) {
  return assetUrl(`audio/effects/${file}`)
}
