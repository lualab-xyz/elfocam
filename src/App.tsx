import { useEffect, useRef, useState, type MouseEvent } from 'react'
import {
  ArrowLeft,
  CircleHelp,
  Clapperboard,
  ExternalLink,
  Gamepad2,
  LockKeyhole,
  Music2,
  Piano,
  ShieldCheck,
  Smartphone,
  Snowflake,
  Sparkles,
  Star,
  WandSparkles,
} from 'lucide-react'
import './App.css'
import { BrandCamera } from './components/BrandCamera'
import { CreateStudio } from './components/CreateStudio'
import { MusicalGame } from './components/MusicalGame'
import { MusicPlayer } from './components/MusicPlayer'
import type { MusicPlayerHandle } from './components/MusicPlayer'
import { SandboxStudio } from './components/SandboxStudio'
import { getCopy, HUD_MONTHS, persistLanguage, readStoredLanguage } from './i18n'
import { findMusicTrack, randomMusicTrack } from './lib/audioAssets'
import { assetUrl } from './lib/assets'
import { REPOSITORY_URL } from './types'
import type { Language, MusicRate, MusicSelection } from './types'

type AppView = 'landing' | 'hub' | 'create' | 'snap' | 'musical' | 'help'

const ROUTES: Record<AppView, string> = {
  landing: '#/',
  hub: '#/juegos',
  create: '#/crear',
  snap: '#/snap',
  musical: '#/musical',
  help: '#/ayuda',
}

