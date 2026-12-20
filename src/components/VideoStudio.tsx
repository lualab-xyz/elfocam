import type { ReactNode } from 'react'
import { Clapperboard, Sparkles, WandSparkles } from 'lucide-react'
import { getCopy } from '../i18n'
import type { AppMode, Language, MusicSelection } from '../types'
import { CreateStudio } from './CreateStudio'
import { SandboxStudio } from './SandboxStudio'
import type { MusicPlayerHandle } from './MusicPlayer'

interface VideoStudioProps {
  musicTrack: MusicSelection
  mode: AppMode
  onTrackChange: (track: MusicSelection) => void
  musicControls: ReactNode
  onGenerationStart: () => void
  onVideoPlay: () => void
  musicPlaying?: boolean
  onToggleMusic?: () => void
  onStepChange?: (step: 1 | 2 | 3) => void
  onModeChange?: (mode: AppMode) => void
  language: Language
  musicPlayerRef?: { current: MusicPlayerHandle | null }
}

export function VideoStudio(props: VideoStudioProps) {
  const { language, musicControls, mode, onModeChange, musicPlaying, onToggleMusic, musicPlayerRef, musicTrack, onTrackChange, ...createProps } = props
  const copy = getCopy(language)

  return (
    <section className="studio-section" id="crear" aria-labelledby="studio-title">
      <div className="section-heading section-heading--center">
        <span className="eyebrow"><WandSparkles size={15} /> {copy.studioEyebrow}</span>
        <h2 id="studio-title">{copy.studioTitleLead}<br />{copy.studioTitleEm}</h2>
        <p>{copy.studioDescription}</p>
      </div>

      {musicControls}

      <div className="studio-shell">
        <div className="mode-tabs" role="tablist" aria-label={copy.modeTabsAria}>
          <button
            type="button"
            role="tab"
            id="mode-tab-create"
            aria-selected={mode === 'create'}
            aria-controls="mode-panel-create"
            className={`mode-tab ${mode === 'create' ? 'is-active' : ''}`}
            onClick={() => onModeChange?.('create')}
          >
            <Clapperboard size={18} />
            <span>{copy.modeCreate}</span>
          </button>
          <button
            type="button"
            role="tab"
            id="mode-tab-play"
            aria-selected={mode === 'play'}
            aria-controls="mode-panel-play"
            className={`mode-tab ${mode === 'play' ? 'is-active' : ''}`}
            onClick={() => onModeChange?.('play')}
          >
            <Sparkles size={18} />
            <span>{copy.modePlay}</span>
          </button>
        </div>

        <div
          className="mode-panel"
          role="tabpanel"
          id="mode-panel-create"
          aria-labelledby="mode-tab-create"
          hidden={mode !== 'create'}
        >
          <CreateStudio {...createProps} language={language} musicTrack={musicTrack} onTrackChange={onTrackChange} />
        </div>
        <div
          className="mode-panel"
          role="tabpanel"
          id="mode-panel-play"
          aria-labelledby="mode-tab-play"
          hidden={mode !== 'play'}
        >
          <SandboxStudio language={language} musicTrack={musicTrack} onMusicTrackChange={onTrackChange} musicRate={1} onMusicRateChange={() => undefined} musicPlaying={musicPlaying} onMusicPlayingChange={onToggleMusic} musicPlayerRef={musicPlayerRef} />
        </div>
      </div>
    </section>
  )
}
