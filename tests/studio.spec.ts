import { readFile, stat } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

const WEBM_EBML = 0x1a45dfa3
const WEBM_SEGMENT = 0x18538067
const WEBM_INFO = 0x1549a966
const WEBM_CLUSTER = 0x1f43b675
const WEBM_DURATION = 0x4489
const WEBM_TIMECODE_SCALE = 0x2ad7b1

interface EbmlElement {
  id: number
  dataStart: number
  dataEnd: number
  unknown: boolean
}

function readEbmlId(bytes: Uint8Array, offset: number) {
  const first = bytes[offset]
  let length = 1
  while (length <= 4 && (first & (0x80 >> (length - 1))) === 0) length += 1
  if (length > 4 || offset + length > bytes.length) throw new Error('Invalid WebM id')
  let value = 0
  for (let index = 0; index < length; index += 1) value = value * 256 + bytes[offset + index]
  return { value, length }
}

function readEbmlElement(bytes: Uint8Array, offset: number, limit: number): EbmlElement {
  const id = readEbmlId(bytes, offset)
  let sizeOffset = offset + id.length
  const first = bytes[sizeOffset]
  let length = 1
  let marker = 0x80
  while (length <= 8 && (first & marker) === 0) {
    marker >>= 1
    length += 1
  }
  if (length > 8 || sizeOffset + length > limit) throw new Error('Invalid WebM size')
  const valueBits = first & (marker - 1)
  let size = valueBits
  let unknown = valueBits === marker - 1
  for (let index = 1; index < length; index += 1) {
    const byte = bytes[sizeOffset + index]
    size = size * 256 + byte
    unknown = unknown && byte === 0xff
  }
  sizeOffset += length
  const dataEnd = unknown ? limit : sizeOffset + size
  if (dataEnd > limit) throw new Error('Invalid WebM element bounds')
  return { id: id.value, dataStart: sizeOffset, dataEnd, unknown }
}

function inspectWebm(bytes: Uint8Array) {
  const ebml = readEbmlElement(bytes, 0, bytes.length)
  if (ebml.id !== WEBM_EBML || ebml.unknown) throw new Error('Invalid WebM header')
  const segment = readEbmlElement(bytes, ebml.dataEnd, bytes.length)
  if (segment.id !== WEBM_SEGMENT) throw new Error('Missing WebM segment')
  const limit = segment.unknown ? bytes.length : segment.dataEnd
  const clusters: Array<{ start: number; end: number }> = []
  let durationMs: number | null = null
  let storedTimecodeScale: number | null = null
  let cursor = segment.dataStart
  while (cursor < limit) {
    const element = readEbmlElement(bytes, cursor, limit)
    if (element.id === WEBM_INFO && !element.unknown) {
      let timecodeScale = 1_000_000
      let durationUnits: number | null = null
      let childCursor = element.dataStart
      while (childCursor < element.dataEnd) {
        const child = readEbmlElement(bytes, childCursor, element.dataEnd)
        if (child.unknown) throw new Error('Unexpected unknown WebM info child')
        if (child.id === WEBM_TIMECODE_SCALE) {
          let scale = 0
          for (let index = child.dataStart; index < child.dataEnd; index += 1) scale = scale * 256 + bytes[index]
          if (scale > 0) {
            timecodeScale = scale
            storedTimecodeScale = scale
          }
        } else if (child.id === WEBM_DURATION) {
          const view = new DataView(bytes.buffer, bytes.byteOffset + child.dataStart, child.dataEnd - child.dataStart)
          durationUnits = child.dataEnd - child.dataStart === 8 ? view.getFloat64(0, false) : view.getFloat32(0, false)
        }
        childCursor = child.dataEnd
      }
      if (durationUnits !== null) durationMs = (durationUnits * timecodeScale) / 1_000_000
    }
    if (element.id === WEBM_CLUSTER) {
      let clusterEnd = element.dataEnd
      if (element.unknown) {
        let scan = element.dataStart
        clusterEnd = limit
        while (scan < limit) {
          const nextId = readEbmlId(bytes, scan)
          if (nextId.value === WEBM_CLUSTER) {
            clusterEnd = scan
            break
          }
          const child = readEbmlElement(bytes, scan, limit)
          if (child.unknown) throw new Error('Unexpected unknown WebM cluster child')
          scan = child.dataEnd
        }
      }
      let childCursor = element.dataStart
      while (childCursor < clusterEnd) {
        const child = readEbmlElement(bytes, childCursor, clusterEnd)
        if (child.id === WEBM_CLUSTER) throw new Error('Nested WebM cluster detected')
        if (child.unknown) throw new Error('Unexpected unknown WebM cluster child')
        childCursor = child.dataEnd
      }
      clusters.push({ start: element.dataStart, end: clusterEnd })
      cursor = clusterEnd
      continue
    }
    if (element.unknown) break
    cursor = element.dataEnd
  }
  return { clusters, durationMs, timecodeScale: storedTimecodeScale }
}

async function loadExample(page: Page) {
  await page.goto('./')
  await page.getByRole('button', { name: 'Probar con fotos de ejemplo' }).click()
  await expect(page.locator('#mode-panel-create .drop-zone__preview')).toHaveCount(2)
  await page.getByRole('button', { name: 'Preparar la travesura' }).click()
}

async function openPlay(page: Page) {
  await page.goto('./')
  await page.getByRole('tab', { name: 'Juega y crea capturas' }).click()
  const panel = page.locator('#mode-panel-play')
  await expect(panel).toBeVisible()
  await expect(panel.locator('.sandbox-stage .canvas-loading')).toHaveCount(0)
  return panel
}

async function countTextLines(locator: Locator) {
  return locator.evaluate((element) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    const tops = new Set<number>()
    while (walker.nextNode()) {
      const node = walker.currentNode
      if (!node.textContent?.trim()) continue
      const range = document.createRange()
      range.selectNodeContents(node)
      for (const rect of range.getClientRects()) {
        if (rect.width > 0.5 && rect.height > 0.5) tops.add(Math.round(rect.top))
      }
    }
    return tops.size
  })
}

async function scrollElementToTop(page: Page, selector: string) {
  await page.evaluate((target) => {
    const element = document.querySelector(target)
    if (!element) throw new Error(`Missing element: ${target}`)
    window.scrollTo({ top: element.getBoundingClientRect().top + window.scrollY, behavior: 'instant' })
  }, selector)
  await page.waitForTimeout(180)
}

function pngSize(bytes: Buffer) {
  expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
  return {
    width: bytes.readUInt32BE(16),
    height: bytes.readUInt32BE(20),
  }
}

test('test_FEAT0009_REQ31_FEAT0005_REQ42_serves_CodePods_stripped_requests_without_redirecting', async ({ request }) => {
  for (const host of ['localhost', 'codepods.brunogrillo.dev', 'elfocam']) {
    const response = await request.get('/', { headers: { Host: host }, maxRedirects: 0 })

    expect(response.status(), `Host ${host}`).toBe(200)
    expect(await response.text(), `Host ${host}`).toMatch(
      /src="\/api\/proxy\/ElfoCam\/elfocam\/src\/main\.tsx(?:\?[^"]*)?"/,
    )
  }
})

test('test_FEAT0009_REQ31_direct_sprites_return_images_for_base_and_stripped_paths', async ({ request }) => {
  for (const path of [
    '/api/proxy/ElfoCam/elfocam/sprites/elves/boy-01.png',
    '/sprites/elves/boy-01.png',
    '/api/proxy/ElfoCam/elfocam/sprites/props/prop-01.png',
    '/sprites/props/prop-01.png',
  ]) {
    const response = await request.get(path, { maxRedirects: 0 })
    expect(response.status(), path).toBe(200)
    expect(response.headers()['content-type'], path).toContain('image/png')
    pngSize(await response.body())
  }
})

test('test_FEAT0005_REQ34_favicon_keeps_camera_and_adds_a_christmas_hat', async ({ request }) => {
  for (const path of ['/api/proxy/ElfoCam/elfocam/favicon.svg', '/favicon.svg']) {
    const response = await request.get(path, { maxRedirects: 0 })
    expect(response.status(), path).toBe(200)
    expect(response.headers()['content-type'], path).toContain('image/svg+xml')
    const svg = await response.text()
    expect(svg).toContain('viewBox="0 0 128 128" width="128" height="128"')
    expect(svg).toContain('<rect x="16" y="50" width="82" height="62"')
    expect(svg).toContain('<circle cx="57" cy="81" r="21"')
    expect(svg).toContain('M 32 46 C 36 16, 76 12, 98 30')
    expect(svg).toContain('<circle cx="101" cy="40" r="10.5"')
  }
})

test('test_FEAT0001_REQ21_modes_keep_independent_state_when_switching', async ({ page }) => {
  await page.goto('./')
  const tablist = page.getByRole('tablist', { name: 'Modos de ElfoCam' })
  await expect(tablist).toBeVisible()
  const createTab = page.getByRole('tab', { name: 'Crea tu vídeo' })
  const playTab = page.getByRole('tab', { name: 'Juega y crea capturas' })
  await expect(createTab).toHaveAttribute('aria-selected', 'true')
  await expect(playTab).toHaveAttribute('aria-selected', 'false')
  await expect(page.locator('#mode-panel-create')).toBeVisible()
  await expect(page.locator('#mode-panel-play')).toBeHidden()

  await page.getByRole('button', { name: 'Probar con fotos de ejemplo' }).click()
  await expect(page.locator('#mode-panel-create .drop-zone__preview')).toHaveCount(2)
  await page.getByRole('button', { name: 'Preparar la travesura' }).click()
  await page.getByLabel('Nombre de la habitación').fill('Salón independiente')

  await playTab.click()
  await expect(playTab).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('#mode-panel-play')).toBeVisible()
  await expect(page.locator('#mode-panel-create')).toBeHidden()
  const playPanel = page.locator('#mode-panel-play')
  await expect(playPanel.locator('.sandbox-stage .canvas-loading')).toHaveCount(0)
  const canvasBackground = playPanel.locator('.sandbox-canvas')
  await expect(canvasBackground).toHaveAttribute('data-background', /(entrada|salon)-/)
  const backgroundBefore = await canvasBackground.getAttribute('data-background')
  await playPanel.getByRole('button', { name: 'Guirnalda de luces navideñas', exact: true }).click()
  await expect(playPanel.getByRole('button', { name: 'Guirnalda de luces navideñas', exact: true })).toHaveAttribute('aria-pressed', 'true')

  await createTab.click()
  await expect(createTab).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('#mode-panel-create')).toBeVisible()
  await expect(page.getByLabel('Nombre de la habitación')).toHaveValue('Salón independiente')
  await expect(page.locator('#mode-panel-create .scene-summary__images figure')).toHaveCount(0)

  await playTab.click()
  await expect(canvasBackground).toHaveAttribute('data-background', backgroundBefore!)
  await expect(playPanel.getByRole('button', { name: 'Guirnalda de luces navideñas', exact: true })).toHaveAttribute('aria-pressed', 'true')
})

test('test_FEAT0001_REQ17_REQ22_REQ23_REQ24_REQ25_requires_two_photos_validates_files_and_shows_simplified_settings', async ({ page }) => {
  await page.goto('./')
  const createPanel = page.locator('#mode-panel-create')
  const continueButton = page.getByRole('button', { name: 'Preparar la travesura' })
  await expect(continueButton).toBeDisabled()
  await expect(createPanel.locator('.photo-slot')).toHaveCount(2)
  await expect(createPanel.locator('.photo-slot--during')).toHaveCount(0)
  await expect(page.getByText('La trastada empieza')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Gemini', exact: true })).toHaveAttribute('href', 'https://gemini.google.com/app')
  await expect(createPanel.locator('.photo-slot--before input')).toHaveAttribute('accept', /image\/jpeg,image\/png,image\/webp/)
  await expect(createPanel.locator('.photo-slot--after input')).toHaveAttribute('accept', /image\/jpeg,image\/png,image\/webp/)
  await expect(createPanel.locator('.privacy-note')).toContainText('Las fotos no se suben')

  const beforeInput = createPanel.locator('.photo-slot--before input')
  const beforeError = createPanel.locator('.photo-slot--before .field-error')
  await beforeInput.setInputFiles('package.json')
  await expect(beforeError).toHaveText('Usa una imagen JPG, PNG o WebP.')
  await beforeInput.setInputFiles({
    name: 'enorme.png',
    mimeType: 'image/png',
    buffer: Buffer.alloc(15 * 1024 * 1024 + 1),
  })
  await expect(beforeError).toHaveText('La imagen supera 15 MB. Elige una versión más ligera.')

  await beforeInput.setInputFiles('public/sprites/elves/boy-04.png')
  await expect(beforeError).toHaveText('')
  await expect(createPanel.locator('.drop-zone__preview')).toHaveCount(1)
  await expect(continueButton).toBeDisabled()
  await page.getByRole('button', { name: 'Quitar foto: Todo en orden' }).click()
  await expect(createPanel.locator('.drop-zone__preview')).toHaveCount(0)

  await page.getByRole('button', { name: 'Probar con fotos de ejemplo' }).click()
  await expect(createPanel.locator('.drop-zone__preview')).toHaveCount(2)
  await expect(page.getByText('Escena de ejemplo cargada. ¡Los elfos ya han pasado por aquí!')).toBeVisible()
  await expect(continueButton).toBeEnabled()
  await continueButton.click()

  await expect(page.getByLabel('Nombre de la habitación')).toHaveAttribute('maxlength', '40')
  await page.getByLabel('Nombre de la habitación').fill('Salón Casa Martínez')
  await expect(page.getByLabel('Nombre de la habitación')).toHaveValue('Salón Casa Martínez')
  const expectedToday = await page.evaluate(() => {
    const today = new Date()
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  })
  const recordingDate = page.getByLabel('Fecha de la grabación')
  const recordingTime = page.getByLabel('Hora de inicio')
  await expect(recordingDate).toHaveValue(expectedToday)
  await expect(recordingTime).toHaveValue('23:59:05')
  await expect(recordingTime).toHaveAttribute('step', '1')
  await recordingDate.fill('2026-12-31')
  await recordingTime.fill('23:59:58')
  await expect(recordingDate).toHaveValue('2026-12-31')
  await expect(recordingTime).toHaveValue('23:59:58')

  const roomBox = await page.locator('.recording-field--name').boundingBox()
  const dateBox = await page.locator('.recording-field').nth(1).boundingBox()
  const timeBox = await page.locator('.recording-field').nth(2).boundingBox()
  expect(roomBox).not.toBeNull()
  expect(dateBox).not.toBeNull()
  expect(timeBox).not.toBeNull()
  expect(Math.abs(roomBox!.y - dateBox!.y)).toBeLessThan(4)
  expect(Math.abs(dateBox!.y - timeBox!.y)).toBeLessThan(4)

  const mono = page.getByRole('checkbox', { name: /Blanco y negro/ })
  const pixel = page.getByRole('checkbox', { name: /Imagen pixelada/ })
  const errors = page.getByRole('checkbox', { name: /Errores de cámara/ })
  await expect(mono).not.toBeChecked()
  await expect(pixel).not.toBeChecked()
  await expect(errors).toBeChecked()
  await page.locator('.toggle-row', { hasText: 'Blanco y negro' }).click()
  await expect(mono).toBeChecked()
  await page.locator('.toggle-row', { hasText: 'Blanco y negro' }).click()
  await expect(mono).not.toBeChecked()

  await expect(page.getByRole('button', { name: '30 segundos', exact: true })).toHaveCount(0)
  await expect(page.getByText('Pequeños detalles')).toHaveCount(0)
  await expect(page.getByRole('switch', { name: /Sonidos de la travesura/ })).toHaveCount(0)
  await expect(page.getByRole('group', { name: /Color del elfo/ })).toHaveCount(0)

  const standard = page.locator('[data-creation-mode="standard"]')
  const total = page.locator('[data-creation-mode="total"]')
  await expect(standard).toHaveAttribute('aria-pressed', 'true')
  await expect(total).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('.manual-builder')).toHaveCount(0)
  await expect(page.locator('#mode-panel-create .action-palette')).toHaveCount(0)
  await expect(page.locator('.chaos-summary')).toHaveCount(0)
  await expect(standard.locator('.creation-mode__icon')).toBeVisible()
  await expect(standard).toContainText('Una trastada que crece hasta el gran final.')
  await expect(page.locator('.scene-summary')).not.toContainText('30 s')
  await expect(page.locator('.scene-summary')).not.toContainText('Foto final')
  await total.click()
  await expect(total).toHaveAttribute('aria-pressed', 'true')
  await expect(standard).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('.chaos-summary')).toHaveCount(0)
  await expect(total).toContainText('Elfos, objetos y sorpresas sin descanso.')
  await expect(page.locator('.scene-summary')).not.toContainText('Caos total de 30 s')
  await expect(page.getByRole('button', { name: 'Grabar mi trastada' })).toBeEnabled()
  await standard.click()
  await expect(standard).toHaveAttribute('aria-pressed', 'true')
})

test('test_FEAT0001_REQ31_REQ32_FEAT0007_REQ21_REQ12_FEAT0003_REQ110_REQ111_home_and_shared_music_controls', async ({ page }) => {
  await page.goto('./')
  await expect(page.locator('.how-flow__card')).toHaveCount(3)
  await expect(page.locator('.how-flow__arrow')).toHaveCount(2)
  await expect(page.locator('.how-compact')).toHaveCount(0)
  await expect(page.locator('.how-grid')).toHaveCount(0)
  await expect(page.getByText(/solo 30 segundos de magia/i)).toHaveCount(0)
  await expect(page.locator('.music-player__play')).toHaveText('')
  const trackBox = await page.locator('.music-player__select').boundingBox()
  const playBox = await page.locator('.music-player__play').boundingBox()
  expect(trackBox!.x + trackBox!.width).toBeLessThanOrEqual(playBox!.x + 1)

  await page.getByRole('link', { name: 'Juega con los elfos' }).click()
  await expect(page.getByRole('tab', { name: 'Juega y crea capturas' })).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('.music-player__select:visible')).toHaveCount(1)

  await page.getByRole('tab', { name: 'Crea tu vídeo' }).click()
  await page.getByRole('button', { name: 'Probar con fotos de ejemplo' }).click()
  await page.getByRole('button', { name: 'Preparar la travesura' }).click()
  const sceneTrack = page.getByLabel('Banda sonora')
  const globalTrack = page.getByLabel('Canción navideña')
  await sceneTrack.selectOption('deck-the-halls-b')
  await expect(globalTrack).toHaveValue('deck-the-halls-b')
  await globalTrack.selectOption('jingle-bells-3')
  await expect(sceneTrack).toHaveValue('jingle-bells-3')
  await expect(page.locator('.scene-summary__recipe')).toHaveCount(0)
  expect(await page.locator('.privacy-note').count()).toBe(0)
  await page.getByRole('button', { name: 'Cambiar fotos' }).click()
  expect(await page.locator('.privacy-note span').evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize))).toBeGreaterThanOrEqual(14)
})

