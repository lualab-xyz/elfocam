import { useEffect, useRef, useState, type MouseEvent } from 'react'
import {
  ArrowRight,
  Bookmark,
  Camera,
  CircleHelp,
  Clapperboard,
  Download,
  Gamepad2,
  Heart,
  Image as ImageIcon,
  LockKeyhole,
  MessageCircle,
  Music2,
  Send,
  ShieldCheck,
  Smartphone,
  Snowflake,
  Sparkles,
  Star,
  WandSparkles,
} from 'lucide-react'
import './App.css'
import { BrandCamera } from './components/BrandCamera'
import { InfoDialog } from './components/InfoDialog'
import { InstagramIcon } from './components/InstagramIcon'
import { MusicPlayer } from './components/MusicPlayer'
import type { MusicPlayerHandle } from './components/MusicPlayer'
import { VideoStudio } from './components/VideoStudio'
import { getCopy, HUD_MONTHS, persistLanguage, readStoredLanguage } from './i18n'
import { findMusicTrack, randomMusicTrack } from './lib/audioAssets'
import { assetUrl } from './lib/assets'
import { APP_HANDLE, INSTAGRAM_URL, REPOSITORY_URL } from './types'
import type { AppMode, Language, MusicSelection } from './types'

type DialogKind = 'privacy' | null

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
  const [dialog, setDialog] = useState<DialogKind>(null)
  const [language, setLanguage] = useState<Language>(() => readStoredLanguage())
  const [musicTrack, setMusicTrack] = useState<MusicSelection>(() => randomMusicTrack().id)
  const [musicStep, setMusicStep] = useState<1 | 2 | 3>(1)
  const [musicPlaying, setMusicPlaying] = useState(false)
  const [studioMode, setStudioMode] = useState<AppMode>('create')
  const musicPlayerRef = useRef<MusicPlayerHandle>(null)
  const selectedMusic = findMusicTrack(musicTrack)
  const copy = getCopy(language)
  const webMusicRate: 1 | 1.5 = studioMode === 'play' || (studioMode === 'create' && musicStep === 2) ? 1.5 : 1
  const webMusicSilent = studioMode === 'create' && musicStep === 3

  const openPlay = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault()
    setStudioMode('play')
    window.setTimeout(() => {
      const studio = document.querySelector('#mode-panel-play .sandbox-studio')
      if (!studio) return
      const top = studio.getBoundingClientRect().top + window.scrollY
      window.scrollTo({ top, behavior: 'smooth' })
    }, 80)
  }

  useEffect(() => {
    persistLanguage(language)
    document.documentElement.lang = language
    document.title = copy.metaTitle
    document.querySelector('meta[name="description"]')?.setAttribute('content', copy.metaDescription)
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', copy.metaOgTitle)
    document.querySelector('meta[property="og:description"]')?.setAttribute('content', copy.metaOgDescription)
  }, [language, copy])

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="brand-link" href="#inicio" aria-label={copy.brandAria}><Brand /></a>
        <nav className="site-nav" aria-label={copy.navLabel}>
          <a href="#como-funciona">{copy.navHow}</a>
          <a href="#inspiracion">{copy.navInspiration}</a>
          <a href="#comunidad">{copy.navCommunity}</a>
        </nav>
        <div className="mobile-language language-flags" role="group" aria-label={copy.languageLabel}>
          <button type="button" aria-label={copy.languageSpanish} aria-pressed={language === 'es'} onClick={() => setLanguage('es')}><span aria-hidden="true">🇪🇸</span></button>
          <button type="button" aria-label={copy.languageEnglish} aria-pressed={language === 'en'} onClick={() => setLanguage('en')}><span aria-hidden="true">🇬🇧</span></button>
        </div>
        <a className="button button--header" href="#crear">{copy.headerCta} <ArrowRight size={16} /></a>
      </header>

      <main>
        <section className="hero" id="inicio">
          <div className="hero__glow hero__glow--one" /><div className="hero__glow hero__glow--two" />
          <Snowflake className="hero-snow hero-snow--one" size={25} /><Snowflake className="hero-snow hero-snow--two" size={18} />
          <Star className="hero-star hero-star--one" size={19} fill="currentColor" /><Star className="hero-star hero-star--two" size={13} fill="currentColor" />
          <div className="hero__copy">
            <div className="hero-eyebrow"><span /> {copy.heroEyebrow}</div>
            <h1>{copy.heroTitleLine1}<br />{copy.heroTitleBeforeEm}<em>{copy.heroTitleEm}</em><br />{copy.heroTitleLine3Before}<span>{copy.heroTitleSpan}</span></h1>
            <p>{copy.heroDescription}</p>
            <div className="hero__actions"><a className="button button--primary button--large" href="#crear" onClick={() => setStudioMode('create')}><WandSparkles size={19} /> {copy.heroPrimaryCta}</a><a className="button button--hero-play button--large" href="#crear" onClick={openPlay}><Gamepad2 size={20} /> {copy.heroSecondaryCta}</a></div>
            <div className="hero__trust"><span><Smartphone size={15} /> {copy.heroTrustMobile}</span><span><LockKeyhole size={15} /> {copy.heroTrustPrivate}</span><span><Sparkles size={15} /> {copy.heroTrustFree}</span><a className="hero__help" href="#como-funciona"><CircleHelp size={16} />{copy.navHow}</a></div>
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

        <section className="how-section" id="como-funciona">
          <div className="section-heading"><span className="eyebrow"><Sparkles size={15} /> {copy.howEyebrow}</span><h2>{copy.howTitleLead}<br />{copy.howTitleTo} <em>{copy.howTitleEm}</em></h2><p>{copy.howDescription}</p></div>
          <div className="how-flow" aria-label={copy.howEyebrow}>
            <article className="how-flow__card">
              <span className="how-card__icon how-card__icon--green"><ImageIcon size={25} /></span>
              <div><strong>{copy.howCard1Title}</strong><p>{copy.howCard1Desc}</p></div>
            </article>
            <ArrowRight className="how-flow__arrow" size={24} aria-hidden="true" />
            <article className="how-flow__card">
              <span className="how-card__icon how-card__icon--red"><Clapperboard size={25} /></span>
              <div><strong>{copy.howCard2Title}</strong><p>{copy.howCard2Desc}</p></div>
            </article>
            <ArrowRight className="how-flow__arrow" size={24} aria-hidden="true" />
            <article className="how-flow__card">
              <span className="how-card__icon how-card__icon--gold"><Download size={25} /></span>
              <div><strong>{copy.howCard3Title}</strong><p>{copy.howCard3Desc}</p></div>
            </article>
          </div>
        </section>

        <VideoStudio
          language={language}
          musicTrack={musicTrack}
          mode={studioMode}
          onTrackChange={setMusicTrack}
          onStepChange={setMusicStep}
          onModeChange={setStudioMode}
          onGenerationStart={() => musicPlayerRef.current?.pause()}
          onVideoPlay={() => musicPlayerRef.current?.pause()}
          musicPlaying={musicPlaying}
          onToggleMusic={() => musicPlayerRef.current?.toggle()}
          musicPlayerRef={musicPlayerRef}
          musicControls={<MusicPlayer ref={musicPlayerRef} language={language} track={musicTrack} rate={webMusicRate} silent={webMusicSilent} onTrackChange={setMusicTrack} onPlayingChange={setMusicPlaying} />}
        />

        <section className="inspiration-section" id="inspiracion">
          <div className="section-heading section-heading--row"><div><span className="eyebrow"><Camera size={15} /> {copy.inspirationEyebrow}</span><h2>{copy.inspirationTitleLead} <em>{copy.inspirationTitleEm}</em></h2></div><div className="inspiration-cta"><p>{copy.inspirationDescLine1}<br />{copy.inspirationDescLine2}</p><a className="button button--primary" href="#crear" onClick={openPlay}><Gamepad2 size={18} /> {copy.inspirationPlayCta}</a></div></div>
          <div className="inspiration-grid">
            <article className="inspiration-card">
              <div className="inspiration-card__image">
                <img src={assetUrl('samples/salon-papel-trastada.jpeg')} alt={copy.inspirationAlt1} />
                <div className="inspiration-card__tint" />
                <img className="inspiration-elf inspiration-elf--sneak" src={assetUrl('sprites/elves/girl-08.png')} alt="" />
                <span className="inspiration-card__text inspiration-card__text--top">{copy.inspirationCreation1}</span>
              </div>
              <h3>{copy.inspirationTitle1}</h3>
            </article>
            <article className="inspiration-card">
              <div className="inspiration-card__image">
                <img src={assetUrl('samples/salon-cojines-trastada.jpeg')} alt={copy.inspirationAlt2} />
                <div className="inspiration-card__tint" />
                <img className="inspiration-prop inspiration-prop--gift" src={assetUrl('sprites/props/prop-10.png')} alt="" />
                <img className="inspiration-elf inspiration-elf--dash" src={assetUrl('sprites/elves/boy-04.png')} alt="" />
                <span className="inspiration-card__text">{copy.inspirationCreation2}</span>
              </div>
              <h3>{copy.inspirationTitle2}</h3>
            </article>
            <article className="inspiration-card">
              <div className="inspiration-card__image inspiration-card__image--close">
                <img src={assetUrl('samples/entrada-cintas-trastada.jpeg')} alt={copy.inspirationAlt3} />
                <div className="inspiration-card__tint" />
                <img className="inspiration-elf inspiration-elf--laugh" src={assetUrl('sprites/closeups/boy-02.png')} alt="" />
                <span className="inspiration-card__text inspiration-card__text--bottom">{copy.inspirationCreation3}</span>
              </div>
              <h3>{copy.inspirationTitle3}</h3>
            </article>
          </div>
        </section>

        <section className="community-section" id="comunidad">
          <div className="community-card">
            <div className="community-copy"><span className="eyebrow eyebrow--light"><Heart size={15} /> {copy.communityEyebrow}</span><h2>{copy.communityTitleLead}<em>{copy.communityTitleEm}</em></h2><p>{copy.communityDescPrefix}<strong>{APP_HANDLE}</strong>{copy.communityDescMiddle}<strong>#ElfoCam</strong>{copy.communityDescSuffix}<br />{copy.communityDescSecond}</p><div className="community-actions"><a className="button button--cream" href={INSTAGRAM_URL} target="_blank" rel="noreferrer"><InstagramIcon size={18} /> {copy.communityInstagram} <strong>{APP_HANDLE}</strong></a></div></div>
            <div className="social-preview" aria-label={copy.socialPreviewAria}><div className="social-preview__label">{copy.socialLabel}</div><div className="phone"><div className="phone__speaker" /><img className="phone__room" src={assetUrl('samples/room-after.svg')} alt={copy.socialPhoneAlt} /><div className="phone__shade" /><div className="phone__top"><span>Reels</span><Camera size={20} /></div><img className="phone__elf" src={assetUrl('sprites/closeups/boy-02.png')} alt="" /><div className="phone__side"><span><Heart size={25} fill="currentColor" /></span><span><MessageCircle size={25} /></span><span><Send size={25} /></span><span><Bookmark size={24} /></span></div><div className="phone__caption"><strong>tus_trastadas <span>{language === 'es' ? 'Seguir' : 'Follow'}</span></strong><p>{copy.socialCaption}</p><span className="phone__music"><Music2 size={12} /> {copy.socialMusic}</span></div></div><span className="social-hashtag">#ElfoCam</span></div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="footer-main">
          <div className="footer-identity">
            <a className="brand-link" href="#inicio"><Brand /></a>
            <p>{copy.footerTagline1}<br />{copy.footerTagline2}</p>
          </div>
          <div className="footer-links">
            <a href="#como-funciona">{copy.footerHow}</a>
            <button type="button" onClick={() => setDialog('privacy')}>{copy.footerPrivacy}</button>
            <a href={REPOSITORY_URL} target="_blank" rel="noreferrer">{copy.footerRepo}</a>
          </div>
          <div className="footer-socials">
            <a href={INSTAGRAM_URL} target="_blank" rel="noreferrer" aria-label={copy.footerInstagramAria}><InstagramIcon size={19} /></a>
          </div>
        </div>
        <section className="footer-music" aria-label={copy.musicAria}>
          <div className="footer-music__heading">
            <span className="footer-music__icon"><Music2 size={19} /></span>
            {selectedMusic && <div className="music-attribution"><span>"{selectedMusic.title}" Kevin MacLeod (<a href="https://incompetech.com" target="_blank" rel="noreferrer">incompetech.com</a>)</span><span>Licensed under Creative Commons: <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a></span></div>}
          </div>
          <div className="footer-music__controls" />
        </section>
        <div className="footer-bottom">
          <span>{copy.footerCopyright}</span>
          <span className="footer-about">{copy.footerAboutPrefix}<a href="https://brunogrillo.dev" target="_blank" rel="noreferrer">Bruno Grillo</a>{copy.footerAboutPeriod}<br className="footer-mobile-break" />{copy.footerAboutExperiment}<a href="https://lualab.xyz" target="_blank" rel="noreferrer">lualab.xyz</a>{copy.footerAboutSuffix}</span>
          <span className="footer-promise"><ShieldCheck size={16} /> {copy.footerPromise}</span>
        </div>
      </footer>

      <InfoDialog language={language} open={dialog === 'privacy'} title={copy.privacyDialogTitle} onClose={() => setDialog(null)}><p>{copy.privacyP1}</p><ul><li>{copy.privacyLi1}</li><li>{copy.privacyLi2}</li><li>{copy.privacyLi3}</li><li>{copy.privacyLi4}</li></ul><p>{copy.privacyP2}</p></InfoDialog>
    </div>
  )
}

export default App
