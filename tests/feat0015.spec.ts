import { stat } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

async function openSnap(page: Page) {
  await page.goto('./#/snap')
  const panel = page.locator('.snap-page')
  await expect(panel).toBeVisible()
  await expect(panel.locator('.sandbox-stage .canvas-loading')).toHaveCount(0)
  return panel
}

async function waitForVideoDownload(page: Page, click: () => Promise<void>) {
  const downloadPromise = page.waitForEvent('download')
  await click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/^elfocam-video-\d+\.(mp4|webm)$/)
  const path = `test-results/${download.suggestedFilename()}`
  await download.saveAs(path)
  expect((await stat(path)).size).toBeGreaterThan(1000)
  return path
}

test('test_FEAT0015_REQ11_REQ13_REQ14_REQ16_webcam_toggles_restores_photo_exports_and_cleans_up', async ({ page }) => {
  await page.addInitScript(() => {
    const media = navigator.mediaDevices
    if (!media) return
    const scope = window as unknown as { __webcamProbe?: { requests: Array<{ video: boolean; audio: boolean }> } }
    const probe = { requests: [] as Array<{ video: boolean; audio: boolean }> }
    scope.__webcamProbe = probe
    const original = media.getUserMedia.bind(media)
    media.getUserMedia = async (constraints) => {
      probe.requests.push({ video: Boolean(constraints?.video), audio: Boolean(constraints?.audio) })
      return original(constraints)
    }
  })
  const panel = await openSnap(page)
  const canvas = panel.locator('.sandbox-canvas')
  const webcamButton = panel.locator('.sandbox-webcam-button')
  const webcamVideo = panel.locator('.sandbox-webcam-source')
  const initialBackground = await canvas.getAttribute('data-background')
  expect(await page.evaluate(() => (window as unknown as { __webcamProbe: { requests: unknown[] } }).__webcamProbe.requests.length)).toBe(0)
  await expect(webcamButton).toHaveAccessibleName('Activar webcam')
  await expect(webcamButton).toHaveAttribute('aria-pressed', 'false')

  await panel.getByRole('button', { name: 'Guirnalda de luces navideñas', exact: true }).click()
  await canvas.click({ position: { x: 300, y: 220 } })
  await expect(canvas).toHaveAttribute('data-actor-count', '1')
  const photoFrame = await canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL())

  await webcamButton.click()
  await expect(webcamButton).toHaveAttribute('aria-pressed', 'true')
  await expect(webcamButton).toHaveAccessibleName(/Cámara( \d+ de \d+)? activa/)
  await expect(canvas).toHaveAttribute('data-background', 'webcam')
  await expect.poll(() => page.evaluate(() => (window as unknown as { __webcamProbe: { requests: Array<{ video: boolean; audio: boolean }> } }).__webcamProbe.requests.length)).toBe(1)
  expect(await page.evaluate(() => (window as unknown as { __webcamProbe: { requests: Array<{ video: boolean; audio: boolean }> } }).__webcamProbe.requests[0])).toEqual({ video: true, audio: false })
  const liveVideo = await webcamVideo.evaluate((element: HTMLVideoElement) => {
    const stream = element.srcObject as MediaStream | null
    return {
      hasStream: stream instanceof MediaStream,
      tracks: stream?.getVideoTracks().length ?? 0,
      state: stream?.getVideoTracks()[0]?.readyState ?? 'missing',
      width: element.videoWidth,
      height: element.videoHeight,
    }
  })
  expect(liveVideo).toMatchObject({ hasStream: true, tracks: 1, state: 'live' })
  expect(liveVideo.width).toBeGreaterThan(0)
  expect(liveVideo.height).toBeGreaterThan(0)
  await expect.poll(() => canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL())).not.toBe(photoFrame)
  await webcamVideo.evaluate((element: HTMLVideoElement) => {
    const track = (element.srcObject as MediaStream).getVideoTracks()[0]
    ;(window as unknown as { __activeWebcamTrack?: MediaStreamTrack }).__activeWebcamTrack = track
  })

  const pngDownloadPromise = page.waitForEvent('download')
  await panel.getByRole('button', { name: 'Descargar captura PNG', exact: true }).click()
  const pngDownload = await pngDownloadPromise
  expect(pngDownload.suggestedFilename()).toMatch(/^elfocam-captura-\d+\.png$/)
  const pngPath = 'test-results/feat0015-webcam.png'
  await pngDownload.saveAs(pngPath)
  expect((await stat(pngPath)).size).toBeGreaterThan(10_000)

  await webcamButton.click()
  await expect(webcamButton).toHaveAttribute('aria-pressed', 'false')
  await expect(webcamButton).toHaveAccessibleName('Activar webcam')
  await expect(canvas).toHaveAttribute('data-background', initialBackground ?? '')
  await expect(canvas).toHaveAttribute('data-actor-count', '1')
  await expect.poll(() => page.evaluate(() => (window as unknown as { __activeWebcamTrack?: MediaStreamTrack }).__activeWebcamTrack?.readyState)).toBe('ended')
  expect(await webcamVideo.evaluate((element: HTMLVideoElement) => element.srcObject)).toBeNull()

  await webcamButton.click()
  await expect(canvas).toHaveAttribute('data-background', 'webcam')
  await panel.locator('.sandbox-topbar input[type=file]').setInputFiles('public/sprites/props/prop-10.png')
  await expect(webcamButton).toHaveAttribute('aria-pressed', 'false')
  await expect(canvas).toHaveAttribute('data-background', 'prop-10.png')
  await expect(canvas).toHaveAttribute('data-actor-count', '1')
  expect(await webcamVideo.evaluate((element: HTMLVideoElement) => element.srcObject)).toBeNull()

  await webcamButton.click()
  await expect(canvas).toHaveAttribute('data-background', 'webcam')
  await panel.getByRole('button', { name: 'Reiniciar escena', exact: true }).click()
  const resetDialog = panel.getByRole('dialog', { name: '¿Mantener tu foto?' })
  await expect(resetDialog).toBeVisible()
  await resetDialog.getByRole('button', { name: 'Cambiar fondo', exact: true }).click()
  await expect(webcamButton).toHaveAttribute('aria-pressed', 'false')
  await expect.poll(() => canvas.getAttribute('data-background')).toMatch(/(entrada|salon)-/)
  await expect.poll(() => canvas.getAttribute('data-background')).not.toBe('prop-10.png')
  expect(await webcamVideo.evaluate((element: HTMLVideoElement) => element.srcObject)).toBeNull()

  await webcamButton.click()
  await expect(canvas).toHaveAttribute('data-background', 'webcam')
  await webcamVideo.evaluate((element: HTMLVideoElement) => {
    const track = (element.srcObject as MediaStream).getVideoTracks()[0]
    ;(window as unknown as { __leavingTrack?: MediaStreamTrack }).__leavingTrack = track
  })
  await page.locator('.game-back').click()
  await expect(page.locator('.hub-view')).toBeVisible()
  await expect.poll(() => page.evaluate(() => (window as unknown as { __leavingTrack?: MediaStreamTrack }).__leavingTrack?.readyState)).toBe('ended')
})