test('test_FEAT0008_REQ23_REQ24_FEAT0003_REQ112_FEAT0001_REQ33_refines_selectors_compact_cards_and_type_scale', async ({ page }) => {
  await loadExample(page)

  const language = page.locator('.language-flags')
  const spanishFlag = language.getByRole('button', { name: 'Español' })
  const englishFlag = language.getByRole('button', { name: 'English' })
  await expect(spanishFlag).toHaveAttribute('aria-pressed', 'true')
  await expect(spanishFlag).toHaveCSS('background-color', 'rgb(208, 239, 145)')
  await expect(spanishFlag).toHaveCSS('opacity', '1')
  await expect(englishFlag).toHaveAttribute('aria-pressed', 'false')
  await expect(englishFlag).toHaveCSS('opacity', '0.62')
  await expect(page.locator('.language-select')).toHaveCount(0)

  const globalTrack = page.getByLabel('Canción navideña')
  await expect(globalTrack.locator('option[value="none"]')).toHaveCount(0)
  await expect(page.locator('.music-player__select')).toHaveCSS('background-color', 'rgb(208, 239, 145)')
  await expect(page.locator('.music-player__play')).toHaveCSS('background-color', 'rgb(208, 239, 145)')

  const sceneTrack = page.getByLabel('Banda sonora')
  await sceneTrack.selectOption('deck-the-halls-b')
  await expect(sceneTrack).toHaveCSS('background-color', 'rgb(41, 71, 58)')
  await expect(sceneTrack.locator('option:checked')).toHaveCSS('background-color', 'rgb(208, 239, 145)')
  await expect(sceneTrack.locator('option:not(:checked)').first()).toHaveCSS('background-color', 'rgb(13, 43, 34)')
  await expect(page.locator('.scene-summary__label')).toHaveCSS('font-size', '16px')
  await expect(page.locator('.studio-step small').first()).toHaveCSS('font-size', '14px')
  await expect(page.locator('.render-note')).toHaveCSS('font-size', '13px')
  await expect(page.locator('.render-privacy')).toHaveCSS('font-size', '12px')
  await expect(page.locator('.render-privacy')).toHaveCSS('font-weight', '600')

  const standard = page.locator('[data-creation-mode="standard"]')
  const total = page.locator('[data-creation-mode="total"]')
  await expect(standard.locator('.creation-mode__icon')).toHaveText('🧝')
  await expect(total.locator('.creation-mode__icon')).toHaveText('💥')
  await expect(standard.locator('.creation-mode__icon svg')).toHaveCount(0)
  await expect(standard).toHaveCSS('min-height', '0px')
  await expect(standard.locator('.creation-mode__icon')).toHaveCSS('font-size', '28px')
  await expect(standard.locator('small')).toHaveCSS('font-size', '13px')

  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('.studio-step small').first()).toBeVisible()
  await expect(page.locator('.studio-step small').first()).toHaveCSS('font-size', '12px')
  await expect(page.locator('.scene-summary__label')).toHaveCSS('font-size', '16px')
})

