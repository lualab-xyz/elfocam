import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  Download,
  Film,
  Lightbulb,
  LoaderCircle,
  LockKeyhole,
  Music2,
  RotateCcw,
  Share2,
  Sparkles,
  WandSparkles,
  X,
  Zap,
} from 'lucide-react'
import { MUSIC_TRACKS } from '../lib/audioAssets'
import { createAudioRig } from '../lib/audio'
import type { AudioRig } from '../lib/audio'
import { ElfoEngine } from '../lib/elfoEngine'
import { VIDEO_DURATION, createVideoPlan, randomSeed } from '../lib/choreography'
import { getCopy } from '../i18n'
import { loadRandomSamplePhotos, releasePhotos } from '../lib/photos'
import { canRecordVideo, recordCanvas, RecordingStalledError } from '../lib/recorder'
import { APP_HANDLE, APP_URL, EMPTY_PHOTOS, INSTAGRAM_URL } from '../types'
import type {
  CreationMode,
  Language,
  MusicSelection,
  PhotoAsset,
  PhotoCollection,
  PhotoKey,
  RecordedVideo,
  VideoSettings,
} from '../types'
import { InstagramIcon } from './InstagramIcon'
import { PhotoUploader } from './PhotoUploader'

type StudioStatus = 'idle' | 'preparing' | 'recording' | 'done' | 'error'

interface CreateStudioProps {
  musicTrack: MusicSelection
  onTrackChange: (track: MusicSelection) => void
  onGenerationStart: () => void
  onVideoPlay: () => void
  onStepChange?: (step: 1 | 2 | 3) => void
  language: Language
}

function createInitialSettings(language: Language): VideoSettings {
  const today = new Date()
  const localDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  return {
    roomName: '',
    recordingDate: localDate,
    recordingTime: '23:59:05',
    monochrome: false,
    pixelated: false,
    cameraErrors: true,
    language,
  }
}

