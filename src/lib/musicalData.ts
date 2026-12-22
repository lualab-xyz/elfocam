import type { Language } from '../types'

export type MusicalMode = 'practice' | 'challenge' | 'free'
export type MusicalSongId =
  | 'jingle-bells'
  | 'deck-the-halls'
  | 'noche-de-paz'
  | 'campana-sobre-campana'
  | 'los-peces-en-el-rio'

export interface MusicalNote {
  midi: number
  duration: number
}

export interface MusicalSong {
  id: MusicalSongId
  title: Record<Language, string>
  notes: MusicalNote[]
  chunkLengths: readonly number[]
}

export interface MusicalKey {
  midi: number
  color: 'white' | 'black'
  whiteIndex: number
  boundary: number
}

export const MUSICAL_MIN_MIDI = 60
export const MUSICAL_MAX_MIDI = 100
export const MUSICAL_WHITE_KEY_COUNT = 24
export const MUSICAL_BLACK_KEY_COUNT = 17

const PITCH_CLASSES: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
}

const WHITE_PITCH_CLASSES = new Set([0, 2, 4, 5, 7, 9, 11])

function noteToMidi(name: string): number {
  const match = /^([A-G])([#b]?)(-?\d+)$/.exec(name.trim())
  if (!match) throw new Error(`Nota no válida: ${name}`)
  const [, letter, accidental, octaveText] = match
  const accidentalOffset = accidental === '#' ? 1 : accidental === 'b' ? -1 : 0
  return (Number(octaveText) + 1) * 12 + PITCH_CLASSES[letter] + accidentalOffset
}

function melody(spec: string, defaultDuration = 0.32): MusicalNote[] {
  return spec
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((token) => {
      const [name, durationText] = token.split(':')
      const midi = noteToMidi(name)
      if (midi < MUSICAL_MIN_MIDI || midi > MUSICAL_MAX_MIDI) {
        throw new Error(`Nota fuera de rango en Elfo Musical: ${name}`)
      }
      const duration = durationText ? Number(durationText) : defaultDuration
      if (!Number.isFinite(duration) || duration <= 0) {
        throw new Error(`Duración no válida para ${name}: ${durationText}`)
      }
      return { midi, duration }
    })
}

function buildKeyboard(): MusicalKey[] {
  const keys: MusicalKey[] = []
  let whiteCount = 0
  for (let midi = MUSICAL_MIN_MIDI; midi <= MUSICAL_MAX_MIDI; midi += 1) {
    const isWhite = WHITE_PITCH_CLASSES.has(midi % 12)
    if (isWhite) {
      keys.push({ midi, color: 'white', whiteIndex: whiteCount, boundary: whiteCount })
      whiteCount += 1
    } else {
      keys.push({ midi, color: 'black', whiteIndex: -1, boundary: whiteCount })
    }
  }
  return keys
}

export const MUSICAL_KEYS = buildKeyboard()
export const MUSICAL_WHITE_KEYS = MUSICAL_KEYS.filter((key) => key.color === 'white')
export const MUSICAL_BLACK_KEYS = MUSICAL_KEYS.filter((key) => key.color === 'black')

export const MUSICAL_SONGS: readonly MusicalSong[] = [
  {
    id: 'jingle-bells',
    title: { es: 'Cascabeles', en: 'Jingle Bells' },
    notes: melody(
      'E5 E5 E5:0.48 E5 E5 E5:0.48 E5 G5 C5 D5 E5:0.52 F5 F5 F5:0.48 F5 F5 E5 E5:0.48 E5 D5 D5 E5:0.55 D5 G5:0.65',
    ),
    chunkLengths: [6, 5, 7, 6],
  },
  {
    id: 'deck-the-halls',
    title: { es: 'Decoremos el salón', en: 'Deck the Halls' },
    notes: melody(
      'C5 C5 C5 C5:0.45 C5 D5 C5 B4:0.45 A4 A4 A4 A4:0.45 A4 B4 A4 G4:0.45 F4 G4 A4 B4:0.45 C5 D5 E5 F5:0.6',
    ),
    chunkLengths: [4, 4, 4, 4, 4, 4],
  },
  {
    id: 'noche-de-paz',
    title: { es: 'Noche de Paz', en: 'Silent Night' },
    notes: melody(
      'G4:0.4 A4 G4 E4:0.6 G4:0.4 A4 G4 E4:0.6 D5:0.45 D5 B4:0.55 C5:0.45 C5 G4:0.55 A4 A4 C5 B4:0.55 A4 G4 A4 G4 E4:0.65',
    ),
    chunkLengths: [4, 4, 6, 4, 5],
  },
  {
    id: 'campana-sobre-campana',
    title: { es: 'Campana sobre campana', en: 'Bell Upon Bell' },
    notes: melody(
      'G4 G4 G4 A4 G4 F4 E4:0.55 G4 G4 G4 A4 G4 F4 E4:0.55 C5 B4 A4 G4 A4 G4 F4 E4:0.55 D4 E4 F4 G4:0.65',
    ),
    chunkLengths: [7, 7, 4, 4, 4],
  },
  {
    id: 'los-peces-en-el-rio',
    title: { es: 'Los peces en el río', en: 'The Fish in the River' },
    notes: melody(
      'E5 E5 D5 C5:0.45 D5 E5 E5 D5:0.45 C5 D5 E5 D5:0.45 C5 B4 C5 D5:0.45 C5 B4 A4 G4:0.45 A4 B4 C5 D5:0.5 E5 D5 C5:0.6',
    ),
    chunkLengths: [4, 4, 4, 4, 4, 4, 3],
  },
]

const NOTE_NAMES: Record<Language, readonly string[]> = {
  es: ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'],
  en: ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'],
}

const NOTE_NAMES_SHARP: Record<Language, readonly string[]> = {
  es: ['Do', 'Do sostenido', 'Re', 'Re sostenido', 'Mi', 'Fa', 'Fa sostenido', 'Sol', 'Sol sostenido', 'La', 'La sostenido', 'Si'],
  en: ['C', 'C sharp', 'D', 'D sharp', 'E', 'F', 'F sharp', 'G', 'G sharp', 'A', 'A sharp', 'B'],
}

export function findMusicalSong(id: MusicalSongId): MusicalSong {
  return MUSICAL_SONGS.find((song) => song.id === id) ?? MUSICAL_SONGS[0]
}

export function splitIntoChunks(notes: readonly MusicalNote[], chunkLengths: readonly number[]): MusicalNote[][] {
  const chunks: MusicalNote[][] = []
  let offset = 0
  chunkLengths.forEach((length) => {
    if (length <= 0) return
    chunks.push(notes.slice(offset, offset + length))
    offset += length
  })
  if (offset < notes.length) chunks.push(notes.slice(offset))
  return chunks
}

export function midiToFrequency(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12)
}

export function noteName(midi: number, language: Language): string {
  const pitchClass = ((midi % 12) + 12) % 12
  const octave = Math.floor(midi / 12) - 1
  return `${NOTE_NAMES[language][pitchClass]}${octave}`
}

export function noteAccessibleName(midi: number, language: Language): string {
  const pitchClass = ((midi % 12) + 12) % 12
  const octave = Math.floor(midi / 12) - 1
  return `${NOTE_NAMES_SHARP[language][pitchClass]} ${octave}`
}