test('test_FEAT0001_REQ45_REQ46_REQ47_FEAT0002_REQ42_standard_video_records_downloads_and_keeps_editable_state', async ({ page }) => {
  test.setTimeout(90_000)
  const pageErrors: string[] = []
  page.on('pageerror', (error) => pageErrors.push(error.message))

  await loadExample(page)
  const createPanel = page.locator('#mode-panel-create')
  await expect(page.locator('[data-creation-mode="standard"]')).toHaveAttribute('aria-pressed', 'true')
  await expect(createPanel.locator('.chaos-summary')).toHaveCount(0)
  await page.getByLabel('Nombre de la habitación').fill('Salón Estándar')

  const audio = page.locator('.music-player__audio')
  if (await audio.evaluate((element: HTMLAudioElement) => element.paused)) {
    await page.getByRole('button', { name: 'Reproducir música' }).click()
  }
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(false)
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.playbackRate)).toBe(1.5)
  await page.getByRole('button', { name: 'Grabar mi trastada' }).click()
  await expect(page.locator('.recording-heading h3')).toContainText(/Preparando a los elfos|Grabando la travesura/)
  await expect(page.getByRole('button', { name: 'Cancelar grabación' })).toBeVisible()
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(true)
  await expect(page.getByRole('button', { name: 'Reproducir música' })).toBeDisabled()

  const video = page.getByLabel('Tu vídeo de ElfoCam')
  await expect(video).toBeVisible({ timeout: 60_000 })
  const extension = await page.evaluate(() => (
    ['video/webm;codecs="vp9,opus"', 'video/webm;codecs="vp8,opus"', 'video/webm']
      .some((candidate) => MediaRecorder.isTypeSupported(candidate)) ? 'webm' : 'mp4'
  ))
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('link', { name: 'Descargar vídeo' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toBe(`elfocam-travesura.${extension}`)
  const artifactPath = `test-results/real-video-standard.${extension}`
  await download.saveAs(artifactPath)
  expect((await stat(artifactPath)).size).toBeGreaterThan(20_000)
  if (extension === 'webm') {
    const webm = inspectWebm(new Uint8Array(await readFile(artifactPath)))
    expect(webm.clusters.length).toBeGreaterThan(1)
    expect(webm.timecodeScale).not.toBeNull()
    expect(webm.durationMs).not.toBeNull()
    expect(webm.durationMs!).toBeGreaterThanOrEqual(29_000)
    expect(webm.durationMs!).toBeLessThanOrEqual(33_000)
  }

  await page.waitForFunction(() => {
    const element = document.querySelector<HTMLVideoElement>('video')
    return element && element.readyState >= 3 && element.videoWidth === 1280 && element.videoHeight === 720
  }, undefined, { timeout: 10_000 })
  const duration = await video.evaluate((element) => element.duration)
  expect(duration).toBeGreaterThanOrEqual(29)
  expect(duration).toBeLessThanOrEqual(33)
  await expect(page.locator('.result-file')).toContainText('30 segundos')
  const resultTypography = await page.locator('.result-actions').evaluate((element) => ({
    editLinks: getComputedStyle(element.querySelector('.result-edit-links button')!).fontSize,
    file: getComputedStyle(element.querySelector('.result-file')!).fontSize,
    fileSmall: getComputedStyle(element.querySelector('.result-file small')!).fontSize,
    socialPrompt: getComputedStyle(element.querySelector('.result-socials > span')!).fontSize,
  }))
  expect(resultTypography).toEqual({ editLinks: '12px', file: '8px', fileSmall: '10px', socialPrompt: '12px' })
  const socialLink = page.locator('.result-socials a')
  await expect(socialLink).toHaveText('@elfocam.ig #ElfoCam')
  await expect(socialLink).toHaveAttribute('href', 'https://www.instagram.com/elfocam.ig/')
  const socialSpacing = await page.locator('.result-socials').evaluate((element) => {
    const prompt = element.querySelector(':scope > span')!.getBoundingClientRect()
    const link = element.querySelector('a')!.getBoundingClientRect()
    return { gap: link.top - prompt.bottom }
  })
  expect(socialSpacing.gap).toBeGreaterThanOrEqual(4)
  await video.evaluate((element) => element.play())
  await expect.poll(() => video.evaluate((element) => element.currentTime)).toBeGreaterThan(0.1)
  await expect.poll(() => video.evaluate((element: HTMLVideoElement & { webkitAudioDecodedByteCount: number }) => element.webkitAudioDecodedByteCount)).toBeGreaterThan(0)
  expect(await audio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(true)
  await video.evaluate((element) => element.pause())

  await page.getByRole('button', { name: 'Editar ajustes' }).click()
  await expect(page.getByLabel('Nombre de la habitación')).toHaveValue('Salón Estándar')
  await expect(page.locator('[data-creation-mode="standard"]')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#mode-panel-create .action-palette')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Reproducir música' })).toBeVisible()
  expect(await audio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(true)
  expect(pageErrors).toEqual([])
})

test('test_FEAT0002_REQ14_REQ33_REQ42_FEAT0001_REQ45_REQ46_REQ48_FEAT0003_REQ36_total_chaos_video_renders_30s_pauses_music_and_resets', async ({ page }) => {
  test.setTimeout(110_000)
  const pageErrors: string[] = []
  page.on('pageerror', (error) => pageErrors.push(error.message))

  await loadExample(page)
  const createPanel = page.locator('#mode-panel-create')
  await page.locator('[data-creation-mode="total"]').click()
  await expect(page.locator('.chaos-summary')).toHaveCount(0)
  await expect(createPanel.locator('[data-creation-mode="total"]')).toHaveAttribute('aria-pressed', 'true')

  const audio = page.locator('.music-player__audio')
  if (await audio.evaluate((element: HTMLAudioElement) => element.paused)) {
    await page.getByRole('button', { name: 'Reproducir música' }).click()
  }
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(false)
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.playbackRate)).toBe(1.5)
  await page.getByRole('button', { name: 'Grabar mi trastada' }).click()
  await expect(page.getByRole('button', { name: 'Cancelar grabación' })).toBeVisible()
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(true)
  await expect(page.getByRole('button', { name: 'Reproducir música' })).toBeDisabled()

  const video = page.getByLabel('Tu vídeo de ElfoCam')
  await expect(video).toBeVisible({ timeout: 80_000 })
  const extension = await page.evaluate(() => (
    ['video/webm;codecs="vp9,opus"', 'video/webm;codecs="vp8,opus"', 'video/webm']
      .some((candidate) => MediaRecorder.isTypeSupported(candidate)) ? 'webm' : 'mp4'
  ))
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('link', { name: 'Descargar vídeo' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toBe(`elfocam-travesura.${extension}`)
  const artifactPath = `test-results/real-video-total.${extension}`
  await download.saveAs(artifactPath)
  expect(await download.failure()).toBeNull()
  await expect.poll(async () => (await stat(artifactPath)).size, { timeout: 10_000 }).toBeGreaterThan(20_000)

  await page.waitForFunction(() => {
    const element = document.querySelector<HTMLVideoElement>('video')
    return element && element.readyState >= 3 && element.videoWidth === 1280 && element.videoHeight === 720
  }, undefined, { timeout: 10_000 })
  const duration = await video.evaluate((element) => element.duration)
  expect(duration).toBeGreaterThanOrEqual(29)
  expect(duration).toBeLessThanOrEqual(33)
  await expect(page.locator('.result-file')).toContainText('30 segundos')

  expect(await audio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(true)
  await expect(page.getByRole('button', { name: 'Reproducir música' })).toBeDisabled()
  await video.evaluate((element) => element.play())
  await expect.poll(() => video.evaluate((element) => element.currentTime)).toBeGreaterThan(0.1)
  expect(await audio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(true)
  await expect.poll(() => video.evaluate((element: HTMLVideoElement & { webkitAudioDecodedByteCount: number }) => element.webkitAudioDecodedByteCount)).toBeGreaterThan(0)
  await video.evaluate((element) => element.pause())
  await page.waitForTimeout(300)
  expect(await audio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(true)

  await page.getByRole('button', { name: 'Empezar de nuevo' }).click()
  await expect(page.locator('#mode-panel-create .photo-grid')).toBeVisible()
  await expect(page.locator('#mode-panel-create .drop-zone__preview')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Preparar la travesura' })).toBeDisabled()
  await expect(page.locator('video')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Reproducir música' })).toBeVisible()
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.playbackRate)).toBe(1)
  expect(pageErrors).toEqual([])
})

test('test_FEAT0001_REQ21_REQ41_cancels_an_active_recording_and_returns_to_settings', async ({ page }) => {
  await loadExample(page)
  await page.locator('[data-creation-mode="total"]').click()
  await page.getByRole('button', { name: 'Grabar mi trastada' }).click()
  await expect(page.getByRole('heading', { name: 'Grabando la travesura' })).toBeVisible({ timeout: 20_000 })
  await page.getByRole('button', { name: 'Cancelar grabación' }).click()
  await expect(page.getByRole('button', { name: 'Grabar mi trastada' })).toBeVisible()
  await expect(page.locator('canvas.video-canvas')).toHaveCount(0)
  await expect(page.locator('video')).toHaveCount(0)
})

test('test_FEAT0001_REQ21_REQ41_ignores_a_cancelled_preparation_after_restart', async ({ page }) => {
  await loadExample(page)
  await page.locator('[data-creation-mode="total"]').click()
  await page.getByRole('button', { name: 'Grabar mi trastada' }).click()
  await page.getByRole('button', { name: 'Cancelar grabación' }).click()
  await expect(page.getByRole('button', { name: 'Grabar mi trastada' })).toBeVisible()
  await page.getByRole('button', { name: 'Grabar mi trastada' }).click()
  await expect(page.locator('.recording-heading h3')).toContainText(/Preparando a los elfos|Grabando la travesura/)
  await page.getByRole('button', { name: 'Cancelar grabación' }).click()
  await expect(page.getByRole('button', { name: 'Grabar mi trastada' })).toBeVisible()
  await expect(page.getByText('Los elfos han cortado la señal')).toHaveCount(0)
})

test('test_FEAT0004_REQ15_REQ16_REQ31_sandbox_arms_tools_previews_dice_repeats_and_uses_fullscreen', async ({ page }) => {
  const pageErrors: string[] = []
  page.on('pageerror', (error) => pageErrors.push(error.message))
  const playPanel = await openPlay(page)
  await expect(playPanel.getByRole('heading', { name: 'Juega y crea capturas' })).toBeVisible()
  const canvas = playPanel.locator('.sandbox-canvas')
  await expect(canvas).toHaveAttribute('aria-label', 'Escena interactiva para jugar con los elfos')
  const paletteButtons = playPanel.locator('.palette-panel button')
  await expect(playPanel.getByRole('tab')).toHaveCount(4)
  await expect(playPanel.getByRole('tab', { name: 'Objetos', exact: true })).toHaveAttribute('aria-selected', 'true')
  await expect(paletteButtons).toHaveCount(10)
  await expect(playPanel.locator('.palette-button--music')).toBeVisible()
  const gravityToggle = playPanel.getByRole('button', { name: 'Activar gravedad', exact: true })
  await expect(gravityToggle).toBeVisible()
  await expect(gravityToggle.locator('svg')).toHaveClass(/lucide-circle-chevrons-down/)
  await expect(gravityToggle).toHaveAttribute('aria-pressed', 'false')
  await gravityToggle.click()
  await expect(playPanel.getByRole('button', { name: 'Desactivar gravedad', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await playPanel.getByRole('button', { name: 'Desactivar gravedad', exact: true }).click()
  await expect(gravityToggle).toHaveAttribute('aria-pressed', 'false')
  const diceButton = playPanel.getByRole('button', { name: 'Dado sorpresa', exact: true })
  await expect(playPanel.getByTestId('dice-preview')).toContainText('Dado sorpresa')
  await expect(diceButton).toHaveAttribute('aria-pressed', 'true')
  await expect(canvas).toHaveAttribute('data-tool', 'dice')
  const deselectedProp = playPanel.getByRole('button', { name: 'Guirnalda de luces navideñas', exact: true })
  await deselectedProp.click()
  await expect(deselectedProp).toHaveAttribute('aria-pressed', 'true')
  const propStyle = await playPanel.getByRole('button', { name: 'Calcetín navideño', exact: true }).evaluate((element) => {
    const style = getComputedStyle(element)
    return { background: style.backgroundColor, border: style.borderColor }
  })
  await expect.poll(() => diceButton.evaluate((element) => {
    const style = getComputedStyle(element)
    return { background: style.backgroundColor, border: style.borderColor }
  })).toEqual(propStyle)
  await diceButton.click()
  await expect(diceButton).toHaveAttribute('aria-pressed', 'true')
  await expect(canvas).toHaveAttribute('data-tool', 'dice')
  await expect(playPanel.getByRole('button', { name: 'Guirnalda de luces navideñas', exact: true })).toBeEnabled()
  await expect(playPanel.getByRole('button', { name: 'Dado sorpresa', exact: true })).toBeEnabled()
  await playPanel.getByRole('tab', { name: 'Elfo', exact: true }).click()
  await expect(paletteButtons).toHaveCount(10)
  await expect(playPanel.getByRole('button', { name: 'Elfo rodando', exact: true })).toBeEnabled()
  await expect(playPanel.getByRole('button', { name: 'Elfo risitas', exact: true })).toBeEnabled()
  await playPanel.getByRole('tab', { name: 'Elfa', exact: true }).click()
  await expect(paletteButtons).toHaveCount(10)
  await expect(playPanel.getByRole('button', { name: 'Elfa saltando', exact: true })).toBeEnabled()
  await expect(playPanel.getByRole('button', { name: 'Elfa risitas', exact: true })).toBeEnabled()
  await playPanel.getByRole('tab', { name: 'Edición', exact: true }).click()
  await expect(paletteButtons).toHaveCount(5)
  await expect(playPanel.getByRole('button', { name: 'Selección', exact: true })).toBeEnabled()
  await expect(playPanel.getByRole('button', { name: 'Goma de borrar', exact: true })).toBeEnabled()
  await expect(playPanel.getByRole('button', { name: 'Colocar texto', exact: true })).toBeEnabled()
  await expect(playPanel.getByRole('button', { name: 'Marco de cámara', exact: true })).toBeEnabled()
  await expect(playPanel.getByRole('button', { name: 'Filtro de cámara', exact: true })).toBeEnabled()
  await playPanel.getByRole('tab', { name: 'Objetos', exact: true }).click()
  await expect(paletteButtons).toHaveCount(10)

  await expect(canvas).toHaveAttribute('data-background', /(entrada|salon)-/)
  const initialBackground = await canvas.getAttribute('data-background')
  await expect(playPanel.getByRole('button', { name: 'Fondo aleatorio' })).toHaveCount(0)
  await playPanel.getByRole('button', { name: 'Reiniciar escena' }).click()
  await expect.poll(() => canvas.getAttribute('data-background')).not.toBe(initialBackground)

  await playPanel.locator('.sandbox-topbar input[type=file]').setInputFiles('public/sprites/props/prop-10.png')
  await expect(canvas).toHaveAttribute('data-background', 'prop-10.png')

  const prop = playPanel.getByRole('button', { name: 'Calcetín navideño', exact: true })
  const before = await canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL())
  await prop.click()
  await expect(prop).toHaveAttribute('aria-pressed', 'true')
  await expect(playPanel.getByTestId('palette-selection')).toContainText('Calcetín navideño')
  await expect(playPanel.getByTestId('palette-selection')).toContainText('Pulsa la escena')
  await page.waitForTimeout(250)
  await expect(canvas).toHaveAttribute('data-actor-count', '0')
  const afterPalette = await canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL())
  expect(afterPalette).toBe(before)
  await canvas.hover({ position: { x: 300, y: 220 } })
  await expect(playPanel.locator('.sandbox-tool-cursor img')).toBeVisible()
  await expect(playPanel.locator('.sandbox-tool-cursor img')).toHaveAttribute('src', /prop-02\.png/)

  await canvas.click({ position: { x: 300, y: 220 } })
  await expect(canvas).toHaveAttribute('data-actor-count', '1')
  await page.waitForTimeout(150)
  const afterCanvasClick = await canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL())
  expect(afterCanvasClick).not.toBe(afterPalette)

  await playPanel.getByRole('tab', { name: 'Elfo', exact: true }).click()
  await expect(playPanel.locator('.palette-grid--elves button')).toHaveCount(10)
  await expect(playPanel.getByRole('button', { name: 'Elfo rodando', exact: true })).toBeVisible()
  await expect(playPanel.getByTestId('palette-selection')).toContainText('Calcetín navideño')
  await playPanel.getByRole('tab', { name: 'Elfa', exact: true }).click()
  await expect(playPanel.locator('.palette-grid--elves button')).toHaveCount(10)
  await expect(playPanel.getByRole('button', { name: 'Elfa risitas', exact: true })).toBeVisible()
  await playPanel.getByRole('tab', { name: 'Edición', exact: true }).click()
  await expect(playPanel.locator('.palette-panel button')).toHaveCount(5)
  await expect(playPanel.getByRole('button', { name: 'Selección', exact: true })).toBeVisible()
  await expect(playPanel.getByRole('button', { name: 'Goma de borrar', exact: true })).toBeVisible()
  await expect(playPanel.getByRole('button', { name: 'Colocar texto', exact: true })).toBeVisible()
  await expect(playPanel.getByRole('button', { name: 'Marco de cámara', exact: true })).toBeVisible()

  const dice = playPanel.getByRole('button', { name: 'Dado sorpresa', exact: true })
  await dice.click()
  await expect(dice).toHaveAttribute('aria-pressed', 'true')
  const dicePreview = playPanel.getByTestId('dice-preview')
  await expect(dicePreview).toBeVisible()
  await expect(dicePreview).toContainText('Dado sorpresa')
  await expect(dicePreview).toContainText('Presiona espacio para cambiar.')
  await page.evaluate(() => {
    ;(window as unknown as { originalRandom: () => number }).originalRandom = Math.random
    Math.random = () => 0
  })
  await page.keyboard.press('Space')
  const firstPreview = await dicePreview.locator('img').getAttribute('src')
  await page.evaluate(() => { Math.random = () => 0.999999 })
  await page.keyboard.press('Space')
  await expect(dicePreview.locator('img')).not.toHaveAttribute('src', firstPreview!)
  await page.evaluate(() => {
    Math.random = (window as unknown as { originalRandom: () => number }).originalRandom
  })
  await dice.click()
  await expect(dice).toHaveAttribute('aria-pressed', 'true')
  await expect(canvas).toHaveAttribute('data-actor-count', '2')
  await canvas.click({ position: { x: 500, y: 300 } })
  await expect(canvas).toHaveAttribute('data-actor-count', '3')

  await playPanel.getByRole('tab', { name: 'Objetos', exact: true }).click()
  await playPanel.getByRole('button', { name: 'Gorro de Papá Noel', exact: true }).click()
  await canvas.scrollIntoViewIfNeeded()
  await page.waitForTimeout(100)
  const repeatBox = await canvas.boundingBox()
  await page.mouse.move(repeatBox!.x + 240, repeatBox!.y + 180)
  await page.mouse.down()
  await page.waitForTimeout(820)
  await page.mouse.up()
  expect(Number(await canvas.getAttribute('data-actor-count'))).toBeGreaterThanOrEqual(6)

  await playPanel.getByRole('button', { name: 'Pantalla completa', exact: true }).click()
  await expect(playPanel.locator('.sandbox-studio')).toHaveClass(/is-fullscreen/)
  await expect(playPanel.locator('.action-palette')).toBeVisible()
  await expect(playPanel.locator('.palette-button--music')).toBeVisible()
  await playPanel.getByRole('button', { name: 'Salir de pantalla completa', exact: true }).click()
  await expect(playPanel.locator('.sandbox-studio')).not.toHaveClass(/is-fullscreen/)

  await playPanel.getByRole('button', { name: 'Reiniciar escena' }).click()
  const resetDialog = playPanel.getByRole('dialog', { name: '¿Mantener tu foto?' })
  await expect(resetDialog).toBeVisible()
  await resetDialog.getByRole('button', { name: 'Mantener foto' }).click()
  await expect(resetDialog).toHaveCount(0)
  await expect(canvas).toHaveAttribute('data-background', 'prop-10.png')
  await expect(canvas).toHaveAttribute('data-actor-count', '0')
  await playPanel.getByRole('button', { name: 'Reiniciar escena' }).click()
  await expect(resetDialog).toBeVisible()
  await resetDialog.getByRole('button', { name: 'Cambiar fondo' }).click()
  await expect(resetDialog).toHaveCount(0)
  await expect.poll(() => canvas.getAttribute('data-background')).toMatch(/(entrada|salon)-/)
  await expect(canvas).toHaveAttribute('data-actor-count', '0')
  await expect(canvas).toBeVisible()
  await expect(playPanel.getByRole('heading', { name: 'Juega y crea capturas' })).toBeVisible()
  expect(pageErrors).toEqual([])
})

test('test_FEAT0004_REQ16_REQ43_REQ44_REQ45_capture_freezes_drags_erases_adds_text_and_exports_both_ratios', async ({ page }) => {
  await page.addInitScript(() => {
    const original = Element.prototype.setPointerCapture
    Element.prototype.setPointerCapture = function (this: Element, pointerId: number) {
      const root = document.documentElement.dataset
      root.pointerCaptures = String(Number(root.pointerCaptures || 0) + 1)
      return original.call(this, pointerId)
    }
  })
  const pageErrors: string[] = []
  page.on('pageerror', (error) => pageErrors.push(error.message))
  const playPanel = await openPlay(page)
  const canvas = playPanel.locator('.sandbox-canvas')
  await playPanel.getByRole('button', { name: 'Guirnalda de luces navideñas', exact: true }).click()
  await canvas.click({ position: { x: 300, y: 240 } })
  await playPanel.getByRole('tab', { name: 'Elfo', exact: true }).click()
  await playPanel.getByRole('button', { name: 'Elfo rodando', exact: true }).click()
  await canvas.click({ position: { x: 430, y: 250 } })
  await expect(canvas).toHaveAttribute('data-actor-count', '2')
  await playPanel.getByRole('tab', { name: 'Edición', exact: true }).click()
  await expect(playPanel.getByRole('button', { name: 'Marco de cámara', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await playPanel.getByRole('tab', { name: 'Objetos', exact: true }).click()

  await playPanel.getByRole('button', { name: 'Pausar la imagen', exact: true }).click()
  await expect(canvas).toHaveAttribute('data-capturing', 'true')
  await expect(playPanel.getByRole('heading', { name: 'Juega y crea capturas' })).toBeVisible()
  await expect(playPanel.locator('.sandbox-capture-badge')).toHaveCount(0)
  await expect(playPanel.locator('.action-palette')).toBeVisible()
  await expect(playPanel.getByRole('tab')).toHaveCount(4)
  await expect(playPanel.locator('.palette-panel button')).toHaveCount(10)
  await expect(playPanel.locator('.sandbox-stage__meta')).toHaveCount(0)
  const frozen = await canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL())
  await page.waitForTimeout(250)
  expect(await canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL())).toBe(frozen)

  await playPanel.getByRole('tab', { name: 'Edición', exact: true }).click()
  const filterToggle = playPanel.getByRole('button', { name: 'Filtro de cámara', exact: true })
  await expect(filterToggle).toHaveAttribute('aria-pressed', 'false')
  await expect(playPanel.getByRole('button', { name: 'Colorido', exact: true })).toHaveCount(0)
  await filterToggle.click()
  await expect(filterToggle).toHaveAttribute('aria-pressed', 'false')
  const filterDialog = playPanel.getByRole('dialog', { name: 'Filtro de cámara' })
  await expect(filterDialog).toBeVisible()
  const normalFilter = filterDialog.getByRole('button', { name: 'Normal', exact: true })
  const colorFilter = filterDialog.getByRole('button', { name: 'Colorido', exact: true })
  await expect(normalFilter).toHaveAttribute('aria-pressed', 'true')
  await colorFilter.click()
  await expect(colorFilter).toHaveAttribute('aria-pressed', 'true')
  const saturation = filterDialog.getByLabel('Saturación', { exact: true })
  const hue = filterDialog.getByLabel('Tono', { exact: true })
  await expect(saturation).toBeVisible()
  await expect(hue).toBeVisible()
  await expect(filterToggle).toHaveAttribute('aria-pressed', 'true')
  await saturation.fill('0')
  await expect.poll(() => canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL())).not.toBe(frozen)
  await hue.fill('120')
  await expect(hue).toHaveValue('120')
  const colorizedCanvas = await canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL())
  expect(colorizedCanvas).not.toBe(frozen)
  await filterDialog.getByRole('button', { name: 'Listo', exact: true }).click()
  await expect(filterDialog).toHaveCount(0)
  await expect(filterToggle).toHaveAttribute('aria-pressed', 'true')
  await expect(playPanel.getByRole('button', { name: 'Normal', exact: true })).toHaveCount(0)
  await page.waitForTimeout(120)
  expect(await canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL())).toBe(colorizedCanvas)
  await filterToggle.click()
  const reopenedFilter = playPanel.getByRole('dialog', { name: 'Filtro de cámara' })
  await expect(reopenedFilter.getByRole('button', { name: 'Colorido', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(reopenedFilter.getByLabel('Saturación', { exact: true })).toHaveValue('0')
  await expect(reopenedFilter.getByLabel('Tono', { exact: true })).toHaveValue('120')
  await expect(filterToggle).toHaveAttribute('aria-pressed', 'true')
  await reopenedFilter.getByRole('button', { name: 'Normal', exact: true }).click()
  await expect(reopenedFilter.getByRole('button', { name: 'Normal', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(filterToggle).toHaveAttribute('aria-pressed', 'false')
  await reopenedFilter.getByRole('button', { name: 'Cerrar', exact: true }).click()
  await expect(reopenedFilter).toHaveCount(0)
  await expect(filterToggle).toHaveAttribute('aria-pressed', 'false')
  await expect(playPanel.getByRole('button', { name: 'Normal', exact: true })).toHaveCount(0)
  await expect.poll(() => canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL())).toBe(frozen)
  const frameToggle = playPanel.getByRole('button', { name: 'Marco de cámara', exact: true })
  await expect(frameToggle).toHaveAttribute('aria-pressed', 'true')
  await frameToggle.click()
  await expect(frameToggle).toHaveAttribute('aria-pressed', 'false')
  await frameToggle.click()
  await expect(frameToggle).toHaveAttribute('aria-pressed', 'true')

  await playPanel.getByRole('button', { name: 'Colocar texto', exact: true }).click()
  const textBox = await canvas.boundingBox()
  await canvas.click({ position: { x: textBox!.width * 0.5, y: textBox!.height * 0.26 } })
  const textInput = playPanel.getByLabel('Texto para colocar')
  await expect(textInput).toBeVisible()
  await textInput.fill('¡Feliz Navidad!')
  const rotationInput = playPanel.getByLabel('Rotación', { exact: true })
  await expect(rotationInput).toBeVisible()
  await rotationInput.focus()
  for (let step = 0; step < 6; step += 1) await page.keyboard.press('ArrowRight')
  await expect(rotationInput).toHaveValue('30')
  await playPanel.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await expect(canvas).toHaveAttribute('data-actor-count', '3')

  await canvas.click({ position: { x: textBox!.width * 0.5, y: textBox!.height * 0.26 } })
  const editDialog = playPanel.getByRole('dialog', { name: 'Edita tu texto' })
  await expect(editDialog).toBeVisible()
  await expect(editDialog.getByLabel('Texto para colocar')).toHaveValue('¡Feliz Navidad!')
  await expect(editDialog.getByLabel('Rotación', { exact: true })).toHaveValue('30')
  await editDialog.getByRole('button', { name: 'Cancelar', exact: true }).click()
  await expect(editDialog).toHaveCount(0)

  await playPanel.getByRole('tab', { name: 'Objetos', exact: true }).click()
  await playPanel.getByRole('button', { name: 'Calcetín navideño', exact: true }).click()
  await canvas.scrollIntoViewIfNeeded()
  await page.waitForTimeout(100)
  const box = await canvas.boundingBox()
  const textX = box!.x + box!.width * 0.5
  const textY = box!.y + box!.height * 0.26
  const beforeDrag = await canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL())
  await page.mouse.move(textX, textY)
  await page.mouse.down()
  await page.mouse.move(box!.x + box!.width * 0.65, box!.y + box!.height * 0.4, { steps: 6 })
  await page.mouse.up()
  await expect(canvas).toHaveAttribute('data-actor-count', '3')
  expect(await canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL())).not.toBe(beforeDrag)
  expect(Number(await page.evaluate(() => document.documentElement.dataset.pointerCaptures || 0))).toBeGreaterThan(0)

  await playPanel.getByRole('tab', { name: 'Edición', exact: true }).click()
  await playPanel.getByRole('button', { name: 'Goma de borrar', exact: true }).click()
  await canvas.click({ position: { x: 300, y: 240 } })
  await expect(canvas).toHaveAttribute('data-actor-count', '2')

  const horizontalDownload = page.waitForEvent('download')
  await playPanel.getByRole('button', { name: 'Descargar captura PNG', exact: true }).click()
  const horizontal = await horizontalDownload
  expect(horizontal.suggestedFilename()).toMatch(/^elfocam-captura-\d+\.png$/)
  const horizontalPath = 'test-results/real-capture-horizontal.png'
  await horizontal.saveAs(horizontalPath)
  const horizontalBytes = await readFile(horizontalPath)
  expect(horizontalBytes.length).toBeGreaterThan(20_000)
  expect(pngSize(horizontalBytes)).toEqual({ width: 1280, height: 720 })

  await playPanel.getByRole('button', { name: 'Vertical', exact: true }).click()
  await expect(canvas).toHaveAttribute('width', '720')
  await expect(canvas).toHaveAttribute('height', '1280')
  await expect.poll(() => canvas.evaluate((element: HTMLCanvasElement) => (
    element.getContext('2d')!.getImageData(0, 0, 1, 1).data[3]
  ))).toBe(255)
  const verticalDownload = page.waitForEvent('download')
  await playPanel.getByRole('button', { name: 'Descargar captura PNG', exact: true }).click()
  const vertical = await verticalDownload
  const verticalPath = 'test-results/real-capture-vertical.png'
  await vertical.saveAs(verticalPath)
  const verticalBytes = await readFile(verticalPath)
  expect(verticalBytes.length).toBeGreaterThan(20_000)
  expect(pngSize(verticalBytes)).toEqual({ width: 720, height: 1280 })

  await playPanel.getByRole('button', { name: 'Volver al juego', exact: true }).click()
  await expect(canvas).toHaveAttribute('data-capturing', 'false')
  await expect(playPanel.getByRole('heading', { name: 'Juega y crea capturas' })).toBeVisible()
  await expect(playPanel.locator('.sandbox-capture-badge')).toHaveCount(0)
  await expect(playPanel.getByRole('button', { name: 'Pausar la imagen', exact: true })).toBeVisible()
  await expect(playPanel.getByRole('tab')).toHaveCount(4)
  await expect(playPanel.getByRole('tab', { name: 'Edición', exact: true })).toHaveAttribute('aria-selected', 'true')
  await expect(playPanel.locator('.palette-panel button')).toHaveCount(5)
  await expect(playPanel.getByRole('button', { name: 'Marco de cámara', exact: true })).toHaveAttribute('aria-pressed', 'true')
  expect(pageErrors).toEqual([])
})

test('test_FEAT0003_REQ11_REQ12_REQ13_REQ41_REQ18_REQ112_web_music_is_shared_optional_and_attributed', async ({ page }) => {
  await page.goto('./')
  const selector = page.getByLabel('Canción navideña')
  const audio = page.locator('.music-player__audio')
  const initialTrack = await selector.inputValue()
  const titles: Record<string, string> = {
    'deck-the-halls-b': 'Deck the Halls',
    'jingle-bells-3': 'Jingle Bells',
    'up-on-a-housetop': 'Up on a Housetop',
  }
  expect(Object.keys(titles)).toContain(initialTrack)
  await expect(page.getByRole('switch', { name: /Canción acelerada/ })).toHaveCount(0)
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(false)
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.playbackRate)).toBe(1)
  await expect(page.getByRole('button', { name: 'Pausar música' })).toBeVisible()
  await expect(page.locator('.music-attribution')).toContainText(`"${titles[initialTrack]}" Kevin MacLeod`)
  await expect(page.getByRole('link', { name: 'incompetech.com', exact: true })).toHaveAttribute('href', 'https://incompetech.com')
  await expect(page.getByRole('link', { name: 'CC BY 4.0', exact: true })).toHaveAttribute('href', 'https://creativecommons.org/licenses/by/4.0/')

  await expect(selector.locator('option[value="none"]')).toHaveCount(0)
  await page.getByRole('button', { name: 'Probar con fotos de ejemplo' }).click()
  await page.getByRole('button', { name: 'Preparar la travesura' }).click()
  await page.getByLabel('Banda sonora').selectOption('none')
  await expect(page.getByRole('button', { name: 'Reproducir música' })).toBeDisabled()
  await expect(page.locator('.music-attribution')).toHaveCount(0)
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(true)
  await page.getByRole('button', { name: 'Cambiar fotos' }).click()

  await selector.selectOption('jingle-bells-3')
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(true)
  await page.getByRole('button', { name: 'Reproducir música' }).click()
  await expect(page.getByRole('button', { name: 'Pausar música' })).toBeVisible()
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.currentTime)).toBeGreaterThan(0)
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.playbackRate)).toBe(1)
  await selector.selectOption('deck-the-halls-b')
  await expect(audio).toHaveAttribute('src', /\/audio\/music\/deck-the-halls-b\.mp3$/)
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(false)
  await expect(page.locator('.music-attribution')).toContainText('"Deck the Halls" Kevin MacLeod')
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.playbackRate)).toBe(1)
  await page.getByRole('button', { name: 'Pausar música' }).click()
  await expect(page.getByRole('button', { name: 'Reproducir música' })).toBeVisible()
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(true)

  await page.getByRole('button', { name: 'Reproducir música' }).click()
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(false)
  await page.getByRole('tab', { name: 'Juega y crea capturas' }).click()
  await expect(page.locator('#mode-panel-play')).toBeVisible()
  await page.waitForTimeout(300)
  expect(await audio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(false)
  expect(await audio.evaluate((element: HTMLAudioElement) => element.playbackRate)).toBe(1.5)
})

