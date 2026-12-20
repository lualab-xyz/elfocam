import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import {
  Camera,
  CircleHelp,
  Dices,
  DoorOpen,
  Eraser,
  ImagePlus,
  LoaderCircle,
  Maximize2,
  MousePointer2,
  Music2,
  PaintBucket,
  Pause,
  Play,
  RectangleHorizontal,
  RectangleVertical,
  RefreshCw,
  RotateCcw,
  Type,
  Video,
  Webcam,
  X,
} from 'lucide-react'
import { getCopy } from '../i18n'
import { assetUrl } from '../lib/assets'
import { MUSIC_TRACKS } from '../lib/audioAssets'
import { createPhotoAsset, loadRandomSamplePhoto } from '../lib/photos'
import { propAssetPath } from '../lib/props'
import { CLOSEUP_LAUGH_INDEX, loadImage } from '../lib/sceneAssets'
import { SandboxEngine, getActiveEffectAudios } from '../lib/sandboxEngine'
import type { SandboxActorHit } from '../lib/sandboxEngine'
import { startSandboxAudioCapture, stopSandboxAudioCapture } from '../lib/sandboxAudio'
import { isFrontFacingCameraTrack } from '../lib/webcamOrientation'
import { resolveTool, sameTool } from '../lib/actions'
import type {
  ActionPoint,
  ActionTool,
  ElfActionKind,
  ElfGender,
  Language,
  MusicRate,
  MusicSelection,
  PhotoAsset,
  SandboxFilter,
  SandboxOrientation,
  SandboxTextFont,
  SandboxTool,
} from '../types'
import { ActionPalette } from './ActionPalette'
import type { MusicPlayerHandle } from './MusicPlayer'

interface SandboxStudioProps {
  language: Language
  musicTrack: MusicSelection
  onMusicTrackChange: (track: MusicSelection) => void
  musicRate: MusicRate
  onMusicRateChange: (rate: MusicRate) => void
  musicPlaying?: boolean
  onMusicPlayingChange?: (playing: boolean) => void
  musicPlayerRef?: { current: MusicPlayerHandle | null }
}

interface TextDraft {
  id: number | null
  point: ActionPoint
  text: string
  font: SandboxTextFont
  size: number
  rotation: number
  color: string
  background: string | null
}

const ELF_PREVIEW_POSE: Record<ElfGender, Record<ElfActionKind, string>> = {
  boy: { fly: '01', cross: '04', appear: '08' },
  girl: { fly: '02', cross: '05', appear: '08' },
}

const TEXT_COLORS = ['#fff8e8', '#122620', '#eb6b56', '#f2c94c', '#7ed0a7', '#f7a8c4']
const BACKGROUND_COLORS = ['#122620', '#eb6b56', '#f7f0df', '#3b1f2b']

const TEXT_FONT_OPTIONS: Array<{ value: SandboxTextFont; labelKey: 'sandboxFontClassic' | 'sandboxFontSerif' | 'sandboxFontSoft' | 'sandboxFontImpact'; css: string }> = [
  { value: 0, labelKey: 'sandboxFontClassic', css: 'system-ui, sans-serif' },
  { value: 1, labelKey: 'sandboxFontSerif', css: 'Georgia, serif' },
  { value: 2, labelKey: 'sandboxFontSoft', css: "'Trebuchet MS', Verdana, sans-serif" },
  { value: 3, labelKey: 'sandboxFontImpact', css: "Impact, 'Arial Black', sans-serif" },
]

function toolSprite(tool: SandboxTool | null) {
  if (!tool) return null
  if (tool.kind === 'prop') return assetUrl(propAssetPath(tool.sprite))
  if (tool.kind === 'elf') {
    if (tool.pose === 10) {
      return assetUrl(`sprites/closeups/${tool.gender}-${String(CLOSEUP_LAUGH_INDEX + 1).padStart(2, '0')}.png`)
    }
    if (tool.pose) {
      return assetUrl(`sprites/elves/${tool.gender}-${String(tool.pose).padStart(2, '0')}.png`)
    }
    if (tool.action === 'appear') {
      return assetUrl(`sprites/closeups/${tool.gender}-${String(CLOSEUP_LAUGH_INDEX + 1).padStart(2, '0')}.png`)
    }
    return assetUrl(`sprites/elves/${tool.gender}-${ELF_PREVIEW_POSE[tool.gender][tool.action]}.png`)
  }
  return null
}

