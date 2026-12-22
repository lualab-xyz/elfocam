import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const musical = (page: Page) => page.locator('.musical-page')

async function waitForInput(page: Page, timeout = 8_000) {
  await expect(musical(page)).toHaveAttribute('data-phase', 'input', { timeout })
}

async function pressKey(page: Page, midi: number | string) {
  await page.locator(`.musical-key[data-key-midi="${midi}"]`).click()
}

test('test_FEAT0017_REQ11_REQ12_REQ13_hub_card_hash_route_history_reload_and_exclusive_view', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('link', { name: 'Jugar', exact: true }).click()
  await expect(page).toHaveURL(/#\/juegos$/)
  await expect(page.locator('.hub-card--active')).toHaveCount(3)
  await expect(page.locator('.hub-card--soon')).toHaveCount(2)
  const card = page.locator('.hub-card--musical')
  await expect(card).toBeVisible()
  await expect(card).toContainText('Elfo Musical')
  await expect(card).toContainText('Toca villancicos')
  await expect(card).toHaveAttribute('href', '#/musical')

  await card.click()
  await expect(page).toHaveURL(/#\/musical$/)
  await expect(musical(page)).toBeVisible()
  await expect(page.locator('.app-header--game .game-back')).toBeVisible()
  await expect(page.locator('.app-header--game .brand-link')).toBeVisible()
  await expect(page.locator('.app-header__game-title')).toContainText('MINIJUEGO')
  await expect(page.locator('.app-header__game-title')).toContainText('Elfo Musical')
  await expect(page.locator('.landing-hero, .hub-view, .create-page, .snap-page, .help-view')).toHaveCount(0)

  await page.reload()
  await expect(musical(page)).toBeVisible()
  await expect(page).toHaveURL(/#\/musical$/)

  await page.locator('.game-back').click()
  await expect(page).toHaveURL(/#\/juegos$/)
  await expect(page.locator('.hub-view')).toBeVisible()
  await expect(musical(page)).toHaveCount(0)
  await page.goBack()
  await expect(page).toHaveURL(/#\/musical$/)
  await expect(musical(page)).toBeVisible()
  await page.goForward()
  await expect(page).toHaveURL(/#\/juegos$/)
  await expect(page.locator('.hub-view')).toBeVisible()
})

test('test_FEAT0017_REQ14_hub_fits_without_scroll_on_small_mobile_viewports', async ({ page }) => {
  for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport)
    await page.goto('./#/juegos')
    await expect(page.locator('.hub-view')).toBeVisible()
    await expect(page.locator('.hub-card--active')).toHaveCount(3)
    await expect(page.locator('.hub-card--soon')).toHaveCount(2)
    const layout = await page.evaluate(() => {
      const cards = [...document.querySelectorAll<HTMLElement>('.hub-card')].map((item) => item.getBoundingClientRect())
      return {
        inside: cards.every((box) => box.left >= 0 && box.right <= window.innerWidth + 1 && box.top >= 0 && box.bottom <= window.innerHeight + 1),
        fits: document.documentElement.scrollHeight <= window.innerHeight + 1,
        overflowX: document.documentElement.scrollWidth - window.innerWidth,
      }
    })
    expect(layout, `${viewport.width}x${viewport.height}`).toEqual({ inside: true, fits: true, overflowX: 0 })
  }
})

test('test_FEAT0017_REQ31_keyboard_has_41_keys_localized_names_and_keyboard_activation', async ({ page }) => {
  await page.goto('./#/musical')
  const keys = page.locator('.musical-key')
  await expect(keys).toHaveCount(41)
  await expect(page.locator('.musical-key[data-key-color="white"]')).toHaveCount(24)
  await expect(page.locator('.musical-key[data-key-color="black"]')).toHaveCount(17)
  await expect(page.locator('.musical-key[data-key-midi="60"]')).toHaveAttribute('aria-label', 'Tecla Do 4')
  await expect(page.locator('.musical-key[data-key-midi="100"]')).toHaveAttribute('aria-label', 'Tecla Mi 7')
  await expect(page.locator('.musical-key[data-key-color="white"] .musical-key__name')).toHaveCount(24)
  await expect(page.locator('.musical-key[data-key-midi="60"] .musical-key__name')).toHaveText('Do4')
  await expect(page.locator('.musical-key[data-key-midi="61"] .musical-key__name')).toHaveCount(0)

  await waitForInput(page)
  const expected = await musical(page).getAttribute('data-expected-midi')
  const expectedKey = page.locator(`.musical-key[data-key-midi="${expected}"]`)
  await expectedKey.focus()
  await page.keyboard.press('Enter')
  await expect(musical(page)).toHaveAttribute('data-step', '1')
  await expect(musical(page)).toHaveAttribute('data-progress', /^1\//)
})

test('test_FEAT0017_REQ32_REQ33_notes_and_error_sounds_are_synthesized_locally_and_fallback_survives', async ({ page }) => {
  await page.addInitScript(() => {
    const holder = window as typeof window & { __elfoOscillators?: number }
    holder.__elfoOscillators = 0
    const proto = window.AudioContext?.prototype
    if (!proto) return
    const original = proto.createOscillator
    proto.createOscillator = function wrapped(this: AudioContext, ...args: Parameters<typeof original>) {
      holder.__elfoOscillators = (holder.__elfoOscillators ?? 0) + 1
      return original.apply(this, args)
    }
  })
  await page.goto('./#/musical')
  await page.getByRole('button', { name: 'Libre' }).click()
  await pressKey(page, 60)
  await expect.poll(async () => page.evaluate(() => {
    const holder = window as typeof window & { __elfoOscillators?: number }
    return holder.__elfoOscillators ?? 0
  })).toBeGreaterThan(0)
})

test('test_FEAT0017_REQ32_game_works_without_audio_context', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.addInitScript(() => {
    Object.defineProperty(window, 'AudioContext', { configurable: true, value: undefined })
    Object.defineProperty(window, 'webkitAudioContext', { configurable: true, value: undefined })
  })
  await page.goto('./#/musical')
  await waitForInput(page)
  const note = await musical(page).getAttribute('data-expected-midi')
  await pressKey(page, note!)
  await expect(musical(page)).toHaveAttribute('data-step', '1')
  await pressKey(page, 100)
  await expect(musical(page)).toHaveAttribute('data-feedback', 'wrong')
  await expect(musical(page)).toHaveAttribute('data-step', '1')
  expect(errors).toEqual([])
})

test('test_FEAT0017_REQ34_REQ13_shared_music_pauses_during_musical_and_stays_paused_after_exit', async ({ page }) => {
  await page.goto('./#/juegos')
  const playButton = page.locator('.music-player__play')
  await expect(playButton).toBeVisible()
  const audio = page.locator('.music-player__audio')
  if (await audio.evaluate((element: HTMLAudioElement) => element.paused)) {
    await playButton.click()
  }
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(false)
  await expect(playButton).toHaveAttribute('aria-label', 'Pausar música')

  await page.locator('.hub-card--musical').click()
  await expect(musical(page)).toBeVisible()
  await expect(page.locator('.music-player__play')).toHaveCount(0)
  expect(await audio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(true)
  await page.waitForTimeout(400)
  expect(await audio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(true)

  await page.getByRole('button', { name: 'Libre' }).click()
  await pressKey(page, 64)
  await page.locator('.game-back').click()
  await expect(page.locator('.hub-view')).toBeVisible()
  await expect(page.locator('.music-player__play')).toHaveAttribute('aria-label', 'Reproducir música')
  expect(await audio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(true)
  await page.waitForTimeout(400)
  expect(await audio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(true)
})

test('test_FEAT0017_REQ41_REQ42_REQ43_REQ51_initial_state_song_selector_and_mode_reset', async ({ page }) => {
  await page.goto('./#/musical')
  await expect(musical(page)).toHaveAttribute('data-mode', 'practice')
  await expect(musical(page)).toHaveAttribute('data-song', 'jingle-bells')
  await expect(page.getByRole('button', { name: 'Práctica' })).toHaveAttribute('aria-pressed', 'true')
  const selector = page.locator('.musical-song select')
  await expect(selector).toBeVisible()
  await expect(selector.locator('option')).toHaveText([
    'Cascabeles',
    'Decoremos el salón',
    'Noche de Paz',
    'Campana sobre campana',
    'Los peces en el río',
  ])

  await waitForInput(page)
  await selector.selectOption('noche-de-paz')
  await expect(musical(page)).toHaveAttribute('data-song', 'noche-de-paz')
  await expect(musical(page)).toHaveAttribute('data-chunk-index', '0')
  await expect(musical(page)).toHaveAttribute('data-step', '0')
  await expect(musical(page)).toHaveAttribute('data-phase', 'playing')
  await waitForInput(page)
  await expect(musical(page)).toHaveAttribute('data-chunk-total', '5')

  await page.getByRole('button', { name: 'Desafío' }).click()
  await expect(musical(page)).toHaveAttribute('data-mode', 'challenge')
  await expect(musical(page)).toHaveAttribute('data-step', '0')
  await expect(selector).toBeVisible()
  await expect(musical(page)).toHaveAttribute('data-progress', '0/23')

  await page.getByRole('button', { name: 'Libre' }).click()
  await expect(musical(page)).toHaveAttribute('data-mode', 'free')
  await expect(page.locator('.musical-song select')).toHaveCount(0)
  await expect(page.locator('.musical-free-badge')).toContainText('Sin pistas, sin errores')
  await expect(musical(page)).toHaveAttribute('data-progress', 'free')
})

test('test_FEAT0017_REQ52_REQ53_REQ54_practice_chunks_hints_wrong_key_replay_and_auto_advance', async ({ page }) => {
  await page.goto('./#/musical')
  await waitForInput(page)
  await page.locator('.musical-song select').selectOption('noche-de-paz')
  await waitForInput(page)
  await expect(musical(page)).toHaveAttribute('data-chunk-index', '0')
  await expect(musical(page)).toHaveAttribute('data-expected-midi', '67')
  await expect(page.locator('.musical-progress')).toContainText('Fragmento 1 de 5')
  await expect(page.locator('.musical-progress')).toContainText('Nota 1 de 4')
  await expect(page.locator('.musical-key.is-hint')).toHaveCount(3)
  await expect(page.locator('.musical-key.is-hint[data-key-midi="67"]')).toHaveCount(1)
  await expect(page.locator('.musical-key.is-hint[data-key-midi="69"]')).toHaveCount(1)
  await expect(page.locator('.musical-key.is-hint[data-key-midi="64"]')).toHaveCount(1)
  await expect(page.locator('.musical-key.is-next[data-key-midi="67"]')).toHaveCount(1)
  await expect(page.locator('.musical-key.is-next .musical-key__marker')).toHaveText('▶')

  await pressKey(page, 60)
  await expect(musical(page)).toHaveAttribute('data-feedback', 'wrong')
  await expect(musical(page)).toHaveAttribute('data-step', '0')
  await expect(musical(page)).toHaveAttribute('data-expected-midi', '67')
  await expect(page.locator('.musical-key.is-error[data-key-midi="60"]')).toHaveCount(1)
  await expect(page.locator('.musical-key.is-error .musical-key__marker')).toHaveText('✕')
  await expect(page.locator('.musical-key.is-next[data-key-midi="67"]')).toHaveCount(1)
  await expect(page.locator('.musical-feedback')).toContainText('¡Mec!')

  const listen = page.getByRole('button', { name: 'Escuchar de nuevo' })
  await expect(listen).toBeEnabled()
  await listen.click()
  await expect(musical(page)).toHaveAttribute('data-phase', 'playing')
  await expect(musical(page)).toHaveAttribute('data-feedback', 'listening')
  await waitForInput(page)
  await expect(musical(page)).toHaveAttribute('data-step', '0')

  for (let index = 0; index < 3; index += 1) {
    const expected = await musical(page).getAttribute('data-expected-midi')
    await pressKey(page, expected!)
  }
  await expect(musical(page)).toHaveAttribute('data-step', '3')
  await expect(musical(page)).toHaveAttribute('data-expected-midi', '64')
  await pressKey(page, 64)
  await expect(musical(page)).toHaveAttribute('data-phase', 'success', { timeout: 700 })
  await expect(musical(page)).toHaveAttribute('data-feedback', 'chunk-complete')
  await expect(page.locator('.musical-feedback')).toContainText('¡Fragmento superado!')
  await expect(musical(page)).toHaveAttribute('data-chunk-index', '1', { timeout: 4_000 })
  await waitForInput(page, 6_000)
  await expect(musical(page)).toHaveAttribute('data-chunk-index', '1')
  await expect(page.locator('.musical-progress')).toContainText('Fragmento 2 de 5')
  await expect(page.locator('.musical-progress')).toContainText('Nota 1 de 4')
  await expect(musical(page)).toHaveAttribute('data-progress', '4/23')
  await expect(page.locator('.musical-key.is-hint[data-key-midi="67"]')).toHaveCount(1)
})

test('test_FEAT0017_REQ54_practice_song_completion_celebrates_and_allows_repeat', async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto('./#/musical')
  await waitForInput(page)
  await expect(musical(page)).toHaveAttribute('data-chunk-total', '4')
  const chunkSizes = [6, 5, 7, 6]
  let completedNotes = 0
  for (let chunk = 0; chunk < chunkSizes.length; chunk += 1) {
    await waitForInput(page, 8_000)
    await expect(musical(page)).toHaveAttribute('data-chunk-index', String(chunk))
    await expect(musical(page)).toHaveAttribute('data-progress', `${completedNotes}/24`)
    await expect(page.locator('.musical-progress')).toContainText(`Fragmento ${chunk + 1} de 4`)
    await expect(page.locator('.musical-progress')).toContainText(`Nota 1 de ${chunkSizes[chunk]}`)
    for (let index = 0; index < chunkSizes[chunk]; index += 1) {
      const expected = await musical(page).getAttribute('data-expected-midi')
      await pressKey(page, expected!)
    }
    completedNotes += chunkSizes[chunk]
    if (chunk < chunkSizes.length - 1) {
      await expect(musical(page)).toHaveAttribute('data-chunk-index', String(chunk + 1), { timeout: 4_000 })
    }
  }
  await expect(musical(page)).toHaveAttribute('data-phase', 'song-complete')
  await expect(musical(page)).toHaveAttribute('data-feedback', 'song-complete')
  await expect(page.locator('.musical-feedback')).toContainText('¡Canción completada!')
  const repeat = page.getByRole('button', { name: 'Repetir canción' })
  await expect(repeat).toBeVisible()
  await repeat.click()
  await expect(musical(page)).toHaveAttribute('data-chunk-index', '0')
  await expect(musical(page)).toHaveAttribute('data-phase', 'playing')
  await waitForInput(page)
  await expect(page.locator('.musical-progress')).toContainText('Fragmento 1 de 4')
  await expect(page.locator('.musical-progress')).toContainText('Nota 1 de 6')
})

test('test_FEAT0017_REQ52_phrase_chunks_follow_musical_phrasing_for_every_song', async ({ page }) => {
  await page.goto('./#/musical')
  await waitForInput(page)
  const songs = [
    { id: 'jingle-bells', chunks: 4, firstSize: 6 },
    { id: 'deck-the-halls', chunks: 6, firstSize: 4 },
    { id: 'noche-de-paz', chunks: 5, firstSize: 4 },
    { id: 'campana-sobre-campana', chunks: 5, firstSize: 7 },
    { id: 'los-peces-en-el-rio', chunks: 7, firstSize: 4 },
  ]
  const selector = page.locator('.musical-song select')
  for (const song of songs) {
    await selector.selectOption(song.id)
    await expect(musical(page)).toHaveAttribute('data-song', song.id)
    await expect(musical(page)).toHaveAttribute('data-chunk-total', String(song.chunks))
    await expect(page.locator('.musical-progress')).toContainText(`Fragmento 1 de ${song.chunks} · Nota 1 de ${song.firstSize}`)
  }
})

test('test_FEAT0017_REQ55_challenge_shows_only_first_key_restarts_on_wrong_and_completes', async ({ page }) => {
  await page.goto('./#/musical')
  await page.getByRole('button', { name: 'Desafío' }).click()
  await waitForInput(page)
  await expect(musical(page)).toHaveAttribute('data-feedback', 'challenge-prompt')
  await expect(musical(page)).toHaveAttribute('data-expected-midi', '76')
  await expect(page.locator('.musical-key.is-hint')).toHaveCount(1)
  await expect(page.locator('.musical-key.is-hint[data-key-midi="76"]')).toHaveCount(1)
  await expect(page.locator('.musical-key.is-next[data-key-midi="76"]')).toHaveCount(1)

  await pressKey(page, 60)
  await expect(musical(page)).toHaveAttribute('data-feedback', 'challenge-wrong')
  await expect(musical(page)).toHaveAttribute('data-step', '0')
  await expect(musical(page)).toHaveAttribute('data-expected-midi', '76')
  await expect(page.locator('.musical-feedback')).toContainText('Vuelve a empezar desde la primera tecla')
  await expect(page.locator('.musical-key.is-next[data-key-midi="76"]')).toHaveCount(1)

  await pressKey(page, 76)
  await expect(musical(page)).toHaveAttribute('data-step', '1')
  await expect(page.locator('.musical-key.is-next')).toHaveCount(0)
  await expect(page.locator('.musical-key.is-hint')).toHaveCount(1)
  await expect(page.locator('.musical-key.is-hint[data-key-midi="76"]')).toHaveCount(1)

  await pressKey(page, 60)
  await expect(musical(page)).toHaveAttribute('data-step', '0')
  await expect(musical(page)).toHaveAttribute('data-feedback', 'challenge-wrong')

  for (let step = 0; step < 24; step += 1) {
    const expected = await musical(page).getAttribute('data-expected-midi')
    await pressKey(page, expected!)
    const nextStep = step + 1
    if (nextStep < 24) {
      await expect(musical(page)).toHaveAttribute('data-step', String(nextStep))
    }
  }
  await expect(musical(page)).toHaveAttribute('data-phase', 'song-complete')
  await expect(musical(page)).toHaveAttribute('data-feedback', 'song-complete')
  await expect(page.locator('.musical-feedback')).toContainText('¡Canción completada!')

  await page.getByRole('button', { name: 'Repetir canción' }).click()
  await waitForInput(page)
  await expect(musical(page)).toHaveAttribute('data-step', '0')
  await expect(musical(page)).toHaveAttribute('data-feedback', 'challenge-prompt')
  await expect(page.locator('.musical-key.is-next[data-key-midi="76"]')).toHaveCount(1)
})

test('test_FEAT0017_REQ56_free_mode_plays_without_hints_errors_or_progress', async ({ page }) => {
  await page.goto('./#/musical')
  await page.getByRole('button', { name: 'Libre' }).click()
  await expect(musical(page)).toHaveAttribute('data-mode', 'free')
  await expect(musical(page)).toHaveAttribute('data-phase', 'idle')
  await expect(musical(page)).toHaveAttribute('data-feedback', 'free-prompt')
  await expect(page.locator('.musical-feedback')).toContainText('Modo libre')
  await expect(page.locator('.musical-key.is-hint, .musical-key.is-next, .musical-key.is-error')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Escuchar de nuevo' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Reiniciar' })).toBeDisabled()

  for (const midi of [60, 61, 64, 66, 100]) {
    await pressKey(page, midi)
    await expect(musical(page)).toHaveAttribute('data-phase', 'idle')
    await expect(musical(page)).toHaveAttribute('data-feedback', 'free-prompt')
    await expect(musical(page)).toHaveAttribute('data-progress', 'free')
    await expect(musical(page)).toHaveAttribute('data-step', '0')
  }
  await expect(page.locator('.musical-key.is-error, .musical-key.is-hint, .musical-key.is-next')).toHaveCount(0)
})

test('test_FEAT0017_REQ21_REQ23_landscape_and_desktop_fit_without_scroll_and_keys_do_not_overlap', async ({ page }) => {
  for (const viewport of [
    { width: 1440, height: 1000 },
    { width: 844, height: 390 },
    { width: 667, height: 375 },
  ]) {
    await page.setViewportSize(viewport)
    await page.goto('./#/musical')
    await expect(page.locator('.musical-shell')).toBeVisible()
    const layout = await page.evaluate(() => {
      const shell = document.querySelector<HTMLElement>('.musical-shell')!
      const keyboard = document.querySelector<HTMLElement>('.musical-keys')!
      const keys = [...document.querySelectorAll<HTMLElement>('.musical-key')].map((key) => {
        const box = key.getBoundingClientRect()
        return {
          midi: Number(key.dataset.keyMidi),
          color: key.dataset.keyColor,
          left: box.left,
          right: box.right,
          top: box.top,
          bottom: box.bottom,
          width: box.width,
          height: box.height,
        }
      })
      const whites = keys.filter((key) => key.color === 'white').sort((a, b) => a.left - b.left)
      const blacks = keys.filter((key) => key.color === 'black').sort((a, b) => a.left - b.left)
      const keyboardBox = keyboard.getBoundingClientRect()
      const shellBox = shell.getBoundingClientRect()
      const gaps = (list: typeof keys) => list.slice(1).every((key, index) => key.left >= list[index].right - 0.5)
      return {
        fits: document.documentElement.scrollHeight <= window.innerHeight + 1,
        overflowX: document.documentElement.scrollWidth - window.innerWidth,
        shellInside: shellBox.top >= 0 && shellBox.bottom <= window.innerHeight + 1 && shellBox.left >= 0 && shellBox.right <= window.innerWidth + 1,
        keyboardSize: { width: keyboardBox.width, height: keyboardBox.height },
        keyCount: keys.length,
        whiteCount: whites.length,
        blackCount: blacks.length,
        allKeysInside: keys.every((key) => key.left >= keyboardBox.left - 1 && key.right <= keyboardBox.right + 1 && key.top >= keyboardBox.top - 1 && key.bottom <= keyboardBox.bottom + 1),
        allInViewport: keys.every((key) => key.left >= 0 && key.right <= window.innerWidth + 1 && key.top >= 0 && key.bottom <= window.innerHeight + 1),
        whitesDoNotOverlap: gaps(whites),
        blacksDoNotOverlap: gaps(blacks),
        minWhiteWidth: Math.min(...whites.map((key) => key.width)),
        minWhiteHeight: Math.min(...whites.map((key) => key.height)),
        minBlackWidth: Math.min(...blacks.map((key) => key.width)),
        minKeyHeight: Math.min(...keys.map((key) => key.height)),
      }
    })
    expect(layout, `${viewport.width}x${viewport.height}`).toMatchObject({
      fits: true,
      overflowX: 0,
      shellInside: true,
      keyCount: 41,
      whiteCount: 24,
      blackCount: 17,
      allKeysInside: true,
      allInViewport: true,
      whitesDoNotOverlap: true,
      blacksDoNotOverlap: true,
    })
    expect(layout.keyboardSize.width, `${viewport.width}x${viewport.height}`).toBeGreaterThan(600)
    expect(layout.keyboardSize.height, `${viewport.width}x${viewport.height}`).toBeGreaterThan(90)
    expect(layout.minWhiteWidth).toBeGreaterThanOrEqual(20)
    expect(layout.minWhiteHeight).toBeGreaterThanOrEqual(80)
    expect(layout.minBlackWidth).toBeGreaterThanOrEqual(10)
    expect(layout.minKeyHeight).toBeGreaterThanOrEqual(45)
  }
})

test('test_FEAT0017_REQ22_portrait_overlay_blocks_play_and_rotation_keeps_state', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 })
  await page.goto('./#/musical')
  await page.getByRole('button', { name: 'Desafío' }).click()
  await waitForInput(page)
  await pressKey(page, 76)
  await expect(musical(page)).toHaveAttribute('data-step', '1')

  await page.setViewportSize({ width: 390, height: 844 })
  const overlay = page.locator('.musical-rotate')
  await expect(overlay).toBeVisible()
  await expect(overlay).toContainText('Gira el móvil')
  await expect(overlay).toContainText('Elfo Musical se juega en horizontal.')
  await expect(overlay).toHaveAttribute('role', 'dialog')
  await expect(page.locator('.musical-shell')).toHaveAttribute('aria-hidden', 'true')
  await expect(page.locator('.musical-shell')).toHaveAttribute('inert', '')

  await page.setViewportSize({ width: 844, height: 390 })
  await expect(page.locator('.musical-rotate')).toHaveCount(0)
  await expect(page.locator('.musical-shell')).not.toHaveAttribute('aria-hidden', 'true')
  await expect(musical(page)).toHaveAttribute('data-mode', 'challenge')
  await expect(musical(page)).toHaveAttribute('data-song', 'jingle-bells')
  await expect(musical(page)).toHaveAttribute('data-step', '1')
  await expect(musical(page)).toHaveAttribute('data-expected-midi', '76')
})

test('test_FEAT0017_REQ61_REQ62_REQ63_elf_decorations_live_status_and_reduced_motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('./#/musical')
  await expect(page.locator('.musical-elf')).toHaveAttribute('role', 'img')
  await expect(page.locator('.musical-elf')).toHaveAttribute('aria-label', 'Elfo navideño sentado junto al piano')
  await expect(page.locator('.musical-garland span')).toHaveCount(18)
  await expect(page.locator('.musical-feedback')).toHaveAttribute('role', 'status')
  await expect(page.locator('.musical-feedback')).toHaveAttribute('aria-live', 'polite')
  const animations = await page.evaluate(() => ({
    elf: getComputedStyle(document.querySelector('.musical-elf')!).animationName,
    garland: getComputedStyle(document.querySelector('.musical-garland span')!).animationName,
  }))
  expect(animations).toEqual({ elf: 'none', garland: 'none' })

  await page.getByRole('button', { name: 'Desafío' }).click()
  await waitForInput(page)
  await pressKey(page, 60)
  await expect(musical(page)).toHaveAttribute('data-mood', 'error')
  await expect(musical(page)).toHaveAttribute('data-feedback', 'challenge-wrong')
  await expect(page.locator('.musical-feedback')).toHaveAttribute('aria-live', 'polite')
  await expect(page.locator('.musical-key.is-error[data-key-midi="60"]')).toHaveCount(1)
  const errorMarker = await page.locator('.musical-key.is-error .musical-key__marker').textContent()
  expect(errorMarker).toBe('✕')
})