test('test_FEAT0003_REQ15_REQ16_REQ18_attempts_autoplay_and_recovers_from_browser_blocking', async ({ page }) => {
  await page.addInitScript(() => {
    const originalPlay = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      if (this instanceof HTMLAudioElement) {
        const root = document.documentElement.dataset
        root.audioPlayAttempts = String(Number(root.audioPlayAttempts || 0) + 1)
        if (root.audioAllowed !== 'yes') {
          return Promise.reject(new DOMException('Autoplay blocked for test', 'NotAllowedError'))
        }
      }
      return originalPlay.call(this)
    }
  })
  await page.goto('./')
  const audio = page.locator('.music-player__audio')
  await expect.poll(() => page.evaluate(() => Number(document.documentElement.dataset.audioPlayAttempts || 0))).toBeGreaterThan(0)
  expect(await audio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(true)
  await expect(page.getByRole('alert')).toContainText('activar la música')
  await expect(page.getByRole('switch', { name: /Canción acelerada/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Reproducir música' })).toBeVisible()

  await page.evaluate(() => { document.documentElement.dataset.audioAllowed = 'yes' })
  await page.getByRole('button', { name: 'Probar con fotos de ejemplo' }).click()
  await expect(page.locator('#mode-panel-create .drop-zone__preview')).toHaveCount(2)
  await expect(page.getByRole('button', { name: 'Pausar música' })).toBeVisible()
  await page.getByRole('button', { name: 'Preparar la travesura' }).click()
  await expect(page.getByRole('button', { name: 'Pausar música' })).toBeVisible()
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.playbackRate)).toBe(1.5)
  await page.getByRole('button', { name: 'Pausar música' }).click()
  await page.getByRole('heading', { level: 1 }).click()
  expect(await audio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(true)
})

test('test_FEAT0007_REQ11_REQ12_home_offers_create_play_discreet_help_and_local_privacy', async ({ page }) => {
  await page.goto('./')
  const hero = page.locator('.hero')
  const create = hero.getByRole('link', { name: 'Crea tu vídeo', exact: true })
  const play = hero.getByRole('link', { name: 'Solo quiero jugar', exact: true })
  await expect(create).toBeVisible()
  await expect(play).toBeVisible()
  await expect(hero.locator('.hero__help')).toContainText('Cómo funciona')
  await expect(hero.locator('.hero__trust')).toContainText('Funciona en tu móvil')
  await expect(hero.locator('.hero__trust')).toContainText('no se suben a servidores')

  await play.click()
  await expect(page.getByRole('tab', { name: 'Juega y crea capturas' })).toHaveAttribute('aria-selected', 'true')
  await page.locator('.site-header .brand-link').click()
  await create.click()
  await expect(page.getByRole('tab', { name: 'Crea tu vídeo' })).toHaveAttribute('aria-selected', 'true')

  const inspirationCta = page.locator('.inspiration-cta').getByRole('link', { name: 'Juega con los elfos' })
  await expect(inspirationCta).toBeVisible()
  await expect(page.locator('.inspiration-cta')).toContainText('Pausa la acción')
  await inspirationCta.click()
  await expect(page.getByRole('tab', { name: 'Juega y crea capturas' })).toHaveAttribute('aria-selected', 'true')
})

for (const width of [320, 390]) {
  test(`test_FEAT0004_REQ32_REQ33_REQ34_FEAT0008_REQ33_REQ34_mobile_create_and_fullscreen_fit_${width}px`, async ({ page }) => {
    const height = width === 320 ? 700 : 844
    await page.setViewportSize({ width, height })
    await page.goto('./')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
    const visual = await page.locator('.hero__visual').boundingBox()
    expect(visual).not.toBeNull()
    expect(visual!.y).toBeLessThan(height)
    expect(visual!.x).toBeGreaterThanOrEqual(0)
    expect(visual!.x + visual!.width).toBeLessThanOrEqual(width + 1)
    await page.screenshot({ path: `test-results/home-mobile-${width}-feat0010.png`, fullPage: true })

    await page.getByRole('button', { name: 'Probar con fotos de ejemplo' }).click()
    const createPanel = page.locator('#mode-panel-create')
    await expect(createPanel.locator('.drop-zone__preview')).toHaveCount(2)
    const zones = await createPanel.locator('.drop-zone').evaluateAll((elements) => elements.map((element) => {
      const box = element.getBoundingClientRect()
      return { x: box.x, y: box.y, right: box.right, height: box.height }
    }))
    expect(zones).toHaveLength(2)
    expect(Math.abs(zones[0].y - zones[1].y)).toBeLessThanOrEqual(1)
    expect(zones[1].x).toBeGreaterThan(zones[0].x)
    expect(zones.every((zone) => zone.height <= 160 && zone.x >= 0 && zone.right <= width + 1)).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
    await page.screenshot({ path: `test-results/photos-mobile-${width}-feat0010.png`, fullPage: true })

    await page.getByRole('tab', { name: 'Juega y crea capturas' }).click()
    const playPanel = page.locator('#mode-panel-play')
    await expect(playPanel.locator('.sandbox-stage .canvas-loading')).toHaveCount(0)
    const canvas = playPanel.locator('.sandbox-canvas')
    await expect(canvas).toHaveAttribute('width', '720')
    await expect(canvas).toHaveAttribute('height', '1280')
    await expect(playPanel.getByRole('button', { name: 'Vertical', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await expect(playPanel.locator('.sandbox-expand-hint')).toBeVisible()
    await page.screenshot({ path: `test-results/sandbox-mobile-${width}-feat0010.png`, fullPage: true })

    await playPanel.getByRole('button', { name: 'Pantalla completa', exact: true }).click()
    await expect(playPanel.locator('.sandbox-studio')).toHaveClass(/is-fullscreen/)
    await expect(playPanel.locator('.action-palette')).toBeVisible()
    await page.screenshot({ path: `test-results/sandbox-fullscreen-mobile-${width}-feat0010.png`, fullPage: true })
    const canvasBox = await canvas.boundingBox()
    const paletteBox = await playPanel.locator('.sandbox-side').boundingBox()
    expect(canvasBox).not.toBeNull()
    expect(paletteBox).not.toBeNull()
    expect(canvasBox!.x).toBeGreaterThanOrEqual(0)
    expect(canvasBox!.y).toBeGreaterThanOrEqual(0)
    expect(canvasBox!.x + canvasBox!.width).toBeLessThanOrEqual(width + 1)
    expect(canvasBox!.y + canvasBox!.height).toBeLessThanOrEqual(paletteBox!.y + 2)
    expect(paletteBox!.y + paletteBox!.height).toBeLessThanOrEqual(height + 1)
    const studioFit = await playPanel.locator('.sandbox-studio').evaluate((element) => ({
      horizontal: element.scrollWidth <= element.clientWidth + 1,
      vertical: element.scrollHeight <= element.clientHeight + 1,
    }))
    expect(studioFit).toEqual({ horizontal: true, vertical: true })
    const controlsFit = await playPanel.locator('.sandbox-topbar__actions button').evaluateAll((elements, viewportWidth) =>
      elements.every((element) => {
        const box = element.getBoundingClientRect()
        return box.left >= 0 && box.right <= viewportWidth + 1 && box.top >= 0
      }), width)
    expect(controlsFit).toBe(true)
    await page.screenshot({ path: `test-results/sandbox-fullscreen-mobile-${width}-feat0010.png`, fullPage: true })
    await playPanel.getByRole('button', { name: 'Salir de pantalla completa', exact: true }).click()
    await expect(canvas).toHaveAttribute('width', '720')
    await expect(canvas).toHaveAttribute('height', '1280')
  })
}

test('test_FEAT0004_REQ31_REQ44_FEAT0008_REQ52_FEAT0007_REQ13_FEAT0003_REQ15_keeps_modes_sandbox_fullscreen_and_capture_within_mobile_viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('./')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
  await page.screenshot({ path: 'test-results/home-mobile.png', fullPage: true })
  const musicControl = page.locator('.music-dock')
  await expect(musicControl).toBeVisible()
  await expect(musicControl).toHaveCSS('position', 'fixed')
  const controlBox = await musicControl.boundingBox()
  expect(controlBox).not.toBeNull()
  expect(controlBox!.x).toBeGreaterThanOrEqual(0)
  expect(controlBox!.y).toBeGreaterThanOrEqual(0)
  expect(controlBox!.x + controlBox!.width).toBeLessThanOrEqual(390)
  expect(controlBox!.y + controlBox!.height).toBeLessThanOrEqual(844)

  await loadExample(page)
  const createPanel = page.locator('#mode-panel-create')
  await expect(createPanel.locator('[data-creation-mode="standard"]')).toHaveAttribute('aria-pressed', 'true')
  await expect(createPanel.locator('[data-creation-mode="total"]')).toBeVisible()
  await expect(createPanel.getByRole('button', { name: 'Grabar mi trastada' })).toBeVisible()
  await expect(createPanel.locator('.manual-builder')).toHaveCount(0)
  await expect(createPanel.locator('.action-palette')).toHaveCount(0)
  await expect(createPanel.locator('.transition-picker')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
  await page.locator('.recording-settings').scrollIntoViewIfNeeded()
  const roomBox = await page.locator('.recording-field--name').boundingBox()
  const dateBox = await page.locator('.recording-field').nth(1).boundingBox()
  const timeBox = await page.locator('.recording-field').nth(2).boundingBox()
  expect(roomBox).not.toBeNull()
  expect(dateBox).not.toBeNull()
  expect(timeBox).not.toBeNull()
  expect(dateBox!.y).toBeGreaterThan(roomBox!.y + 20)
  expect(Math.abs(dateBox!.y - timeBox!.y)).toBeLessThanOrEqual(3)
  expect(timeBox!.x).toBeGreaterThan(dateBox!.x + 20)
  await page.screenshot({ path: 'test-results/settings-mobile.png', fullPage: true })

  await page.getByRole('tab', { name: 'Juega y crea capturas' }).click()
  const playPanel = page.locator('#mode-panel-play')
  await expect(playPanel).toBeVisible()
  await expect(playPanel.locator('.sandbox-stage .canvas-loading')).toHaveCount(0)
  await expect(playPanel.getByRole('tab')).toHaveCount(4)
  await expect(playPanel.locator('.palette-panel button')).toHaveCount(10)
  await playPanel.getByRole('tab', { name: 'Elfo', exact: true }).click()
  await expect(playPanel.locator('.palette-panel button')).toHaveCount(10)
  await expect(playPanel.getByRole('button', { name: 'Elfo risitas', exact: true })).toBeVisible()
  await playPanel.getByRole('tab', { name: 'Elfa', exact: true }).click()
  await expect(playPanel.locator('.palette-panel button')).toHaveCount(10)
  await expect(playPanel.getByRole('button', { name: 'Elfa risitas', exact: true })).toBeVisible()
  await playPanel.getByRole('tab', { name: 'Objetos', exact: true }).click()
  await expect(playPanel.locator('.palette-panel button')).toHaveCount(10)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
  await page.screenshot({ path: 'test-results/sandbox-mobile.png', fullPage: true })
  await playPanel.getByRole('button', { name: 'Pantalla completa', exact: true }).click()
  await expect(playPanel.locator('.sandbox-studio')).toHaveClass(/is-fullscreen/)
  await expect(playPanel.locator('.action-palette')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
  await page.screenshot({ path: 'test-results/sandbox-fullscreen-mobile.png', fullPage: true })
  await playPanel.getByRole('button', { name: 'Salir de pantalla completa', exact: true }).click()
  await expect(playPanel.locator('.sandbox-studio')).not.toHaveClass(/is-fullscreen/)

  await playPanel.getByRole('button', { name: 'Pausar la imagen', exact: true }).click()
  await expect(playPanel.locator('.sandbox-canvas')).toHaveAttribute('data-capturing', 'true')
  await expect(playPanel.getByRole('heading', { name: 'Juega y crea capturas' })).toBeVisible()
  await expect(playPanel.getByRole('tab')).toHaveCount(4)
  await expect(playPanel.locator('.palette-panel button')).toHaveCount(10)
  await playPanel.getByRole('tab', { name: 'Edición', exact: true }).click()
  await playPanel.getByRole('button', { name: 'Colocar texto', exact: true }).click()
  await playPanel.locator('.sandbox-canvas').click({ position: { x: 120, y: 160 } })
  await expect(playPanel.getByLabel('Texto para colocar')).toBeVisible()
  await playPanel.getByRole('button', { name: 'Cancelar', exact: true }).click()
  await playPanel.getByRole('button', { name: 'Vertical', exact: true }).click()
  await expect(playPanel.locator('.sandbox-canvas')).toHaveAttribute('width', '720')
  await expect(playPanel.locator('.sandbox-canvas')).toHaveAttribute('height', '1280')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
  await page.screenshot({ path: 'test-results/capture-mobile.png', fullPage: true })
  await playPanel.getByRole('button', { name: 'Volver al juego', exact: true }).click()
  await expect(playPanel.locator('.sandbox-canvas')).toHaveAttribute('data-capturing', 'false')
  await expect(playPanel.getByRole('heading', { name: 'Juega y crea capturas' })).toBeVisible()
})

test('test_FEAT0006_REQ21_REQ13_REQ32_REQ14_FEAT0003_REQ112_switches_language_persists_metadata_and_translates_studio_and_legal_copy', async ({ page }) => {
  await page.goto('./')
  await expect(page.locator('html')).toHaveAttribute('lang', 'es')
  await expect(page).toHaveTitle('ElfoCam · Graba la trastada')
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /Convierte las fotos de tu casa/)
  await expect(page.locator('.music-attribution')).toContainText('Kevin MacLeod (incompetech.com)')
  await expect(page.locator('.music-attribution')).toContainText('Licensed under Creative Commons: CC BY 4.0')
  await expect(page.locator('.music-attribution')).not.toContainText('http://creativecommons.org')

  await page.locator('.language-flags').getByRole('button', { name: 'English' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page).toHaveTitle('ElfoCam · Record the mischief')
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /Turn photos of your home/)
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', 'ElfoCam · They make the mischief, you capture the proof')
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/They make/i)
  await expect(page.getByRole('heading', { level: 1 })).not.toContainText(/trastada/i)
  await expect(page.getByRole('link', { name: 'How it works' }).first()).toBeVisible()
  await expect(page.getByRole('link', { name: 'Create my video' }).first()).toBeVisible()
  await expect(page.locator('.camera-card__time')).toContainText('18 DEC')
  await expect(page.getByLabel('Christmas song')).not.toContainText('No music')
  await expect(page.getByLabel('Christmas song')).toContainText('Up on a Housetop')
  await expect(page.getByRole('switch', { name: /Fast song \(1\.5×\)/ })).toHaveCount(0)
  await expect(page.locator('.community-copy')).toContainText('@elfocam.ig')
  await expect(page.locator('.community-copy')).toContainText('#ElfoCam')
  await expect(page.locator('.music-attribution')).toContainText('Kevin MacLeod (incompetech.com)')
  await expect(page.locator('.music-attribution')).toContainText('Licensed under Creative Commons: CC BY 4.0')
  await expect(page.locator('.music-attribution')).not.toContainText('http://creativecommons.org')
  expect(await page.evaluate(() => localStorage.getItem('elfocam-language'))).toBe('en')

  await page.getByRole('button', { name: 'Privacy' }).click()
  await expect(page.getByRole('dialog')).toContainText('Your magic, your photos, your privacy')
  await expect(page.getByRole('dialog')).toContainText('ElfoCam processes the photographs')
  await page.getByRole('button', { name: 'Close' }).click()

  await page.getByRole('button', { name: 'Try sample photos' }).click()
  await expect(page.getByText('Sample scene loaded. The elves have already been here!')).toBeVisible()
  await expect(page.locator('#mode-panel-create .drop-zone__preview')).toHaveCount(2)
  await page.getByRole('button', { name: 'Prepare the mischief' }).click()
  await expect(page.getByLabel('Room name')).toBeVisible()
  await expect(page.getByLabel('Soundtrack')).toContainText('No music')
  await expect(page.locator('[data-creation-mode="standard"]')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.chaos-summary')).toHaveCount(0)
  await expect(page.locator('.scene-summary')).not.toContainText('30 s standard mischief')
  await expect(page.locator('#mode-panel-create').getByText('Mischief palette')).toHaveCount(0)
  await expect(page.locator('#mode-panel-create .action-palette')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Christmas lights garland', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Elf 1', exact: true })).toHaveCount(0)
  await expect(page.getByRole('group', { name: 'Transition to the final disaster' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Record my mischief' })).toBeVisible()

  await page.locator('[data-creation-mode="total"]').click()
  await expect(page.locator('.chaos-summary')).toHaveCount(0)
  await expect(page.locator('[data-creation-mode="total"]')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'Record my mischief' })).toBeVisible()

  await page.getByRole('tab', { name: 'Play and make captures' }).click()
  await expect(page.locator('#mode-panel-play').getByRole('heading', { name: 'Play and make captures' })).toBeVisible()
  await expect(page.locator('#mode-panel-play').locator('.sandbox-stage .canvas-loading')).toHaveCount(0)
  await expect(page.locator('#mode-panel-play').getByRole('button', { name: 'Pause the image', exact: true })).toBeVisible()
  await expect(page.locator('#mode-panel-play').getByRole('button', { name: 'Surprise dice', exact: true })).toBeEnabled()

  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/They make/i)
  await expect(page.locator('.language-flags').getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true')
})

test('test_FEAT0006_REQ21_FEAT0008_REQ21_mobile_header_uses_flags_without_menu_and_keeps_desktop_controls', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('./')
  await expect(page.getByRole('button', { name: /Abrir menú|Close menu/ })).toHaveCount(0)
  await expect(page.locator('.language-flags')).toBeVisible()
  await expect(page.locator('.site-nav')).toBeHidden()
  const mobileLanguage = page.locator('.mobile-language')
  await expect(mobileLanguage).toBeVisible()
  const group = await mobileLanguage.boundingBox()
  expect(group).not.toBeNull()
  expect(group!.x + group!.width).toBeGreaterThan(390 - 32)
  expect(group!.x + group!.width).toBeLessThanOrEqual(390)
  await expect(mobileLanguage.getByRole('button', { name: 'Español' })).toHaveAttribute('aria-pressed', 'true')
  await mobileLanguage.getByRole('button', { name: 'English' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/They make/i)
  await expect(mobileLanguage.getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.language-flags').getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true')

  await page.setViewportSize({ width: 1280, height: 900 })
  await expect(page.locator('.language-flags')).toBeVisible()
  await expect(page.locator('.site-nav')).toBeVisible()
  await expect(mobileLanguage).toBeVisible()
  await page.locator('.language-flags').getByRole('button', { name: 'Spanish' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'es')
})

test('test_FEAT0001_REQ23_uses_fixed_red_elves_and_removes_cast_color_controls', async ({ page }) => {
  await loadExample(page)
  const createPanel = page.locator('#mode-panel-create')
  await expect(page.getByText(/Color del elfo/)).toHaveCount(0)
  await expect(page.getByRole('button', { name: '1 elfo', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: '2 elfos', exact: true })).toHaveCount(0)
  await expect(page.getByRole('group', { name: /Personaje del elfo/ })).toHaveCount(0)
  await expect(page.locator('.cast-member')).toHaveCount(0)
  await expect(page.getByText('Pequeños detalles')).toHaveCount(0)
  await expect(page.getByRole('switch', { name: /Sonidos de la travesura/ })).toHaveCount(0)
  await expect(createPanel.locator('.scene-summary__images figure')).toHaveCount(0)
  await expect(createPanel.locator('.action-palette')).toHaveCount(0)
  await expect(createPanel.locator('[data-creation-mode="standard"]')).toHaveAttribute('aria-pressed', 'true')
  await expect(createPanel.locator('[data-creation-mode="total"]')).toBeVisible()
  for (const label of [
    'Elfo rodando',
    'Elfo paracaídas',
    'Elfo estrella',
    'Elfo deslizándose',
    'Elfo enredado',
    'Elfo colgado',
    'Elfo con rollo',
    'Elfo ninja',
    'Elfo en taza',
    'Elfo risitas',
    'Elfa en coche',
    'Elfa haciendo el pino',
    'Elfa comiendo',
    'Elfa ángel',
    'Elfa en calcetín',
    'Elfa pescando',
    'Elfa en regalo',
    'Elfa saltando',
    'Elfa con manta',
    'Elfa risitas',
    'Dado sorpresa',
  ]) {
    await expect(createPanel.getByRole('button', { name: label, exact: true })).toHaveCount(0)
  }
})

test('test_FEAT0010_REQ11_removes_advertising_ui_and_styles', async ({ page }) => {
  await page.goto('./')
  await expect(page.locator('.ad-card')).toHaveCount(0)
  await expect(page.getByText('Anúnciate')).toHaveCount(0)
  await expect(page.getByText(/PUBLICIDAD/i)).toHaveCount(0)
  await expect(page.locator('a[href^="mailto:"]')).toHaveCount(0)
  await expect(page.locator('.site-nav')).not.toContainText(/anúnciate/i)
  await expect(page.locator('.site-footer')).not.toContainText(/anúnciate/i)
  await page.getByRole('button', { name: 'Privacidad' }).click()
  await expect(page.getByRole('dialog')).toContainText('Tu magia, tus fotos, tu privacidad')
  await expect(page.getByRole('dialog')).not.toContainText(/publicidad/i)
})

test('test_FEAT0005_REQ51_footer_credits_bruno_grillo_and_lualab_with_accessible_links_in_both_languages', async ({ page }) => {
  await page.goto('./')
  const about = page.locator('.footer-about')
  await expect(about).toHaveText('Aplicación creada con IA por Bruno Grillo. Un experimento de lualab.xyz.')
  await expect(about).not.toContainText('http')
  const brunoEs = about.getByRole('link', { name: 'Bruno Grillo', exact: true })
  const labEs = about.getByRole('link', { name: 'lualab.xyz', exact: true })
  await expect(brunoEs).toHaveAttribute('href', 'https://brunogrillo.dev')
  await expect(brunoEs).toHaveAttribute('target', '_blank')
  await expect(brunoEs).toHaveAttribute('rel', 'noreferrer')
  await expect(labEs).toHaveAttribute('href', 'https://lualab.xyz')
  await expect(labEs).toHaveAttribute('target', '_blank')
  await expect(labEs).toHaveAttribute('rel', 'noreferrer')

  const community = page.locator('.community-copy p')
  await expect(page.locator('body')).not.toContainText('Los vídeos más traviesos podrían aparecer en nuestra comunidad')
  const communityBreak = await community.evaluate((element) => {
    const br = element.querySelector('br')
    return {
      before: br?.previousSibling?.textContent,
      after: br?.nextSibling?.textContent,
    }
  })
  expect(communityBreak).toEqual({
    before: '.',
    after: 'Nos encanta descubrir lo que vuestros elfos hacen cuando apagáis la luz.',
  })

  await page.locator('.language-flags').getByRole('button', { name: 'English' }).click()
  await expect(about).toHaveText('AI-powered app by Bruno Grillo. A lualab.xyz experiment.')
  await expect(about).not.toContainText('http')
  await expect(about.getByRole('link', { name: 'Bruno Grillo', exact: true })).toHaveAttribute('href', 'https://brunogrillo.dev')
  await expect(about.getByRole('link', { name: 'lualab.xyz', exact: true })).toHaveAttribute('href', 'https://lualab.xyz')
})

test('test_FEAT0007_REQ45_footer_links_to_github_repository_in_both_languages', async ({ page }) => {
  await page.goto('./')
  const repo = page.locator('.footer-links').getByRole('link', { name: 'Código en GitHub', exact: true })
  await expect(repo).toBeVisible()
  await expect(repo).toHaveAttribute('href', 'https://github.com/lualab-xyz/elfocam')
  await expect(repo).toHaveAttribute('target', '_blank')
  await expect(repo).toHaveAttribute('rel', 'noreferrer')

  await page.locator('.language-flags').getByRole('button', { name: 'English' }).click()
  const repoEn = page.locator('.footer-links').getByRole('link', { name: 'Source on GitHub', exact: true })
  await expect(repoEn).toBeVisible()
  await expect(repoEn).toHaveAttribute('href', 'https://github.com/lualab-xyz/elfocam')
  await expect(repoEn).toHaveAttribute('target', '_blank')
  await expect(repoEn).toHaveAttribute('rel', 'noreferrer')

  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 700 })
    await page.goto('./')
    const link = page.locator('.footer-links a[href="https://github.com/lualab-xyz/elfocam"]')
    await link.scrollIntoViewIfNeeded()
    await expect(link).toBeVisible()
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
})

test('test_FEAT0007_REQ41_FEAT0003_REQ113_REQ42_footer_docks_music_without_losing_track_or_playback', async ({ page }) => {
  await page.goto('./')
  const dock = page.locator('.music-dock')
  const selector = page.getByLabel('Canción navideña')
  const audio = page.locator('.music-player__audio')
  const footer = page.locator('.site-footer')
  const initialTrack = await selector.inputValue()
  const nextTrack = initialTrack === 'jingle-bells-3' ? 'deck-the-halls-b' : 'jingle-bells-3'

  await expect(dock).toHaveCSS('position', 'fixed')
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(false)
  await footer.scrollIntoViewIfNeeded()
  await expect(dock).toHaveClass(/music-dock--footer/)
  await expect(dock).toHaveCSS('position', 'static')
  await expect(page.locator('.footer-music__controls > .music-dock')).toHaveCount(1)
  await expect(selector).toHaveValue(initialTrack)
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(false)

  await selector.selectOption(nextTrack)
  await expect(audio).toHaveAttribute('src', new RegExp(`/audio/music/${nextTrack}\\.mp3$`))
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(false)
  await page.getByRole('button', { name: 'Pausar música' }).click()
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(true)

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await expect(dock).not.toHaveClass(/music-dock--footer/)
  await expect(dock).toHaveCSS('position', 'fixed')
  await expect(selector).toHaveValue(nextTrack)
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(true)
  await page.getByRole('button', { name: 'Reproducir música' }).click()
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(false)

  await footer.scrollIntoViewIfNeeded()
  await expect(dock).toHaveClass(/music-dock--footer/)
  await expect(page.getByRole('link', { name: 'CC BY 4.0', exact: true })).toHaveAttribute('href', 'https://creativecommons.org/licenses/by/4.0/')
  await expect(page.locator('.music-attribution')).not.toContainText('http://creativecommons.org')
  const typography = await footer.evaluate((element) => ({
    identity: getComputedStyle(element.querySelector('.footer-identity p')!).fontSize,
    links: getComputedStyle(element.querySelector('.footer-links a')!).fontSize,
    attribution: getComputedStyle(element.querySelector('.music-attribution')!).fontSize,
    bottom: getComputedStyle(element.querySelector('.footer-bottom')!).fontSize,
  }))
  expect(typography).toEqual({ identity: '14px', links: '14px', attribution: '10px', bottom: '13px' })
  await page.screenshot({ path: 'test-results/FEAT-0011-footer-desktop.png' })
})

for (const width of [390, 320]) {
  test(`test_FEAT0007_REQ42_REQ43_FEAT0003_REQ113_mobile_footer_${width}_has_readable_text_touch_targets_and_no_overflow`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 700 })
    await page.goto('./')
    const footer = page.locator('.site-footer')
    const dock = page.locator('.music-dock')
    await footer.scrollIntoViewIfNeeded()
    await expect(dock).toHaveClass(/music-dock--footer/)
    await expect(dock).toHaveCSS('position', 'static')

    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    const geometry = await footer.evaluate((element) => {
      const music = element.querySelector('.footer-music') as HTMLElement
      const musicRect = music.getBoundingClientRect()
      const musicStyle = getComputedStyle(music)
      const contentLeft = musicRect.left + parseFloat(musicStyle.paddingLeft)
      const contentRight = musicRect.right - parseFloat(musicStyle.paddingRight)
      const heading = element.querySelector('.footer-music__heading') as HTMLElement
      const headingRect = heading.getBoundingClientRect()
      const attributionRect = element.querySelector('.music-attribution')!.getBoundingClientRect()
      const dockRect = element.querySelector('.music-dock')!.getBoundingClientRect()
      const slotRect = element.querySelector('.footer-music__controls')!.getBoundingClientRect()
      const bottomRect = element.querySelector('.footer-bottom')!.getBoundingClientRect()
      const about = element.querySelector('.footer-about') as HTMLElement
      const aboutBreak = about.querySelector('.footer-mobile-break')
      const brStyle = aboutBreak ? getComputedStyle(aboutBreak) : null
      const rangeTop = (node: Node | null) => {
        if (!node) return 0
        const range = document.createRange()
        range.selectNodeContents(node)
        return range.getBoundingClientRect().top
      }
      const undersized = [...element.querySelectorAll<HTMLElement>('a, button, select')]
        .filter((control) => !control.closest('.music-attribution') && !control.closest('.footer-about'))
        .map((control) => ({ label: control.textContent?.trim() || control.getAttribute('aria-label'), height: control.getBoundingClientRect().height }))
        .filter((control) => control.height < 43.5)
      const aboutLinks = [...about.querySelectorAll<HTMLElement>('a')].map((link) => getComputedStyle(link).minHeight)
      return {
        dockInsideSlot: dockRect.left >= slotRect.left && dockRect.right <= slotRect.right && dockRect.top >= slotRect.top && dockRect.bottom <= slotRect.bottom + 1,
        clearsBottom: slotRect.bottom <= bottomRect.top,
        footerWidth: element.getBoundingClientRect().width,
        undersized,
        headingFillsRow: Math.abs(headingRect.left - contentLeft) <= 1 && Math.abs(headingRect.right - contentRight) <= 1,
        attributionWide: attributionRect.width > headingRect.width * 0.6,
        controlsFullRow: Math.abs(slotRect.left - contentLeft) <= 1 && Math.abs(slotRect.right - contentRight) <= 1,
        stackedRows: slotRect.top >= headingRect.bottom - 1 && headingRect.bottom <= slotRect.top + 1,
        aboutBreakVisible: Boolean(brStyle && brStyle.display !== 'none'),
        breaksAfterBruno: rangeTop(aboutBreak?.nextSibling ?? null) > rangeTop(aboutBreak?.previousSibling ?? null) + 2,
        aboutLinks,
      }
    })
    expect(geometry.dockInsideSlot).toBe(true)
    expect(geometry.clearsBottom).toBe(true)
    expect(geometry.footerWidth).toBeLessThanOrEqual(width)
    expect(geometry.undersized).toEqual([])
    expect(geometry.headingFillsRow).toBe(true)
    expect(geometry.attributionWide).toBe(true)
    expect(geometry.controlsFullRow).toBe(true)
    expect(geometry.stackedRows).toBe(true)
    expect(geometry.aboutBreakVisible).toBe(true)
    expect(geometry.breaksAfterBruno).toBe(true)
    expect(geometry.aboutLinks).toEqual(['0px', '0px'])
    await expect(footer.locator('.footer-identity p')).toHaveCSS('font-size', '14px')
    await expect(footer.locator('.footer-links a').first()).toHaveCSS('font-size', '14px')
    await expect(footer.locator('.music-attribution')).toHaveCSS('font-size', '10px')
    await expect(footer.locator('.footer-bottom')).toHaveCSS('font-size', '13px')
    await page.screenshot({ path: `test-results/FEAT-0011-footer-mobile-${width}.png` })

    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
    await expect(dock).not.toHaveClass(/music-dock--footer/)
    await expect(dock).toHaveCSS('position', 'fixed')
  })
}

