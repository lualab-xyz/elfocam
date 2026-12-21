import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Music2, Pause, Play } from 'lucide-react'
import { getCopy } from '../i18n'
import { MUSIC_TRACKS, findMusicTrack, musicUrl } from '../lib/audioAssets'
import type { Language, MusicRate, MusicSelection } from '../types'

export interface MusicPlayerHandle {
  pause: () => void
  toggle: () => void
  setPlaying: (playing: boolean) => void
  selectTrack: (track: MusicSelection) => void
  getAudioElement: () => HTMLAudioElement | null
}

interface MusicPlayerProps {
  track: MusicSelection
  rate: MusicRate
  silent?: boolean
  floating?: boolean
  concealed?: boolean
  blocked?: boolean
  onTrackChange: (track: MusicSelection) => void
  onPlayingChange?: (playing: boolean) => void
  language: Language
}

type MusicError = 'autoplay' | 'start' | 'load' | null

export const MusicPlayer = forwardRef<MusicPlayerHandle, MusicPlayerProps>(function MusicPlayer(
  { track, rate, silent = false, floating = false, concealed = false, blocked = false, onTrackChange, onPlayingChange, language },
  ref,
) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const playButtonRef = useRef<HTMLButtonElement>(null)
  const resumeAfterChangeRef = useRef(false)
  const autoplayPendingRef = useRef(false)
  const initialAutoplayRef = useRef(true)
  const silentRef = useRef(silent)
  const blockedRef = useRef(blocked)
  const wasPlayingBeforeSilentRef = useRef(false)
  const [playing, setIsPlaying] = useState(false)
  const [error, setError] = useState<MusicError>(null)
  const [footerSlot, setFooterSlot] = useState<HTMLElement | null>(null)
  const selectedTrack = findMusicTrack(track)
  const copy = getCopy(language)

  const pause = useCallback(() => {
    autoplayPendingRef.current = false
    resumeAfterChangeRef.current = false
    audioRef.current?.pause()
  }, [])

  const attemptPlayback = useCallback(async (restart = false) => {
    const audio = audioRef.current
    if (!audio || track === 'none' || silentRef.current || blockedRef.current) return
    if (restart) audio.currentTime = 0
    audio.playbackRate = rate
    audio.defaultPlaybackRate = rate
    setError(null)
    try {
      await audio.play()
      autoplayPendingRef.current = false
    } catch (playbackError) {
      if (blockedRef.current) return
      autoplayPendingRef.current = true
      setIsPlaying(false)
      setError(playbackError instanceof DOMException && playbackError.name === 'NotAllowedError'
        ? 'autoplay'
        : 'start')
    }
  }, [rate, track])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.playbackRate = rate
    audio.defaultPlaybackRate = rate
  }, [rate, track])

  useEffect(() => {
    blockedRef.current = blocked
    if (!blocked) return
    autoplayPendingRef.current = false
    resumeAfterChangeRef.current = false
    wasPlayingBeforeSilentRef.current = false
    audioRef.current?.pause()
    setError(null)
  }, [blocked])

  useEffect(() => {
    silentRef.current = silent
    const audio = audioRef.current
    if (!audio) return
    if (silent) {
      if (!audio.paused) wasPlayingBeforeSilentRef.current = true
      audio.pause()
      autoplayPendingRef.current = false
      setError(null)
      return
    }
    if (wasPlayingBeforeSilentRef.current) {
      wasPlayingBeforeSilentRef.current = false
      void attemptPlayback()
    }
  }, [silent, attemptPlayback])

  useEffect(() => {
    const audio = audioRef.current
    const shouldPlay = !silent && (initialAutoplayRef.current || resumeAfterChangeRef.current)
    initialAutoplayRef.current = false
    resumeAfterChangeRef.current = false
    if (!audio || track === 'none') {
      autoplayPendingRef.current = false
      audio?.pause()
      return
    }
    if (shouldPlay) void attemptPlayback(true)
  }, [track, attemptPlayback, silent])

  useEffect(() => {
    if (track === 'none' || silent) return
    const unlock = (event: Event) => {
      if (!autoplayPendingRef.current || silentRef.current || blockedRef.current) return
      if (event.target instanceof Node && playButtonRef.current?.contains(event.target)) return
      void attemptPlayback()
    }
    document.addEventListener('click', unlock)
    document.addEventListener('keydown', unlock)
    return () => {
      document.removeEventListener('click', unlock)
      document.removeEventListener('keydown', unlock)
    }
  }, [attemptPlayback, track, silent])

  useEffect(() => () => audioRef.current?.pause(), [])

  useEffect(() => {
    if (floating) return
    const footer = document.querySelector('.site-footer')
    const slot = document.querySelector<HTMLElement>('.footer-music__controls')
    if (!footer || !slot) return
    const observer = new IntersectionObserver(([entry]) => {
      setFooterSlot(entry.isIntersecting ? slot : null)
    })
    observer.observe(footer)
    return () => observer.disconnect()
  }, [floating])

  const changeTrack = useCallback((next: MusicSelection) => {
    const audio = audioRef.current
    resumeAfterChangeRef.current = !silent && !blockedRef.current && next !== 'none' && Boolean(audio && (!audio.paused || autoplayPendingRef.current))
    autoplayPendingRef.current = false
    audio?.pause()
    setError(null)
    onTrackChange(next)
  }, [onTrackChange, silent])

  const togglePlayback = useCallback(async () => {
    const audio = audioRef.current
    if (!audio || track === 'none' || silent || blockedRef.current) return
    if (!audio.paused) {
      pause()
      return
    }
    autoplayPendingRef.current = false
    await attemptPlayback()
  }, [attemptPlayback, pause, silent, track])

  const setPlayback = useCallback(async (next: boolean) => {
    const audio = audioRef.current
    if (!audio || track === 'none' || silent || blockedRef.current) return
    if (!next) {
      pause()
      return
    }
    if (!audio.paused) return
    autoplayPendingRef.current = false
    await attemptPlayback()
  }, [attemptPlayback, pause, silent, track])

  useImperativeHandle(ref, () => ({
    pause,
    toggle: () => { void togglePlayback() },
    setPlaying: (next) => { void setPlayback(next) },
    selectTrack: (next) => changeTrack(next),
    getAudioElement: () => audioRef.current,
  }), [pause, togglePlayback, changeTrack, setPlayback])

  useEffect(() => {
    onPlayingChange?.(playing)
  }, [playing, onPlayingChange])

  const activeFooterSlot = floating ? null : footerSlot
  const controls = (
    <>
      <div className={`music-dock${activeFooterSlot ? ' music-dock--footer' : ''}${floating ? ' music-dock--floating' : ''}`}>
        <label className="music-player__select">
          <Music2 size={17} aria-hidden="true" />
          <span className="sr-only">{copy.musicSelectLabel}</span>
          <select aria-label={copy.musicSelectLabel} value={track} onChange={(event) => changeTrack(event.target.value as MusicSelection)}>
            {MUSIC_TRACKS.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
          </select>
        </label>
        <button
          ref={playButtonRef}
          className="music-player__play"
          type="button"
          onClick={() => void togglePlayback()}
          disabled={track === 'none' || silent || blocked}
          aria-label={playing ? copy.musicPauseLabel : copy.musicPlayLabel}
          title={playing ? copy.musicPauseLabel : copy.musicPlayLabel}
        >
          {playing ? <Pause size={19} fill="currentColor" /> : <Play size={19} fill="currentColor" />}
        </button>
      </div>
      {error && (
        <p className={`music-player__error${activeFooterSlot ? ' music-player__error--footer' : ''}${floating ? ' music-player__error--floating' : ''}`} role="alert">
          {error === 'autoplay' ? copy.musicErrorAutoplay : error === 'start' ? copy.musicErrorStart : copy.musicErrorLoad}
        </p>
      )}
    </>
  )

  return (
    <section className="music-player" aria-label={copy.musicAria}>
      <audio
        ref={audioRef}
        className="music-player__audio"
        src={selectedTrack ? musicUrl(selectedTrack) : undefined}
        loop
        preload="auto"
        aria-hidden="true"
        onPlay={(event) => {
          autoplayPendingRef.current = false
          setIsPlaying(!event.currentTarget.paused)
          setError(null)
        }}
        onPause={(event) => setIsPlaying(!event.currentTarget.paused)}
        onError={() => {
          setIsPlaying(false)
          if (track !== 'none') setError('load')
        }}
      />
      {!concealed && (floating ? controls : activeFooterSlot ? createPortal(controls, activeFooterSlot) : controls)}
    </section>
  )
})
