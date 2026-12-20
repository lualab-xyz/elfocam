import { expect, test } from '@playwright/test'
import { HUD_MONTHS, getCopy } from '../src/i18n'

test('test_FEAT0006_REQ15_spanish_and_english_dictionaries_have_parity_and_translate_new_modes', () => {
  const es = getCopy('es')
  const en = getCopy('en')
  const esKeys = Object.keys(es).sort()
  const enKeys = Object.keys(en).sort()
  expect(enKeys).toEqual(esKeys)
  for (const key of esKeys as Array<keyof typeof es>) {
    expect(typeof es[key], `es.${key}`).toBe(typeof en[key as keyof typeof en])
    if (typeof es[key] === 'string') {
      expect(String(es[key]).trim().length, `es.${key}`).toBeGreaterThan(0)
      expect(String(en[key as keyof typeof en]).trim().length, `en.${key}`).toBeGreaterThan(0)
    } else if (key === 'renderNote') {
      expect(String(es[key]())).not.toContain('30')
      expect(String(en[key as keyof typeof en]())).not.toContain('30')
    } else if (key === 'propLabel') {
      const esResult = String(es[key](3))
      const enResult = String(en[key](3))
      expect(esResult.trim().length).toBeGreaterThan(0)
      expect(enResult.trim().length).toBeGreaterThan(0)
      expect(esResult).not.toBe(enResult)
    } else if (key === 'sandboxWebcamActive') {
      const esResult = String(es[key](1, 2))
      const enResult = String(en[key as keyof typeof en](1, 2))
      expect(esResult).toContain('1')
      expect(esResult).toContain('2')
      expect(enResult).toContain('1')
      expect(enResult).toContain('2')
    } else {
      const esResult = String((es[key] as (value: number) => string)(3))
      const enResult = String((en[key as keyof typeof en] as (value: number) => string)(3))
      expect(esResult).toContain('3')
      expect(enResult).toContain('3')
    }
  }

  const translatedKeys: Array<keyof typeof es> = [
    'modeTabsAria', 'modeCreate', 'modePlay', 'creationModeLegend',
    'creationModeStandardTitle', 'creationModeStandardDesc',
    'creationModeTotalTitle', 'creationModeTotalDesc',
    'standardSummaryTitle', 'standardSummaryDesc', 'standardSummaryLine',
    'totalSummaryTitle', 'totalSummaryDesc', 'totalSummaryLine',
    'sandboxTitle', 'sandboxDesc', 'sandboxUsePhoto',
    'sandboxReset', 'sandboxResetPromptTitle', 'sandboxResetPromptDesc', 'sandboxResetKeepPhoto', 'sandboxResetChangeBackground', 'sandboxCapture', 'sandboxCaptureTitle', 'sandboxCaptureHint',
    'sandboxUndo', 'sandboxClearPose', 'sandboxDownloadPng', 'sandboxExitCapture',
    'actionEraser', 'actionText', 'actionDicePreview', 'sandboxTextLabel',
    'sandboxTextPlaceholder', 'sandboxOrientation',
    'sandboxFullscreen', 'sandboxExitFullscreen', 'sandboxExportCta',
    'actionSelect', 'actionSelectHint', 'sandboxPause', 'sandboxResume',
    'sandboxCameraPng', 'sandboxCameraVideo', 'sandboxVideoOnlyPlaying',
    'sandboxVideoTitle', 'sandboxVideoDesc',
    'sandboxVideoCancel', 'sandboxVideoRecording',
    'sandboxVideoUnsupported', 'sandboxVideoError',
    'sceneSoundtrack', 'inspirationPlayCta', 'heroTrustMobile', 'sandboxExpandHint', 'hudNoSignal',
    'paletteSelected', 'paletteEmpty', 'paletteEmptyHint', 'paletteObjects', 'paletteEditing',
    'palettePlaceHint', 'sandboxFilterDone',
  ]
  for (const key of translatedKeys) {
    expect(es[key], `es.${key}`).not.toBe(en[key as keyof typeof en])
  }

  for (const removed of [
    'creationModeManualTitle', 'creationModeManualDesc', 'creationModeChaosTitle',
    'creationModeChaosDesc', 'manualProgress', 'manualDuration', 'manualFinish',
    'transitionLegend', 'transitionRoll', 'closeupLaugh',
    'chaosSummaryTitle', 'musicFastTitle',
  ]) {
    expect(esKeys, removed).not.toContain(removed)
  }

  expect(es.modeCreate).toBe('Crea tu vídeo')
  expect(es.modePlay).toBe('Juega y crea capturas')
  expect(en.modeCreate).toBe('Create your video')
  expect(en.modePlay).toBe('Play and make captures')
  expect(es.creationModeStandardTitle).toBe('Travesura estándar')
  expect(en.creationModeStandardTitle).toBe('Standard mischief')
  expect(es.creationModeTotalTitle).toBe('Caos total')
  expect(en.creationModeTotalTitle).toBe('Total chaos')
  expect(es.propLabel(9)).toBe('Piña navideña')
  expect(en.propLabel(9)).toBe('Pine cone')
  expect(es.propLabel(11)).toBe('Bola de nieve')
  expect(en.propLabel(11)).toBe('Snow globe')
  expect(es.propLabel(1)).toBe('Guirnalda de luces navideñas')
  expect(en.propLabel(1)).toBe('Christmas lights garland')
  expect(es.durationShort(30)).toBe('30 s')
  expect(en.durationShort(30)).toBe('30 s')
  expect(es.hudNoSignal).not.toContain('http')
  expect(es.engineEndCardCta).not.toContain('http')
  expect(es.engineEndCardCta).not.toContain('elfocam')
  expect(HUD_MONTHS.es[11]).toBe('DIC')
  expect(HUD_MONTHS.en[11]).toBe('DEC')
})
