interface EffectRoute {
  source: MediaElementAudioSourceNode
  gain: GainNode
}

let audioContext: AudioContext | null = null
let masterGain: GainNode | null = null
let captureDestination: MediaStreamAudioDestinationNode | null = null
let captureMicrophoneSource: MediaStreamAudioSourceNode | null = null
let musicElement: HTMLAudioElement | null = null
let musicSource: MediaElementAudioSourceNode | null = null
let musicGain: GainNode | null = null
let captureActive = false
const effectRoutes = new Map<HTMLAudioElement, EffectRoute>()

function getAudioContextConstructor() {
  const scope = globalThis as unknown as {
    AudioContext?: typeof AudioContext
    webkitAudioContext?: typeof AudioContext
  }
  return scope.AudioContext ?? scope.webkitAudioContext ?? null
}

function ensureAudioContext() {
  if (audioContext && masterGain) return audioContext
  const AudioContextConstructor = getAudioContextConstructor()
  if (!AudioContextConstructor) return null
  try {
    audioContext = new AudioContextConstructor()
    masterGain = audioContext.createGain()
    masterGain.gain.value = 1
    masterGain.connect(audioContext.destination)
    return audioContext
  } catch {
    audioContext = null
    masterGain = null
    return null
  }
}

function routeMusic(audio: HTMLAudioElement, context: AudioContext, master: GainNode) {
  if (musicElement === audio && musicSource && musicGain) return true
  try {
    musicSource?.disconnect()
    musicGain?.disconnect()
    const source = context.createMediaElementSource(audio)
    const gain = context.createGain()
    gain.gain.value = 1
    source.connect(gain)
    gain.connect(master)
    musicElement = audio
    musicSource = source
    musicGain = gain
    return true
  } catch {
    return false
  }
}

export function routeEffectAudio(audio: HTMLAudioElement, volume: number) {
  if (!captureActive || !audioContext || !masterGain) return false
  if (typeof HTMLMediaElement === 'undefined' || !(audio instanceof HTMLMediaElement)) return false
  if (effectRoutes.has(audio)) return true
  try {
    const source = audioContext.createMediaElementSource(audio)
    const gain = audioContext.createGain()
    gain.gain.value = volume
    source.connect(gain)
    gain.connect(masterGain)
    effectRoutes.set(audio, { source, gain })
    audio.volume = 1
    return true
  } catch {
    return false
  }
}

export function releaseEffectAudio(audio: HTMLAudioElement) {
  const route = effectRoutes.get(audio)
  if (!route) return
  effectRoutes.delete(audio)
  try {
    route.source.disconnect()
  } catch {
    // The node may already be disconnected.
  }
  try {
    route.gain.disconnect()
  } catch {
    // The node may already be disconnected.
  }
}

function disconnectMicrophoneSource() {
  if (!captureMicrophoneSource) return
  try {
    captureMicrophoneSource.disconnect()
  } catch {
    // The node may already be disconnected.
  }
  captureMicrophoneSource = null
}

export async function startSandboxAudioCapture(
  musicAudio: HTMLAudioElement | null,
  activeEffects: Iterable<HTMLAudioElement> = [],
  microphoneStream: MediaStream | null = null,
): Promise<MediaStream | null> {
  const context = ensureAudioContext()
  if (!context || !masterGain) return microphoneStream
  if (context.state === 'suspended') {
    try {
      await context.resume()
    } catch {
      // Recording can still continue without live audio.
    }
  }
  if (musicAudio && typeof HTMLMediaElement !== 'undefined' && musicAudio instanceof HTMLMediaElement) {
    routeMusic(musicAudio, context, masterGain)
  }
  try {
    if (captureDestination) {
      try {
        masterGain.disconnect(captureDestination)
      } catch {
        // The destination may already be disconnected.
      }
      captureDestination.stream.getTracks().forEach((track) => track.stop())
      captureDestination = null
    }
    disconnectMicrophoneSource()
    const destination = context.createMediaStreamDestination()
    masterGain.connect(destination)
    if (microphoneStream && microphoneStream.getAudioTracks().length > 0) {
      try {
        const source = context.createMediaStreamSource(microphoneStream)
        source.connect(destination)
        captureMicrophoneSource = source
      } catch {
        // Keep recording without the microphone if it cannot be routed.
      }
    }
    captureDestination = destination
    captureActive = true
    for (const audio of activeEffects) {
      if (typeof HTMLMediaElement === 'undefined' || !(audio instanceof HTMLMediaElement)) continue
      if (effectRoutes.has(audio)) continue
      routeEffectAudio(audio, typeof audio.volume === 'number' ? audio.volume : 0.3)
    }
    return destination.stream
  } catch {
    captureActive = false
    return null
  }
}

export function stopSandboxAudioCapture() {
  captureActive = false
  disconnectMicrophoneSource()
  if (!captureDestination) return
  const destination = captureDestination
  captureDestination = null
  try {
    masterGain?.disconnect(destination)
  } catch {
    // The destination may already be disconnected.
  }
  destination.stream.getTracks().forEach((track) => track.stop())
}
