import type { Language, MusicSelection } from '../types'
import { getCopy } from '../i18n'
import type { VideoPlan } from './choreography'
import { EFFECT_FILES, EFFECT_PATHS, effectUrl, findMusicTrack, musicUrl } from './audioAssets'

export interface AudioRigOptions {
  sound: boolean
  musicTrack: MusicSelection
  signal?: AbortSignal
  language?: Language
}

export interface AudioRig {
  context: AudioContext
  stream: MediaStream
  start: (plan: VideoPlan) => Promise<void>
  close: () => Promise<void>
}

function bell(context: AudioContext, output: GainNode, at: number, frequency: number) {
  const oscillator = context.createOscillator()
  const gain = context.createGain()
  oscillator.type = 'sine'
  oscillator.frequency.setValueAtTime(frequency, at)
  oscillator.frequency.exponentialRampToValueAtTime(frequency * 1.5, at + 0.08)
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(0.2, at + 0.015)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.5)
  oscillator.connect(gain).connect(output)
  oscillator.start(at)
  oscillator.stop(at + 0.55)
}

function whoosh(context: AudioContext, output: GainNode, at: number, intensity = 1) {
  const length = Math.floor(context.sampleRate * 0.55)
  const buffer = context.createBuffer(1, length, context.sampleRate)
  const data = buffer.getChannelData(0)
  for (let index = 0; index < length; index += 1) {
    data[index] = (Math.random() * 2 - 1) * (1 - index / length)
  }

  const source = context.createBufferSource()
  const filter = context.createBiquadFilter()
  const gain = context.createGain()
  source.buffer = buffer
  filter.type = 'bandpass'
  filter.frequency.setValueAtTime(450, at)
  filter.frequency.exponentialRampToValueAtTime(2300, at + 0.35)
  filter.Q.value = 0.8
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(0.17 * intensity, at + 0.1)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.52)
  source.connect(filter).connect(gain).connect(output)
  source.start(at)
}

