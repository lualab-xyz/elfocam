import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { isFrontFacingCameraTrack } from '../src/lib/webcamOrientation'

async function openSnap(page: Page) {
  await page.goto('./#/snap')
  const panel = page.locator('.snap-page')
  await expect(panel).toBeVisible()
  await expect(panel.locator('.sandbox-stage .canvas-loading')).toHaveCount(0)
  return panel
}

async function sampleBackground(page: Page) {
  return page.locator('.sandbox-canvas').evaluate((canvas: HTMLCanvasElement) => {
    const context = canvas.getContext('2d')!
    const sample = (x: number, y: number) => {
      const data = context.getImageData(x - 8, y - 8, 16, 16).data
      let r = 0
      let g = 0
      let b = 0
      let count = 0
      for (let index = 0; index < data.length; index += 4) {
        r += data[index]
        g += data[index + 1]
        b += data[index + 2]
        count += 1
      }
      return { r: r / count, g: g / count, b: b / count }
    }
    return {
      left: sample(canvas.width * 0.2, canvas.height * 0.5),
      right: sample(canvas.width * 0.8, canvas.height * 0.5),
    }
  })
}

async function expectBackgroundMirror(page: Page, mirrored: boolean) {
  await expect.poll(async () => {
    const { left, right } = await sampleBackground(page)
    return mirrored
      ? left.b > left.r + 80 && right.r > right.b + 80
      : left.r > left.b + 80 && right.b > right.r + 80
  }).toBe(true)
}

test('test_FEAT0016_REQ11_REQ12_REQ13_REQ14_copy_frames_elfocam_as_growing_minigame_collection_in_both_languages', async ({ page }) => {
  await page.goto('./')
  await expect(page).toHaveTitle('ElfoCam · Minijuegos navideños')
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /Minijuegos navideños con elfos traviesos/)
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', 'ElfoCam · Minijuegos navideños con elfos traviesos')
  const hero = page.locator('.hero')
  await expect(hero).toContainText('MINIJUEGOS NAVIDEÑOS')
  await expect(hero).toContainText('Crea tu vídeo, prepara capturas y mucho más')
  await expect(hero).toContainText('Tú eliges cómo jugarla.')
  await expect(hero).not.toContainText('Tú grabas la prueba')
  await expect(hero.locator('.hero__trust')).toContainText('no se suben a servidores')

  await page.getByRole('link', { name: 'Jugar', exact: true }).click()
  const hub = page.locator('.hub-view')
  await expect(hub).toContainText('Crea tu vídeo, prepara capturas, toca villancicos y mucho más.')
  await expect(hub).not.toContainText('Dos juegos disponibles')
  await page.locator('.header-help').click()
  const help = page.locator('.help-view')
  await expect(help).toContainText('Crea, juega y mucho más')
  await expect(help).toContainText('En ElfoCam encontrarás minijuegos navideños para crear tu vídeo, preparar capturas, tocar villancicos en Elfo Musical y mucho más.')
  await expect(help).toContainText('Iremos publicando nuevas travesuras.')
  await expect(help).toContainText('No se envían a ningún servidor')
  await expect(help).toContainText('Código en GitHub')
  await expect(help).toContainText('CC BY 4.0')

  await page.locator('.language-flags').getByRole('button', { name: 'English' }).click()
  await expect(page).toHaveTitle('ElfoCam · Christmas minigames')
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /Christmas minigames with mischievous elves/)
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', 'ElfoCam · Christmas minigames with mischievous elves')
  await expect(help).toContainText('Create, play and much more')
  await expect(help).toContainText('ElfoCam brings you Christmas minigames to create your video, prepare captures, play carols in Elfo Musical and much more.')
  await expect(help).toContainText('We will keep publishing new mischief.')
  await expect(help).toContainText('They are not sent to any server')
  await page.locator('.help-back').click()
  await expect(hub).toContainText('Create your video, prepare captures, play carols and much more.')
  await page.locator('.brand-link').click()
  await expect(hero).toContainText('Create your video, prepare captures and much more')
  await expect(hero).toContainText('You choose how to play.')
})

test('test_FEAT0016_REQ21_REQ22_help_back_uses_header_slot_on_mobile_and_desktop_keeps_content_back', async ({ page }) => {
  await page.goto('./')
  await page.locator('.header-help').click()
  const help = page.locator('.help-view')
  await expect(help).toBeVisible()
  await expect(page.locator('.header-help')).toBeVisible()
  await expect(page.locator('.help-back')).toBeVisible()
  await expect(page.locator('.header-back-mobile')).toBeHidden()
  await page.locator('.help-back').click()
  await expect(page.locator('.view--landing')).toBeVisible()

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('./')
  const helpSlot = await page.locator('.header-help').boundingBox()
  expect(helpSlot).not.toBeNull()
  await page.locator('.header-help').click()
  await expect(help).toBeVisible()
  await expect(page.locator('.header-help')).toBeHidden()
  await expect(page.locator('.help-back')).toBeHidden()
  const mobileBack = page.locator('.header-back-mobile')
  await expect(mobileBack).toBeVisible()
  await expect(mobileBack).toHaveAccessibleName('Volver')
  const backBox = await mobileBack.boundingBox()
  expect(backBox).not.toBeNull()
  expect(Math.abs(backBox!.x - helpSlot!.x)).toBeLessThanOrEqual(1)
  expect(Math.abs(backBox!.y - helpSlot!.y)).toBeLessThanOrEqual(1)
  expect(Math.abs(backBox!.width - helpSlot!.width)).toBeLessThanOrEqual(1)
  expect(backBox!.x + backBox!.width).toBeLessThanOrEqual(390)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
  await page.locator('.language-flags').getByRole('button', { name: 'English' }).click()
  await expect(mobileBack).toHaveAccessibleName('Back')
  await mobileBack.click()
  await expect(page.locator('.view--landing')).toBeVisible()

  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto('./#/ayuda')
  await expect(page.locator('.header-back-mobile')).toBeVisible()
  await expect(page.locator('.help-back')).toBeHidden()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
})