test('test_FEAT0015_REQ12_webcam_cycles_multiple_cameras_and_turns_off_after_last', async ({ page }) => {
  await page.addInitScript(() => {
    const media = navigator.mediaDevices
    if (!media) return
    const original = media.getUserMedia.bind(media)
    const devices = [
      { kind: 'videoinput', deviceId: 'cam-1', groupId: 'g1', label: 'Front camera', toJSON: () => devices[0] },
      { kind: 'videoinput', deviceId: 'cam-2', groupId: 'g2', label: 'Back camera', toJSON: () => devices[1] },
    ] as unknown as MediaDeviceInfo[]
    media.enumerateDevices = async () => devices
    media.getUserMedia = async () => original({ video: true, audio: false })
  })
  const panel = await openSnap(page)
  const canvas = panel.locator('.sandbox-canvas')
  const webcamButton = panel.locator('.sandbox-webcam-button')
  const webcamVideo = panel.locator('.sandbox-webcam-source')
  const initialBackground = await canvas.getAttribute('data-background')

  await webcamButton.click()
  await expect(webcamButton).toHaveAccessibleName('Cámara 1 de 2 activa. Cambiar de cámara')
  await expect(canvas).toHaveAttribute('data-background', 'webcam')
  await webcamVideo.evaluate((element: HTMLVideoElement) => {
    ;(window as unknown as { __firstCameraTrack?: MediaStreamTrack }).__firstCameraTrack = (element.srcObject as MediaStream).getVideoTracks()[0]
  })
  await webcamButton.click()
  await expect(webcamButton).toHaveAccessibleName('Cámara 2 de 2 activa. Cambiar de cámara')
  await expect.poll(() => page.evaluate(() => (window as unknown as { __firstCameraTrack?: MediaStreamTrack }).__firstCameraTrack?.readyState)).toBe('ended')
  await webcamVideo.evaluate((element: HTMLVideoElement) => {
    ;(window as unknown as { __secondCameraTrack?: MediaStreamTrack }).__secondCameraTrack = (element.srcObject as MediaStream).getVideoTracks()[0]
  })
  await webcamButton.click()
  await expect(webcamButton).toHaveAccessibleName('Activar webcam')
  await expect(webcamButton).toHaveAttribute('aria-pressed', 'false')
  await expect(canvas).toHaveAttribute('data-background', initialBackground ?? '')
  await expect.poll(() => page.evaluate(() => (window as unknown as { __secondCameraTrack?: MediaStreamTrack }).__secondCameraTrack?.readyState)).toBe('ended')
  expect(await webcamVideo.evaluate((element: HTMLVideoElement) => element.srcObject)).toBeNull()
})