export function createAudioRig(options: AudioRigOptions): AudioRig | null {
  const copy = getCopy(options.language ?? 'es')
  const selectedTrack = findMusicTrack(options.musicTrack)
  if (!options.sound && !selectedTrack) return null
  if (typeof AudioContext === 'undefined') {
    throw new Error(copy.audioUnsupported)
  }

  const context = new AudioContext()
  const destination = context.createMediaStreamDestination()
  const output = context.createGain()
  const buffers = new Map<string, AudioBuffer>()
  const activeSources = new Set<AudioScheduledSourceNode>()
  let hasStarted = false
  let closed = false
  output.gain.value = 0.75
  output.connect(context.destination)
  output.connect(destination)

  const checkCancelled = () => {
    if (options.signal?.aborted) throw new DOMException('Preparación cancelada', 'AbortError')
  }

  const loadBuffer = async (url: string) => {
    const response = await fetch(url, { signal: options.signal })
    if (!response.ok) throw new Error(copy.audioResourceError(url))
    const data = await response.arrayBuffer()
    checkCancelled()
    const buffer = await context.decodeAudioData(data)
    buffers.set(url, buffer)
  }

  const playBuffer = (url: string, at: number, volume: number, rate = 1, end?: number) => {
    const buffer = buffers.get(url)
    if (!buffer || (end !== undefined && at >= end)) return
    const source = context.createBufferSource()
    const gain = context.createGain()
    source.buffer = buffer
    source.playbackRate.value = rate
    gain.gain.value = volume
    source.connect(gain).connect(output)
    activeSources.add(source)
    source.onended = () => activeSources.delete(source)
    source.start(at)
    const stopAt = at + buffer.duration / rate
    source.stop(end === undefined ? stopAt : Math.min(stopAt, end))
  }

  return {
    context,
    get stream() {
      return destination.stream
    },
    start: async (plan) => {
      if (hasStarted) return
      hasStarted = true
      const paths = [
        ...(options.sound ? EFFECT_PATHS.map(effectUrl) : []),
        ...(selectedTrack ? [musicUrl(selectedTrack)] : []),
      ]
      try {
        await Promise.all(paths.map(loadBuffer))
      } catch (reason) {
        if (reason instanceof DOMException && reason.name === 'AbortError') throw reason
        throw new Error(copy.audioPrepareError, { cause: reason })
      }
      checkCancelled()
      await context.resume()
      checkCancelled()
      const now = context.currentTime + 0.08
      const end = now + plan.duration

      if (selectedTrack) {
        const source = context.createBufferSource()
        const gain = context.createGain()
        source.buffer = buffers.get(musicUrl(selectedTrack))!
        source.loop = true
        const enterAt = now + plan.music.enterAt
        const fastAt = now + plan.music.fastAt
        const turboAt = plan.music.turboAt !== undefined ? now + plan.music.turboAt : undefined
        source.playbackRate.setValueAtTime(1, enterAt)
        source.playbackRate.setValueAtTime(1, fastAt)
        source.playbackRate.linearRampToValueAtTime(1.5, fastAt + 2)
        if (turboAt !== undefined) {
          source.playbackRate.setValueAtTime(1.5, turboAt)
          source.playbackRate.linearRampToValueAtTime(2, turboAt + 2)
        }
        gain.gain.setValueAtTime(0, now)
        gain.gain.setValueAtTime(0, enterAt)
        gain.gain.linearRampToValueAtTime(0.28, enterAt + 0.12)
        gain.gain.setValueAtTime(0.28, end - 0.45)
        gain.gain.linearRampToValueAtTime(0, end)
        source.connect(gain).connect(output)
        activeSources.add(source)
        source.onended = () => activeSources.delete(source)
        source.start(enterAt, 0)
        source.stop(end + 0.03)
        if (options.sound) bell(context, output, enterAt, 523.25)
      }

      if (options.sound) {
        plan.actions.forEach((action, index) => {
          const at = now + Math.max(0, action.start)
          if (action.type === 'prop') {
            const movement = EFFECT_FILES.movement[(action.sprite + index) % EFFECT_FILES.movement.length]
            playBuffer(effectUrl(movement), at, 0.3, 1 + ((index % 3) - 1) * 0.05, end)
            if (action.entrance === 'fall' || action.entrance === 'pop') {
              playBuffer(effectUrl(EFFECT_FILES.pop), at + 0.04, 0.34, 1, end)
            }
            if (action.entrance === 'spin') {
              playBuffer(effectUrl(EFFECT_FILES.glass), at + 0.08, 0.12, 1, end)
            }
            return
          }
          whoosh(context, output, at, 0.5 + (index % 5) * 0.05)
          const movement = EFFECT_FILES.movement[(index + action.pose) % EFFECT_FILES.movement.length]
          playBuffer(effectUrl(movement), at + 0.025, 0.3, 1 + ((index % 3) - 1) * 0.06, end)
          if (action.action === 'appear') {
            playBuffer(effectUrl(EFFECT_FILES.giggles[index % 2]), at + 0.06, 0.38, 1, end)
            playBuffer(effectUrl(EFFECT_FILES.giggles[3]), at + 0.28, 0.28, 1, end)
          } else if (index % 2 === 0) {
            const laugh = EFFECT_FILES.giggles[index % EFFECT_FILES.giggles.length]
            playBuffer(effectUrl(laugh), at + 0.18, 0.3, 1, end)
          }
        })
        const transition = plan.transition
        const at = now + Math.min(transition.at, plan.duration - 0.2)
        whoosh(context, output, Math.max(now, at - 0.32), 0.85)
        playBuffer(effectUrl(EFFECT_FILES.pop), at, 0.48, 1, end)
        playBuffer(effectUrl(EFFECT_FILES.glass), at + 0.06, transition.kind === 'powder' ? 0.24 : 0.12, 1, end)
        if (transition.kind === 'closeup') {
          playBuffer(effectUrl(EFFECT_FILES.giggles[1]), at + 0.05, 0.34, 1, end)
        } else {
          bell(context, output, at + 0.12, 659.25)
        }
        bell(context, output, now + Math.max(0, plan.duration - 1.35), 880)
        bell(context, output, now + Math.max(0, plan.duration - 1.15), 1174)
      }
    },
    close: async () => {
      if (closed) return
      closed = true
      activeSources.forEach((source) => {
        try { source.stop() } catch { /* The context may already have ended the node. */ }
      })
      activeSources.clear()
      buffers.clear()
      if (context.state !== 'closed') await context.close()
    },
  }
}
