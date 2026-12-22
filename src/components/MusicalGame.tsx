import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Music2, RotateCcw, Smartphone, Star, Volume2 } from 'lucide-react'
import { getCopy } from '../i18n'
import type { Language } from '../types'
import { createMusicalAudioEngine, type MusicalAudioEngine } from '../lib/musicalAudio'
import {
  MUSICAL_KEYS,
  MUSICAL_SONGS,
  MUSICAL_WHITE_KEY_COUNT,
  findMusicalSong,
  noteAccessibleName,
  noteName,
  splitIntoChunks,
  type MusicalMode,
  type MusicalNote,
  type MusicalSong,
  type MusicalSongId,
} from '../lib/musicalData'

type Phase = 'idle' | 'playing' | 'input' | 'success' | 'song-complete'
type Mood = 'normal' | 'playing' | 'error' | 'success'
type FeedbackKind =
  | 'practice-prompt'
  | 'challenge-prompt'
  | 'free-prompt'
  | 'listening'
  | 'wrong'
  | 'challenge-wrong'
  | 'chunk-complete'
  | 'song-complete'

interface MusicalGameProps {
  language: Language
}

const BLACK_KEY_WIDTH_FACTOR = 0.64

function modeLabel(mode: MusicalMode, copy: ReturnType<typeof getCopy>): string {
  if (mode === 'practice') return copy.musicalModePractice
  if (mode === 'challenge') return copy.musicalModeChallenge
  return copy.musicalModeFree
}

function feedbackMessage(kind: FeedbackKind, copy: ReturnType<typeof getCopy>): string {
  switch (kind) {
    case 'listening': return copy.musicalPlayingPrompt
    case 'wrong': return copy.musicalWrong
    case 'challenge-wrong': return `${copy.musicalWrong} ${copy.musicalChallengeReset}`
    case 'chunk-complete': return copy.musicalChunkComplete
    case 'song-complete': return copy.musicalSongComplete
    case 'challenge-prompt': return copy.musicalChallengePrompt
    case 'free-prompt': return copy.musicalFreePrompt
    default: return copy.musicalPracticePrompt
  }
}

function ElfFigure({ mood, label }: { mood: Mood; label: string }) {
  return (
    <svg
      className={`musical-elf musical-elf--${mood}`}
      viewBox="0 0 120 112"
      role="img"
      aria-label={label}
      data-mood={mood}
    >
      <ellipse cx="60" cy="103" rx="33" ry="7" fill="#0b1226" opacity="0.35" />
      <path d="M26 72c-9 10-12 22-4 26 9 5 19-4 24-14" fill="#b91c1c" />
      <path d="M18 96c-4 3-5 7-2 9 5 3 11 1 14-3" fill="#15803d" />
      <rect x="34" y="55" width="52" height="42" rx="17" fill="#15803d" />
      <path d="M38 66h44v10H38z" fill="#166534" />
      <circle cx="60" cy="87" r="4" fill="#facc15" />
      <circle cx="60" cy="43" r="25" fill="#f6c9a5" />
      <path d="M35 38c-1-17 12-28 27-28 16 0 26 12 24 28-5-8-14-12-26-12-11 0-20 4-25 12Z" fill="#15803d" />
      <path d="M78 19c8-10 25-12 34-6-11 5-18 13-18 23-6-3-12-7-16-17Z" fill="#dc2626" />
      <circle cx="112" cy="13" r="6" fill="#fef3c7" />
      <path d="M34 45c3-6 9-8 14-5l-4 16c-6 0-11-4-10-11Z" fill="#f6c9a5" />
      <path d="M86 45c-3-6-9-8-14-5l4 16c6 0 11-4 10-11Z" fill="#f6c9a5" />
      <circle cx="51" cy="43" r="3" fill="#1e293b" />
      <circle cx="69" cy="43" r="3" fill="#1e293b" />
      <circle cx="52" cy="42" r="1" fill="#fff" />
      <circle cx="70" cy="42" r="1" fill="#fff" />
      <ellipse cx="60" cy="50" rx="4" ry="3" fill="#e88b78" />
      <path d="M52 56c5 5 11 5 16 0" fill="none" stroke="#7f1d1d" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M45 64c-3 0-5 2-5 5s2 5 5 5M75 64c3 0 5 2 5 5s-2 5-5 5" fill="none" stroke="#f6c9a5" strokeWidth="8" strokeLinecap="round" />
      <path d="M39 96c-4 4-5 9-1 12 5 3 11 0 13-5" fill="#f6c9a5" />
      <path d="M81 96c4 4 5 9 1 12-5 3-11 0-13-5" fill="#f6c9a5" />
      <path d="M26 108c-4 2-5 5-2 6 4 2 10 0 14-3l3-8c-5 3-10 4-15 5Z" fill="#15803d" />
      <path d="M94 108c4 2 5 5 2 6-4 2-10 0-14-3l-3-8c5 3 10 4 15 5Z" fill="#15803d" />
    </svg>
  )
}