test('test_FEAT0015_REQ15_webcam_denial_keeps_background_shows_alert_and_retry_clears_it', async ({ page }) => {
  await page.addInitScript(() => {
    const media = navigator.mediaDevices
    if (!media) return
    const original = media.getUserMedia.bind(media)
    let denyOnce = true
    media.getUserMedia = async (constraints) => {
      if (denyOnce) {
        denyOnce = false
        throw new DOMException('Permission denied', 'NotAllowedError')
      }
      return original(constraints)
    }
  })
  const panel = await openSnap(page)
  const canvas = panel.locator('.sandbox-canvas')
  const webcamButton = panel.locator('.sandbox-webcam-button')
  const initialBackground = await canvas.getAttribute('data-background')
  const initialFrame = await canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL())

  await webcamButton.click()
  await expect(panel.getByRole('alert')).toContainText('No se pudo activar la webcam')
  await expect(webcamButton).toHaveAttribute('aria-pressed', 'false')
  await expect(webcamButton).toHaveAccessibleName('Activar webcam')
  await expect(canvas).toHaveAttribute('data-background', initialBackground ?? '')
  expect(await canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL())).toBe(initialFrame)

  await webcamButton.click()
  await expect(panel.getByRole('alert')).toHaveCount(0)
  await expect(webcamButton).toHaveAttribute('aria-pressed', 'true')
  await expect(canvas).toHaveAttribute('data-background', 'webcam')
})

test('test_FEAT0015_REQ15_webcam_without_media_devices_shows_alert', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'mediaDevices', { configurable: true, get: () => undefined })
  })
  const panel = await openSnap(page)
  const canvas = panel.locator('.sandbox-canvas')
  const webcamButton = panel.locator('.sandbox-webcam-button')
  const initialBackground = await canvas.getAttribute('data-background')
  await webcamButton.click()
  await expect(panel.getByRole('alert')).toContainText('No se pudo activar la webcam')
  await expect(webcamButton).toHaveAttribute('aria-pressed', 'false')
  await expect(canvas).toHaveAttribute('data-background', initialBackground ?? '')
})

