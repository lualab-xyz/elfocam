import type { Language, RecordedVideo } from '../types'
import { getCopy } from '../i18n'
import type { ElfoEngine } from './elfoEngine'
import { fixWebmDuration } from './webmDuration'

const MIME_CANDIDATES = [
  // Prefer WebM: Chrome Android writes MP4 files whose duration metadata is unreliable.
  'video/webm;codecs="vp9,opus"',
  'video/webm;codecs="vp8,opus"',
  'video/webm',
  'video/mp4;codecs="avc1.42E01E,mp4a.40.2"',
]

interface RecordOptions {
  canvas: HTMLCanvasElement
  engine: ElfoEngine
  audioStream: MediaStream | null
  signal: AbortSignal
  onProgress: (progress: number) => void
  language?: Language
}

export function canRecordVideo() {
  return (
    typeof MediaRecorder !== 'undefined' &&
    typeof HTMLCanvasElement.prototype.captureStream === 'function'
  )
}

export class RecordingStalledError extends Error {
  constructor() {
    super('The media recorder did not start in time')
    this.name = 'RecordingStalledError'
  }
}

const RECORDER_START_TIMEOUT_MS = 25_000

export async function recordCanvas({
  canvas,
  engine,
  audioStream,
  signal,
  onProgress,
  language = 'es',
}: RecordOptions): Promise<RecordedVideo> {
  const copy = getCopy(language)
  if (!canRecordVideo()) {
    throw new Error(copy.recordUnsupported)
  }

  const mimeType = MIME_CANDIDATES.find((candidate) => MediaRecorder.isTypeSupported(candidate))
  if (!mimeType) throw new Error(copy.recordFormat)

  let stream = canvas.captureStream(0)
  const canvasTrack = stream.getVideoTracks()[0] as (CanvasCaptureMediaStreamTrack | undefined)
  const usesExplicitFrames = typeof canvasTrack?.requestFrame === 'function'
  if (!usesExplicitFrames) {
    stream.getTracks().forEach((track) => track.stop())
    stream = canvas.captureStream(30)
  }
  audioStream?.getAudioTracks().forEach((track) => stream.addTrack(track))

  return new Promise((resolve, reject) => {
    const chunks: Blob[] = []
    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 5_000_000,
      audioBitsPerSecond: 128_000,
    })
    let animationFrame = 0
    let cancelled = false
    let settled = false
    let startedAt = 0
    let lastFrameAt = -1
    let stallTimer = 0
    const captureFrame = () => {
      if (usesExplicitFrames) canvasTrack?.requestFrame()
    }

    const stopTracks = () => stream.getTracks().forEach((track) => track.stop())
    const clearTimers = () => {
      cancelAnimationFrame(animationFrame)
      window.clearTimeout(stallTimer)
      signal.removeEventListener('abort', abort)
    }
    const fail = (error: Error) => {
      if (settled) return
      settled = true
      clearTimers()
      stopTracks()
      if (recorder.state !== 'inactive') {
        try { recorder.stop() } catch { /* The recorder may already be stopping. */ }
      }
      reject(error)
    }
    const abort = () => {
      cancelled = true
      if (recorder.state !== 'inactive') {
        cancelAnimationFrame(animationFrame)
        window.clearTimeout(stallTimer)
        recorder.stop()
      } else {
        fail(new DOMException('Grabación cancelada', 'AbortError'))
      }
    }

    recorder.onstart = () => {
      if (settled || cancelled) return
      startedAt = performance.now()
      lastFrameAt = -1
      engine.draw(0)
      captureFrame()
    }

    recorder.ondataavailable = (event) => {
      if (event.data.size <= 0) return
      window.clearTimeout(stallTimer)
      chunks.push(event.data)
    }
    recorder.onerror = () => {
      fail(new Error(copy.recordInterrupted))
    }
    recorder.onstop = async () => {
      if (settled) return
      settled = true
      clearTimers()
      stopTracks()
      if (cancelled) {
        reject(new DOMException('Grabación cancelada', 'AbortError'))
        return
      }
      if (chunks.length === 0) {
        reject(new RecordingStalledError())
        return
      }
      try {
        const recordedBlob = new Blob(chunks, { type: mimeType })
        const blob = mimeType.includes('webm')
          ? await fixWebmDuration(recordedBlob, engine.duration * 1000)
          : recordedBlob
        resolve({
          blob,
          url: URL.createObjectURL(blob),
          extension: mimeType.includes('mp4') ? 'mp4' : 'webm',
          mimeType,
        })
      } catch (error) {
        reject(new Error(copy.recordMetadata, { cause: error }))
      }
    }

    signal.addEventListener('abort', abort, { once: true })

    const drawFrame = (now: number) => {
      const elapsed = Math.min(Math.max((now - startedAt) / 1000, 0), engine.duration)
      if (lastFrameAt < 0 || elapsed - lastFrameAt >= 1 / 30 - 0.001 || elapsed >= engine.duration) {
        engine.draw(elapsed)
        captureFrame()
        onProgress(elapsed / engine.duration)
        lastFrameAt = elapsed
      }
      if (elapsed >= engine.duration) {
        recorder.stop()
        return
      }
      animationFrame = requestAnimationFrame(drawFrame)
    }

    engine.draw(0)
    captureFrame()
    startedAt = performance.now()
    recorder.start(200)
    animationFrame = requestAnimationFrame(drawFrame)
    stallTimer = window.setTimeout(() => {
      if (!cancelled && chunks.length === 0) {
        fail(new RecordingStalledError())
      }
    }, RECORDER_START_TIMEOUT_MS)
  })
}