export function MusicalGame({ language }: MusicalGameProps) {
  const copy = getCopy(language)
  const [mode, setMode] = useState<MusicalMode>('practice')
  const [songId, setSongId] = useState<MusicalSongId>(MUSICAL_SONGS[0].id)
  const [roundId, setRoundId] = useState(0)
  const [chunkIndex, setChunkIndex] = useState(0)
  const [step, setStep] = useState(0)
  const [phase, setPhase] = useState<Phase>('playing')
  const [mood, setMood] = useState<Mood>('playing')
  const [feedbackKind, setFeedbackKind] = useState<FeedbackKind>('listening')
  const [feedbackNonce, setFeedbackNonce] = useState(0)
  const [pressedMidi, setPressedMidi] = useState<number | null>(null)
  const [playingMidi, setPlayingMidi] = useState<number | null>(null)
  const [wrongMidi, setWrongMidi] = useState<number | null>(null)
  const [correctMidi, setCorrectMidi] = useState<number | null>(null)
  const [portrait, setPortrait] = useState(() => (
    typeof window !== 'undefined' ? window.matchMedia('(orientation: portrait)').matches : false
  ))

  const engineRef = useRef<MusicalAudioEngine | null>(null)
  const hasInteractedRef = useRef(false)
  const timersRef = useRef<number[]>([])
  const runTokenRef = useRef(0)
  const moodTimerRef = useRef<number | null>(null)

  const song = useMemo(() => findMusicalSong(songId), [songId])
  const chunks = useMemo(() => splitIntoChunks(song.notes, song.chunkLengths), [song])
  const activeChunk = useMemo(
    () => chunks[Math.min(chunkIndex, chunks.length - 1)] ?? [],
    [chunkIndex, chunks],
  )
  const totalNotes = song.notes.length

  const showFeedback = useCallback((kind: FeedbackKind) => {
    setFeedbackKind(kind)
    setFeedbackNonce((value) => value + 1)
  }, [])

  const clearMoodTimer = useCallback(() => {
    if (moodTimerRef.current !== null) {
      window.clearTimeout(moodTimerRef.current)
      moodTimerRef.current = null
    }
  }, [])

  const clearTimers = useCallback(() => {
    runTokenRef.current += 1
    timersRef.current.forEach((id) => window.clearTimeout(id))
    timersRef.current = []
    clearMoodTimer()
  }, [clearMoodTimer])

  const schedule = useCallback((delay: number, action: () => void) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((timerId) => timerId !== id)
      action()
    }, delay)
    timersRef.current.push(id)
    return id
  }, [])

  const unlockAudio = useCallback(() => {
    hasInteractedRef.current = true
    engineRef.current?.resume()
  }, [])

  const setTemporaryMood = useCallback((nextMood: Mood, duration: number) => {
    clearMoodTimer()
    setMood(nextMood)
    moodTimerRef.current = window.setTimeout(() => {
      moodTimerRef.current = null
      setMood('normal')
    }, duration)
  }, [clearMoodTimer])

  const playChunk = useCallback((index: number, targetSong: MusicalSong) => {
    clearTimers()
    const token = runTokenRef.current
    const targetChunks = splitIntoChunks(targetSong.notes, targetSong.chunkLengths)
    const chunk = targetChunks[index] ?? []
    setPhase('playing')
    setMood('playing')
    setStep(0)
    setWrongMidi(null)
    setCorrectMidi(null)
    setPressedMidi(null)
    setPlayingMidi(null)
    showFeedback('listening')

    let elapsed = 90
    chunk.forEach((note: MusicalNote) => {
      const startDelay = elapsed
      schedule(startDelay, () => {
        if (token !== runTokenRef.current) return
        setPlayingMidi(note.midi)
        if (hasInteractedRef.current) engineRef.current?.note(note.midi, note.duration)
        schedule(Math.max(150, note.duration * 1000 * 0.82), () => {
          if (token !== runTokenRef.current) return
          setPlayingMidi((current) => (current === note.midi ? null : current))
        })
      })
      elapsed += note.duration * 1000 + 80
    })

    schedule(elapsed + 90, () => {
      if (token !== runTokenRef.current) return
      setPlayingMidi(null)
      setPhase('input')
      setMood('normal')
      showFeedback('practice-prompt')
    })
  }, [clearTimers, schedule, showFeedback])

  useEffect(() => {
    const engine = createMusicalAudioEngine()
    engineRef.current = engine
    return () => {
      runTokenRef.current += 1
      timersRef.current.forEach((id) => window.clearTimeout(id))
      timersRef.current = []
      if (moodTimerRef.current !== null) {
        window.clearTimeout(moodTimerRef.current)
        moodTimerRef.current = null
      }
      engine.dispose()
      if (engineRef.current === engine) engineRef.current = null
    }
  }, [])

  useEffect(() => {
    window.addEventListener('pointerdown', unlockAudio, true)
    window.addEventListener('keydown', unlockAudio, true)
    return () => {
      window.removeEventListener('pointerdown', unlockAudio, true)
      window.removeEventListener('keydown', unlockAudio, true)
    }
  }, [unlockAudio])

  useEffect(() => {
    const media = window.matchMedia('(orientation: portrait)')
    const sync = () => setPortrait(media.matches)
    sync()
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])

  useEffect(() => {
    clearTimers()
    setChunkIndex(0)
    setStep(0)
    setWrongMidi(null)
    setCorrectMidi(null)
    setPressedMidi(null)
    setPlayingMidi(null)
    setPhase('input')
    setMood('normal')
    if (mode === 'practice') {
      playChunk(0, findMusicalSong(songId))
    } else if (mode === 'challenge') {
      showFeedback('challenge-prompt')
    } else {
      setPhase('idle')
      showFeedback('free-prompt')
    }
    return () => {
      clearTimers()
    }
  }, [mode, songId, roundId, clearTimers, playChunk, showFeedback])

  const handleKey = useCallback((midi: number) => {
    unlockAudio()
    const engine = engineRef.current

    if (mode === 'free') {
      engine?.note(midi, 0.36)
      setPressedMidi(midi)
      schedule(170, () => setPressedMidi((current) => (current === midi ? null : current)))
      setTemporaryMood('playing', 260)
      return
    }

    if (phase !== 'input') return

    if (mode === 'practice') {
      const expected = activeChunk[step]
      if (!expected) return
      engine?.note(midi, Math.min(0.36, expected.duration))
      setPressedMidi(midi)
      schedule(170, () => setPressedMidi((current) => (current === midi ? null : current)))

      if (midi === expected.midi) {
        clearMoodTimer()
        setWrongMidi(null)
        setCorrectMidi(midi)
        schedule(260, () => setCorrectMidi((current) => (current === midi ? null : current)))
        const nextStep = step + 1
        if (nextStep < activeChunk.length) {
          setStep(nextStep)
          setMood('normal')
          showFeedback((feedbackKind === 'wrong' || feedbackKind === 'chunk-complete') ? 'practice-prompt' : feedbackKind)
          return
        }
        setStep(nextStep)
        if (chunkIndex >= chunks.length - 1) {
          setPhase('song-complete')
          setMood('success')
          clearMoodTimer()
          showFeedback('song-complete')
          engine?.success()
          return
        }
        setPhase('success')
        setMood('success')
        showFeedback('chunk-complete')
        engine?.success()
        const nextChunk = chunkIndex + 1
        schedule(950, () => {
          setChunkIndex(nextChunk)
          playChunk(nextChunk, song)
        })
        return
      }

      engine?.error()
      setWrongMidi(midi)
      setCorrectMidi(null)
      setTemporaryMood('error', 650)
      showFeedback('wrong')
      return
    }

    const expected = song.notes[step]
    if (!expected) return
    engine?.note(midi, 0.3)
    setPressedMidi(midi)
    schedule(170, () => setPressedMidi((current) => (current === midi ? null : current)))

    if (midi === expected.midi) {
      clearMoodTimer()
      setWrongMidi(null)
      setCorrectMidi(midi)
      schedule(240, () => setCorrectMidi((current) => (current === midi ? null : current)))
      const nextStep = step + 1
      if (nextStep >= totalNotes) {
        setStep(nextStep)
        setPhase('song-complete')
        setMood('success')
        showFeedback('song-complete')
        engine?.success()
        return
      }
      setStep(nextStep)
      setMood('normal')
      showFeedback(feedbackKind === 'challenge-wrong' ? 'challenge-prompt' : feedbackKind)
      return
    }

    engine?.error()
    setWrongMidi(midi)
    setCorrectMidi(null)
    setStep(0)
    setTemporaryMood('error', 650)
    showFeedback('challenge-wrong')
  }, [
    activeChunk,
    chunkIndex,
    chunks.length,
    clearMoodTimer,
    feedbackKind,
    mode,
    phase,
    playChunk,
    schedule,
    setTemporaryMood,
    showFeedback,
    song,
    step,
    totalNotes,
    unlockAudio,
  ])

  const changeMode = (nextMode: MusicalMode) => {
    if (nextMode === mode) return
    setMode(nextMode)
  }

  const changeSong = (nextSong: MusicalSongId) => {
    if (nextSong === songId) return
    setSongId(nextSong)
  }

  const repeatOrRestart = () => {
    if (mode === 'free') return
    unlockAudio()
    setRoundId((value) => value + 1)
  }

  const listenAgain = () => {
    if (mode !== 'practice' || phase !== 'input') return
    unlockAudio()
    playChunk(chunkIndex, song)
  }

  const hintMidis = useMemo(() => {
    const hints = new Set<number>()
    if (mode === 'practice') {
      activeChunk.forEach((note) => hints.add(note.midi))
    } else if (mode === 'challenge' && song.notes.length > 0) {
      hints.add(song.notes[0].midi)
    }
    return hints
  }, [activeChunk, mode, song.notes])

  const expectedNote = mode === 'practice'
    ? (phase === 'input' ? activeChunk[step] : undefined)
    : mode === 'challenge'
      ? (phase === 'input' ? song.notes[step] : undefined)
      : undefined
  const expectedMidi = expectedNote?.midi
  const nextMidi = mode === 'practice'
    ? (phase === 'input' ? activeChunk[step]?.midi : undefined)
    : mode === 'challenge'
      ? (phase === 'input' && step === 0 ? song.notes[0]?.midi : undefined)
      : undefined

  let progressText = copy.musicalFreeBadge
  let progressValue = 'free'
  if (mode === 'practice') {
    const notePosition = Math.min(step + 1, activeChunk.length)
    const completedNotes = chunks
      .slice(0, chunkIndex)
      .reduce((total, chunk) => total + chunk.length, 0)
    progressText = `${copy.musicalProgressChunk} ${chunkIndex + 1} ${copy.musicalProgressOf} ${chunks.length} · ${copy.musicalProgressNote} ${notePosition} ${copy.musicalProgressOf} ${activeChunk.length}`
    progressValue = `${completedNotes + Math.min(step, activeChunk.length)}/${totalNotes}`
  } else if (mode === 'challenge') {
    const notePosition = Math.min(step + 1, totalNotes)
    progressText = `${copy.musicalProgressNote} ${notePosition} ${copy.musicalProgressOf} ${totalNotes}`
    progressValue = `${Math.min(step, totalNotes)}/${totalNotes}`
  }

  const restartLabel = phase === 'song-complete' && mode !== 'free' ? copy.musicalRepeat : copy.musicalRestart
  const message = feedbackMessage(feedbackKind, copy)

  return (
    <section
      className={`musical-page musical-page--${mode} musical-page--${phase}`}
      aria-label={copy.musicalPageTitle}
      data-mode={mode}
      data-song={mode === 'free' ? 'free' : songId}
      data-phase={phase}
      data-chunk-index={mode === 'practice' ? chunkIndex : 0}
      data-chunk-total={mode === 'practice' ? chunks.length : 0}
      data-step={mode === 'free' ? 0 : step}
      data-progress={progressValue}
      data-expected-midi={expectedMidi ?? ''}
      data-mood={mood}
      data-feedback={feedbackKind}
    >
      <div className="musical-shell" inert={portrait} aria-hidden={portrait || undefined}>
        <div className="musical-toolbar">
          <div className="musical-modes" role="group" aria-label={copy.musicalModesLabel}>
            {(['practice', 'challenge', 'free'] as const).map((candidate) => (
              <button
                key={candidate}
                type="button"
                className={`musical-mode musical-mode--${candidate}${mode === candidate ? ' is-active' : ''}`}
                aria-pressed={mode === candidate}
                onClick={() => changeMode(candidate)}
              >
                {modeLabel(candidate, copy)}
              </button>
            ))}
          </div>

          {mode !== 'free' ? (
            <label className="musical-song">
              <Music2 size={15} aria-hidden="true" />
              <span className="musical-song__label">{copy.musicalSongLabel}</span>
              <select
                aria-label={copy.musicalSongLabel}
                value={songId}
                onChange={(event) => changeSong(event.target.value as MusicalSongId)}
              >
                {MUSICAL_SONGS.map((item) => (
                  <option key={item.id} value={item.id}>{item.title[language]}</option>
                ))}
              </select>
            </label>
          ) : (
            <span className="musical-free-badge">{copy.musicalFreeBadge}</span>
          )}

          <div className="musical-actions">
            <button
              className="musical-action musical-action--listen"
              type="button"
              onClick={listenAgain}
              disabled={mode !== 'practice' || phase !== 'input'}
              aria-label={copy.musicalListen}
              title={copy.musicalListen}
            >
              <Volume2 size={16} aria-hidden="true" />
              <span className="musical-btn__label">{copy.musicalListen}</span>
            </button>
            <button
              className="musical-action musical-action--restart"
              type="button"
              onClick={repeatOrRestart}
              disabled={mode === 'free'}
              aria-label={restartLabel}
              title={restartLabel}
            >
              <RotateCcw size={16} aria-hidden="true" />
              <span className="musical-btn__label">{restartLabel}</span>
            </button>
          </div>
        </div>

        <div className="musical-status">
          <p className="musical-feedback" role="status" aria-live="polite" aria-atomic="true">
            <span key={feedbackNonce}>{message}</span>
          </p>
          <span className="musical-progress">{progressText}</span>
        </div>

        <div className="musical-stage">
          <div className="musical-piano">
            <div className="musical-piano__top">
              <div className="musical-garland" aria-hidden="true">
                {Array.from({ length: 18 }, (_, index) => (
                  <span key={index} style={{ animationDelay: `${(index % 6) * 0.18}s` }} />
                ))}
              </div>
              <ElfFigure mood={mood} label={copy.musicalElfAria} />
              <div className="musical-piano__ornament" aria-hidden="true">
                <Star size={16} fill="currentColor" />
                <span>♪</span>
                <Star size={13} fill="currentColor" />
              </div>
              <div className="musical-piano__wood" aria-hidden="true" />
            </div>

            <div className="musical-keys" role="group" aria-label={copy.musicalKeyboardAria}>
              {MUSICAL_KEYS.map((key) => {
                const isHint = hintMidis.has(key.midi)
                const isNext = nextMidi === key.midi
                const isError = wrongMidi === key.midi
                const isCorrect = correctMidi === key.midi
                const isPlaying = playingMidi === key.midi
                const isPressed = pressedMidi === key.midi
                const marker = isError ? '✕' : isCorrect ? '✓' : isPlaying ? '♪' : isNext ? '▶' : isHint ? '•' : ''
                const classes = [
                  'musical-key',
                  `musical-key--${key.color}`,
                  isHint ? 'is-hint' : '',
                  isNext ? 'is-next' : '',
                  isError ? 'is-error' : '',
                  isCorrect ? 'is-correct' : '',
                  isPlaying ? 'is-playing' : '',
                  isPressed ? 'is-pressed' : '',
                ].filter(Boolean).join(' ')
                const style: CSSProperties = key.color === 'white'
                  ? { flex: '1 1 0' }
                  : {
                      left: `${(key.boundary / MUSICAL_WHITE_KEY_COUNT) * 100}%`,
                      width: `${(100 / MUSICAL_WHITE_KEY_COUNT) * BLACK_KEY_WIDTH_FACTOR}%`,
                    }
                return (
                  <button
                    key={key.midi}
                    type="button"
                    className={classes}
                    style={style}
                    data-key-midi={key.midi}
                    data-key-color={key.color}
                    data-key-name={noteName(key.midi, language)}
                    aria-label={`${copy.musicalKeyPrefix} ${noteAccessibleName(key.midi, language)}`}
                    aria-pressed={isPressed}
                    onPointerDown={(event) => {
                      event.preventDefault()
                      handleKey(key.midi)
                    }}
                    onClick={(event) => {
                      if (event.detail === 0) handleKey(key.midi)
                    }}
                  >
                    {key.color === 'white' && <span className="musical-key__name">{noteName(key.midi, language)}</span>}
                    <span className="musical-key__marker" aria-hidden="true">{marker}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      {portrait && (
        <div className="musical-rotate" role="dialog" aria-modal="true" aria-labelledby="musical-rotate-title">
          <span className="musical-rotate__icon" aria-hidden="true"><Smartphone size={38} /></span>
          <strong id="musical-rotate-title">{copy.musicalRotateTitle}</strong>
          <p>{copy.musicalRotateBody}</p>
        </div>
      )}
    </section>
  )
}