export function SandboxStudio({
  language,
  musicTrack,
  onMusicTrackChange,
  musicRate,
  onMusicRateChange,
  musicPlaying = false,
  onMusicPlayingChange,
  musicPlayerRef,
}: SandboxStudioProps) {
  const copy = getCopy(language)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const studioRef = useRef<HTMLDivElement>(null)
  const engineRef = useRef<SandboxEngine | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const draggingRef = useRef<SandboxActorHit | null>(null)
  const dragOriginRef = useRef<{ x: number; y: number } | null>(null)
  const dragMovedRef = useRef(false)
  const textTapRef = useRef<ActionPoint | null>(null)
  const repeatTimeoutRef = useRef<number | null>(null)
  const repeatIntervalRef = useRef<number | null>(null)
  const pressRef = useRef<{ pointerId: number; point: ActionPoint; repeated: boolean } | null>(null)
  const backgroundRef = useRef<PhotoAsset | null>(null)
  const backgroundImageRef = useRef<HTMLImageElement | null>(null)
  const backgroundNameRef = useRef<string | undefined>(undefined)
  const customBackgroundRef = useRef(false)
  const webcamVideoRef = useRef<HTMLVideoElement>(null)
  const webcamStreamRef = useRef<MediaStream | null>(null)
  const webcamActiveRef = useRef(false)
  const webcamStartingRef = useRef(false)
  const webcamAttemptRef = useRef(0)
  const webcamDevicesRef = useRef<MediaDeviceInfo[]>([])
  const webcamIndexRef = useRef(-1)
  const webcamCountRef = useRef(0)
  const microphoneStreamRef = useRef<MediaStream | null>(null)
  const languageRef = useRef(language)
  const videoRecorderRef = useRef<MediaRecorder | null>(null)
  const videoStreamRef = useRef<MediaStream | null>(null)
  const videoChunksRef = useRef<Blob[]>([])
  const videoTimerRef = useRef<number | null>(null)
  const videoCountdownRef = useRef<number | null>(null)
  const videoStartingRef = useRef(false)
  const videoCancelledRef = useRef(false)
  const [ready, setReady] = useState(false)
  const [tool, setTool] = useState<SandboxTool | null>({ kind: 'dice' })
  const [diceTool, setDiceTool] = useState(() => resolveTool({ kind: 'dice' }))
  const toolRef = useRef<SandboxTool | null>(tool)
  const diceRef = useRef(diceTool)
  const [capturing, setCapturing] = useState(false)
  const capturingRef = useRef(capturing)
  const [actorCount, setActorCount] = useState(0)
  const [orientation, setOrientation] = useState<SandboxOrientation>(() =>
    window.matchMedia('(max-width: 680px)').matches ? 'vertical' : 'horizontal',
  )
  const orientationRef = useRef(orientation)
  const [cursor, setCursor] = useState({ x: 0, y: 0, visible: false })
  const [nativeFullscreen, setNativeFullscreen] = useState(false)
  const [fallbackFullscreen, setFallbackFullscreen] = useState(false)
  const [error, setError] = useState('')
  const [loadingBackground, setLoadingBackground] = useState(false)
  const [backgroundLabel, setBackgroundLabel] = useState('')
  const [helpOpen, setHelpOpen] = useState(false)
  const [resetPromptOpen, setResetPromptOpen] = useState(false)
  const [textEditor, setTextEditor] = useState<TextDraft | null>(null)
  const [frameEnabled, setFrameEnabled] = useState(true)
  const [gravityEnabled, setGravityEnabled] = useState(false)
  const [filterOpen, setFilterOpen] = useState(false)
  const [musicOpen, setMusicOpen] = useState(false)
  const [filter, setFilter] = useState<SandboxFilter>({ mode: 'normal', saturation: 1.4, hue: 0 })
  const [webcamActive, setWebcamActive] = useState(false)
  const [webcamStarting, setWebcamStarting] = useState(false)
  const [webcamIndex, setWebcamIndex] = useState(-1)
  const [webcamCount, setWebcamCount] = useState(0)
  const [webcamError, setWebcamError] = useState('')
  const [videoOpen, setVideoOpen] = useState(false)
  const [videoRemaining, setVideoRemaining] = useState(0)
  const [videoRecording, setVideoRecording] = useState(false)
  const [videoError, setVideoError] = useState('')
  const [captureMic, setCaptureMic] = useState(false)
  const [videoMicWarning, setVideoMicWarning] = useState('')

  useEffect(() => {
    toolRef.current = tool
  }, [tool])

  useEffect(() => {
    diceRef.current = diceTool
  }, [diceTool])

  useEffect(() => {
    capturingRef.current = capturing
  }, [capturing])

  useEffect(() => {
    languageRef.current = language
    engineRef.current?.setLanguage(language)
  }, [language])

  useEffect(() => {
    orientationRef.current = orientation
    engineRef.current?.setOrientation(orientation)
  }, [orientation])

  useEffect(() => {
    if (!ready) return
    engineRef.current?.setFilter(filter)
  }, [ready, filter])

  useEffect(() => {
    const onFullscreenChange = () => setNativeFullscreen(document.fullscreenElement === studioRef.current)
    document.addEventListener('fullscreenchange', onFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange)
  }, [])

  const isFullscreen = nativeFullscreen || fallbackFullscreen
  useEffect(() => {
    if (!isFullscreen) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [isFullscreen])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (event.code === 'Escape' && (musicOpen || filterOpen)) {
        setMusicOpen(false)
        setFilterOpen(false)
        return
      }
      if (target?.matches('input, textarea, select, [contenteditable="true"]')) return
      if (event.code === 'Space' && toolRef.current?.kind === 'dice') {
        event.preventDefault()
        if (!event.repeat) rerollDice()
      }
      if (event.code === 'Escape' && fallbackFullscreen) setFallbackFullscreen(false)
      if (event.code === 'Escape') {
        setHelpOpen(false)
        setResetPromptOpen(false)
        setTextEditor(null)
        setFilterOpen(false)
        setMusicOpen(false)
        if (!videoRecording) {
          setVideoOpen(false)
          setVideoError('')
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [fallbackFullscreen, videoRecording, musicOpen, filterOpen])

  useEffect(() => () => {
    clearRepeat()
    videoStartingRef.current = false
    videoCancelledRef.current = true
    if (videoTimerRef.current !== null) window.clearTimeout(videoTimerRef.current)
    if (videoCountdownRef.current !== null) window.clearInterval(videoCountdownRef.current)
    const recorder = videoRecorderRef.current
    if (recorder && recorder.state !== 'inactive') {
      try { recorder.stop() } catch { /* The recorder may already be stopping. */ }
    }
    videoStreamRef.current?.getTracks().forEach((track) => track.stop())
    microphoneStreamRef.current?.getTracks().forEach((track) => track.stop())
    microphoneStreamRef.current = null
    webcamAttemptRef.current += 1
    webcamCountRef.current = 0
    webcamStreamRef.current?.getTracks().forEach((track) => track.stop())
    webcamStreamRef.current = null
    const video = webcamVideoRef.current
    if (video) {
      video.pause()
      video.srcObject = null
    }
    stopSandboxAudioCapture()
  }, [])

  function rerollDice() {
    const next = resolveTool({ kind: 'dice' })
    diceRef.current = next
    setDiceTool(next)
  }

  function clearRepeat() {
    if (repeatTimeoutRef.current !== null) window.clearTimeout(repeatTimeoutRef.current)
    if (repeatIntervalRef.current !== null) window.clearInterval(repeatIntervalRef.current)
    repeatTimeoutRef.current = null
    repeatIntervalRef.current = null
  }

  const applyBackground = async (photo: PhotoAsset, custom = false) => {
    const isNew = backgroundRef.current?.url !== photo.url
    let image: HTMLImageElement
    try {
      image = await loadImage(photo.url, language)
    } catch (reason) {
      if (isNew) URL.revokeObjectURL(photo.url)
      throw reason
    }
    const engine = engineRef.current
    if (!engine) {
      if (isNew) URL.revokeObjectURL(photo.url)
      return
    }
    engine.setBackground(image)
    backgroundImageRef.current = image
    if (isNew && backgroundRef.current) URL.revokeObjectURL(backgroundRef.current.url)
    backgroundRef.current = photo
    backgroundNameRef.current = photo.name
    customBackgroundRef.current = custom
    setBackgroundLabel(photo.name)
  }

  const enumerateCameras = async () => {
    try {
      if (!navigator.mediaDevices?.enumerateDevices) return []
      const devices = await navigator.mediaDevices.enumerateDevices()
      return devices.filter((device) => device.kind === 'videoinput')
    } catch {
      return []
    }
  }

  const waitForVideoReady = (video: HTMLVideoElement) => new Promise<void>((resolve, reject) => {
    let settled = false
    const clean = () => {
      window.clearTimeout(timeout)
      video.removeEventListener('loadeddata', onReady)
      video.removeEventListener('playing', onReady)
      video.removeEventListener('loadedmetadata', onReady)
      video.removeEventListener('resize', onReady)
    }
    const finish = (ok: boolean) => {
      if (settled) return
      settled = true
      clean()
      if (ok) resolve()
      else reject(new Error('Video stream not ready'))
    }
    const onReady = () => {
      if (video.videoWidth > 0 && video.videoHeight > 0) finish(true)
    }
    const timeout = window.setTimeout(() => finish(false), 5000)
    video.addEventListener('loadeddata', onReady)
    video.addEventListener('playing', onReady)
    video.addEventListener('loadedmetadata', onReady)
    video.addEventListener('resize', onReady)
    onReady()
  })

  const restorePhotoBackground = () => {
    const image = backgroundImageRef.current
    if (image && engineRef.current) engineRef.current.setBackground(image)
    setBackgroundLabel(backgroundNameRef.current ?? '')
  }

  const stopWebcam = (restore = true) => {
    webcamAttemptRef.current += 1
    webcamStartingRef.current = false
    webcamActiveRef.current = false
    webcamIndexRef.current = -1
    webcamCountRef.current = 0
    webcamStreamRef.current?.getTracks().forEach((track) => track.stop())
    webcamStreamRef.current = null
    const video = webcamVideoRef.current
    if (video) {
      video.pause()
      video.srcObject = null
    }
    setWebcamStarting(false)
    setWebcamActive(false)
    setWebcamIndex(-1)
    if (restore) restorePhotoBackground()
  }

  const startWebcam = async (targetIndex?: number) => {
    if (webcamStartingRef.current) return
    const mediaDevices = navigator.mediaDevices
    if (!mediaDevices?.getUserMedia) {
      webcamAttemptRef.current += 1
      webcamActiveRef.current = false
      webcamStartingRef.current = false
      setWebcamStarting(false)
      setWebcamActive(false)
      setWebcamError(copy.sandboxWebcamError)
      return
    }
    const attempt = webcamAttemptRef.current + 1
    webcamAttemptRef.current = attempt
    webcamStartingRef.current = true
    setWebcamStarting(true)
    setWebcamError('')
    let target = targetIndex
    if (target === undefined) {
      const devices = await enumerateCameras()
      if (attempt !== webcamAttemptRef.current) return
      if (devices.some((device) => device.deviceId)) {
        webcamDevicesRef.current = devices
        target = 0
      }
    }
    const chosen = target !== undefined ? webcamDevicesRef.current[target] : undefined
    let stream: MediaStream
    try {
      stream = await mediaDevices.getUserMedia({
        video: chosen?.deviceId ? { deviceId: { exact: chosen.deviceId } } : true,
        audio: false,
      })
    } catch {
      if (attempt !== webcamAttemptRef.current) return
      webcamStreamRef.current?.getTracks().forEach((track) => track.stop())
      webcamStreamRef.current = null
      webcamActiveRef.current = false
      webcamStartingRef.current = false
      webcamIndexRef.current = -1
      webcamCountRef.current = 0
      const video = webcamVideoRef.current
      if (video) {
        video.pause()
        video.srcObject = null
      }
      setWebcamActive(false)
      setWebcamStarting(false)
      setWebcamIndex(-1)
      restorePhotoBackground()
      setWebcamError(copy.sandboxWebcamError)
      return
    }
    if (attempt !== webcamAttemptRef.current) {
      stream.getTracks().forEach((track) => track.stop())
      return
    }
    let devices = await enumerateCameras()
    if (attempt !== webcamAttemptRef.current) {
      stream.getTracks().forEach((track) => track.stop())
      return
    }
    if (target === undefined) {
      const activeId = stream.getVideoTracks()[0]?.getSettings?.().deviceId
      const first = devices.find((device) => device.deviceId)
      if (devices.length > 1 && first && activeId && first.deviceId !== activeId) {
        try {
          const firstStream = await mediaDevices.getUserMedia({ video: { deviceId: { exact: first.deviceId } }, audio: false })
          if (attempt !== webcamAttemptRef.current) {
            firstStream.getTracks().forEach((track) => track.stop())
            stream.getTracks().forEach((track) => track.stop())
            return
          }
          stream.getTracks().forEach((track) => track.stop())
          stream = firstStream
        } catch {
          // Keep the camera granted by the initial request.
        }
      }
    }
    if (!devices.length) devices = webcamDevicesRef.current
    if (devices.length) webcamDevicesRef.current = devices
    const usableCount = devices.filter((device) => device.deviceId).length || devices.length || 1
    const activeId = stream.getVideoTracks()[0]?.getSettings?.().deviceId
    const foundIndex = devices.findIndex((device) => device.deviceId && device.deviceId === activeId)
    const resolvedIndex = target !== undefined ? target : foundIndex >= 0 ? foundIndex : 0
    const total = Math.max(usableCount, 1)
    const video = webcamVideoRef.current
    if (!video) {
      stream.getTracks().forEach((track) => track.stop())
      webcamStartingRef.current = false
      setWebcamStarting(false)
      setWebcamError(copy.sandboxWebcamError)
      return
    }
    const previousStream = webcamStreamRef.current
    video.muted = true
    video.playsInline = true
    video.srcObject = stream
    try {
      await video.play().catch(() => undefined)
      await waitForVideoReady(video)
    } catch {
      if (attempt !== webcamAttemptRef.current) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      stream.getTracks().forEach((track) => track.stop())
      previousStream?.getTracks().forEach((track) => track.stop())
      webcamStreamRef.current = null
      webcamActiveRef.current = false
      webcamStartingRef.current = false
      webcamIndexRef.current = -1
      webcamCountRef.current = 0
      video.pause()
      video.srcObject = null
      setWebcamActive(false)
      setWebcamStarting(false)
      setWebcamIndex(-1)
      restorePhotoBackground()
      setWebcamError(copy.sandboxWebcamError)
      return
    }
    if (attempt !== webcamAttemptRef.current) {
      stream.getTracks().forEach((track) => track.stop())
      return
    }
    previousStream?.getTracks().forEach((track) => track.stop())
    webcamStreamRef.current = stream
    webcamActiveRef.current = true
    webcamStartingRef.current = false
    webcamIndexRef.current = resolvedIndex
    webcamCountRef.current = total
    setWebcamActive(true)
    setWebcamStarting(false)
    setWebcamIndex(resolvedIndex)
    setWebcamCount(total)
    setBackgroundLabel('webcam')
    engineRef.current?.setBackground(video, {
      mirror: isFrontFacingCameraTrack(stream.getVideoTracks()[0]),
    })
  }

  const handleWebcamClick = () => {
    if (webcamStartingRef.current) return
    if (!webcamActiveRef.current) {
      setWebcamError('')
      void startWebcam()
      return
    }
    const total = Math.max(webcamCountRef.current, 1)
    const next = webcamIndexRef.current + 1
    if (next >= total) {
      setWebcamError('')
      stopWebcam()
      return
    }
    void startWebcam(next)
  }

  useEffect(() => {
    if (!filterOpen && !musicOpen) return
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null
      if (!target) return
      if (target.closest('.sandbox-popup') || target.closest('.palette-button--music') || target.closest('.palette-button--filter')) return
      setFilterOpen(false)
      setMusicOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => document.removeEventListener('pointerdown', onPointerDown, true)
  }, [filterOpen, musicOpen])

  useEffect(() => {
    let active = true
    let engine: SandboxEngine | null = null
    let createdBackground: PhotoAsset | null = null
    const init = async () => {
      if (!canvasRef.current) return
      const currentLanguage = languageRef.current
      const sample = await loadRandomSamplePhoto(currentLanguage)
      createdBackground = sample
      const image = await loadImage(sample.url, currentLanguage)
      const instance = await SandboxEngine.create(canvasRef.current, {
        language: currentLanguage,
        background: image,
        orientation: orientationRef.current,
      })
      if (!active) {
        instance.dispose()
        URL.revokeObjectURL(sample.url)
        return
      }
      instance.setOrientation(orientationRef.current)
      engine = instance
      engineRef.current = instance
      backgroundRef.current = sample
      backgroundImageRef.current = image
      backgroundNameRef.current = sample.name
      customBackgroundRef.current = false
      setBackgroundLabel(sample.name)
      setReady(true)
    }
    void init().catch((reason) => {
      if (active) setError(reason instanceof Error ? reason.message : getCopy(languageRef.current).errorLoadSample)
    })
    return () => {
      active = false
      engine?.dispose()
      engineRef.current = null
      if (createdBackground) URL.revokeObjectURL(createdBackground.url)
      if (backgroundRef.current && backgroundRef.current !== createdBackground) {
        URL.revokeObjectURL(backgroundRef.current.url)
      }
    }
  }, [])

  useEffect(() => {
    if (!error) return
    const timeout = window.setTimeout(() => setError(''), 5000)
    return () => window.clearTimeout(timeout)
  }, [error])

  const pointFromPointer = (event: React.PointerEvent<HTMLCanvasElement>): ActionPoint => {
    const rect = event.currentTarget.getBoundingClientRect()
    return {
      x: Math.min(0.98, Math.max(0.02, (event.clientX - rect.left) / rect.width)),
      y: Math.min(0.96, Math.max(0.04, (event.clientY - rect.top) / rect.height)),
    }
  }

  const placeAction = (selected: ActionTool, point?: ActionPoint) => {
    const engine = engineRef.current
    if (!engine) return
    if (selected.kind === 'dice') {
      engine.spawn(diceRef.current, point)
      rerollDice()
    } else {
      engine.spawn(selected, point)
    }
    setActorCount(engine.actorCount)
  }

  const openTextEditor = (point: ActionPoint) => {
    const engine = engineRef.current
    if (!engine) return
    const hit = engine.hitActor(point)
    if (hit?.kind === 'text') {
      const existing = engine.textList.find((item) => item.id === hit.id)
      if (existing) {
        setTextEditor({
          id: existing.id,
          point,
          text: existing.text,
          font: existing.font,
          size: existing.size,
          rotation: existing.rotation,
          color: existing.color,
          background: existing.background,
        })
        return
      }
    }
    const dimensions = engine.dimensions
    setTextEditor({
      id: null,
      point,
      text: '',
      font: 0,
      size: Math.round(Math.max(30, dimensions.width * 0.038)),
      rotation: 0,
      color: '#fff8e8',
      background: '#122620',
    })
  }

  const activateAtPoint = (point: ActionPoint) => {
    const selected = toolRef.current
    const engine = engineRef.current
    if (!selected || !engine || selected.kind === 'select') return
    if (selected.kind === 'eraser') {
      engine.eraseAt(point)
      setActorCount(engine.actorCount)
      return
    }
    if (selected.kind === 'text') {
      openTextEditor(point)
      return
    }
    placeAction(selected, point)
  }

  const handleToolSelect = (next: SandboxTool) => {
    if (!ready) return
    if (sameTool(toolRef.current, next) && next.kind !== 'eraser' && next.kind !== 'text' && next.kind !== 'select') {
      placeAction(next)
    }
    toolRef.current = next
    setTool(next)
  }

  const updateCursor = (event: React.PointerEvent<HTMLCanvasElement>, visible = true) => {
    const rect = event.currentTarget.getBoundingClientRect()
    setCursor({ x: event.clientX - rect.left, y: event.clientY - rect.top, visible })
  }

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!ready || textEditor) return
    const engine = engineRef.current
    if (!engine) return
    const point = pointFromPointer(event)
    const selected = toolRef.current
    pressRef.current = { pointerId: event.pointerId, point, repeated: false }
    updateCursor(event)
    event.currentTarget.setPointerCapture(event.pointerId)
    if (capturingRef.current) {
      if (selected?.kind === 'text') {
        const hit = engine.hitActor(point)
        if (hit?.kind === 'text') {
          draggingRef.current = hit
          dragOriginRef.current = { x: event.clientX, y: event.clientY }
          dragMovedRef.current = false
          textTapRef.current = point
          pressRef.current.repeated = true
          return
        }
      } else if (selected?.kind !== 'eraser') {
        const hit = engine.hitActor(point)
        if (hit) {
          draggingRef.current = hit
          dragOriginRef.current = { x: event.clientX, y: event.clientY }
          dragMovedRef.current = false
          pressRef.current.repeated = true
          return
        }
      }
    }
    if (!capturingRef.current && selected?.kind === 'select') {
      const hit = engine.hitActor(point)
      if (hit) {
        draggingRef.current = hit
        dragOriginRef.current = { x: event.clientX, y: event.clientY }
        dragMovedRef.current = false
        pressRef.current.repeated = true
      }
      return
    }
    if (!capturingRef.current && selected) {
      repeatTimeoutRef.current = window.setTimeout(() => {
        const press = pressRef.current
        if (!press) return
        press.repeated = true
        activateAtPoint(press.point)
        repeatIntervalRef.current = window.setInterval(() => {
          const current = pressRef.current
          if (current) activateAtPoint(current.point)
        }, 170)
      }, 380)
    }
  }

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    updateCursor(event)
    const point = pointFromPointer(event)
    if (pressRef.current?.pointerId === event.pointerId) pressRef.current.point = point
    if (dragOriginRef.current) {
      const dx = event.clientX - dragOriginRef.current.x
      const dy = event.clientY - dragOriginRef.current.y
      if (Math.hypot(dx, dy) > 6) dragMovedRef.current = true
    }
    if (draggingRef.current && dragMovedRef.current) engineRef.current?.moveActor(draggingRef.current, point)
  }

  const finishPointer = (event: React.PointerEvent<HTMLCanvasElement>, activate: boolean) => {
    const press = pressRef.current
    clearRepeat()
    if (draggingRef.current) {
      const hit = draggingRef.current
      draggingRef.current = null
      dragOriginRef.current = null
      if (activate && hit.kind === 'text' && textTapRef.current && !dragMovedRef.current) {
        openTextEditor(textTapRef.current)
      }
      dragMovedRef.current = false
      textTapRef.current = null
    } else if (activate && press && !press.repeated) {
      activateAtPoint(pointFromPointer(event))
    }
    pressRef.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  const startCapture = () => {
    clearRepeat()
    pressRef.current = null
    draggingRef.current = null
    dragOriginRef.current = null
    dragMovedRef.current = false
    textTapRef.current = null
    setTextEditor(null)
    engineRef.current?.startCapture()
    capturingRef.current = true
    setCapturing(true)
    setActorCount(engineRef.current?.actorCount ?? 0)
  }

  const exitCapture = () => {
    engineRef.current?.stopCapture()
    capturingRef.current = false
    setCapturing(false)
    draggingRef.current = null
    dragOriginRef.current = null
    dragMovedRef.current = false
    textTapRef.current = null
    setTextEditor(null)
    setActorCount(engineRef.current?.actorCount ?? 0)
  }

  const downloadCapture = () => {
    const engine = engineRef.current
    if (!engine) return
    const dataUrl = engine.exportPng()
    const link = document.createElement('a')
    link.href = dataUrl
    link.download = `elfocam-captura-${Date.now()}.png`
    document.body.appendChild(link)
    link.click()
    link.remove()
  }

  const clearVideoTimer = () => {
    if (videoTimerRef.current !== null) {
      window.clearTimeout(videoTimerRef.current)
      videoTimerRef.current = null
    }
    if (videoCountdownRef.current !== null) {
      window.clearInterval(videoCountdownRef.current)
      videoCountdownRef.current = null
    }
  }

  const releaseVideoRecorder = () => {
    engineRef.current?.setVideoBranding(false)
    clearVideoTimer()
    videoStreamRef.current?.getTracks().forEach((track) => track.stop())
    videoStreamRef.current = null
    videoRecorderRef.current = null
    videoChunksRef.current = []
    microphoneStreamRef.current?.getTracks().forEach((track) => track.stop())
    microphoneStreamRef.current = null
    stopSandboxAudioCapture()
    setVideoRemaining(0)
  }

  const pickVideoMimeType = () => {
    if (typeof MediaRecorder === 'undefined') return null
    const candidates = [
      'video/mp4;codecs="avc1.42E01E,mp4a.40.2"',
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
    ]
    return candidates.find((candidate) => MediaRecorder.isTypeSupported(candidate)) ?? ''
  }

  const startVideoRecording = async (seconds: number) => {
    if (videoStartingRef.current || videoRecorderRef.current) return
    const canvas = canvasRef.current
    if (!canvas || typeof MediaRecorder === 'undefined' || typeof canvas.captureStream !== 'function') {
      setVideoError(copy.sandboxVideoUnsupported)
      return
    }
    const mimeType = pickVideoMimeType()
    if (mimeType === null) {
      setVideoError(copy.sandboxVideoUnsupported)
      return
    }
    videoStartingRef.current = true
    setVideoError('')
    setVideoMicWarning('')
    let microphoneStream: MediaStream | null = null
    if (captureMic) {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('Microphone unavailable')
        microphoneStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false })
        microphoneStreamRef.current = microphoneStream
      } catch {
        if (videoStartingRef.current) setVideoMicWarning(copy.sandboxVideoMicWarning)
        microphoneStream = null
      }
    }
    if (!videoStartingRef.current) {
      microphoneStream?.getTracks().forEach((track) => track.stop())
      if (microphoneStreamRef.current === microphoneStream) microphoneStreamRef.current = null
      return
    }
    const musicAudio = musicPlayerRef?.current?.getAudioElement() ?? null
    const stream = canvas.captureStream(30)
    try {
      const audioStream = await startSandboxAudioCapture(musicAudio, getActiveEffectAudios(), microphoneStream ?? undefined)
      const audioTracks = audioStream?.getAudioTracks() ?? []
      if (microphoneStream && !audioTracks.length) {
        microphoneStream.getTracks().forEach((track) => track.stop())
        if (microphoneStreamRef.current === microphoneStream) microphoneStreamRef.current = null
        setVideoMicWarning(copy.sandboxVideoMicWarning)
      }
      audioTracks.forEach((track) => stream.addTrack(track))
    } catch {
      if (microphoneStream) {
        microphoneStream.getTracks().forEach((track) => track.stop())
        if (microphoneStreamRef.current === microphoneStream) microphoneStreamRef.current = null
        setVideoMicWarning(copy.sandboxVideoMicWarning)
      }
      // Keep recording even if audio routing fails.
    }
    if (!videoStartingRef.current) {
      stream.getTracks().forEach((track) => track.stop())
      microphoneStreamRef.current?.getTracks().forEach((track) => track.stop())
      microphoneStreamRef.current = null
      stopSandboxAudioCapture()
      return
    }
    let recorder: MediaRecorder
    try {
      const options: MediaRecorderOptions = { videoBitsPerSecond: 6_000_000, audioBitsPerSecond: 128_000 }
      if (mimeType) options.mimeType = mimeType
      recorder = new MediaRecorder(stream, options)
    } catch {
      videoStartingRef.current = false
      stream.getTracks().forEach((track) => track.stop())
      microphoneStreamRef.current?.getTracks().forEach((track) => track.stop())
      microphoneStreamRef.current = null
      stopSandboxAudioCapture()
      setVideoError(copy.sandboxVideoError)
      return
    }
    videoStartingRef.current = false
    videoCancelledRef.current = false
    videoChunksRef.current = []
    videoRecorderRef.current = recorder
    videoStreamRef.current = stream
    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) videoChunksRef.current.push(event.data)
    }
    recorder.onerror = () => {
      releaseVideoRecorder()
      setVideoRecording(false)
      setVideoError(copy.sandboxVideoError)
    }
    recorder.onstop = () => {
      const wasCancelled = videoCancelledRef.current
      const chunks = videoChunksRef.current
      const actualMime = recorder.mimeType || mimeType || 'video/webm'
      releaseVideoRecorder()
      setVideoRecording(false)
      if (wasCancelled) return
      if (!chunks.length) {
        setVideoError(copy.sandboxVideoError)
        return
      }
      const blob = new Blob(chunks, { type: actualMime })
      const extension = actualMime.includes('mp4') ? 'mp4' : 'webm'
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `elfocam-video-${Date.now()}.${extension}`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      setVideoOpen(false)
    }
    engineRef.current?.setVideoBranding(true)
    try {
      recorder.start()
    } catch {
      videoStartingRef.current = false
      releaseVideoRecorder()
      setVideoError(copy.sandboxVideoError)
      return
    }
    setVideoRecording(true)
    const deadline = Date.now() + seconds * 1000
    setVideoRemaining(seconds)
    videoCountdownRef.current = window.setInterval(() => {
      setVideoRemaining(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)))
    }, 200)
    videoTimerRef.current = window.setTimeout(() => {
      videoTimerRef.current = null
      if (recorder.state !== 'inactive') {
        try { recorder.stop() } catch { /* The recorder may already be stopping. */ }
      }
    }, seconds * 1000)
  }

  const cancelVideo = () => {
    if (videoRecording) {
      videoCancelledRef.current = true
      clearVideoTimer()
      const recorder = videoRecorderRef.current
      if (recorder && recorder.state !== 'inactive') {
        try { recorder.stop() } catch {
          releaseVideoRecorder()
          setVideoRecording(false)
        }
      }
      setVideoOpen(false)
      return
    }
    videoStartingRef.current = false
    microphoneStreamRef.current?.getTracks().forEach((track) => track.stop())
    microphoneStreamRef.current = null
    setVideoOpen(false)
    setVideoRemaining(0)
    setVideoError('')
    setVideoMicWarning('')
  }

  const resetSceneActors = () => {
    clearRepeat()
    pressRef.current = null
    draggingRef.current = null
    dragOriginRef.current = null
    dragMovedRef.current = false
    textTapRef.current = null
    setTextEditor(null)
    const engine = engineRef.current
    engine?.reset()
    if (capturingRef.current) engine?.startCapture()
    setActorCount(0)
  }

  const resetWithRandomBackground = async () => {
    resetSceneActors()
    await loadRandomBackground()
  }

  const resetSandbox = () => {
    if (customBackgroundRef.current) {
      setResetPromptOpen(true)
      return
    }
    void resetWithRandomBackground()
  }

  const keepCustomBackground = () => {
    setResetPromptOpen(false)
    resetSceneActors()
  }

  const changeToRandomBackground = () => {
    setResetPromptOpen(false)
    void resetWithRandomBackground()
  }

  const changeOrientation = (next: SandboxOrientation) => {
    setOrientation(next)
  }

  const toggleFullscreen = async () => {
    if (fallbackFullscreen) {
      setFallbackFullscreen(false)
      return
    }
    if (document.fullscreenElement) {
      await document.exitFullscreen()
      return
    }
    const target = studioRef.current
    if (!target) return
    if (!target.requestFullscreen) {
      setFallbackFullscreen(true)
      return
    }
    try {
      await target.requestFullscreen()
    } catch {
      setFallbackFullscreen(true)
    }
  }

  const loadRandomBackground = async () => {
    stopWebcam()
    setLoadingBackground(true)
    setError('')
    try {
      const sample = await loadRandomSamplePhoto(language, backgroundNameRef.current)
      await applyBackground(sample, false)
      if (capturingRef.current) {
        engineRef.current?.startCapture()
        setActorCount(engineRef.current?.actorCount ?? 0)
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : copy.errorLoadSample)
    } finally {
      setLoadingBackground(false)
    }
  }

  const loadUserBackground = async (file?: File) => {
    if (!file) return
    stopWebcam()
    setLoadingBackground(true)
    setError('')
    try {
      const photo = await createPhotoAsset(file, file.name, true, language)
      await applyBackground(photo, true)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : copy.photoLoadFallback)
    } finally {
      setLoadingBackground(false)
    }
  }

  const toggleFrame = () => {
    const next = !frameEnabled
    setFrameEnabled(next)
    engineRef.current?.setFrameEnabled(next)
  }

  const toggleGravity = () => {
    const next = !gravityEnabled
    setGravityEnabled(next)
    engineRef.current?.setGravityEnabled(next)
  }

  const closeFilter = () => {
    setFilterOpen(false)
  }

  const toggleFilter = () => {
    if (filterOpen) {
      closeFilter()
      return
    }
    setMusicOpen(false)
    setFilterOpen(true)
  }

  const closeMusic = () => {
    setMusicOpen(false)
  }

  const toggleMusic = () => {
    if (musicOpen) {
      closeMusic()
      return
    }
    setFilterOpen(false)
    setMusicOpen(true)
  }

  const openVideoDialog = () => {
    setCaptureMic(false)
    setVideoMicWarning('')
    setVideoError('')
    setVideoRemaining(0)
    setVideoOpen(true)
  }

  const saveText = () => {
    const engine = engineRef.current
    const draft = textEditor
    if (!engine || !draft) return
    const value = draft.text.trim()
    if (!value) return
    if (draft.id !== null) {
      engine.updateText(draft.id, {
        text: value,
        font: draft.font,
        size: draft.size,
        rotation: draft.rotation,
        color: draft.color,
        background: draft.background,
      })
    } else {
      engine.addText(value, draft.point, {
        font: draft.font,
        size: draft.size,
        rotation: draft.rotation,
        color: draft.color,
        background: draft.background,
      })
    }
    setTextEditor(null)
    setActorCount(engine.actorCount)
  }

  const previewTool = tool?.kind === 'dice' ? diceTool : tool
  const previewSprite = toolSprite(previewTool)
  const outputDimensions = orientation === 'horizontal' ? { width: 1280, height: 720 } : { width: 720, height: 1280 }
  const webcamButtonLabel = webcamActive
    ? copy.sandboxWebcamActive(webcamIndex + 1, Math.max(webcamCount, 1))
    : copy.sandboxWebcamStart
  const filterPopupStyle = {
    '--hue-position': `${Math.round((filter.hue / 360) * 100)}%`,
    '--hue-color': `hsl(${filter.hue} 100% 50%)`,
  } as CSSProperties

  return (
    <div ref={studioRef} className={`sandbox-studio ${isFullscreen ? 'is-fullscreen' : ''} ${fallbackFullscreen ? 'is-fullscreen-fallback' : ''}`}>
      <video ref={webcamVideoRef} className="sandbox-webcam-source" muted playsInline autoPlay aria-hidden="true" />
      <div className="sandbox-topbar">
        <div className="sandbox-topbar__title">
          <h3>{copy.sandboxTitle}</h3>
          {!isFullscreen && <span className="sandbox-expand-hint"><Maximize2 size={14} />{copy.sandboxExpandHint}</span>}
        </div>
        <div className="sandbox-topbar__actions">
          <div className="sandbox-topbar__group">
            <div className="sandbox-format" role="group" aria-label={copy.sandboxOrientation}>
              <button type="button" className={orientation === 'horizontal' ? 'is-selected' : ''} aria-pressed={orientation === 'horizontal'} aria-label={copy.sandboxHorizontal} title={copy.sandboxHorizontal} onClick={() => changeOrientation('horizontal')} disabled={!ready}>
                <RectangleHorizontal size={18} />
              </button>
              <button type="button" className={orientation === 'vertical' ? 'is-selected' : ''} aria-pressed={orientation === 'vertical'} aria-label={copy.sandboxVertical} title={copy.sandboxVertical} onClick={() => changeOrientation('vertical')} disabled={!ready}>
                <RectangleVertical size={18} />
              </button>
            </div>
            <button className="button button--secondary button--small" type="button" onClick={() => fileInputRef.current?.click()} disabled={loadingBackground || !ready} title={copy.sandboxUsePhoto}>
              {loadingBackground ? <LoaderCircle className="spin" size={16} /> : <ImagePlus size={16} />}
              <span>{copy.sandboxUsePhoto}</span>
            </button>
            <button
              className={`button button--secondary button--small sandbox-webcam-button ${webcamActive ? 'is-active' : ''}`}
              type="button"
              onClick={handleWebcamClick}
              disabled={loadingBackground || !ready || webcamStarting}
              aria-pressed={webcamActive}
              aria-busy={webcamStarting || undefined}
              aria-label={webcamButtonLabel}
              title={webcamButtonLabel}
            >
              {webcamStarting ? <LoaderCircle className="spin" size={16} /> : <Webcam size={16} />}
              <span>{copy.sandboxWebcam}</span>
            </button>
            <button className="button button--secondary button--small" type="button" onClick={resetSandbox} disabled={!ready} title={copy.sandboxReset}>
              <RotateCcw size={16} /><span>{copy.sandboxReset}</span>
            </button>
            <button className="button button--secondary button--small sandbox-help-button" type="button" onClick={() => setHelpOpen(true)} aria-label={copy.sandboxHelpOpen} title={copy.sandboxHelpOpen}>
              <CircleHelp size={18} />
            </button>
          </div>
          <div className="sandbox-topbar__group sandbox-topbar__group--right">
            <button className="button button--primary button--small button--icon" type="button" onClick={capturing ? exitCapture : startCapture} disabled={!ready} aria-label={capturing ? copy.sandboxResume : copy.sandboxPause} title={capturing ? copy.sandboxResume : copy.sandboxPause}>
              {capturing ? <Play size={18} /> : <Pause size={18} />}
            </button>
            <button className="button button--primary button--small button--icon" type="button" onClick={downloadCapture} disabled={!ready} aria-label={copy.sandboxCameraPng} title={copy.sandboxCameraPng}>
              <Camera size={18} />
            </button>
            <button className="button button--primary button--small button--icon" type="button" onClick={openVideoDialog} disabled={!ready || capturing || videoRecording} aria-label={copy.sandboxCameraVideo} title={capturing ? copy.sandboxVideoOnlyPlaying : copy.sandboxCameraVideo}>
              <Video size={18} />
            </button>
            <button className="button button--primary button--small sandbox-fullscreen-button" type="button" onClick={() => void toggleFullscreen()} aria-label={isFullscreen ? copy.sandboxExitFullscreen : copy.sandboxFullscreen} title={isFullscreen ? copy.sandboxExitFullscreen : copy.sandboxFullscreen}>
              {isFullscreen ? <DoorOpen size={18} /> : <Maximize2 size={18} />}
              <span>{isFullscreen ? copy.sandboxExitFullscreen : copy.sandboxFullscreen}</span>
            </button>
          </div>
          <input
            ref={fileInputRef}
            className="sr-only"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => {
              void loadUserBackground(event.target.files?.[0])
              event.target.value = ''
            }}
          />
        </div>
      </div>

      <div className="sandbox-layout">
        <div className="sandbox-stage">
          <div className={`sandbox-stage__frame sandbox-stage__frame--${orientation}`}>
            <canvas
              ref={canvasRef}
              width={outputDimensions.width}
              height={outputDimensions.height}
              className={`sandbox-canvas ${tool ? 'has-tool' : ''}`}
              aria-label={copy.sandboxCanvasAria}
              data-tool={tool?.kind ?? 'none'}
              data-capturing={capturing}
              data-actor-count={actorCount}
              data-background={backgroundLabel}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={(event) => finishPointer(event, true)}
              onPointerCancel={(event) => finishPointer(event, false)}
              onPointerLeave={() => setCursor((current) => ({ ...current, visible: false }))}
            />
            {!ready && (
              <div className="canvas-loading"><LoaderCircle className="spin" size={30} /> {copy.canvasLoading}</div>
            )}
            {cursor.visible && tool && !textEditor && (
              <div className={`sandbox-tool-cursor sandbox-tool-cursor--${tool.kind}`} style={{ left: cursor.x, top: cursor.y }} aria-hidden="true">
                {previewSprite && <img src={previewSprite} alt="" />}
                {tool.kind === 'eraser' && <Eraser size={34} />}
                {tool.kind === 'text' && <Type size={34} />}
                {tool.kind === 'select' && <MousePointer2 size={34} />}
              </div>
            )}
          </div>
          {error && <p className="studio-error" role="alert">{error}</p>}
          {webcamError && <p className="studio-error sandbox-webcam-error" role="alert">{webcamError}</p>}
        </div>

        <div className="sandbox-side">
          <ActionPalette
            language={language}
            selected={tool}
            previewSprite={previewSprite}
            onSelect={handleToolSelect}
            disabled={!ready}
            musicPlaying={musicPlaying}
            musicPopupOpen={musicOpen}
            onToggleMusic={toggleMusic}
            frameEnabled={frameEnabled}
            gravityEnabled={gravityEnabled}
            filterActive={filter.mode === 'color'}
            filterPopupOpen={filterOpen}
            onToggleFrame={toggleFrame}
            onToggleGravity={toggleGravity}
            onToggleFilter={toggleFilter}
          />
        </div>
      </div>

      {helpOpen && (
        <div className="sandbox-modal-backdrop" role="presentation" onClick={() => setHelpOpen(false)}>
          <div className="sandbox-help" role="dialog" aria-modal="true" aria-labelledby="sandbox-help-title" onClick={(event) => event.stopPropagation()}>
            <div className="sandbox-help__head">
              <h4 id="sandbox-help-title"><CircleHelp size={20} /> {copy.sandboxHelpTitle}</h4>
              <button type="button" className="icon-button" aria-label={copy.infoClose} onClick={() => setHelpOpen(false)}><X size={18} /></button>
            </div>
            <p>{copy.sandboxHelpIntro}</p>
            <ul>
              <li><Dices size={16} />{copy.sandboxHelpPlay}</li>
              <li><RefreshCw size={16} />{copy.sandboxHelpHold}</li>
              <li><Camera size={16} />{copy.sandboxHelpCapture}</li>
              <li><Type size={16} />{copy.sandboxHelpText}</li>
            </ul>
          </div>
        </div>
      )}

      {resetPromptOpen && (
        <div className="sandbox-modal-backdrop" role="presentation" onClick={() => setResetPromptOpen(false)}>
          <div className="sandbox-help sandbox-reset-dialog" role="dialog" aria-modal="true" aria-labelledby="sandbox-reset-title" onClick={(event) => event.stopPropagation()}>
            <div className="sandbox-help__head">
              <h4 id="sandbox-reset-title"><RotateCcw size={20} /> {copy.sandboxResetPromptTitle}</h4>
              <button type="button" className="icon-button" aria-label={copy.infoClose} onClick={() => setResetPromptOpen(false)}><X size={18} /></button>
            </div>
            <p>{copy.sandboxResetPromptDesc}</p>
            <div className="text-editor__actions">
              <button type="button" className="button button--secondary button--small" onClick={keepCustomBackground}>{copy.sandboxResetKeepPhoto}</button>
              <button type="button" className="button button--primary button--small" onClick={changeToRandomBackground}>{copy.sandboxResetChangeBackground}</button>
            </div>
          </div>
        </div>
      )}

      {filterOpen && (
        <div
          className="sandbox-popup sandbox-filter-popup"
          role="dialog"
          aria-label={copy.sandboxFilterLegend}
        >
          <div className="sandbox-popup__head">
            <h4><PaintBucket size={18} /> {copy.sandboxFilterLegend}</h4>
            <button type="button" className="icon-button" aria-label={copy.infoClose} onClick={closeFilter}><X size={18} /></button>
          </div>
          <label className="sandbox-checkbox">
            <input
              type="checkbox"
              checked={filter.mode === 'color'}
              onChange={(event) => setFilter((current) => ({ ...current, mode: event.target.checked ? 'color' : 'normal' }))}
            />
            <span>{copy.sandboxFilterUse}</span>
          </label>
          <div className="sandbox-filter-ranges">
            <label className="sandbox-filter-range sandbox-filter-range--saturation">
              <span>{copy.sandboxFilterSaturation}</span>
              <input
                type="range"
                className="sandbox-saturation-slider"
                min="0"
                max="2"
                step="0.05"
                aria-label={copy.sandboxFilterSaturation}
                value={filter.saturation}
                disabled={filter.mode !== 'color'}
                onChange={(event) => setFilter((current) => ({ ...current, saturation: Number(event.target.value) }))}
              />
            </label>
            <label className="sandbox-filter-range sandbox-filter-range--hue">
              <span>{copy.sandboxFilterHue}</span>
              <div className="sandbox-hue-control" style={filterPopupStyle}>
                <input
                  type="range"
                  className="sandbox-hue-slider"
                  min="0"
                  max="360"
                  step="5"
                  aria-label={copy.sandboxFilterHue}
                  value={filter.hue}
                  disabled={filter.mode !== 'color'}
                  onChange={(event) => setFilter((current) => ({ ...current, hue: Number(event.target.value) }))}
                />
                <span className="sandbox-hue-indicator" aria-hidden="true" />
              </div>
            </label>
          </div>
          <div className="text-editor__actions">
            <button type="button" className="button button--primary button--small" onClick={closeFilter}>{copy.sandboxFilterDone}</button>
          </div>
        </div>
      )}

      {musicOpen && (
        <div
          className="sandbox-popup sandbox-music-popup"
          role="dialog"
          aria-label={copy.sandboxMusic}
        >
          <div className="sandbox-popup__head">
            <h4><Music2 size={18} /> {copy.sandboxMusic}</h4>
            <button type="button" className="icon-button" aria-label={copy.infoClose} onClick={closeMusic}><X size={18} /></button>
          </div>
          <label className="sandbox-checkbox">
            <input
              type="checkbox"
              checked={musicPlaying}
              onChange={(event) => onMusicPlayingChange?.(event.target.checked)}
            />
            <span>{copy.sandboxMusicEnable}</span>
          </label>
          <label className="sandbox-music-field">
            <span>{copy.musicSelectLabel}</span>
            <select
              aria-label={copy.musicSelectLabel}
              value={musicTrack === 'none' ? MUSIC_TRACKS[0].id : musicTrack}
              disabled={!musicPlaying}
              onChange={(event) => onMusicTrackChange(event.target.value as MusicSelection)}
            >
              {MUSIC_TRACKS.map((track) => <option key={track.id} value={track.id}>{track.title}</option>)}
            </select>
          </label>
          <div className="sandbox-music-speed" role="group" aria-label={copy.sandboxMusicSpeed}>
            <span>{copy.sandboxMusicSpeed}</span>
            <div className="sandbox-music-speed__controls">
              {([
                [1, copy.sandboxMusicSpeedNormal],
                [1.5, copy.sandboxMusicSpeed15],
                [2, copy.sandboxMusicSpeed2],
              ] as Array<[MusicRate, string]>).map(([rate, label]) => (
                <button
                  key={rate}
                  type="button"
                  className={`button button--secondary button--small ${musicRate === rate ? 'is-selected' : ''}`}
                  aria-pressed={musicRate === rate}
                  disabled={!musicPlaying}
                  onClick={() => onMusicRateChange(rate)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {videoOpen && (
        <div className="sandbox-modal-backdrop" role="presentation" onClick={() => { if (!videoRecording) cancelVideo() }}>
          <div className="text-editor sandbox-video-dialog" role="dialog" aria-modal="true" aria-labelledby="sandbox-video-title" onClick={(event) => event.stopPropagation()}>
            <div className="text-editor__head">
              <h4 id="sandbox-video-title"><Video size={18} /> {copy.sandboxVideoTitle}</h4>
              <button type="button" className="icon-button" aria-label={copy.infoClose} disabled={videoRecording} onClick={cancelVideo}><X size={18} /></button>
            </div>
            {!videoRecording && <p>{copy.sandboxVideoDesc}</p>}
            {!videoRecording && (
              <label className="sandbox-checkbox sandbox-video-mic">
                <input
                  type="checkbox"
                  checked={captureMic}
                  onChange={(event) => setCaptureMic(event.target.checked)}
                />
                <span>{copy.sandboxVideoMic}</span>
              </label>
            )}
            {!videoRecording && (
              <div className="sandbox-video-options" role="group" aria-label={copy.sandboxVideoTitle}>
                {[3, 5, 10].map((seconds) => (
                  <button
                    key={seconds}
                    type="button"
                    className="button button--primary button--small"
                    onClick={() => void startVideoRecording(seconds)}
                  >
                    {seconds}&quot;
                  </button>
                ))}
              </div>
            )}
            {videoRecording && <p className="sandbox-video-status" role="status">{copy.sandboxVideoRecording(videoRemaining)}</p>}
            {videoMicWarning && <p className="studio-error sandbox-video-warning" role="alert">{videoMicWarning}</p>}
            {videoError && <p className="studio-error" role="alert">{videoError}</p>}
            {!videoRecording && (
              <div className="text-editor__actions">
                <button type="button" className="button button--secondary button--small" onClick={cancelVideo}>{copy.sandboxVideoCancel}</button>
              </div>
            )}
          </div>
        </div>
      )}

      {textEditor && (
        <div className="sandbox-modal-backdrop" role="presentation" onClick={() => setTextEditor(null)}>
          <div className="text-editor" role="dialog" aria-modal="true" aria-labelledby="text-editor-title" onClick={(event) => event.stopPropagation()}>
            <div className="text-editor__head">
              <h4 id="text-editor-title"><Type size={18} /> {copy.sandboxTextEditorTitle}</h4>
              <button type="button" className="icon-button" aria-label={copy.infoClose} onClick={() => setTextEditor(null)}><X size={18} /></button>
            </div>
            <textarea
              autoFocus
              aria-label={copy.sandboxTextLabel}
              placeholder={copy.sandboxTextPlaceholder}
              maxLength={80}
              value={textEditor.text}
              onChange={(event) => setTextEditor((current) => current ? { ...current, text: event.target.value } : current)}
            />
            <div className="text-editor__group" role="group" aria-label={copy.sandboxTextEditorFont}>
              <span>{copy.sandboxTextEditorFont}</span>
              <div className="text-editor__fonts">
                {TEXT_FONT_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className={textEditor.font === option.value ? 'is-selected' : ''}
                    aria-pressed={textEditor.font === option.value}
                    style={{ fontFamily: option.css }}
                    onClick={() => setTextEditor((current) => current ? { ...current, font: option.value } : current)}
                  >
                    {copy[option.labelKey]}
                  </button>
                ))}
              </div>
            </div>
            <label className="text-editor__size">
              <span>{copy.sandboxTextEditorSize}</span>
              <input
                type="range"
                min="22"
                max="96"
                step="2"
                aria-label={copy.sandboxTextEditorSize}
                value={textEditor.size}
                onChange={(event) => setTextEditor((current) => current ? { ...current, size: Number(event.target.value) } : current)}
              />
            </label>
            <label className="text-editor__size">
              <span>{copy.sandboxTextEditorRotation}</span>
              <input
                type="range"
                min="-180"
                max="180"
                step="5"
                aria-label={copy.sandboxTextEditorRotation}
                value={textEditor.rotation}
                onChange={(event) => setTextEditor((current) => current ? { ...current, rotation: Number(event.target.value) } : current)}
              />
            </label>
            <div className="text-editor__group">
              <span>{copy.sandboxTextEditorColor}</span>
              <div className="text-editor__swatches">
                {TEXT_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    className={`color-swatch ${textEditor.color === color ? 'is-selected' : ''}`}
                    style={{ background: color }}
                    aria-label={`${copy.sandboxTextEditorColor} ${color}`}
                    aria-pressed={textEditor.color === color}
                    onClick={() => setTextEditor((current) => current ? { ...current, color } : current)}
                  />
                ))}
                <input
                  type="color"
                  aria-label={copy.sandboxTextEditorColor}
                  value={textEditor.color}
                  onChange={(event) => setTextEditor((current) => current ? { ...current, color: event.target.value } : current)}
                />
              </div>
            </div>
            <div className="text-editor__group">
              <span>{copy.sandboxTextEditorBackground}</span>
              <div className="text-editor__swatches">
                <button
                  type="button"
                  className={`text-editor__transparent ${textEditor.background === null ? 'is-selected' : ''}`}
                  aria-pressed={textEditor.background === null}
                  onClick={() => setTextEditor((current) => current ? { ...current, background: null } : current)}
                >
                  {copy.sandboxTextEditorTransparent}
                </button>
                {BACKGROUND_COLORS.map((background) => (
                  <button
                    key={background}
                    type="button"
                    className={`color-swatch ${textEditor.background === background ? 'is-selected' : ''}`}
                    style={{ background }}
                    aria-label={`${copy.sandboxTextEditorBackground} ${background}`}
                    aria-pressed={textEditor.background === background}
                    onClick={() => setTextEditor((current) => current ? { ...current, background } : current)}
                  />
                ))}
                <input
                  type="color"
                  aria-label={copy.sandboxTextEditorBackground}
                  value={textEditor.background ?? '#122620'}
                  onChange={(event) => setTextEditor((current) => current ? { ...current, background: event.target.value } : current)}
                />
              </div>
            </div>
            <div className="text-editor__actions">
              <button type="button" className="button button--secondary button--small" onClick={() => setTextEditor(null)}>{copy.sandboxTextEditorCancel}</button>
              <button type="button" className="button button--primary button--small" onClick={saveText} disabled={!textEditor.text.trim()}>{copy.sandboxTextEditorSave}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