test('test_FEAT0005_REQ31_favicon_preserves_the_supplied_outer_circle', async ({ request }) => {
  for (const path of ['/api/proxy/ElfoCam/elfocam/favicon.svg', '/favicon.svg']) {
    const response = await request.get(path, { maxRedirects: 0 })
    expect(response.status()).toBe(200)
    expect(await response.text()).toContain('<circle cx="64" cy="64" r="62" fill="#122620"/>')
  }
})

for (const width of [1440, 390, 320]) {
  test(`test_FEAT0005_REQ31_REQ32_brand_camera_matches_in_header_and_footer_${width}_without_overflow`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 1440 ? 900 : width === 390 ? 844 : 700 })
    await page.goto('./')
    const marks = page.locator('.brand__mark')
    const cameras = page.locator('.brand-camera')
    await expect(marks).toHaveCount(2)
    await expect(cameras).toHaveCount(2)
    await expect(page.locator('.brand__mark > span')).toHaveCount(0)

    for (const camera of await cameras.all()) {
      await expect(camera).toBeVisible()
      await expect(camera).toHaveAttribute('viewBox', '0 0 128 128')
      await expect(camera.locator(':scope > circle')).toHaveCount(0)
      await expect(camera.locator('circle')).toHaveCount(5)
      await expect(camera.locator('rect')).toHaveCount(2)
      await expect(camera.locator('path')).toHaveAttribute('d', 'M 32 46 C 36 16, 76 12, 98 30 C 103 34, 102 41, 95 43 C 88 45, 81 40, 74 39 C 59 37, 46 42, 32 46 Z')
    }
    const artwork = await cameras.evaluateAll((elements) => elements.map((element) => element.innerHTML))
    expect(artwork[0]).toBe(artwork[1])
    const dimensions = await marks.evaluateAll((elements) => elements.map((element) => ({
      width: getComputedStyle(element).width,
      height: getComputedStyle(element).height,
    })))
    expect(dimensions).toEqual([{ width: '39px', height: '39px' }, { width: '39px', height: '39px' }])
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)

    await page.locator('.site-header').screenshot({ path: `test-results/FEAT-0012-brand-header-${width}.png` })
    await page.locator('.site-footer').scrollIntoViewIfNeeded()
    await page.screenshot({ path: `test-results/FEAT-0012-brand-footer-${width}.png` })
  })
}

