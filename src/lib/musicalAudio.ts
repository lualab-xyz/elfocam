import { midiToFrequency } from './musicalData'

export interface MusicalAudioEngine {
  resume: () => void
  note: (midi: number, duration?: number) => void
  error: () => void
  success: () => void
  dispose: () => void
}

type AudioContextConstructor = typeof AudioContext

function getAudioContextConstructor(): AudioContextConstructor | null {
  if (typeof window === 'undefined') return null
  const candidate = window.AudioContext
    ?? (window as Window & typeof globalThis & { webkitAudioContext?: AudioContextConstructor }).webkitAudioContext
  return candidate ?? null
}

export function createMusicalAudioEngine(): MusicalAudioEngine {
  let context: AudioContext | null = null
  let master: GainNode | null = null
  let disposed = false

  const getContext = () => {
    if (disposed) return null
    if (!context) {
      const Constructor = getAudioContextConstructor()
      if (!Constructor) return null
      try {
        context = new Constructor()
        master = context.createGain()
        master.gain.value = 0.7
        master.connect(context.destination)
      } catch {
        context = null
        master = null
        return null
      }
    }
    return context
  }

  const resume = () => {
    const audio = getContext()
    if (!audio || !master) return
    if (audio.state === 'suspended') void audio.resume().catch(() => undefined)
  }

  const withContext = (action: (audio: AudioContext, output: GainNode) => void) => {
    const audio = getContext()
    if (!audio || !master) return
    const output = master
    if (audio.state === 'suspended') void audio.resume().catch(() => undefined)
    action(audio, output)
  }

  const scheduleTone = (
    audio: AudioContext,
    output: GainNode,
    midi: number,
    start: number,
    duration: number,
    peak = 0.2,
    type: OscillatorType = 'triangle',
  ) => {
    const frequency = midiToFrequency(midi)
    const noteGain = audio.createGain()
    noteGain.gain.setValueAtTime(0.0001, start)
    noteGain.gain.exponentialRampToValueAtTime(peak, start + 0.012)
    noteGain.gain.exponentialRampToValueAtTime(Math.max(0.03, peak * 0.6), start + Math.min(0.12, duration * 0.45))
    noteGain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
    noteGain.connect(output)

    const oscillator = audio.createOscillator()
    oscillator.type = type
    oscillator.frequency.setValueAtTime(frequency, start)
    oscillator.connect(noteGain)
    oscillator.start(start)
    oscillator.stop(start + duration + 0.04)

    const overtone = audio.createOscillator()
    overtone.type = 'sine'
    overtone.frequency.setValueAtTime(frequency * 2, start)
    const overtoneGain = audio.createGain()
    overtoneGain.gain.setValueAtTime(peak * 0.32, start)
    overtoneGain.gain.exponentialRampToValueAtTime(0.0001, start + duration * 0.8)
    overtone.connect(overtoneGain)
    overtoneGain.connect(output)
    overtone.start(start)
    overtone.stop(start + duration + 0.04)

    oscillator.onended = () => {
      oscillator.disconnect()
      overtone.disconnect()
      noteGain.disconnect()
      overtoneGain.disconnect()
    }
  }

  const note = (midi: number, duration = 0.32) => {
    withContext((audio, output) => {
      const safeDuration = Math.max(0.16, Math.min(duration, 2))
      scheduleTone(audio, output, midi, audio.currentTime, safeDuration, 0.2, 'triangle')
    })
  }

  const error = () => {
    withContext((audio, output) => {
      const now = audio.currentTime
      const gain = audio.createGain()
      gain.gain.setValueAtTime(0.0001, now)
      gain.gain.exponentialRampToValueAtTime(0.18, now + 0.008)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.19)
      gain.connect(output)

      const oscillator = audio.createOscillator()
      oscillator.type = 'square'
      oscillator.frequency.setValueAtTime(132, now)
      oscillator.frequency.exponentialRampToValueAtTime(82, now + 0.16)
      oscillator.connect(gain)
      oscillator.start(now)
      oscillator.stop(now + 0.2)

      const low = audio.createOscillator()
      low.type = 'sawtooth'
      low.frequency.setValueAtTime(66, now)
      const lowGain = audio.createGain()
      lowGain.gain.setValueAtTime(0.06, now)
      lowGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16)
      low.connect(lowGain)
      lowGain.connect(output)
      low.start(now)
      low.stop(now + 0.18)

      oscillator.onended = () => {
        oscillator.disconnect()
        low.disconnect()
        gain.disconnect()
        lowGain.disconnect()
      }
    })
  }

  const success = () => {
    withContext((audio, output) => {
      const now = audio.currentTime
      ;[84, 88, 91, 96].forEach((midi, index) => {
        scheduleTone(audio, output, midi, now + index * 0.075, 0.38, 0.12, 'sine')
      })
    })
  }

  const dispose = () => {
    disposed = true
    const audio = context
    context = null
    master = null
    if (audio) void audio.close().catch(() => undefined)
  }

  return { resume, note, error, success, dispose }
}