test('test_FEAT0016_REQ32_detects_front_camera_from_settings_capabilities_and_label', () => {
  const track = (
    settings: MediaTrackSettings,
    capabilities: MediaTrackCapabilities | undefined,
    label: string,
  ) => ({
    getSettings: () => settings,
    getCapabilities: () => capabilities,
    label,
  }) as unknown as MediaStreamTrack

  expect(isFrontFacingCameraTrack(track({ facingMode: 'user' }, undefined, ''))).toBe(true)
  expect(isFrontFacingCameraTrack(track({ facingMode: 'environment' }, undefined, 'Front camera'))).toBe(false)
  expect(isFrontFacingCameraTrack(track({}, { facingMode: ['user'] }, ''))).toBe(true)
  expect(isFrontFacingCameraTrack(track({}, { facingMode: ['environment'] }, 'Front camera'))).toBe(false)
  expect(isFrontFacingCameraTrack(track({}, undefined, 'Front Camera'))).toBe(true)
  expect(isFrontFacingCameraTrack(track({}, undefined, 'Back camera'))).toBe(false)
  expect(isFrontFacingCameraTrack(track({}, undefined, 'USB Camera'))).toBe(false)
  expect(isFrontFacingCameraTrack(null)).toBe(false)
})

test('test_FEAT0016_REQ31_REQ32_REQ33_front_webcam_is_mirrored_rear_and_unknown_are_not_and_photo_resets', async ({ page }) => {
  await page.addInitScript(() => {
    const media = navigator.mediaDevices
    const state = window as unknown as { __cameraFacing?: 'user' | 'environment' | null }
    const devices = [{
      kind: 'videoinput',
      deviceId: 'camera-1',
      groupId: 'group-1',
      label: 'Camera 1',
      toJSON: () => devices[0],
    }] as unknown as MediaDeviceInfo[]
    media.enumerateDevices = async () => devices
    media.getUserMedia = async () => {
      const canvas = document.createElement('canvas')
      canvas.width = 320
      canvas.height = 180
      const context = canvas.getContext('2d')!
      const paint = () => {
        context.fillStyle = '#ff0000'
        context.fillRect(0, 0, 160, 180)
        context.fillStyle = '#0000ff'
        context.fillRect(160, 0, 160, 180)
      }
      paint()
      const stream = canvas.captureStream(10)
      const interval = window.setInterval(paint, 100)
      const track = stream.getVideoTracks()[0]
      Object.defineProperty(track, 'getSettings', {
        configurable: true,
        value: () => ({
          deviceId: 'camera-1',
          width: 320,
          height: 180,
          ...(state.__cameraFacing ? { facingMode: state.__cameraFacing } : {}),
        }),
      })
      track.addEventListener('ended', () => window.clearInterval(interval))
      return stream
    }
  })

  const panel = await openSnap(page)
  const canvas = panel.locator('.sandbox-canvas')
  const webcamButton = panel.locator('.sandbox-webcam-button')
  const initialBackground = await canvas.getAttribute('data-background')
  const photoFrame = await canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL())

  await page.evaluate(() => {
    (window as unknown as { __cameraFacing?: 'user' | 'environment' | null }).__cameraFacing = 'user'
  })
  await webcamButton.click()
  await expect(canvas).toHaveAttribute('data-background', 'webcam')
  await expectBackgroundMirror(page, true)

  await webcamButton.click()
  await expect(canvas).toHaveAttribute('data-background', initialBackground ?? '')
  await expect.poll(() => canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL())).toBe(photoFrame)

  await page.evaluate(() => {
    (window as unknown as { __cameraFacing?: 'user' | 'environment' | null }).__cameraFacing = 'environment'
  })
  await webcamButton.click()
  await expect(canvas).toHaveAttribute('data-background', 'webcam')
  await expectBackgroundMirror(page, false)
  await webcamButton.click()

  await page.evaluate(() => {
    const state = window as unknown as { __cameraFacing?: 'user' | 'environment' | null }
    delete state.__cameraFacing
  })
  await webcamButton.click()
  await expect(canvas).toHaveAttribute('data-background', 'webcam')
  await expectBackgroundMirror(page, false)

  await webcamButton.click()
  await expect(canvas).toHaveAttribute('data-background', initialBackground ?? '')
  await expect.poll(() => canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL())).toBe(photoFrame)
})