test('test_FEAT0008_REQ11_REQ12_REQ13_desktop_creation_form_is_compact_and_complete', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('./')
  const panel = page.locator('#mode-panel-create')
  await expect(panel.getByText('Primero, la escena del crimen')).toHaveCount(0)
  await expect(panel.getByText('Imprescindible')).toHaveCount(0)
  await expect(panel.locator('.photo-slot__caption, .photo-slot--during')).toHaveCount(0)
  await expect(panel.locator('h3')).toHaveText('¿Dónde están los elfos?')
  await expect(panel.locator('.panel-heading p')).toHaveText('Solo necesitas dos fotos: la habitación de antes y después.')
  const emptySlots = panel.locator('.drop-zone__empty')
  await expect(emptySlots).toHaveCount(2)
  await expect(emptySlots.nth(0).locator('strong')).toHaveText('01 todo en orden')
  await expect(emptySlots.nth(1).locator('strong')).toHaveText('02 el gran desastre')
  await expect(emptySlots.locator('.drop-zone__icon svg.lucide-image-plus')).toHaveCount(2)

  await scrollElementToTop(page, '.studio-section')
  const firstStep = await page.evaluate(() => {
    const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect()
    const panel = rect('.studio-panel--photos')
    const shell = document.querySelector('.studio-shell') as HTMLElement
    return {
      panelTop: panel.top,
      panelBottom: panel.bottom,
      actionBottom: rect('.studio-panel--photos .panel-footer .button').bottom,
      shellScroll: shell.scrollHeight,
      shellClient: shell.clientHeight,
      overflowX: document.documentElement.scrollWidth - window.innerWidth,
    }
  })
  expect(firstStep.panelTop).toBeGreaterThanOrEqual(0)
  expect(firstStep.panelBottom).toBeLessThanOrEqual(900)
  expect(firstStep.actionBottom).toBeLessThanOrEqual(900)
  expect(firstStep.shellScroll).toBeLessThanOrEqual(firstStep.shellClient + 1)
  expect(firstStep.overflowX).toBeLessThanOrEqual(0)

  await panel.getByRole('button', { name: 'Probar con fotos de ejemplo' }).click()
  await expect(panel.locator('.drop-zone__preview')).toHaveCount(2)
  await panel.getByRole('button', { name: 'Preparar la travesura' }).click()
  const settings = panel.locator('.studio-panel--settings')
  await expect(settings).toBeVisible()
  await expect(settings.getByText('Ahora un poquito de caos')).toHaveCount(0)
  await expect(settings.locator('.scene-summary__images figure')).toHaveCount(0)
  await expect(settings.locator('.scene-summary')).toContainText('TU ESCENA')
  await expect(settings.locator('.recording-settings__help')).toHaveText('¡El nombre, la fecha y la hora aparecerán en la grabación!')

  const cards = settings.locator('.creation-mode')
  await expect(cards).toHaveCount(2)
  await expect(cards.nth(0).locator('.creation-mode__icon')).toHaveText('🧝')
  await expect(cards.nth(1).locator('.creation-mode__icon')).toHaveText('💥')
  for (const card of await cards.all()) {
    const layout = await card.evaluate((element) => {
      const icon = element.querySelector('.creation-mode__icon')!.getBoundingClientRect()
      const title = element.querySelector('strong')!.getBoundingClientRect()
      const subtitle = element.querySelector('small')!.getBoundingClientRect()
      return { icon, title, subtitle }
    })
    expect(layout.icon.right).toBeLessThanOrEqual(layout.title.left + 0.5)
    expect(layout.icon.left).toBeLessThan(layout.title.left)
    expect(layout.title.top).toBeLessThan(layout.subtitle.top)
  }

  const privacy = settings.locator('.render-privacy')
  await expect(privacy).toHaveText('Sin subidas. Sin esperas. Sin registro.')
  await expect(privacy).toHaveCSS('font-size', '12px')
  await expect(privacy).toHaveCSS('font-weight', '600')
  expect(await countTextLines(privacy)).toBe(1)
  const privacyBox = await privacy.boundingBox()
  expect(privacyBox).not.toBeNull()
  expect(privacyBox!.height).toBeLessThanOrEqual(20)

  const alignment = await settings.locator('.scene-column').evaluate((column) => {
    const card = column.querySelector('.scene-summary')!.getBoundingClientRect()
    const action = column.querySelector(':scope > .button')!.getBoundingClientRect()
    return { card, action }
  })
  expect(alignment.action.top).toBeGreaterThanOrEqual(alignment.card.bottom)
  expect(Math.abs(alignment.action.left - alignment.card.left)).toBeLessThanOrEqual(1)
  expect(Math.abs(alignment.action.width - alignment.card.width)).toBeLessThanOrEqual(1)

  await scrollElementToTop(page, '.studio-section')
  const secondStep = await page.evaluate(() => {
    const panel = document.querySelector('.studio-panel--settings')!.getBoundingClientRect()
    const action = document.querySelector('.scene-column > .button')!.getBoundingClientRect()
    return { panelTop: panel.top, panelBottom: panel.bottom, actionBottom: action.bottom, overflowX: document.documentElement.scrollWidth - window.innerWidth }
  })
  expect(secondStep.panelTop).toBeGreaterThanOrEqual(0)
  expect(secondStep.panelBottom).toBeLessThanOrEqual(900)
  expect(secondStep.actionBottom).toBeLessThanOrEqual(900)
  expect(secondStep.overflowX).toBeLessThanOrEqual(0)
})

for (const [width, height] of [[390, 844], [360, 800]] as const) {
  test(`test_FEAT0008_REQ21_REQ22_mobile_home_${width}_fits_header_to_red_strip_with_flags_and_clear_visual`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('./')
    const mobileLanguage = page.locator('.mobile-language')
    await expect(mobileLanguage).toBeVisible()
    await expect(mobileLanguage.locator('button')).toHaveCount(2)
    await expect(mobileLanguage.locator('svg')).toHaveCount(0)
    await expect(mobileLanguage.getByRole('button', { name: 'Español' })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('button', { name: /Abrir menú|Close menu/ })).toHaveCount(0)
    const languageBox = await mobileLanguage.boundingBox()
    expect(languageBox).not.toBeNull()
    expect(languageBox!.x + languageBox!.width).toBeGreaterThan(width - 32)
    expect(languageBox!.x + languageBox!.width).toBeLessThanOrEqual(width)

    const metrics = await page.evaluate(() => {
      const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect()
      const header = rect('.site-header')
      const strip = rect('.magic-strip')
      const visual = rect('.hero__visual')
      const note = rect('.magic-note')
      const trust = rect('.hero__trust')
      const actions = [...document.querySelectorAll('.hero__actions a')].map((item) => {
        const box = item.getBoundingClientRect()
        return { left: box.left, right: box.right, top: box.top, bottom: box.bottom }
      })
      const overlaps = !(note.right <= trust.left || note.left >= trust.right || note.bottom <= trust.top || note.top >= trust.bottom)
      return { header, strip, visual, note, trust, actions, overlaps, overflowX: document.documentElement.scrollWidth - window.innerWidth }
    })
    expect(metrics.header.top).toBeGreaterThanOrEqual(0)
    expect(metrics.header.bottom).toBeLessThanOrEqual(height)
    expect(metrics.strip.top).toBeGreaterThanOrEqual(metrics.header.bottom)
    expect(metrics.strip.width).toBeLessThanOrEqual(width)
    expect(metrics.overlaps).toBe(false)
    expect(metrics.visual.width).toBeLessThanOrEqual(310)
    expect(metrics.visual.height).toBeLessThanOrEqual(270)
    expect(metrics.actions).toHaveLength(2)
    for (const action of metrics.actions) {
      expect(action.left).toBeGreaterThanOrEqual(0)
      expect(action.right).toBeLessThanOrEqual(width)
      expect(action.top).toBeGreaterThanOrEqual(0)
      expect(action.bottom).toBeLessThanOrEqual(height)
    }
    expect(metrics.overflowX).toBeLessThanOrEqual(0)
  })
}

for (const [width, height] of [[390, 844], [360, 800]] as const) {
  test(`test_FEAT0008_REQ31_REQ32_mobile_creation_${width}_fits_with_privacy_and_centered_inspiration`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('./')
    await page.locator('.hero__actions').getByRole('link', { name: 'Crea tu vídeo', exact: true }).click()
    const createPanel = page.locator('#mode-panel-create')
    await createPanel.getByRole('button', { name: 'Probar con fotos de ejemplo' }).click()
    await expect(createPanel.locator('.drop-zone__preview')).toHaveCount(2)
    await scrollElementToTop(page, '.studio-section')

    const geometry = await page.evaluate(() => {
      const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect()
      const section = rect('.studio-section')
      const shell = document.querySelector('.studio-shell') as HTMLElement
      const privacy = rect('.privacy-note')
      const action = rect('.studio-panel--photos .panel-footer .button')
      const dock = rect('.music-dock')
      return {
        sectionTop: section.top,
        sectionBottom: section.bottom,
        privacyTop: privacy.top,
        privacyBottom: privacy.bottom,
        actionTop: action.top,
        actionBottom: action.bottom,
        dockTop: dock.top,
        shellScrollWidth: shell.scrollWidth,
        shellClientWidth: shell.clientWidth,
        shellScrollLeft: shell.scrollLeft,
        overflowX: document.documentElement.scrollWidth - window.innerWidth,
      }
    })
    expect(geometry.sectionTop).toBeGreaterThanOrEqual(-1)
    expect(geometry.privacyTop).toBeGreaterThanOrEqual(0)
    expect(geometry.actionBottom).toBeLessThanOrEqual(height)
    expect(geometry.sectionBottom).toBeLessThanOrEqual(height + 1)
    expect(geometry.dockTop - geometry.actionBottom).toBeGreaterThanOrEqual(24)
    expect(geometry.shellScrollWidth).toBeLessThanOrEqual(geometry.shellClientWidth + 1)
    expect(geometry.shellScrollLeft).toBe(0)
    expect(geometry.overflowX).toBeLessThanOrEqual(0)
    expect(geometry.privacyBottom).toBeLessThanOrEqual(height)

    expect(await countTextLines(createPanel.locator('.privacy-note span'))).toBeLessThanOrEqual(2)
    expect(await countTextLines(createPanel.locator('.photo-help'))).toBeLessThanOrEqual(3)
    await expect(createPanel.locator('.photo-help')).toContainText('Gemini')

    const inspiration = page.locator('.inspiration-cta')
    await inspiration.scrollIntoViewIfNeeded()
    await page.waitForTimeout(180)
    await expect(inspiration.locator('p')).toBeVisible()
    expect(await countTextLines(inspiration.locator('p'))).toBeLessThanOrEqual(2)
    const action = inspiration.getByRole('link', { name: 'Juega con los elfos' })
    await expect(action).toBeVisible()
    const centering = await inspiration.evaluate((element) => {
      const container = element.getBoundingClientRect()
      const button = element.querySelector('.button')!.getBoundingClientRect()
      return {
        containerCenter: (container.left + container.right) / 2,
        buttonCenter: (button.left + button.right) / 2,
        buttonWidth: button.width,
      }
    })
    expect(Math.abs(centering.containerCenter - centering.buttonCenter)).toBeLessThanOrEqual(1.5)
    expect(centering.buttonWidth).toBeGreaterThan(200)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  })
}

for (const [width, height] of [[390, 844], [360, 800]] as const) {
  test(`test_FEAT0008_REQ41_mobile_sandbox_${width}_keeps_palette_full_width_and_tabbed_panels_in_game_layout`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const panel = await openPlay(page)
    await scrollElementToTop(page, '.sandbox-studio')
    const metrics = await panel.evaluate((element) => {
      const rect = (target: Element) => {
        const box = target.getBoundingClientRect()
        return { left: box.left, right: box.right, top: box.top, bottom: box.bottom, width: box.width, height: box.height }
      }
      const palette = element.querySelector('.action-palette') as HTMLElement
      const studio = element.querySelector('.sandbox-studio') as HTMLElement
      return {
        topbar: rect(element.querySelector('.sandbox-topbar')!),
        stage: rect(element.querySelector('.sandbox-stage')!),
        frame: rect(element.querySelector('.sandbox-stage__frame')!),
        palette: rect(palette),
        panel: rect(element.querySelector('.palette-panel')!),
        dice: rect(element.querySelector('.palette-button--dice')!),
        music: rect(element.querySelector('.palette-button--music')!),
        selection: rect(element.querySelector('.palette-selection')!),
        props: [...element.querySelectorAll('.palette-button--prop')].map(rect),
        tabs: [...element.querySelectorAll('.palette-tab')].map(rect),
        paletteInnerWidth: palette.clientWidth,
        studioScrollHeight: studio.scrollHeight,
        studioClientHeight: studio.clientHeight,
        studioScrollWidth: studio.scrollWidth,
        studioClientWidth: studio.clientWidth,
        topbarActions: [...element.querySelectorAll('.sandbox-topbar__actions button')].map((button) => rect(button)),
        overflowX: document.documentElement.scrollWidth - window.innerWidth,
      }
    })
    expect(metrics.topbar.top).toBeGreaterThanOrEqual(-1)
    expect(metrics.stage.bottom).toBeLessThanOrEqual(height)
    expect(metrics.palette.bottom).toBeLessThanOrEqual(height)
    expect(metrics.dice.bottom).toBeLessThanOrEqual(height)
    expect(metrics.studioScrollHeight).toBeLessThanOrEqual(metrics.studioClientHeight + 1)
    expect(metrics.studioScrollWidth).toBeLessThanOrEqual(metrics.studioClientWidth + 1)
    expect(metrics.overflowX).toBeLessThanOrEqual(0)
    for (const action of metrics.topbarActions) {
      expect(action.left).toBeGreaterThanOrEqual(0)
      expect(action.right).toBeLessThanOrEqual(width)
      expect(action.bottom).toBeLessThanOrEqual(height)
    }

    const rows = (items: Array<{ top: number }>) => new Set(items.map((item) => Math.round(item.top))).size
    const cols = (items: Array<{ left: number }>) => new Set(items.map((item) => Math.round(item.left))).size
    expect(metrics.tabs).toHaveLength(4)
    for (const tab of metrics.tabs) {
      expect(tab.width).toBeGreaterThan(0)
      expect(tab.height).toBeGreaterThan(0)
      expect(tab.left).toBeGreaterThanOrEqual(0)
      expect(tab.right).toBeLessThanOrEqual(width)
      expect(tab.right).toBeLessThanOrEqual(metrics.panel.left)
      expect(tab.bottom).toBeLessThanOrEqual(height)
    }
    expect(new Set(metrics.tabs.map((tab) => Math.round(tab.top))).size).toBe(4)
    expect(metrics.frame.height).toBeGreaterThanOrEqual(420)
    for (const tab of await panel.getByRole('tab').all()) {
      await expect(tab.locator('span')).toBeHidden()
    }
    expect(metrics.props).toHaveLength(10)
    expect(cols(metrics.props)).toBe(5)
    expect(rows(metrics.props)).toBe(2)
    expect(metrics.selection.width).toBeGreaterThan(0)
    expect(metrics.selection.height).toBeGreaterThan(0)
    expect(metrics.music.width).toBeGreaterThan(0)
    expect(metrics.music.height).toBeGreaterThan(0)
    expect(metrics.music.height).toBeLessThanOrEqual(48)

    const dice = panel.getByRole('button', { name: 'Dado sorpresa', exact: true })
    await expect(dice).toHaveText('')
    expect((await dice.boundingBox())!.height).toBeLessThanOrEqual(48)

    const tabChecks = [
      { label: 'Elfo', selector: '.palette-button--elf', count: 10, expectedCols: 5, expectedRows: 2 },
      { label: 'Elfa', selector: '.palette-button--elf', count: 10, expectedCols: 5, expectedRows: 2 },
      { label: 'Edición', selector: '.palette-panel .palette-button', count: 5, expectedCols: 5, expectedRows: 1 },
    ] as const
    let eraserHeight = 0
    for (const tab of tabChecks) {
      await panel.getByRole('tab', { name: tab.label, exact: true }).click()
      await expect(panel.getByRole('tab', { name: tab.label, exact: true })).toHaveAttribute('aria-selected', 'true')
      const layout = await panel.evaluate((element, selector: string) => {
        const rect = (target: Element) => {
          const box = target.getBoundingClientRect()
          return { left: box.left, right: box.right, top: box.top, bottom: box.bottom, width: box.width, height: box.height }
        }
        const studio = element.querySelector('.sandbox-studio') as HTMLElement
        const palette = element.querySelector('.action-palette') as HTMLElement
        const eraser = element.querySelector('.palette-button--eraser')
        return {
          palette: rect(palette),
          buttons: [...element.querySelectorAll(selector)].map(rect),
          eraser: eraser ? rect(eraser) : null,
          studioScrollHeight: studio.scrollHeight,
          studioClientHeight: studio.clientHeight,
          studioScrollWidth: studio.scrollWidth,
          studioClientWidth: studio.clientWidth,
          overflowX: document.documentElement.scrollWidth - window.innerWidth,
        }
      }, tab.selector)
      expect(layout.buttons).toHaveLength(tab.count)
      expect(cols(layout.buttons)).toBe(tab.expectedCols)
      expect(rows(layout.buttons)).toBe(tab.expectedRows)
      expect(Math.abs(layout.palette.height - metrics.palette.height)).toBeLessThanOrEqual(1)
      expect(layout.palette.bottom).toBeLessThanOrEqual(height)
      expect(layout.studioScrollHeight).toBeLessThanOrEqual(layout.studioClientHeight + 1)
      expect(layout.studioScrollWidth).toBeLessThanOrEqual(layout.studioClientWidth + 1)
      expect(layout.overflowX).toBeLessThanOrEqual(0)
      for (const button of layout.buttons) {
        expect(button.left).toBeGreaterThanOrEqual(0)
        expect(button.right).toBeLessThanOrEqual(width)
        expect(button.bottom).toBeLessThanOrEqual(height)
      }
      if (tab.label === 'Edición') {
        expect(layout.eraser).not.toBeNull()
        eraserHeight = layout.eraser!.height
      }
    }
    const eraser = panel.getByRole('button', { name: 'Goma de borrar', exact: true })
    await expect(eraser).toHaveText('')
    expect(eraserHeight).toBeGreaterThan(0)
    expect(eraserHeight).toBeLessThanOrEqual(48)
  })
}

for (const [width, height] of [[390, 844], [360, 800], [320, 720]] as const) {
  test(`test_FEAT0008_REQ42_REQ51_fullscreen_${width}_centres_icons_uses_back_arrow_and_fits`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const panel = await openPlay(page)
    const enter = panel.getByRole('button', { name: 'Pantalla completa', exact: true })
    await expect(enter.locator('svg.lucide-maximize-2')).toHaveCount(1)
    await enter.click()
    const studio = panel.locator('.sandbox-studio')
    await expect(studio).toHaveClass(/is-fullscreen/)
    const exit = panel.getByRole('button', { name: 'Salir de pantalla completa' })
    await expect(exit).toBeVisible()
    await expect(exit.locator('svg.lucide-door-open')).toHaveCount(1)
    await expect(enter).toHaveCount(0)
    await expect(panel.locator('.lucide-minimize-2')).toHaveCount(0)

    const controls = await panel.evaluate((element) => {
      const buttons = [...element.querySelectorAll<HTMLButtonElement>('.sandbox-studio.is-fullscreen .sandbox-topbar__actions button')]
      return buttons.map((button) => {
        const box = button.getBoundingClientRect()
        const icon = button.querySelector('svg')!.getBoundingClientRect()
        return {
          label: button.getAttribute('aria-label') || button.textContent?.trim() || '',
          left: box.left,
          right: box.right,
          centeredX: Math.abs((icon.left - box.left) - (box.right - icon.right)),
          centeredY: Math.abs((icon.top - box.top) - (box.bottom - icon.bottom)),
          iconWidth: icon.width,
          iconHeight: icon.height,
        }
      })
    })
    expect(controls.length).toBeGreaterThanOrEqual(7)
    for (const control of controls) {
      expect(control.iconWidth, control.label).toBeGreaterThan(0)
      expect(control.iconHeight, control.label).toBeGreaterThan(0)
      expect(control.centeredX, control.label).toBeLessThanOrEqual(1.5)
      expect(control.centeredY, control.label).toBeLessThanOrEqual(1.5)
      expect(control.left, control.label).toBeGreaterThanOrEqual(0)
      expect(control.right, control.label).toBeLessThanOrEqual(width)
    }

    const geometry = await panel.evaluate((element) => {
      const studio = element.querySelector('.sandbox-studio') as HTMLElement
      const side = element.querySelector('.sandbox-side')!.getBoundingClientRect()
      return {
        sideBottom: side.bottom,
        topbarBottom: element.querySelector('.sandbox-topbar')!.getBoundingClientRect().bottom,
        scrollHeight: studio.scrollHeight,
        clientHeight: studio.clientHeight,
        scrollWidth: studio.scrollWidth,
        clientWidth: studio.clientWidth,
        overflowX: document.documentElement.scrollWidth - window.innerWidth,
      }
    })
    expect(geometry.topbarBottom).toBeGreaterThan(0)
    expect(geometry.sideBottom).toBeLessThanOrEqual(height + 1)
    expect(geometry.scrollHeight).toBeLessThanOrEqual(geometry.clientHeight + 1)
    expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.clientWidth + 1)
    expect(geometry.overflowX).toBeLessThanOrEqual(0)

    await exit.click()
    await expect(studio).not.toHaveClass(/is-fullscreen/)
    await expect(panel.getByRole('button', { name: 'Pantalla completa', exact: true })).toBeVisible()
  })
}