test('test_FEAT0015_REQ21_REQ22_microphone_checkbox_defaults_off_and_mixes_only_when_checked', async ({ page }) => {
  await page.addInitScript(() => {
    const scope = window as unknown as {
      __micProbe: { requests: Array<{ audio: boolean; video: boolean }>; micStops: number; micSources: number; recorded: Array<{ audio: number; video: number }> }
    }
    const probe = { requests: [] as Array<{ audio: boolean; video: boolean }>, micStops: 0, micSources: 0, recorded: [] as Array<{ audio: number; video: number }> }
    scope.__micProbe = probe
    const media = navigator.mediaDevices
    if (media) {
      const original = media.getUserMedia.bind(media)
      media.getUserMedia = async (constraints) => {
        const audio = Boolean(constraints?.audio)
        const video = Boolean(constraints?.video)
        probe.requests.push({ audio, video })
        const stream = await original(constraints)
        if (audio) {
          stream.getAudioTracks().forEach((track) => {
            const stop = track.stop.bind(track)
            track.stop = () => {
              probe.micStops += 1
              stop()
            }
          })
        }
        return stream
      }
    }
    const audioContextPrototype = window.AudioContext?.prototype
    if (audioContextPrototype) {
      const originalSource = audioContextPrototype.createMediaStreamSource
      audioContextPrototype.createMediaStreamSource = function (this: AudioContext, stream: MediaStream) {
        if (stream.getAudioTracks().some((track) => track.label.toLowerCase().includes('audio'))) probe.micSources += 1
        return originalSource.call(this, stream)
      }
    }
    const OriginalRecorder = window.MediaRecorder
    if (OriginalRecorder) {
      const Wrapped = function (stream: MediaStream, options?: MediaRecorderOptions) {
        probe.recorded.push({ audio: stream.getAudioTracks().length, video: stream.getVideoTracks().length })
        return new OriginalRecorder(stream, options)
      } as unknown as typeof MediaRecorder
      Wrapped.prototype = OriginalRecorder.prototype
      Object.setPrototypeOf(Wrapped, OriginalRecorder)
      window.MediaRecorder = Wrapped
    }
  })
  const panel = await openSnap(page)
  const dialog = panel.getByRole('dialog', { name: 'Grabar un vídeo' })
  const openDialog = async () => {
    await panel.getByRole('button', { name: 'Grabar vídeo', exact: true }).click()
    await expect(dialog).toBeVisible()
  }

  await openDialog()
  const micCheckbox = dialog.getByLabel('Capturar micrófono', { exact: true })
  await expect(micCheckbox).not.toBeChecked()
  await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  await openDialog()
  await expect(micCheckbox).not.toBeChecked()

  await waitForVideoDownload(page, () => dialog.getByRole('button', { name: '3"', exact: true }).click())
  await expect(dialog).toHaveCount(0)
  const noMicProbe = await page.evaluate(() => (window as unknown as { __micProbe: { requests: Array<{ audio: boolean; video: boolean }>; micSources: number; recorded: Array<{ audio: number; video: number }> } }).__micProbe)
  expect(noMicProbe.requests.some((request) => request.audio)).toBe(false)
  expect(noMicProbe.micSources).toBe(0)
  expect(noMicProbe.recorded[noMicProbe.recorded.length - 1]).toMatchObject({ audio: 1, video: 1 })

  await openDialog()
  await expect(micCheckbox).not.toBeChecked()
  await micCheckbox.check()
  await waitForVideoDownload(page, () => dialog.getByRole('button', { name: '3"', exact: true }).click())
  await expect(dialog).toHaveCount(0)
  const micProbe = await page.evaluate(() => (window as unknown as { __micProbe: { requests: Array<{ audio: boolean; video: boolean }>; micStops: number; micSources: number; recorded: Array<{ audio: number; video: number }> } }).__micProbe)
  expect(micProbe.requests.filter((request) => request.audio)).toHaveLength(1)
  expect(micProbe.micSources).toBeGreaterThan(0)
  expect(micProbe.micStops).toBeGreaterThan(0)
  expect(micProbe.recorded[micProbe.recorded.length - 1]).toMatchObject({ audio: 1, video: 1 })
})

test('test_FEAT0015_REQ23_denied_microphone_keeps_recording_with_warning_and_audio', async ({ page }) => {
  await page.addInitScript(() => {
    const scope = window as unknown as { __deniedMicProbe: { requests: number; recorded: Array<{ audio: number; video: number }> } }
    const probe = { requests: 0, recorded: [] as Array<{ audio: number; video: number }> }
    scope.__deniedMicProbe = probe
    const media = navigator.mediaDevices
    if (media) {
      media.getUserMedia = async (constraints) => {
        if (constraints?.audio) {
          probe.requests += 1
          throw new DOMException('Permission denied', 'NotAllowedError')
        }
        throw new DOMException('No camera requested', 'NotAllowedError')
      }
    }
    const OriginalRecorder = window.MediaRecorder
    if (OriginalRecorder) {
      const Wrapped = function (stream: MediaStream, options?: MediaRecorderOptions) {
        probe.recorded.push({ audio: stream.getAudioTracks().length, video: stream.getVideoTracks().length })
        return new OriginalRecorder(stream, options)
      } as unknown as typeof MediaRecorder
      Wrapped.prototype = OriginalRecorder.prototype
      Object.setPrototypeOf(Wrapped, OriginalRecorder)
      window.MediaRecorder = Wrapped
    }
  })
  const panel = await openSnap(page)
  await panel.getByRole('button', { name: 'Grabar vídeo', exact: true }).click()
  const dialog = panel.getByRole('dialog', { name: 'Grabar un vídeo' })
  await dialog.getByLabel('Capturar micrófono', { exact: true }).check()
  const downloadPromise = page.waitForEvent('download')
  await dialog.getByRole('button', { name: '3"', exact: true }).click()
  await expect(dialog.getByRole('alert')).toContainText('No se pudo usar el micrófono. El vídeo se grabará sin micrófono.')
  await expect(dialog.getByRole('status')).toContainText('Grabando')
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/^elfocam-video-\d+\.(mp4|webm)$/)
  const path = `test-results/${download.suggestedFilename()}`
  await download.saveAs(path)
  expect((await stat(path)).size).toBeGreaterThan(1000)
  await expect(dialog).toHaveCount(0)
  const probe = await page.evaluate(() => (window as unknown as { __deniedMicProbe: { requests: number; recorded: Array<{ audio: number; video: number }> } }).__deniedMicProbe)
  expect(probe.requests).toBe(1)
  expect(probe.recorded[probe.recorded.length - 1]).toMatchObject({ audio: 1, video: 1 })
})