function viewFromHash(hash: string): AppView {
  const clean = hash.replace(/^#\/?/, '').replace(/\/$/, '')
  if (clean === 'juegos') return 'hub'
  if (clean === 'crear') return 'create'
  if (clean === 'snap') return 'snap'
  if (clean === 'musical') return 'musical'
  if (clean === 'ayuda') return 'help'
  return 'landing'
}

function Brand() {
  return (
    <span className="brand">
      <span className="brand__mark"><BrandCamera /></span>
      <span className="brand__name">Elfo<span>Cam</span></span>
      <span className="brand__beta">BETA</span>
    </span>
  )
}

function App() {
  const [view, setView] = useState<AppView>(() => viewFromHash(window.location.hash))
  const [language, setLanguage] = useState<Language>(() => readStoredLanguage())
  const [musicTrack, setMusicTrack] = useState<MusicSelection>(() => randomMusicTrack().id)
  const [musicStep, setMusicStep] = useState<1 | 2 | 3>(1)
  const [musicPlaying, setMusicPlaying] = useState(false)
  const [snapMusicRate, setSnapMusicRate] = useState<MusicRate>(1.5)
  const mainRef = useRef<HTMLElement>(null)
  const musicPlayerRef = useRef<MusicPlayerHandle>(null)
  const selectedMusic = findMusicTrack(musicTrack)
  const copy = getCopy(language)
  const musicRate: MusicRate = view === 'snap' ? snapMusicRate : (view === 'create' && musicStep === 2 ? 1.5 : 1)
  const musicSilent = view === 'create' && musicStep === 3
  const musicConcealed = view === 'snap' || view === 'musical'
  const musicBlocked = view === 'musical'
  const isGameView = view === 'create' || view === 'snap' || view === 'musical'

  useEffect(() => {
    const sync = () => setView(viewFromHash(window.location.hash))
    const valid = Object.values(ROUTES).includes(window.location.hash)
    if (!valid) window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${ROUTES.landing}`)
    sync()
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
    mainRef.current?.focus({ preventScroll: true })
  }, [view])

  useEffect(() => {
    persistLanguage(language)
    document.documentElement.lang = language
    document.title = copy.metaTitle
    document.querySelector('meta[name="description"]')?.setAttribute('content', copy.metaDescription)
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', copy.metaOgTitle)
    document.querySelector('meta[property="og:description"]')?.setAttribute('content', copy.metaOgDescription)
  }, [language, copy])

  const navigate = (target: AppView) => (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault()
    if (window.location.hash === ROUTES[target]) {
      setView(target)
      window.scrollTo({ top: 0, behavior: 'auto' })
      return
    }
    window.location.hash = ROUTES[target]
  }

  const goBackFromHelp = () => {
    if (window.history.length > 1) window.history.back()
    else window.location.hash = ROUTES.hub
  }

  const languageFlags = (
    <div className="language-flags" role="group" aria-label={copy.languageLabel}>
      <button type="button" aria-label={copy.languageSpanish} aria-pressed={language === 'es'} onClick={() => setLanguage('es')}><span aria-hidden="true">🇪🇸</span></button>
      <button type="button" aria-label={copy.languageEnglish} aria-pressed={language === 'en'} onClick={() => setLanguage('en')}><span aria-hidden="true">🇬🇧</span></button>
    </div>
  )

  const gameTitle = view === 'create'
    ? { kicker: copy.createPageKicker, title: copy.createPageTitle }
    : view === 'snap'
      ? { kicker: copy.snapPageKicker, title: copy.snapPageTitle }
      : { kicker: copy.musicalPageKicker, title: copy.musicalPageTitle }

  return (
    <div className={`app-shell view-shell view--${view}`}>
      <header className={`site-header app-header${isGameView ? ' app-header--game' : ''}`}>
        {isGameView ? (
          <>
            <a className="game-back" href={ROUTES.hub} onClick={navigate('hub')} aria-label={copy.hubBack} title={copy.hubBack}>
              <ArrowLeft size={20} />
            </a>
            <a className="brand-link" href={ROUTES.hub} onClick={navigate('hub')} aria-label={copy.brandAria}><Brand /></a>
            <div className="app-header__game-title">
              <span>{gameTitle.kicker}</span>
              <strong>{gameTitle.title}</strong>
            </div>
          </>
        ) : (
          <>
            <a className="brand-link" href={ROUTES.landing} onClick={navigate('landing')} aria-label={copy.brandAria}><Brand /></a>
            <div className="app-header__actions">
              {languageFlags}
              <a
                className={`header-help${view === 'help' ? ' is-current' : ''}`}
                href={ROUTES.help}
                onClick={navigate('help')}
                aria-label={copy.hubHelpOpen}
                aria-current={view === 'help' ? 'page' : undefined}
                title={copy.hubHelpOpen}
              >
                <CircleHelp size={20} />
              </a>
              {view === 'help' && (
                <button
                  className="header-back-mobile"
                  type="button"
                  onClick={goBackFromHelp}
                  aria-label={copy.helpBack}
                  title={copy.helpBack}
                >
                  <ArrowLeft size={20} />
                </button>
              )}
            </div>
          </>
        )}
      </header>

      <main ref={mainRef} tabIndex={-1} className={`app-main app-main--${view}`}>
        {view === 'landing' && (
          <section className="hero landing-hero" id="inicio">
            <div className="hero__glow hero__glow--one" /><div className="hero__glow hero__glow--two" />
            <Snowflake className="hero-snow hero-snow--one" size={25} /><Snowflake className="hero-snow hero-snow--two" size={18} />
            <Star className="hero-star hero-star--one" size={19} fill="currentColor" /><Star className="hero-star hero-star--two" size={13} fill="currentColor" />
            <div className="hero__copy">
              <div className="hero-eyebrow"><span /> {copy.heroEyebrow}</div>
              <h1>{copy.heroTitleLine1}<br />{copy.heroTitleBeforeEm}<em>{copy.heroTitleEm}</em><br />{copy.heroTitleLine3Before}<span>{copy.heroTitleSpan}</span></h1>
              <p>{copy.heroDescription}</p>
              <div className="hero__actions">
                <a className="button button--primary button--large landing-play" href={ROUTES.hub} onClick={navigate('hub')}>
                  <Gamepad2 size={20} /> {copy.landingPlayCta}
                </a>
              </div>
              <div className="hero__trust">
                <span><Smartphone size={15} /> {copy.heroTrustMobile}</span>
                <span><LockKeyhole size={15} /> {copy.heroTrustPrivate}</span>
                <span><Sparkles size={15} /> {copy.heroTrustFree}</span>
              </div>
            </div>

            <div className="hero__visual" aria-label={copy.heroVisualAria}>
              <div className="hero-camera-card">
                <div className="camera-card__top"><span><span className="rec-dot" /> REC</span><span>ELFOCAM · NIGHT VISION</span></div>
                <div className="camera-card__screen">
                  <img className="camera-card__room" src={assetUrl('samples/room-before.svg')} alt={copy.heroRoomAlt} />
                  <div className="camera-card__tint" /><div className="camera-card__scanlines" />
                  <div className="smoke smoke--one" /><div className="smoke smoke--two" /><div className="smoke smoke--three" />
                  <div className="detection-box"><span>{copy.cameraMotion}</span></div>
                  <img className="camera-card__elf" src={assetUrl('sprites/elves/boy-04.png')} alt={copy.heroElfAlt} />
                  <span className="camera-card__time">18 {HUD_MONTHS[language][11]}&nbsp;&nbsp; 03:17:08</span>
                  <span className="camera-card__corner camera-card__corner--tl" /><span className="camera-card__corner camera-card__corner--br" />
                </div>
                <div className="camera-card__bottom"><span>{copy.cameraRoomLabel}</span><span className="signal-bars"><i /><i /><i /><i /></span></div>
              </div>
              <div className="caught-sticker"><span>{copy.caughtTitle}</span><small>{copy.caughtSub}</small></div>
              <div className="magic-note"><span><Sparkles size={18} /></span><div><strong>{copy.magicTitle}</strong><small>{copy.magicSub}</small></div></div>
              <div className="hero-tape">{copy.heroTape}</div>
            </div>
          </section>
        )}

        {view === 'landing' && (
          <div className="magic-strip">
            {[0, 1].map((group) => (
              <div className="magic-strip__group" key={group} aria-hidden={group === 1 || undefined}>
                <span>{copy.stripElves}</span><Star size={13} fill="currentColor" />
                <span>{copy.stripCamera}</span><Star size={13} fill="currentColor" />
                <span>{copy.stripSmoke}</span><Star size={13} fill="currentColor" />
                <span>{copy.stripMemories}</span><Star size={13} fill="currentColor" />
              </div>
            ))}
          </div>
        )}

        {view === 'hub' && (
          <section className="hub-view" aria-labelledby="hub-title">
            <header className="hub-heading">
              <span className="eyebrow"><Sparkles size={15} /> {copy.hubEyebrow}</span>
              <h1 id="hub-title">{copy.hubTitle}</h1>
              <p>{copy.hubDescription}</p>
            </header>
            <div className="hub-grid">
              <a className="hub-card hub-card--active hub-card--create" href={ROUTES.create} onClick={navigate('create')} aria-label={copy.hubPlayLabel(copy.hubCreateTitle)}>
                <span className="hub-card__icon"><Clapperboard size={26} /></span>
                <span className="hub-card__badge">{copy.hubAvailable}</span>
                <strong>{copy.hubCreateTitle}</strong>
                <span className="hub-card__desc">{copy.hubCreateDesc}</span>
                <span className="hub-card__cta"><WandSparkles size={16} /> {copy.landingPlayCta}</span>
              </a>
              <a className="hub-card hub-card--active hub-card--snap" href={ROUTES.snap} onClick={navigate('snap')} aria-label={copy.hubPlayLabel(copy.hubSnapTitle)}>
                <span className="hub-card__icon"><Gamepad2 size={26} /></span>
                <span className="hub-card__badge">{copy.hubAvailable}</span>
                <strong>{copy.hubSnapTitle}</strong>
                <span className="hub-card__desc">{copy.hubSnapDesc}</span>
                <span className="hub-card__cta"><Sparkles size={16} /> {copy.landingPlayCta}</span>
              </a>
              <a className="hub-card hub-card--active hub-card--musical" href={ROUTES.musical} onClick={navigate('musical')} aria-label={copy.hubPlayLabel(copy.hubMusicalTitle)}>
                <span className="hub-card__icon"><Piano size={26} /></span>
                <span className="hub-card__badge">{copy.hubAvailable}</span>
                <strong>{copy.hubMusicalTitle}</strong>
                <span className="hub-card__desc">{copy.hubMusicalDesc}</span>
                <span className="hub-card__cta"><Music2 size={16} /> {copy.landingPlayCta}</span>
              </a>
              {[0, 1].map((slot) => (
                <div className="hub-card hub-card--soon" key={slot} aria-disabled="true">
                  <span className="hub-card__icon">{slot === 0 ? <Snowflake size={24} /> : <Star size={24} />}</span>
                  <span className="hub-card__badge hub-card__badge--soon">{copy.hubComingSoon}</span>
                  <strong>{copy.hubComingSoon}</strong>
                  <span className="hub-card__desc">{copy.hubComingSoonDesc}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {view === 'create' && (
          <section className="game-page create-page" aria-labelledby="create-title">
            <header className="game-page__heading">
              <span className="eyebrow"><WandSparkles size={15} /> {copy.createPageKicker}</span>
              <h1 id="create-title">{copy.createPageTitle}</h1>
              <p>{copy.createPageDesc}</p>
            </header>
            <div className="studio-shell studio-shell--game">
              <CreateStudio
                language={language}
                musicTrack={musicTrack}
                onTrackChange={setMusicTrack}
                onStepChange={setMusicStep}
                onGenerationStart={() => musicPlayerRef.current?.pause()}
                onVideoPlay={() => musicPlayerRef.current?.pause()}
              />
            </div>
          </section>
        )}

        {view === 'snap' && (
          <section className="snap-page" aria-label={copy.snapPageTitle}>
            <SandboxStudio
              language={language}
              musicTrack={musicTrack}
              onMusicTrackChange={(track) => {
                if (musicPlayerRef.current) musicPlayerRef.current.selectTrack(track)
                else setMusicTrack(track)
              }}
              musicRate={musicRate}
              onMusicRateChange={setSnapMusicRate}
              musicPlaying={musicPlaying}
              onMusicPlayingChange={(playing) => {
                setMusicPlaying(playing)
                musicPlayerRef.current?.setPlaying(playing)
              }}
              musicPlayerRef={musicPlayerRef}
            />
          </section>
        )}

        {view === 'musical' && (
          <MusicalGame language={language} />
        )}

        {view === 'help' && (
          <section className="help-view" aria-labelledby="help-title">
            <div className="help-view__inner">
              <button className="help-back" type="button" onClick={goBackFromHelp}>
                <ArrowLeft size={17} /> {copy.helpBack}
              </button>
              <header className="help-heading">
                <span className="eyebrow"><CircleHelp size={15} /> {copy.helpEyebrow}</span>
                <h1 id="help-title">{copy.helpTitle}</h1>
                <p>{copy.helpIntro}</p>
              </header>
              <div className="help-grid">
                <article className="help-card">
                  <span className="help-card__icon"><ShieldCheck size={22} /></span>
                  <h2>{copy.helpPrivacyTitle}</h2>
                  <p>{copy.helpPrivacyBody}</p>
                </article>
                <article className="help-card">
                  <span className="help-card__icon"><Gamepad2 size={22} /></span>
                  <h2>{copy.helpModesTitle}</h2>
                  <p>{copy.helpModesBody}</p>
                </article>
                <article className="help-card">
                  <span className="help-card__icon"><Music2 size={22} /></span>
                  <h2>{copy.helpMusicTitle}</h2>
                  <p>{copy.helpMusicBody}</p>
                  {selectedMusic && (
                    <p className="help-card__attribution">
                      <span>"{selectedMusic.title}" Kevin MacLeod (<a href="https://incompetech.com" target="_blank" rel="noreferrer">incompetech.com</a>)</span>
                      <span>Licensed under Creative Commons: <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a></span>
                    </p>
                  )}
                </article>
                <article className="help-card">
                  <span className="help-card__icon"><ExternalLink size={22} /></span>
                  <h2>{copy.helpRepoTitle}</h2>
                  <p>{copy.helpRepoBody}</p>
                  <a className="help-card__link" href={REPOSITORY_URL} target="_blank" rel="noreferrer">
                    github.com/lualab-xyz/elfocam <ExternalLink size={14} />
                  </a>
                </article>
                <article className="help-card">
                  <span className="help-card__icon"><LockKeyhole size={22} /></span>
                  <h2>{copy.helpNoAdsTitle}</h2>
                  <p>{copy.helpNoAdsBody}</p>
                </article>
              </div>
            </div>
          </section>
        )}
      </main>

      {view === 'create' && (
        <footer className="game-footer">
          <span>{copy.gameFooterTagline}</span>
          <nav aria-label={copy.footerPrivacy}>
            <button type="button" onClick={() => { window.location.hash = ROUTES.help }}>{copy.footerPrivacy}</button>
            <a href={REPOSITORY_URL} target="_blank" rel="noreferrer">{copy.footerRepo}</a>
          </nav>
        </footer>
      )}

      <MusicPlayer
        ref={musicPlayerRef}
        language={language}
        track={musicTrack}
        rate={musicRate}
        silent={musicSilent}
        floating
        concealed={musicConcealed}
        blocked={musicBlocked}
        onTrackChange={setMusicTrack}
        onPlayingChange={setMusicPlaying}
      />
    </div>
  )
}

export default App