test('test_FEAT0008_REQ51_320px_home_creation_and_sandbox_remain_usable_without_overflow', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto('./')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  const language = await page.locator('.mobile-language').boundingBox()
  expect(language).not.toBeNull()
  expect(language!.x).toBeGreaterThanOrEqual(0)
  expect(language!.x + language!.width).toBeLessThanOrEqual(320)
  for (const link of await page.locator('.hero__actions a').all()) {
    const box = await link.boundingBox()
    expect(box).not.toBeNull()
    expect(box!.x).toBeGreaterThanOrEqual(0)
    expect(box!.x + box!.width).toBeLessThanOrEqual(320)
  }

  await page.locator('.hero__actions').getByRole('link', { name: 'Crea tu vídeo', exact: true }).click()
  const create = page.locator('#mode-panel-create')
  await create.getByRole('button', { name: 'Probar con fotos de ejemplo' }).click()
  await expect(create.locator('.drop-zone__preview')).toHaveCount(2)
  await scrollElementToTop(page, '.studio-section')
  const createFit = await page.evaluate(() => {
    const shell = document.querySelector('.studio-shell') as HTMLElement
    const panel = document.querySelector('#mode-panel-create .studio-panel--photos') as HTMLElement
    const heading = document.querySelector('#mode-panel-create .panel-heading h3') as HTMLElement
    return {
      shellScrollWidth: shell.scrollWidth,
      shellClientWidth: shell.clientWidth,
      shellScrollLeft: shell.scrollLeft,
      panelScrollWidth: panel.scrollWidth,
      panelClientWidth: panel.clientWidth,
      headingScrollWidth: heading.scrollWidth,
      headingClientWidth: heading.clientWidth,
      overflowX: document.documentElement.scrollWidth - window.innerWidth,
    }
  })
  expect(createFit.shellScrollWidth).toBeLessThanOrEqual(createFit.shellClientWidth + 1)
  expect(createFit.shellScrollLeft).toBe(0)
  expect(createFit.panelScrollWidth).toBeLessThanOrEqual(createFit.panelClientWidth + 1)
  expect(createFit.headingScrollWidth).toBeLessThanOrEqual(createFit.headingClientWidth + 1)
  expect(createFit.overflowX).toBeLessThanOrEqual(0)

  const action = create.getByRole('button', { name: 'Preparar la travesura' })
  await expect(action).toBeEnabled()
  await action.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }))
  await page.waitForTimeout(150)
  const actionBox = await action.boundingBox()
  const dockBox = await page.locator('.music-dock').boundingBox()
  expect(actionBox).not.toBeNull()
  expect(dockBox).not.toBeNull()
  expect(actionBox!.x).toBeGreaterThanOrEqual(0)
  expect(actionBox!.x + actionBox!.width).toBeLessThanOrEqual(320)
  expect(actionBox!.y).toBeGreaterThanOrEqual(0)
  expect(actionBox!.y + actionBox!.height).toBeLessThanOrEqual(dockBox!.y)

  const panel = await openPlay(page)
  await scrollElementToTop(page, '.sandbox-studio')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  for (const control of await panel.locator('.sandbox-studio .sandbox-topbar__actions button').all()) {
    const box = await control.boundingBox()
    expect(box).not.toBeNull()
    expect(box!.x).toBeGreaterThanOrEqual(0)
    expect(box!.x + box!.width).toBeLessThanOrEqual(320)
  }
  await panel.getByRole('tab', { name: 'Edición', exact: true }).click()
  const eraser = panel.getByRole('button', { name: 'Goma de borrar', exact: true })
  await eraser.scrollIntoViewIfNeeded()
  await page.waitForTimeout(120)
  const eraserBox = await eraser.boundingBox()
  expect(eraserBox).not.toBeNull()
  expect(eraserBox!.y).toBeGreaterThanOrEqual(0)
  expect(eraserBox!.y + eraserBox!.height).toBeLessThanOrEqual(720)
  expect(eraserBox!.x).toBeGreaterThanOrEqual(0)
  expect(eraserBox!.x + eraserBox!.width).toBeLessThanOrEqual(320)

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await panel.getByRole('button', { name: 'Pausar la imagen', exact: true }).click()
  await expect(panel.locator('.sandbox-canvas')).toHaveAttribute('data-capturing', 'true')
  await expect(panel.getByRole('button', { name: 'Descargar captura PNG', exact: true })).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Volver al juego', exact: true })).toBeVisible()
  for (const control of await panel.locator('.sandbox-studio .sandbox-topbar__actions button').all()) {
    const box = await control.boundingBox()
    expect(box).not.toBeNull()
    expect(box!.x).toBeGreaterThanOrEqual(0)
    expect(box!.x + box!.width).toBeLessThanOrEqual(320)
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  await panel.getByRole('button', { name: 'Volver al juego', exact: true }).click()
  await expect(panel.getByRole('button', { name: 'Pausar la imagen', exact: true })).toBeVisible()
})

test('test_FEAT0008_REQ25_REQ26_FEAT0007_REQ22_REQ31_REQ23_REQ24_FEAT0001_REQ18_desktop_landing_how_study_and_inspiration', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('./')

  const typeScale = await page.evaluate(() => ({
    nav: getComputedStyle(document.querySelector('.site-nav a')!).fontSize,
    eyebrow: getComputedStyle(document.querySelector('.hero-eyebrow')!).fontSize,
    strip: getComputedStyle(document.querySelector('.magic-strip')!).fontSize,
    stripLink: getComputedStyle(document.querySelector('.magic-strip')!).fontSize,
    magicStrong: getComputedStyle(document.querySelector('.magic-note strong')!).fontSize,
    magicSmall: getComputedStyle(document.querySelector('.magic-note small')!).fontSize,
    sectionEyebrow: getComputedStyle(document.querySelector('.how-section .eyebrow')!).fontSize,
  }))
  expect(typeScale).toEqual({
    nav: '16px',
    eyebrow: '12px',
    strip: '12px',
    stripLink: '12px',
    magicStrong: '14px',
    magicSmall: '12px',
    sectionEyebrow: '12px',
  })

  const flags = page.locator('.site-header .language-flags')
  await expect(flags).toBeVisible()
  await expect(page.locator('.language-select')).toHaveCount(0)
  const flagCentering = await page.evaluate(() => {
    const header = document.querySelector('.site-header')!.getBoundingClientRect()
    const group = document.querySelector('.site-header .language-flags')!.getBoundingClientRect()
    return Math.abs((header.top + header.bottom) / 2 - (group.top + group.bottom) / 2)
  })
  expect(flagCentering).toBeLessThanOrEqual(1.5)

  const how = await page.evaluate(() => {
    const cards = [...document.querySelectorAll<HTMLElement>('.how-flow__card')]
    const arrows = [...document.querySelectorAll<SVGElement>('.how-flow__arrow')].map((arrow) => arrow.getBoundingClientRect())
    const rects = cards.map((card) => card.getBoundingClientRect())
    const layout = cards.map((card) => {
      const icon = card.querySelector('.how-card__icon')!.getBoundingClientRect()
      const title = card.querySelector('strong')!.getBoundingClientRect()
      const desc = card.querySelector('p')!.getBoundingClientRect()
      return { iconRight: icon.right, titleLeft: title.left, titleTop: title.top, descTop: desc.top }
    })
    const arrowsOutside = arrows.every((arrow) => rects.every((card) => (
      arrow.right <= card.left + 1 || arrow.left >= card.right - 1 || arrow.bottom <= card.top + 1 || arrow.top >= card.bottom - 1
    )))
    return {
      rowAligned: rects.every((rect) => Math.abs(rect.top - rects[0].top) <= 1 && rect.width > 200),
      increasing: rects[0].right < rects[1].left && rects[1].right < rects[2].left,
      iconsLeft: layout.every((item) => item.iconRight <= item.titleLeft + 0.5 && item.titleTop < item.descTop),
      arrowsOutside,
      arrowsBetween: arrows.length === 2 && arrows[0].left > rects[0].right && arrows[0].right < rects[1].left,
      photoIcon: !!cards[0].querySelector('.how-card__icon svg.lucide-image'),
      firstWhiteSpace: getComputedStyle(cards[0].querySelector('p')!).whiteSpace,
      firstText: cards[0].querySelector('p')!.textContent,
      thirdText: cards[2].querySelector('p')!.textContent,
    }
  })
  expect(how).toEqual({
    rowAligned: true,
    increasing: true,
    iconsLeft: true,
    arrowsOutside: true,
    arrowsBetween: true,
    photoIcon: true,
    firstWhiteSpace: 'pre-line',
    firstText: '¡Todo queda en tu navegador!\nNo se envía nada a ningún servidor.',
    thirdText: 'Baja tu vídeo y compártelo con quién quieras.',
  })

  const inspiration = await page.evaluate(() => {
    const section = document.querySelector('.inspiration-section')!
    const cards = [...section.querySelectorAll<HTMLElement>('.inspiration-card')]
    const images = cards.map((card) => card.querySelector('.inspiration-card__image')!.getBoundingClientRect())
    const text = section.querySelector('.inspiration-cta p')!
    const cta = section.querySelector('.inspiration-cta .button') as HTMLElement
    return {
      count: cards.length,
      rowAligned: images.every((image) => Math.abs(image.top - images[0].top) <= 1),
      vertical: images.every((image) => image.height > image.width),
      titles: cards.map((card) => card.querySelector('h3')?.textContent?.trim()),
      compositions: cards.map((card) => ({
        elves: card.querySelectorAll('.inspiration-elf').length,
        props: card.querySelectorAll('.inspiration-prop').length,
        text: card.querySelector('.inspiration-card__text')?.textContent?.trim() ?? '',
      })),
      oldBadges: section.querySelectorAll('.mini-rec, .case-pill').length,
      casesText: /\bCASO\b|\bREC\b/.test(section.textContent ?? ''),
      ctaHeight: cta.getBoundingClientRect().height,
      ctaFont: getComputedStyle(cta).fontSize,
      ctaWeight: getComputedStyle(cta).fontWeight,
      descLines: Math.round(text.getBoundingClientRect().height / Number.parseFloat(getComputedStyle(text).lineHeight)),
    }
  })
  expect(inspiration.count).toBe(3)
  expect(inspiration.rowAligned).toBe(true)
  expect(inspiration.vertical).toBe(true)
  expect(inspiration.titles.every((title) => !!title)).toBe(true)
  expect(inspiration.compositions.map((item) => item.elves)).toEqual([1, 1, 1])
  expect(inspiration.compositions.map((item) => item.props)).toEqual([0, 1, 0])
  expect(inspiration.compositions.every((item) => item.text.length > 5)).toBe(true)
  expect(inspiration.oldBadges).toBe(0)
  expect(inspiration.casesText).toBe(false)
  expect(inspiration.ctaHeight).toBeGreaterThanOrEqual(50)
  expect(inspiration.ctaFont).toBe('15px')
  expect(Number(inspiration.ctaWeight)).toBeGreaterThanOrEqual(700)
  expect(inspiration.descLines).toBeLessThanOrEqual(2)

  const inspirationTitle = page.locator('.inspiration-section .section-heading h2')
  expect(await countTextLines(inspirationTitle)).toBe(1)

  const footer = await page.evaluate(() => {
    const footerMusic = document.querySelector('.footer-music') as HTMLElement
    const icon = footerMusic.querySelector('.footer-music__icon') as HTMLElement
    const attribution = footerMusic.querySelector('.music-attribution') as HTMLElement
    const bottom = document.querySelector('.footer-bottom') as HTMLElement
    const socials = [...document.querySelectorAll<HTMLAnchorElement>('.footer-socials a')]
    return {
      headingText: footerMusic.querySelector('.footer-music__heading')!.textContent ?? '',
      attributionFont: getComputedStyle(attribution).fontSize,
      iconRadius: getComputedStyle(icon).borderRadius,
      dockRadius: Number.parseFloat(getComputedStyle(footerMusic).borderTopLeftRadius),
      dockHeight: footerMusic.getBoundingClientRect().height,
      bottomPaddingTop: getComputedStyle(bottom).paddingTop,
      bottomBorderTop: getComputedStyle(bottom).borderTopWidth,
      socials: socials.map((link) => link.href),
      community: [...document.querySelectorAll<HTMLAnchorElement>('.community-actions a')].map((link) => link.href),
      tiktok: [...document.querySelectorAll<HTMLAnchorElement>('a')].filter((link) => /tiktok/i.test(link.href)).length,
    }
  })
  expect(footer.headingText).not.toContain('Música Navideña')
  expect(footer.attributionFont).toBe('10px')
  expect(footer.iconRadius).toBe('50%')
  expect(footer.dockRadius).toBeGreaterThanOrEqual(footer.dockHeight / 2)
  expect(footer.bottomPaddingTop).toBe('0px')
  expect(footer.bottomBorderTop).toBe('0px')
  expect(footer.socials).toEqual(['https://www.instagram.com/elfocam.ig/'])
  expect(footer.community).toEqual(['https://www.instagram.com/elfocam.ig/'])
  expect(footer.tiktok).toBe(0)

  await page.locator('.hero__actions').getByRole('link', { name: 'Crea tu vídeo', exact: true }).click()
  const panel = page.locator('#mode-panel-create')
  const help = panel.locator('.photo-help')
  await expect(help.locator('svg.lucide-lightbulb')).toHaveCount(1)
  await expect(help).toContainText('¿Te falta la foto ordenada? Pide a Gemini que te la genere con la misma posición.')
  await expect(help).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await expect(help.locator('.photo-help__break')).toHaveCSS('display', 'none')
  await expect(help.getByRole('link', { name: 'Gemini' })).toHaveAttribute('href', 'https://gemini.google.com/app')
  const privacy = panel.locator('.privacy-note')
  await expect(privacy).toHaveText('Lo que pasa en casa se queda en casa. Las fotos no se suben ni se almacenan.')
  expect(await countTextLines(privacy)).toBe(1)
  await expect(privacy).toHaveCSS('justify-content', 'center')
  await expect(panel.getByText('Añade las fotos inicial y final para continuar')).toHaveCount(0)

  await page.evaluate(() => { Math.random = () => 0 })
  await panel.getByRole('button', { name: 'Probar con fotos de ejemplo' }).click()
  await expect(panel.locator('.drop-zone__preview')).toHaveCount(2)
  await expect(panel).toContainText('salon-papel-ordenado.jpeg')
  await expect(panel).toContainText('salon-papel-trastada.jpeg')
  const sampleSources = await panel.locator('.drop-zone__preview img').evaluateAll((images) => images.map((image) => (image as HTMLImageElement).src))
  expect(sampleSources.every((src) => src.startsWith('blob:'))).toBe(true)
})