test('test_FEAT0017_REQ63_english_translation_covers_game_controls_feedback_and_overlay', async ({ page }) => {
  await page.goto('./#/juegos')
  await page.locator('.language-flags').getByRole('button', { name: 'English' }).click()
  await page.locator('.hub-card--musical').click()
  await expect(musical(page)).toBeVisible()
  await expect(page.locator('.app-header__game-title')).toContainText('MINIGAME')
  await expect(page.locator('.app-header__game-title')).toContainText('Elfo Musical')
  await expect(page.getByRole('button', { name: 'Practice' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Challenge' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Free' })).toBeVisible()
  await expect(page.locator('.musical-key[data-key-midi="60"]')).toHaveAttribute('aria-label', 'Key C 4')
  await expect(page.locator('.musical-song select option')).toHaveText([
    'Jingle Bells',
    'Deck the Halls',
    'Silent Night',
    'Bell Upon Bell',
    'The Fish in the River',
  ])
  await expect(page.locator('.musical-elf')).toHaveAttribute('aria-label', 'Christmas elf sitting by the piano')
  await page.getByRole('button', { name: 'Challenge' }).click()
  await waitForInput(page)
  await expect(page.locator('.musical-feedback')).toContainText('Play the song from the start.')
  await pressKey(page, 60)
  await expect(page.locator('.musical-feedback')).toContainText('Meh! Wrong key.')
  await expect(page.locator('.musical-feedback')).toContainText('Start again from the first key.')

  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('.musical-rotate')).toContainText('Turn your phone')
  await expect(page.locator('.musical-rotate')).toContainText('Elfo Musical is played in landscape.')
})