function formatBytes(bytes: number) {
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export function CreateStudio({
  musicTrack,
  onTrackChange,
  onGenerationStart,
  onVideoPlay,
  onStepChange,
  language,
}: CreateStudioProps) {
  const copy = getCopy(language)
  const steps = [
    { number: 1, label: copy.stepScene },
    { number: 2, label: copy.stepMischief },
    { number: 3, label: copy.stepVideo },
  ] as const
  const [photos, setPhotos] = useState<PhotoCollection>({ ...EMPTY_PHOTOS })
  const [settings, setSettings] = useState<VideoSettings>(() => createInitialSettings(language))
  const [creationMode, setCreationMode] = useState<CreationMode>('standard')
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [status, setStatus] = useState<StudioStatus>('idle')
  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState<RecordedVideo | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loadingSample, setLoadingSample] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const abortRef = useRef<AbortController | null>(null)
  const photosRef = useRef(photos)
  const resultRef = useRef(result)

  useEffect(() => {
    photosRef.current = photos
  }, [photos])

  useEffect(() => {
    resultRef.current = result
  }, [result])

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
      abortRef.current = null
      releasePhotos(photosRef.current)
      if (resultRef.current) URL.revokeObjectURL(resultRef.current.url)
    }
  }, [])

  useEffect(() => {
    if (!notice) return
    const timeout = window.setTimeout(() => setNotice(''), 4500)
    return () => window.clearTimeout(timeout)
  }, [notice])

  useEffect(() => {
    onStepChange?.(step)
  }, [step, onStepChange])

  const selectPhoto = (key: PhotoKey, photo: PhotoAsset) => {
    const previous = photos[key]
    if (previous) URL.revokeObjectURL(previous.url)
    setPhotos((current) => ({ ...current, [key]: photo }))
    setError('')
  }

  const removePhoto = (key: PhotoKey) => {
    const previous = photos[key]
    if (previous) URL.revokeObjectURL(previous.url)
    setPhotos((current) => ({ ...current, [key]: null }))
  }

  const loadSample = async () => {
    setLoadingSample(true)
    setError('')
    try {
      const sample = await loadRandomSamplePhotos(language)
      releasePhotos(photos)
      setPhotos(sample)
      setNotice(copy.noticeSampleLoaded)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : copy.errorLoadSample)
    } finally {
      setLoadingSample(false)
    }
  }

  const updateSetting = <K extends keyof VideoSettings>(key: K, value: VideoSettings[K]) => {
    setSettings((current) => ({ ...current, [key]: value }))
  }

  const clearResult = () => {
    if (result) URL.revokeObjectURL(result.url)
    setResult(null)
  }

  const editSettings = () => {
    clearResult()
    setStatus('idle')
    setStep(2)
  }

  const resetStudio = () => {
    abortRef.current?.abort()
    abortRef.current = null
    releasePhotos(photos)
    clearResult()
    setPhotos({ ...EMPTY_PHOTOS })
    setSettings(createInitialSettings(language))
    setCreationMode('standard')
    setStatus('idle')
    setProgress(0)
    setStep(1)
  }

  const generateVideo = async () => {
    if (!photos.before || !photos.after) {
      setError(copy.errorAddPhotos)
      setStep(1)
      return
    }
    if (!settings.recordingDate || !settings.recordingTime) {
      setError(copy.errorChooseDateTime)
      return
    }
    if (!canRecordVideo()) return
    onGenerationStart()
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    clearResult()
    setError('')
    setNotice('')
    setProgress(0)
    setStatus('preparing')
    setStep(3)
    let audioRig: AudioRig | null = null
    const isStale = () => controller.signal.aborted || abortRef.current !== controller

    try {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      if (isStale()) throw new DOMException('Cancelado', 'AbortError')
      if (!canvasRef.current) throw new Error(copy.errorCanvas)
      const renderSettings = { ...settings, language }
      const plan = createVideoPlan({ mode: creationMode }, randomSeed())
      const engine = await ElfoEngine.create(canvasRef.current, photos, renderSettings, plan)
      if (isStale()) throw new DOMException('Cancelado', 'AbortError')
      let video: RecordedVideo | null = null
      for (let attempt = 0; !video; attempt += 1) {
        try {
          audioRig = createAudioRig({
            sound: true,
            musicTrack,
            signal: controller.signal,
            language,
          })
          if (!audioRig) throw new Error(copy.audioUnsupported)
          await audioRig.start(plan)
          if (isStale()) throw new DOMException('Cancelado', 'AbortError')
          setStatus('recording')
          video = await recordCanvas({
            canvas: canvasRef.current,
            engine,
            audioStream: audioRig?.stream ?? null,
            signal: controller.signal,
            onProgress: setProgress,
            language,
          })
        } catch (reason) {
          if (audioRig) {
            await audioRig.close()
            audioRig = null
          }
          if (reason instanceof RecordingStalledError && attempt < 2 && !isStale()) {
            setStatus('preparing')
            setProgress(0)
            await new Promise<void>((resolve) => window.setTimeout(resolve, 200))
            continue
          }
          throw reason
        }
      }
      if (isStale()) {
        URL.revokeObjectURL(video.url)
        throw new DOMException('Cancelado', 'AbortError')
      }
      setResult(video)
      setStatus('done')
    } catch (reason) {
      if (abortRef.current === controller) {
        if (reason instanceof DOMException && reason.name === 'AbortError') {
          setStatus('idle')
        } else {
          setError(reason instanceof Error ? reason.message : copy.errorGeneric)
          setStatus('error')
        }
      }
    } finally {
      if (audioRig) await audioRig.close()
      if (abortRef.current === controller) abortRef.current = null
    }
  }

  const cancelRecording = () => {
    abortRef.current?.abort()
    abortRef.current = null
    setStep(2)
    setStatus('idle')
  }

  const shareVideo = async () => {
    if (!result) return
    const text = `${copy.shareText} ${APP_HANDLE} #ElfoCam`
    try {
      const file = new File([result.blob], `elfocam-travesura.${result.extension}`, {
        type: result.mimeType,
      })
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: copy.shareTitle, text })
      } else if (navigator.share) {
        await navigator.share({ title: copy.shareTitle, text, url: APP_URL })
      } else {
        await navigator.clipboard.writeText(`${text} ${APP_URL}`)
        setNotice(copy.shareCopied)
      }
    } catch (reason) {
      if (reason instanceof DOMException && reason.name === 'AbortError') return
      setNotice(copy.shareFailed)
    }
  }

  const recordingSupported = canRecordVideo()

  return (
    <div className="studio-content">
      <div className="studio-topbar studio-topbar--inner">
        <div className="studio-steps" aria-label={copy.studioProgressAria}>
          {steps.map((item, index) => {
            const active = step === item.number
            const done = step > item.number
            return (
              <div className="studio-step-wrap" key={item.number}>
                <div className={`studio-step ${active ? 'is-active' : ''} ${done ? 'is-done' : ''}`}>
                  <span>{done ? <Check size={15} /> : item.number}</span>
                  <small>{item.label}</small>
                </div>
                {index < steps.length - 1 && <span className="studio-step__line" />}
              </div>
            )
          })}
        </div>
        <div className="local-badge" title={copy.localBadgeTitle}>
          <LockKeyhole size={14} /> {copy.localBadge}
        </div>
      </div>

      {step === 1 && (
        <div className="studio-panel studio-panel--photos">
          <div className="panel-heading">
            <div>
              <h3>{copy.panelPhotosTitle}</h3>
              <p>{copy.panelPhotosDesc}</p>
            </div>
            <button className="text-button" type="button" onClick={() => void loadSample()} disabled={loadingSample}>
              {loadingSample ? <LoaderCircle className="spin" size={16} /> : <Sparkles size={16} />}
              {copy.sampleButton}
            </button>
          </div>
          <div className="photo-grid photo-grid--two">
            <PhotoUploader slot="before" photo={photos.before} onSelect={(photo) => selectPhoto('before', photo)} onRemove={() => removePhoto('before')} language={language} />
            <PhotoUploader slot="after" photo={photos.after} onSelect={(photo) => selectPhoto('after', photo)} onRemove={() => removePhoto('after')} language={language} />
          </div>
          <p className="photo-help">
            <Lightbulb size={18} />
            <span>
              <span>{copy.photoHelpBefore}</span>
              <br className="photo-help__break" />
              <span>{copy.photoHelpAsk}<a href="https://gemini.google.com/app" target="_blank" rel="noreferrer">Gemini</a>{copy.photoHelpAfter}</span>
            </span>
          </p>
          <div className="privacy-note">
            <LockKeyhole size={16} />
            <span><strong>{copy.privacyTitle}</strong><br className="privacy-note__break" /> {copy.privacyDesc}</span>
          </div>
          {error && <p className="studio-error" role="alert">{error}</p>}
          <div className="panel-footer">
            <button className="button button--primary" type="button" disabled={!photos.before || !photos.after} onClick={() => setStep(2)}>
              {copy.prepareButton} <ArrowLeft size={17} style={{ transform: 'rotate(180deg)' }} />
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="studio-panel studio-panel--settings">
          <div className="panel-heading">
            <div>
              <h3>{copy.panelSettingsTitle}</h3>
              <p>{copy.panelSettingsDesc}</p>
            </div>
            <button className="text-button" type="button" onClick={() => setStep(1)}>
              <ArrowLeft size={16} /> {copy.changePhotos}
            </button>
          </div>

          <div className="settings-layout">
            <div className="settings-main">
              <div className="setting-group recording-settings">
                <div className="recording-field recording-field--name">
                  <label className="setting-label" htmlFor="room-name"><Film size={17} /> {copy.roomNameLabel}</label>
                  <input
                    id="room-name"
                    className="room-name-input"
                    type="text"
                    maxLength={40}
                    value={settings.roomName}
                    placeholder={copy.roomNamePlaceholder}
                    onChange={(event) => updateSetting('roomName', event.target.value)}
                  />
                </div>
                <div className="recording-datetime">
                  <div className="recording-field">
                    <label className="setting-label" htmlFor="recording-date"><CalendarDays size={17} /> {copy.dateLabel}</label>
                    <input
                      id="recording-date"
                      className="room-name-input"
                      type="date"
                      value={settings.recordingDate}
                      onChange={(event) => updateSetting('recordingDate', event.target.value)}
                    />
                  </div>
                  <div className="recording-field">
                    <label className="setting-label" htmlFor="recording-time"><Clock3 size={17} /> {copy.timeLabel}</label>
                    <input
                      id="recording-time"
                      className="room-name-input"
                      type="time"
                      step={1}
                      value={settings.recordingTime}
                      onChange={(event) => updateSetting('recordingTime', event.target.value)}
                    />
                  </div>
                </div>
                <small className="setting-help recording-settings__help">{copy.recordingHelp}</small>
              </div>

              <fieldset className="setting-group">
                <legend className="setting-label"><WandSparkles size={17} /> {copy.creationModeLegend}</legend>
                <div className="creation-modes">
                  {([
                    { mode: 'standard' as const, title: copy.creationModeStandardTitle, desc: copy.creationModeStandardDesc, icon: '🧝' },
                    { mode: 'total' as const, title: copy.creationModeTotalTitle, desc: copy.creationModeTotalDesc, icon: '💥' },
                  ]).map((option) => (
                    <button
                      key={option.mode}
                      type="button"
                      className={`creation-mode ${creationMode === option.mode ? 'is-selected' : ''}`}
                      aria-pressed={creationMode === option.mode}
                      data-creation-mode={option.mode}
                      onClick={() => setCreationMode(option.mode)}
                    >
                      <span className="creation-mode__icon" aria-hidden="true">{option.icon}</span>
                      <strong>{option.title}</strong>
                      <small>{option.desc}</small>
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset className="setting-group">
                <legend className="setting-label"><Zap size={17} /> {copy.effectsLegend}</legend>
                <div className="toggle-list">
                  <label className="toggle-row">
                    <span className="toggle-list__icon"><Film size={18} /></span>
                    <span className="toggle-list__copy"><strong>{copy.monoTitle}</strong><small>{copy.monoDesc}</small></span>
                    <input type="checkbox" checked={settings.monochrome} onChange={(event) => updateSetting('monochrome', event.target.checked)} />
                    <span className="toggle-switch" />
                  </label>
                  <label className="toggle-row">
                    <span className="toggle-list__icon"><Zap size={18} /></span>
                    <span className="toggle-list__copy"><strong>{copy.pixelTitle}</strong><small>{copy.pixelDesc}</small></span>
                    <input type="checkbox" checked={settings.pixelated} onChange={(event) => updateSetting('pixelated', event.target.checked)} />
                    <span className="toggle-switch" />
                  </label>
                  <label className="toggle-row">
                    <span className="toggle-list__icon"><Sparkles size={18} /></span>
                    <span className="toggle-list__copy"><strong>{copy.errorsTitle}</strong><small>{copy.errorsDesc}</small></span>
                    <input type="checkbox" checked={settings.cameraErrors} onChange={(event) => updateSetting('cameraErrors', event.target.checked)} />
                    <span className="toggle-switch" />
                  </label>
                </div>
              </fieldset>
            </div>

            <div className="scene-column">
              <aside className="scene-summary">
                <span className="scene-summary__label">{copy.summaryLabel}</span>
                <label className="scene-music">
                  <span><Music2 size={17} /> {copy.sceneSoundtrack}</span>
                  <select value={musicTrack} onChange={(event) => onTrackChange(event.target.value as MusicSelection)}>
                    {MUSIC_TRACKS.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
                    <option value="none">{copy.musicNone}</option>
                  </select>
                </label>
                <div className="render-note">
                  <Clock3 size={17} />
                  <span>{copy.renderNote()}</span>
                </div>
                {!recordingSupported && <p className="support-warning">{copy.supportWarning}</p>}
                <span className="render-privacy"><LockKeyhole size={17} /> {copy.renderPrivacy}</span>
              </aside>
              <button
                className="button button--primary button--wide"
                type="button"
                disabled={!recordingSupported}
                onClick={() => void generateVideo()}
              >
                <WandSparkles size={18} /> {copy.recordButton}
              </button>
            </div>
          </div>
          {error && <p className="studio-error" role="alert">{error}</p>}
        </div>
      )}

      {step === 3 && (
        <div className="studio-panel studio-panel--result">
          {(status === 'preparing' || status === 'recording') && (
            <div className="recording-view">
              <div className="recording-heading">
                <div>
                  <span className="panel-kicker">{copy.recordingKicker}</span>
                  <h3>{status === 'preparing' ? copy.recordingPreparing : copy.recordingTitle}</h3>
                </div>
                <span className="recording-live"><span /> REC</span>
              </div>
              <div className="video-frame">
                <canvas ref={canvasRef} className="video-canvas" aria-label={copy.canvasAria} />
                {status === 'preparing' && <div className="canvas-loading"><LoaderCircle className="spin" size={30} /> {copy.canvasLoading}</div>}
              </div>
              <div className="recording-progress">
                <div className="recording-progress__meta">
                  <span>{status === 'preparing' ? copy.recordingLoadingMeta : copy.recordingActiveMeta}</span>
                  <strong>{Math.round(progress * 100)}%</strong>
                </div>
                <div className="progress-track"><span style={{ width: `${progress * 100}%` }} /></div>
                <button className="text-button text-button--muted" type="button" onClick={cancelRecording}><X size={15} /> {copy.cancelRecording}</button>
              </div>
            </div>
          )}

          {status === 'error' && (
            <div className="result-error">
              <span className="result-error__icon"><X size={28} /></span>
              <h3>{copy.errorHeading}</h3>
              <p>{error || copy.errorGeneric}</p>
              <button className="button button--primary" type="button" onClick={editSettings}><ArrowLeft size={17} /> {copy.errorBack}</button>
            </div>
          )}

          {status === 'done' && result && (
            <div className="result-view">
              <div className="result-heading">
                <div className="result-check"><CheckCircle2 size={28} /></div>
                <div><span className="panel-kicker">{copy.resultKicker}</span><h3>{copy.resultTitle}</h3><p>{copy.resultDesc}</p></div>
                <span className="format-badge">{result.extension.toUpperCase()}</span>
              </div>
              <div className="result-layout">
                <div className="video-frame video-frame--result">
                  <video controls playsInline src={result.url} onPlay={onVideoPlay} aria-label={copy.resultVideoAria} />
                </div>
                <div className="result-actions">
                  <span className="result-file"><Film size={16} /> elfocam-travesura.{result.extension}<small>{formatBytes(result.blob.size)} · {copy.resultSeconds(VIDEO_DURATION)}</small></span>
                  <a className="button button--primary button--wide" href={result.url} download={`elfocam-travesura.${result.extension}`}>
                    <Download size={18} /> {copy.downloadVideo}
                  </a>
                  <button className="button button--secondary button--wide" type="button" onClick={() => void shareVideo()}>
                    <Share2 size={18} /> {copy.shareMischief}
                  </button>
                  <div className="result-socials">
                    <span>{copy.socialsTag}</span>
                    <a href={INSTAGRAM_URL} target="_blank" rel="noreferrer" aria-label={copy.footerInstagramAria}><InstagramIcon size={18} /><span>{APP_HANDLE} #ElfoCam</span></a>
                  </div>
                  <div className="result-edit-links">
                    <button type="button" onClick={editSettings}>{copy.editSettings}</button>
                    <button type="button" onClick={resetStudio}><RotateCcw size={13} /> {copy.startOver}</button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <p className="studio-notice" aria-live="polite">{notice}</p>
    </div>
  )
}