test('test_FEAT0008_REQ35_REQ14_FEAT0004_REQ35_REQ46_REQ47_FEAT0005_REQ23_desktop_play_layout_help_and_mobile_landing_spacing', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('./')
  await page.locator('.hero__actions').getByRole('link', { name: 'Solo quiero jugar', exact: true }).click()
  const panel = page.locator('#mode-panel-play')
  await expect(panel).toBeVisible()
  await expect(panel.locator('.sandbox-stage .canvas-loading')).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100)
  await expect.poll(() => panel.locator('.sandbox-studio').evaluate((element) => element.getBoundingClientRect().top)).toBeGreaterThanOrEqual(-2)
  await expect.poll(() => panel.locator('.sandbox-studio').evaluate((element) => element.getBoundingClientRect().top)).toBeLessThanOrEqual(2)
  const titleTop = await panel.locator('.sandbox-topbar__title h3').evaluate((element) => element.getBoundingClientRect().top)
  expect(titleTop).toBeGreaterThanOrEqual(-2)
  expect(titleTop).toBeLessThanOrEqual(140)
  await expect(panel.locator('.sandbox-topbar__title .panel-kicker')).toHaveCount(0)

  const gameLayout = await panel.evaluate((element) => {
    const rect = (target: Element) => {
      const box = target.getBoundingClientRect()
      return { left: box.left, right: box.right, top: box.top, bottom: box.bottom, width: box.width, height: box.height }
    }
    const stage = rect(element.querySelector('.sandbox-stage')!)
    const palette = rect(element.querySelector('.action-palette')!)
    const dice = rect(element.querySelector('.palette-button--dice')!)
    const music = rect(element.querySelector('.palette-button--music')!)
    const selection = rect(element.querySelector('.palette-selection')!)
    const panel = rect(element.querySelector('.palette-panel')!)
    const deck = rect(element.querySelector('.palette-deck')!)
    const hud = rect(element.querySelector('.palette-hud')!)
    const tabs = [...element.querySelectorAll('.palette-tab')].map(rect)
    const panelButtons = [...element.querySelectorAll('.palette-panel .palette-button')].map(rect)
    const buttonRects = [...element.querySelectorAll('.action-palette .palette-button')].map(rect)
    return {
      paletteBelowStage: palette.top >= stage.bottom - 1,
      paletteFullWidth: Math.abs(palette.left - stage.left) <= 1 && Math.abs(palette.width - stage.width) <= 1,
      deck,
      hud,
      panel,
      tabs,
      paletteLeft: palette.left,
      paletteRight: palette.right,
      diceHeight: dice.height,
      musicHeight: music.height,
      musicLabel: element.querySelector('.palette-button--music')!.getAttribute('aria-label'),
      selectionWidth: selection.width,
      tabCount: tabs.length,
      panelCount: panelButtons.length,
      diceText: element.querySelector('.palette-button--dice')!.textContent?.trim(),
      buttonCount: buttonRects.length,
      minButtonWidth: Math.min(...buttonRects.map((box) => box.width)),
      maxButtonWidth: Math.max(...buttonRects.map((box) => box.width)),
      minButtonHeight: Math.min(...buttonRects.map((box) => box.height)),
      maxButtonHeight: Math.max(...buttonRects.map((box) => box.height)),
    }
  })
  expect(gameLayout.paletteBelowStage).toBe(true)
  expect(gameLayout.paletteFullWidth).toBe(true)
  expect(gameLayout.deck.left).toBeGreaterThanOrEqual(gameLayout.paletteLeft - 0.5)
  expect(gameLayout.deck.right).toBeLessThanOrEqual(gameLayout.hud.left - 8)
  expect(gameLayout.hud.right).toBeLessThanOrEqual(gameLayout.paletteRight + 0.5)
  expect(Math.abs(gameLayout.deck.top - gameLayout.hud.top)).toBeLessThanOrEqual(1)
  expect(new Set(gameLayout.tabs.map((tab) => Math.round(tab.top))).size).toBe(1)
  expect(gameLayout.tabs.every((tab) => tab.bottom <= gameLayout.panel.top + 1.5)).toBe(true)
  expect(gameLayout.diceHeight).toBeLessThanOrEqual(54)
  expect(gameLayout.musicHeight).toBeGreaterThan(0)
  expect(gameLayout.musicHeight).toBeLessThanOrEqual(54)
  expect(gameLayout.musicLabel).toMatch(/música/i)
  expect(gameLayout.selectionWidth).toBeGreaterThan(0)
  expect(gameLayout.tabCount).toBe(4)
  expect(gameLayout.panelCount).toBe(10)
  expect(gameLayout.buttonCount).toBe(13)
  expect(gameLayout.maxButtonWidth - gameLayout.minButtonWidth).toBeLessThanOrEqual(0.5)
  expect(gameLayout.maxButtonHeight - gameLayout.minButtonHeight).toBeLessThanOrEqual(0.5)
  expect(Math.abs(gameLayout.diceHeight - gameLayout.maxButtonHeight)).toBeLessThanOrEqual(0.5)
  expect(gameLayout.diceText).toBe('')

  const tabChecks = [
    { label: 'Elfo', count: 10, images: true },
    { label: 'Elfa', count: 10, images: true },
    { label: 'Edición', count: 5, images: false },
  ] as const
  const elfSources: string[] = []
  let eraserHeight = 0
  for (const tab of tabChecks) {
    await panel.getByRole('tab', { name: tab.label, exact: true }).click()
    await expect(panel.getByRole('tab', { name: tab.label, exact: true })).toHaveAttribute('aria-selected', 'true')
    const layout = await panel.evaluate((element) => {
      const rect = (target: Element) => target.getBoundingClientRect()
      const panelButtons = [...element.querySelectorAll('.palette-panel .palette-button')].map(rect)
      const actionButtons = [...element.querySelectorAll('.action-palette .palette-button')].map(rect)
      const eraser = element.querySelector('.palette-button--eraser')
      return {
        panelCount: panelButtons.length,
        buttonCount: actionButtons.length,
        minButtonWidth: Math.min(...actionButtons.map((box) => box.width)),
        maxButtonWidth: Math.max(...actionButtons.map((box) => box.width)),
        minButtonHeight: Math.min(...actionButtons.map((box) => box.height)),
        maxButtonHeight: Math.max(...actionButtons.map((box) => box.height)),
        elfImages: [...element.querySelectorAll<HTMLImageElement>('.palette-button--elf img')].map((image) => image.src),
        eraserHeight: eraser ? rect(eraser).height : null,
      }
    })
    expect(layout.panelCount).toBe(tab.count)
    expect(layout.buttonCount).toBe(tab.count + 3)
    expect(layout.maxButtonWidth - layout.minButtonWidth).toBeLessThanOrEqual(0.5)
    expect(layout.maxButtonHeight - layout.minButtonHeight).toBeLessThanOrEqual(0.5)
    expect(Math.abs(layout.maxButtonWidth - gameLayout.maxButtonWidth)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(layout.maxButtonHeight - gameLayout.maxButtonHeight)).toBeLessThanOrEqual(0.5)
    if (tab.images) {
      expect(layout.elfImages).toHaveLength(10)
      expect(new Set(layout.elfImages).size).toBe(10)
      elfSources.push(...layout.elfImages)
    } else {
      expect(layout.eraserHeight).not.toBeNull()
      eraserHeight = layout.eraserHeight!
    }
  }
  expect(elfSources).toHaveLength(20)
  expect(new Set(elfSources).size).toBe(20)
  expect(eraserHeight).toBeGreaterThan(0)
  expect(eraserHeight).toBeLessThanOrEqual(54)
  expect(Math.abs(eraserHeight - gameLayout.diceHeight)).toBeLessThanOrEqual(0.5)

  const sandboxTitle = panel.locator('.sandbox-topbar__title h3')
  await expect(sandboxTitle).toHaveText('Juega y crea capturas')
  await expect(panel.getByText(/MODO JUEGO|MODO CAPTURA/)).toHaveCount(0)
  await panel.getByRole('button', { name: 'Pausar la imagen', exact: true }).click()
  await expect(sandboxTitle).toHaveText('Juega y crea capturas')
  await expect(panel.getByText(/MODO JUEGO|MODO CAPTURA/)).toHaveCount(0)
  await panel.getByRole('button', { name: 'Volver al juego', exact: true }).click()
  await expect(sandboxTitle).toHaveText('Juega y crea capturas')

  await panel.getByRole('button', { name: 'Ayuda del juego', exact: true }).click()
  const help = panel.getByRole('dialog').filter({ has: page.getByRole('heading', { name: 'Cómo se juega' }) })
  await expect(help).toBeVisible()
  await expect(help).toContainText('Elige una acción y pulsa en la escena.')
  await expect(help).toContainText('mantén pulsado para repetir')
  await help.getByRole('button', { name: 'Cerrar' }).click()
  await expect(help).toHaveCount(0)

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('./')
  const mobile = await page.evaluate(() => {
    const styles = (selector: string) => getComputedStyle(document.querySelector(selector)!)
    const hero = styles('.hero')
    const actions = styles('.hero__actions')
    const trust = styles('.hero__trust')
    const note = styles('.magic-note')
    const strip = styles('.magic-strip')
    const howHeading = styles('.how-section .section-heading h2')
    const flags = document.querySelector('.site-header .language-flags')!.getBoundingClientRect()
    const header = document.querySelector('.site-header')!.getBoundingClientRect()
    const free = [...document.querySelectorAll('.hero__trust > span')].at(-1)!.getBoundingClientRect()
    const howHelp = document.querySelector('.hero__help')!.getBoundingClientRect()
    return {
      heroPadding: [hero.paddingTop, hero.paddingRight, hero.paddingBottom, hero.paddingLeft],
      actionsMarginBottom: actions.marginBottom,
      trustMarginTop: trust.marginTop,
      noteBottom: note.bottom,
      noteLeft: note.left,
      stripMinHeight: strip.minHeight,
      stripMargin: strip.margin,
      stripRadius: strip.borderTopLeftRadius,
      howHeadingSize: howHeading.fontSize,
      flagsCentered: Math.abs((header.top + header.bottom) / 2 - (flags.top + flags.bottom) / 2),
      helpRightOfFree: howHelp.left >= free.right - 1,
      helpSameRow: Math.abs(howHelp.top - free.top) <= 8,
      overflowX: document.documentElement.scrollWidth - window.innerWidth,
    }
  })
  expect(mobile.heroPadding).toEqual(['26px', '18px', '36px', '18px'])
  expect(mobile.actionsMarginBottom).toBe('20px')
  expect(mobile.trustMarginTop).toBe('25px')
  expect(mobile.noteBottom).toBe('-5px')
  expect(mobile.noteLeft).toBe('-15px')
  expect(mobile.stripMinHeight).toBe('68px')
  expect(mobile.stripMargin).toBe('0px')
  expect(mobile.stripRadius).toBe('0px')
  expect(mobile.howHeadingSize).toBe('28px')
  expect(mobile.flagsCentered).toBeLessThanOrEqual(1.5)
  expect(mobile.helpRightOfFree).toBe(true)
  expect(mobile.helpSameRow).toBe(true)
  expect(mobile.overflowX).toBeLessThanOrEqual(0)

  await page.locator('.hero__actions').getByRole('link', { name: 'Crea tu vídeo', exact: true }).click()
  const createPanel = page.locator('#mode-panel-create')
  await expect(createPanel.locator('.photo-help__break')).toHaveCSS('display', 'inline')
  await expect(createPanel.locator('.creation-mode')).toHaveCount(0)
  await createPanel.getByRole('button', { name: 'Probar con fotos de ejemplo' }).click()
  await createPanel.getByRole('button', { name: 'Preparar la travesura' }).click()
  const creationPadding = await createPanel.locator('.creation-mode').first().evaluate((element) => {
    const style = getComputedStyle(element)
    return [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft]
  })
  expect(creationPadding).toEqual(['8px', '10px', '8px', '8px'])
})

test('test_FEAT0004_REQ35_REQ46_play_cameras_and_video_dialog_follow_motion_state', async ({ page }) => {
  await page.addInitScript(() => {
    const OriginalRecorder = window.MediaRecorder
    if (!OriginalRecorder) return
    const recorded: Array<{ audio: number; video: number }> = []
    ;(window as unknown as { __elfoRecordedStreams: typeof recorded }).__elfoRecordedStreams = recorded
    const Wrapped = function (stream: MediaStream, options?: MediaRecorderOptions) {
      recorded.push({ audio: stream.getAudioTracks().length, video: stream.getVideoTracks().length })
      return new OriginalRecorder(stream, options)
    } as unknown as typeof MediaRecorder
    Wrapped.prototype = OriginalRecorder.prototype
    Object.setPrototypeOf(Wrapped, OriginalRecorder)
    window.MediaRecorder = Wrapped
  })
  const playPanel = await openPlay(page)
  const canvas = playPanel.locator('.sandbox-canvas')
  const pause = playPanel.getByRole('button', { name: 'Pausar la imagen', exact: true })
  const png = playPanel.getByRole('button', { name: 'Descargar captura PNG', exact: true })
  const video = playPanel.getByRole('button', { name: 'Grabar vídeo', exact: true })

  expect(await pause.evaluate((element) => element.textContent)).toBe('')
  expect(await png.evaluate((element) => element.textContent)).toBe('')
  expect(await video.evaluate((element) => element.textContent)).toBe('')
  await expect(png).toBeEnabled()
  await expect(video).toBeEnabled()

  const playDownloadPromise = page.waitForEvent('download')
  await png.click()
  const playDownload = await playDownloadPromise
  expect(playDownload.suggestedFilename()).toMatch(/^elfocam-captura-\d+\.png$/)
  const playCapturePath = 'test-results/real-capture-play.png'
  await playDownload.saveAs(playCapturePath)
  const playCaptureBytes = await readFile(playCapturePath)
  expect(playCaptureBytes.length).toBeGreaterThan(20_000)
  expect(pngSize(playCaptureBytes)).toEqual({ width: 1280, height: 720 })

  await pause.click()
  await expect(canvas).toHaveAttribute('data-capturing', 'true')
  const resume = playPanel.getByRole('button', { name: 'Volver al juego', exact: true })
  await expect(resume).toBeVisible()
  expect(await resume.evaluate((element) => element.textContent)).toBe('')
  await expect(video).toBeDisabled()
  await expect(video).toHaveAttribute('title', 'Disponible mientras la escena está en movimiento')
  await resume.click()
  await expect(canvas).toHaveAttribute('data-capturing', 'false')
  await expect(pause).toBeVisible()
  await expect(video).toBeEnabled()

  await video.click()
  const dialog = playPanel.getByRole('dialog', { name: 'Grabar un vídeo' })
  await expect(dialog).toBeVisible()
  await expect(dialog.locator('input')).toHaveCount(0)
  await expect(dialog.getByRole('button', { name: '3"', exact: true })).toBeVisible()
  await expect(dialog.getByRole('button', { name: '5"', exact: true })).toBeVisible()
  await expect(dialog.getByRole('button', { name: '10"', exact: true })).toBeVisible()
  await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click()
  await expect(dialog).toHaveCount(0)

  await video.click()
  await expect(dialog).toBeVisible()
  await page.evaluate(() => {
    const scope = window as unknown as { __elfoBrandingDraws?: number }
    scope.__elfoBrandingDraws = 0
    const originalFillText = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (text, x, y, ...args) {
      if (String(text) === '#ElfoCam') {
        scope.__elfoBrandingDraws = (scope.__elfoBrandingDraws ?? 0) + 1
      }
      return originalFillText.call(this, text, x, y, ...args)
    }
  })
  const videoDownloadPromise = page.waitForEvent('download')
  await dialog.getByRole('button', { name: '3"', exact: true }).click()
  await expect(dialog.getByRole('status')).toContainText('Grabando… quedan 3 s')
  await expect.poll(() => page.evaluate(() => (
    (window as unknown as { __elfoBrandingDraws?: number }).__elfoBrandingDraws ?? 0
  ))).toBeGreaterThan(0)
  await expect(dialog.getByRole('button', { name: '3"', exact: true })).toHaveCount(0)
  await expect(dialog.getByRole('button', { name: 'Cerrar', exact: true })).toBeDisabled()
  await expect(dialog.getByRole('status')).not.toContainText('quedan 3 s', { timeout: 2500 })
  const recordedStreams = await page.evaluate(() => (window as unknown as { __elfoRecordedStreams?: Array<{ audio: number; video: number }> }).__elfoRecordedStreams ?? [])
  expect(recordedStreams.length).toBeGreaterThan(0)
  expect(recordedStreams[recordedStreams.length - 1]).toMatchObject({ audio: 1, video: 1 })
  const videoDownload = await videoDownloadPromise
  expect(videoDownload.suggestedFilename()).toMatch(/^elfocam-video-\d+\.(mp4|webm)$/)
  const videoPath = `test-results/${videoDownload.suggestedFilename()}`
  await videoDownload.saveAs(videoPath)
  expect((await stat(videoPath)).size).toBeGreaterThan(1000)
  await expect(dialog).toHaveCount(0)
})

test('test_FEAT0004_REQ47_select_tool_moves_actor_while_scene_is_playing', async ({ page }) => {
  const playPanel = await openPlay(page)
  await page.evaluate(() => {
    const store: Record<string, { x: number; y: number }> = {}
    ;(window as unknown as { __elfoDraws: typeof store }).__elfoDraws = store
    const original = CanvasRenderingContext2D.prototype.drawImage
    CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
      if (image instanceof HTMLImageElement) {
        const match = image.src.match(/\/(props\/prop-\d+\.png)/)
        if (match) {
          const matrix = this.getTransform()
          store[match[1]] = { x: matrix.e, y: matrix.f }
        }
      }
      return original.call(this, image, ...args)
    }
  })
  const canvas = playPanel.locator('.sandbox-canvas')
  await playPanel.getByRole('button', { name: 'Guirnalda de luces navideñas', exact: true }).click()
  const box = await canvas.boundingBox()
  expect(box).not.toBeNull()
  await canvas.click({ position: { x: box!.width * 0.28, y: box!.height * 0.4 } })
  await expect(canvas).toHaveAttribute('data-actor-count', '1')
  await page.waitForTimeout(900)

  await playPanel.getByRole('tab', { name: 'Edición', exact: true }).click()
  const select = playPanel.getByRole('button', { name: 'Selección', exact: true })
  await select.click()
  await expect(select).toHaveAttribute('aria-pressed', 'true')
  await expect(canvas).toHaveAttribute('data-tool', 'select')
  await expect(canvas).toHaveAttribute('data-capturing', 'false')
  await expect(playPanel.getByTestId('palette-selection')).toContainText('Selección')
  await expect(playPanel.getByTestId('palette-selection')).toContainText('Arrastra para mover')

  await canvas.scrollIntoViewIfNeeded()
  const start = await canvas.evaluate((element: HTMLCanvasElement) => {
    const pos = (window as unknown as { __elfoDraws: Record<string, { x: number; y: number }> }).__elfoDraws['props/prop-01.png']
    if (!pos) throw new Error('Prop sprite was not drawn')
    const rect = element.getBoundingClientRect()
    return {
      clientX: rect.left + (pos.x / element.width) * rect.width,
      clientY: rect.top + (pos.y / element.height) * rect.height,
      internalX: pos.x,
      internalY: pos.y,
    }
  })
  const target = { x: Math.min(1180, start.internalX + 180), y: Math.min(640, start.internalY + 70) }
  const end = await canvas.evaluate((element: HTMLCanvasElement, point) => {
    const rect = element.getBoundingClientRect()
    return {
      clientX: rect.left + (point.x / element.width) * rect.width,
      clientY: rect.top + (point.y / element.height) * rect.height,
    }
  }, target)
  await page.mouse.move(start.clientX, start.clientY)
  await page.mouse.down()
  await page.mouse.move(end.clientX, end.clientY, { steps: 10 })
  await page.mouse.up()
  await expect.poll(async () => {
    const pos = await canvas.evaluate(() => {
      const latest = (window as unknown as { __elfoDraws: Record<string, { x: number; y: number }> }).__elfoDraws['props/prop-01.png']
      return latest ?? null
    })
    return pos ? Math.hypot(pos.x - target.x, pos.y - target.y) : 999
  }).toBeLessThan(30)
  const final = await canvas.evaluate(() => {
    const pos = (window as unknown as { __elfoDraws: Record<string, { x: number; y: number }> }).__elfoDraws['props/prop-01.png']
    if (!pos) throw new Error('Prop sprite disappeared')
    return pos
  })
  expect(Math.hypot(final.x - start.internalX, final.y - start.internalY)).toBeGreaterThan(80)
  expect(Math.hypot(final.x - target.x, final.y - target.y)).toBeLessThan(30)
  await expect(canvas).toHaveAttribute('data-capturing', 'false')
  await expect(canvas).toHaveAttribute('data-actor-count', '1')
  await canvas.click({ position: { x: box!.width * 0.9, y: box!.height * 0.85 } })
  await expect(canvas).toHaveAttribute('data-actor-count', '1')
})