test('test_FEAT0015_REQ31_REQ32_REQ33_REQ34_music_popup_controls_track_speed_mute_and_persists', async ({ page }) => {
  const panel = await openSnap(page)
  const audio = page.locator('.music-player__audio')
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(false)
  const musicButton = panel.locator('.palette-button--music')
  await expect(musicButton).toHaveAccessibleName('Música')
  await expect(musicButton).toHaveAttribute('aria-pressed', 'true')
  let dialog = panel.getByRole('dialog', { name: 'Música' })

  await musicButton.click()
  await expect(dialog).toBeVisible()
  await expect(musicButton).toHaveAttribute('aria-expanded', 'true')
  const useMusic = dialog.getByLabel('Usar música', { exact: true })
  await expect(useMusic).toBeChecked()
  const trackSelect = dialog.getByLabel('Canción navideña')
  await expect(trackSelect.locator('option')).toHaveCount(3)
  await expect(trackSelect.locator('option')).toHaveText(['Deck the Halls', 'Jingle Bells', 'Up on a Housetop'])
  await expect(trackSelect).not.toContainText('Sin música')
  const normal = dialog.getByRole('button', { name: 'Normal (1×)', exact: true })
  const fast = dialog.getByRole('button', { name: '1,5×', exact: true })
  const fastest = dialog.getByRole('button', { name: '2×', exact: true })
  await expect(fast).toHaveAttribute('aria-pressed', 'true')
  expect(await audio.evaluate((element: HTMLAudioElement) => element.playbackRate)).toBe(1.5)
  await expect(normal).toBeEnabled()
  await expect(fastest).toBeEnabled()

  const currentTrack = await trackSelect.inputValue()
  const nextTrack = currentTrack === 'deck-the-halls-b' ? 'jingle-bells-3' : 'deck-the-halls-b'
  await trackSelect.selectOption(nextTrack)
  await expect(audio).toHaveAttribute('src', new RegExp(`/audio/music/${nextTrack}\\.mp3$`))
  await fastest.click()
  await expect(fastest).toHaveAttribute('aria-pressed', 'true')
  await expect(fast).toHaveAttribute('aria-pressed', 'false')
  expect(await audio.evaluate((element: HTMLAudioElement) => element.playbackRate)).toBe(2)

  await useMusic.uncheck()
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(true)
  await expect(trackSelect).toBeDisabled()
  await expect(normal).toBeDisabled()
  await expect(fast).toBeDisabled()
  await expect(fastest).toBeDisabled()
  await expect(trackSelect).toHaveValue(nextTrack)
  await expect(fastest).toHaveAttribute('aria-pressed', 'true')
  await expect(musicButton).toHaveAttribute('aria-pressed', 'false')

  await page.locator('.snap-page').dispatchEvent('pointerdown')
  await expect(dialog).toHaveCount(0)
  await expect(musicButton).toHaveAttribute('aria-expanded', 'false')
  await musicButton.click()
  await expect(dialog).toBeVisible()
  await expect(useMusic).not.toBeChecked()
  await expect(trackSelect).toHaveValue(nextTrack)
  await expect(trackSelect).toBeDisabled()
  await expect(fastest).toHaveAttribute('aria-pressed', 'true')
  await useMusic.check()
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(false)
  expect(await audio.evaluate((element: HTMLAudioElement) => element.playbackRate)).toBe(2)
  await expect(trackSelect).toHaveValue(nextTrack)
  await expect(trackSelect).toBeEnabled()
  await expect(fastest).toBeEnabled()

  await musicButton.click()
  await expect(dialog).toHaveCount(0)
  await musicButton.click()
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(musicButton).toHaveAttribute('aria-expanded', 'false')

  await panel.getByRole('tab', { name: 'Edición', exact: true }).click()
  await musicButton.click()
  await expect(dialog).toBeVisible()
  await panel.getByRole('button', { name: 'Filtro de cámara', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  let filterDialog = panel.getByRole('dialog', { name: 'Filtro de cámara' })
  await expect(filterDialog).toBeVisible()
  await musicButton.click()
  await expect(musicButton).toHaveAttribute('aria-expanded', 'true')
  await expect(filterDialog).toHaveCount(0)
  await expect(dialog).toBeVisible()
  await panel.getByRole('button', { name: 'Filtro de cámara', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  await expect(filterDialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(filterDialog).toHaveCount(0)

  await page.locator('.game-back').click()
  await expect(page.locator('.hub-view')).toBeVisible()
  expect(await audio.evaluate((element: HTMLAudioElement) => element.playbackRate)).toBe(1)
  await page.locator('.hub-card--snap').click()
  await expect(panel.locator('.sandbox-stage .canvas-loading')).toHaveCount(0)
  expect(await audio.evaluate((element: HTMLAudioElement) => element.playbackRate)).toBe(2)
  await musicButton.click()
  dialog = panel.getByRole('dialog', { name: 'Música' })
  await expect(dialog.getByRole('button', { name: '2×', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(dialog.getByLabel('Canción navideña')).toHaveValue(nextTrack)
})

test('test_FEAT0015_REQ35_music_button_swaps_to_volume_off_when_music_is_muted', async ({ page }) => {
  const panel = await openSnap(page)
  const audio = page.locator('.music-player__audio')
  await expect.poll(() => audio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(false)
  const musicButton = panel.locator('.palette-button--music')
  await expect(musicButton).toHaveAttribute('aria-pressed', 'true')
  await expect(musicButton.locator('svg.lucide-music-2')).toHaveCount(1)
  await expect(musicButton.locator('svg.lucide-volume-off')).toHaveCount(0)

  await musicButton.click()
  const dialog = panel.getByRole('dialog', { name: 'Música' })
  const useMusic = dialog.getByLabel('Usar música', { exact: true })
  await useMusic.uncheck()
  await expect(musicButton).toHaveAttribute('aria-pressed', 'false')
  await expect(musicButton.locator('svg.lucide-volume-off')).toHaveCount(1)
  await expect(musicButton.locator('svg.lucide-music-2')).toHaveCount(0)

  await useMusic.check()
  await expect(musicButton).toHaveAttribute('aria-pressed', 'true')
  await expect(musicButton.locator('svg.lucide-music-2')).toHaveCount(1)
  await expect(musicButton.locator('svg.lucide-volume-off')).toHaveCount(0)
})

test('test_FEAT0015_REQ41_REQ42_REQ43_REQ44_REQ45_filter_popup_checkbox_sliders_hue_indicator_and_selection', async ({ page }) => {
  const panel = await openSnap(page)
  const canvas = panel.locator('.sandbox-canvas')
  await panel.getByRole('button', { name: 'Pausar la imagen', exact: true }).click()
  await expect(canvas).toHaveAttribute('data-capturing', 'true')
  await page.waitForTimeout(150)
  const frozen = await canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL())
  await panel.getByRole('tab', { name: 'Edición', exact: true }).click()
  const filterToggle = panel.getByRole('button', { name: 'Filtro de cámara', exact: true })
  await expect(filterToggle).toHaveAttribute('aria-pressed', 'false')
  await filterToggle.click()
  const dialog = panel.getByRole('dialog', { name: 'Filtro de cámara' })
  await expect(dialog).toBeVisible()
  await expect(filterToggle).toHaveAttribute('aria-expanded', 'true')
  await expect(panel.getByRole('button', { name: 'Normal', exact: true })).toHaveCount(0)
  await expect(panel.getByRole('button', { name: 'Colorido', exact: true })).toHaveCount(0)
  const useFilter = dialog.getByLabel('Usar filtro de color', { exact: true })
  const saturation = dialog.getByLabel('Saturación', { exact: true })
  const hue = dialog.getByLabel('Tono', { exact: true })
  const indicator = dialog.locator('.sandbox-hue-indicator')
  await expect(useFilter).not.toBeChecked()
  await expect(saturation).toBeDisabled()
  await expect(hue).toBeDisabled()
  await expect(saturation).toHaveAttribute('min', '0')
  await expect(saturation).toHaveAttribute('max', '2')
  await expect(saturation).toHaveAttribute('step', '0.05')
  await expect(hue).toHaveAttribute('min', '0')
  await expect(hue).toHaveAttribute('max', '360')
  await expect(hue).toHaveAttribute('step', '5')
  const initialIndicator = await indicator.evaluate((element) => {
    const style = getComputedStyle(element)
    return { color: style.backgroundColor, left: style.left }
  })
  expect(initialIndicator.color).toBe('rgb(255, 0, 0)')

  await useFilter.check()
  await expect(filterToggle).toHaveAttribute('aria-pressed', 'true')
  await expect(filterToggle).toHaveClass(/is-selected/)
  await expect(saturation).toBeEnabled()
  await expect(hue).toBeEnabled()
  await saturation.fill('0')
  await expect.poll(() => canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL())).not.toBe(frozen)
  await hue.fill('120')
  await expect(hue).toHaveValue('120')
  const movedIndicator = await indicator.evaluate((element) => {
    const style = getComputedStyle(element)
    return { color: style.backgroundColor, left: style.left }
  })
  expect(movedIndicator.color).toBe('rgb(0, 255, 0)')
  expect(movedIndicator.left).not.toBe(initialIndicator.left)
  const colorized = await canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL())
  expect(colorized).not.toBe(frozen)

  await dialog.getByRole('button', { name: 'Listo', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  await expect(filterToggle).toHaveAttribute('aria-expanded', 'false')
  await expect(filterToggle).toHaveAttribute('aria-pressed', 'true')
  await page.waitForTimeout(120)
  expect(await canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL())).toBe(colorized)

  await filterToggle.click()
  await expect(useFilter).toBeChecked()
  await expect(saturation).toHaveValue('0')
  await expect(hue).toHaveValue('120')
  await expect(saturation).toBeEnabled()
  await expect(hue).toBeEnabled()
  await useFilter.uncheck()
  await expect(filterToggle).toHaveAttribute('aria-pressed', 'false')
  await expect(saturation).toBeDisabled()
  await expect(hue).toBeDisabled()
  await expect(saturation).toHaveValue('0')
  await expect(hue).toHaveValue('120')
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(filterToggle).toHaveAttribute('aria-pressed', 'false')
  await expect.poll(() => canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL())).toBe(frozen)

  await panel.getByRole('button', { name: 'Volver al juego', exact: true }).click()
  await expect(canvas).toHaveAttribute('data-capturing', 'false')
  const selectTool = panel.getByRole('button', { name: 'Selección', exact: true })
  await selectTool.click()
  await expect(selectTool).toHaveAttribute('aria-pressed', 'true')
  await expect(canvas).toHaveAttribute('data-tool', 'select')
  await expect(canvas).toHaveAttribute('data-capturing', 'false')
  await expect(canvas).toHaveAttribute('data-actor-count', '0')
  await expect(panel.getByTestId('palette-selection')).toContainText('Selección')
  await expect(panel.getByTestId('palette-selection')).toContainText('Arrastra para mover')
  await canvas.click({ position: { x: 320, y: 240 } })
  await expect(canvas).toHaveAttribute('data-actor-count', '0')
})

test('test_FEAT0015_REQ51_english_accessible_names_for_webcam_music_and_filter', async ({ page }) => {
  await page.goto('./')
  await page.locator('.language-flags').getByRole('button', { name: 'English' }).click()
  const panel = await openSnap(page)
  const webcamButton = panel.locator('.sandbox-webcam-button')
  await expect(webcamButton).toHaveAccessibleName('Turn on webcam')
  const musicButton = panel.locator('.palette-button--music')
  await expect(musicButton).toHaveAccessibleName('Music')
  await musicButton.click()
  const musicDialog = panel.getByRole('dialog', { name: 'Music' })
  await expect(musicDialog).toBeVisible()
  await expect(musicDialog.getByLabel('Use music', { exact: true })).toBeVisible()
  const trackSelect = musicDialog.getByLabel('Christmas song')
  await expect(trackSelect.locator('option')).toHaveCount(3)
  await expect(musicDialog.getByRole('button', { name: 'Normal (1×)', exact: true })).toBeVisible()
  await expect(musicDialog.getByRole('button', { name: '1.5×', exact: true })).toBeVisible()
  await expect(musicDialog.getByRole('button', { name: '2×', exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(musicDialog).toHaveCount(0)

  await panel.getByRole('tab', { name: 'Editing', exact: true }).click()
  await panel.getByRole('button', { name: 'Camera filter', exact: true }).click()
  const filterDialog = panel.getByRole('dialog', { name: 'Camera filter' })
  await expect(filterDialog).toBeVisible()
  await expect(filterDialog.getByLabel('Use color filter', { exact: true })).toBeVisible()
  await expect(filterDialog.getByLabel('Saturation', { exact: true })).toBeVisible()
  await expect(filterDialog.getByLabel('Hue', { exact: true })).toBeVisible()
  await filterDialog.getByRole('button', { name: 'Done', exact: true }).click()
  await expect(filterDialog).toHaveCount(0)
})

for (const [width, height] of [[480, 800], [390, 844], [360, 800], [320, 720]] as const) {
  test(`test_FEAT0015_REQ54_snap_fullscreen_topbar_stays_single_row_${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const panel = await openSnap(page)
    await panel.getByRole('button', { name: 'Pantalla completa', exact: true }).click()
    const studio = panel.locator('.sandbox-studio')
    await expect(studio).toHaveClass(/is-fullscreen/)

    const layout = await studio.evaluate((element) => {
      const buttons = [...element.querySelectorAll<HTMLButtonElement>('.sandbox-topbar__actions button')]
      return {
        buttons: buttons.map((button) => {
          const box = button.getBoundingClientRect()
          return {
            centerX: box.left + box.width / 2,
            centerY: box.top + box.height / 2,
            left: box.left,
            right: box.right,
            height: box.height,
          }
        }),
        overflowX: document.documentElement.scrollWidth - window.innerWidth,
      }
    })

    expect(layout.buttons).toHaveLength(10)
    const centerYs = layout.buttons.map((button) => button.centerY)
    expect(Math.max(...centerYs) - Math.min(...centerYs)).toBeLessThanOrEqual(1.5)
    for (const button of layout.buttons) {
      expect(button.left).toBeGreaterThanOrEqual(0)
      expect(button.right).toBeLessThanOrEqual(width)
      expect(button.height).toBeLessThanOrEqual(34)
    }
    expect(layout.overflowX).toBeLessThanOrEqual(0)
  })
}

for (const [width, height] of [[1440, 1000], [390, 844], [360, 800], [320, 700]] as const) {
  test(`test_FEAT0015_REQ53_snap_popups_are_centered_${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const panel = await openSnap(page)
    const expectCentered = async (locator: ReturnType<typeof panel.getByRole>) => {
      const box = await locator.boundingBox()
      expect(box).not.toBeNull()
      expect(Math.abs(box!.x + box!.width / 2 - width / 2)).toBeLessThanOrEqual(1)
      expect(Math.abs(box!.y + box!.height / 2 - height / 2)).toBeLessThanOrEqual(1)
    }

    await panel.locator('.palette-button--music').click()
    const musicDialog = panel.getByRole('dialog', { name: 'Música' })
    await expect(musicDialog).toBeVisible()
    await expectCentered(musicDialog)
    await page.keyboard.press('Escape')
    await expect(musicDialog).toHaveCount(0)

    await panel.getByRole('tab', { name: 'Edición', exact: true }).click()
    await panel.getByRole('button', { name: 'Filtro de cámara', exact: true }).click()
    const filterDialog = panel.getByRole('dialog', { name: 'Filtro de cámara' })
    await expect(filterDialog).toBeVisible()
    await expectCentered(filterDialog)
  })
}

for (const [width, height] of [[1440, 1000], [390, 844], [360, 800], [320, 700]] as const) {
  test(`test_FEAT0015_REQ51_snap_popups_fit_without_scroll_or_overflow_${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const panel = await openSnap(page)
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    const studioFit = () => panel.locator('.sandbox-studio').evaluate((element) => ({
      horizontal: element.scrollWidth <= element.clientWidth + 1,
      vertical: element.scrollHeight <= element.clientHeight + 1,
    }))
    expect(await overflow()).toBeLessThanOrEqual(0)
    expect(await studioFit()).toEqual({ horizontal: true, vertical: true })

    const musicButton = panel.locator('.palette-button--music')
    await musicButton.click()
    const musicDialog = panel.getByRole('dialog', { name: 'Música' })
    await expect(musicDialog).toBeVisible()
    const musicBox = await musicDialog.boundingBox()
    expect(musicBox).not.toBeNull()
    expect(musicBox!.x).toBeGreaterThanOrEqual(0)
    expect(musicBox!.y).toBeGreaterThanOrEqual(0)
    expect(musicBox!.x + musicBox!.width).toBeLessThanOrEqual(width + 1)
    expect(musicBox!.y + musicBox!.height).toBeLessThanOrEqual(height + 1)
    expect(await overflow()).toBeLessThanOrEqual(0)
    await page.keyboard.press('Escape')
    await expect(musicDialog).toHaveCount(0)

    await panel.getByRole('tab', { name: 'Edición', exact: true }).click()
    await panel.getByRole('button', { name: 'Filtro de cámara', exact: true }).click()
    const filterDialog = panel.getByRole('dialog', { name: 'Filtro de cámara' })
    await expect(filterDialog).toBeVisible()
    const filterBox = await filterDialog.boundingBox()
    expect(filterBox).not.toBeNull()
    expect(filterBox!.x).toBeGreaterThanOrEqual(0)
    expect(filterBox!.y).toBeGreaterThanOrEqual(0)
    expect(filterBox!.x + filterBox!.width).toBeLessThanOrEqual(width + 1)
    expect(filterBox!.y + filterBox!.height).toBeLessThanOrEqual(height + 1)
    expect(await overflow()).toBeLessThanOrEqual(0)
    expect(await studioFit()).toEqual({ horizontal: true, vertical: true })
  })
}
