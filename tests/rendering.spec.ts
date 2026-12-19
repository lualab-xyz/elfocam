import { expect, test } from '@playwright/test'

test('test_FEAT0002_REQ33_REQ42_two_photos_transition_final_photo_and_branding', async ({ page }) => {
  await page.goto('./')
  const result = await page.evaluate(async () => {
    const { ElfoEngine } = await import('/api/proxy/ElfoCam/elfocam/src/lib/elfoEngine.ts')
    const { createVideoPlan } = await import('/api/proxy/ElfoCam/elfocam/src/lib/choreography.ts')
    const { loadSamplePhotos } = await import('/api/proxy/ElfoCam/elfocam/src/lib/photos.ts')
    const photos = await loadSamplePhotos()
    const settings = {
      roomName: 'Salón Casa Martínez',
      recordingDate: '2026-12-24',
      recordingTime: '23:59:05',
      monochrome: false,
      pixelated: false,
      cameraErrors: false,
      language: 'es' as const,
    }
    const plan = createVideoPlan({ mode: 'standard' }, 71)
    const canvas = document.createElement('canvas')
    const engine = await ElfoEngine.create(canvas, photos, settings, plan)

    const labels: string[] = []
    const roomSources: string[] = []
    let propDraws = 0
    let afterEndTitleFills = 0
    let endTitleSeen = false
    const originalFillText = CanvasRenderingContext2D.prototype.fillText
    const originalFillRect = CanvasRenderingContext2D.prototype.fillRect
    const originalDrawImage = CanvasRenderingContext2D.prototype.drawImage
    CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
      labels.push(String(text))
      if (String(text) === '#ElfoCam' && this.textAlign === 'center') endTitleSeen = true
      return originalFillText.call(this, text, ...args)
    }
    CanvasRenderingContext2D.prototype.fillRect = function (...args) {
      if (endTitleSeen) afterEndTitleFills += 1
      return originalFillRect.call(this, ...args)
    }
    CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
      if (image instanceof HTMLImageElement) {
        if (image.src === photos.after!.url) roomSources.push('after')
        if (image.src.includes('/sprites/props/')) propDraws += 1
      }
      return originalDrawImage.call(this, image, ...args)
    }
    const reset = () => {
      labels.length = 0
      roomSources.length = 0
      propDraws = 0
      afterEndTitleFills = 0
      endTitleSeen = false
    }
    const drawAt = (time: number) => {
      reset()
      engine.draw(time)
      return {
        labels: [...new Set(labels)],
        roomSources: [...roomSources],
        propDraws,
        afterEndTitleFills,
        dataUrl: canvas.toDataURL(),
      }
    }
    try {
      const start = drawAt(0.1)
      const beforeFinal = drawAt(plan.finalAt - 0.1)
      const justAfterFinal = drawAt(plan.finalAt + 0.1)
      const beforeLastSecond = drawAt(plan.duration - 1.2)
      const inLastSecond = drawAt(plan.duration - 0.4)
      const nearEnd = drawAt(plan.duration - 0.15)
      return { planProps: plan.props.length, start, beforeFinal, justAfterFinal, beforeLastSecond, inLastSecond, nearEnd }
    } finally {
      CanvasRenderingContext2D.prototype.fillText = originalFillText
      CanvasRenderingContext2D.prototype.fillRect = originalFillRect
      CanvasRenderingContext2D.prototype.drawImage = originalDrawImage
    }
  })

  expect(result.beforeFinal.roomSources).not.toContain('after')
  expect(result.justAfterFinal.roomSources).toContain('after')
  expect(result.beforeFinal.propDraws).toBeGreaterThanOrEqual(result.planProps - 2)
  expect(result.beforeFinal.propDraws).toBeLessThan(result.planProps + 1)
  expect(result.justAfterFinal.propDraws).toBe(0)
  expect(result.beforeFinal.dataUrl).not.toBe(result.justAfterFinal.dataUrl)
  expect(result.start.labels).toContain('#ElfoCam')
  expect(result.beforeFinal.labels).toContain('#ElfoCam')
  expect(result.beforeLastSecond.labels).toContain('#ElfoCam')
  expect(result.beforeLastSecond.labels.some((label) => label.includes('elfocam.lualab.xyz'))).toBe(false)
  expect(result.inLastSecond.labels).toContain('#ElfoCam')
  expect(result.inLastSecond.labels).toContain('Graba tu elfo en la web elfocam.lualab.xyz')
  expect(result.inLastSecond.afterEndTitleFills).toBe(0)
  expect(result.nearEnd.labels).toContain('Graba tu elfo en la web elfocam.lualab.xyz')
  expect(result.start.labels.some((label) => label.includes('elfocam.lualab.xyz'))).toBe(false)
  expect(result.beforeFinal.labels.some((label) => label.includes('elfocam.lualab.xyz'))).toBe(false)
  expect(result.start.labels.some((label) => label.includes('SALÓN CASA MARTÍNEZ'))).toBe(true)
  expect(result.start.labels).toContain('24 DIC  23:59:05')
  expect(result.beforeFinal.labels.some((label) => label.includes('elfocam.lualab.xyz'))).toBe(false)
})

test('test_FEAT0002_REQ16_gag_props_accumulate_then_disappear_on_final_reveal', async ({ page }) => {
  await page.goto('./')
  const result = await page.evaluate(async () => {
    const { ElfoEngine } = await import('/api/proxy/ElfoCam/elfocam/src/lib/elfoEngine.ts')
    const { createVideoPlan } = await import('/api/proxy/ElfoCam/elfocam/src/lib/choreography.ts')
    const { loadSamplePhotos } = await import('/api/proxy/ElfoCam/elfocam/src/lib/photos.ts')
    const photos = await loadSamplePhotos()
    const settings = {
      roomName: '',
      recordingDate: '2026-12-24',
      recordingTime: '23:59:05',
      monochrome: false,
      pixelated: false,
      cameraErrors: false,
      language: 'es' as const,
    }
    const plan = createVideoPlan({ mode: 'total' }, 5)
    const canvas = document.createElement('canvas')
    const engine = await ElfoEngine.create(canvas, photos, settings, plan)
    let propDraws = 0
    const originalDrawImage = CanvasRenderingContext2D.prototype.drawImage
    CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
      if (image instanceof HTMLImageElement && image.src.includes('/sprites/props/')) propDraws += 1
      return originalDrawImage.call(this, image, ...args)
    }
    const countAt = (time: number) => {
      propDraws = 0
      engine.draw(time)
      return propDraws
    }
    try {
      const early = countAt(8)
      const middle = countAt(14)
      const late = countAt(plan.transition.start - 0.2)
      const final = countAt(plan.finalAt + 0.05)
      return { early, middle, late, final, duration: plan.duration, finalAt: plan.finalAt }
    } finally {
      CanvasRenderingContext2D.prototype.drawImage = originalDrawImage
    }
  })
  expect(result.early).toBeGreaterThanOrEqual(4)
  expect(result.middle).toBeGreaterThanOrEqual(result.early)
  expect(result.late).toBeGreaterThan(result.middle)
  expect(result.final).toBe(0)
  expect(result.duration).toBe(30)
  expect(result.finalAt).toBe(27)
})

test('test_FEAT0002_REQ42_camera_effects_keep_hud_and_fixed_red_sprites', async ({ page }) => {
  await page.goto('./')
  const result = await page.evaluate(async () => {
    const { ElfoEngine } = await import('/api/proxy/ElfoCam/elfocam/src/lib/elfoEngine.ts')
    const { createVideoPlan } = await import('/api/proxy/ElfoCam/elfocam/src/lib/choreography.ts')
    const { loadSamplePhotos } = await import('/api/proxy/ElfoCam/elfocam/src/lib/photos.ts')
    const photos = await loadSamplePhotos()
    const base = {
      roomName: 'Salón Casa Martínez',
      recordingDate: '2026-12-24',
      recordingTime: '23:59:05',
      monochrome: false,
      pixelated: false,
      cameraErrors: false,
      language: 'es' as const,
    }
    const plan = createVideoPlan({ mode: 'standard' }, 74)
    const originalFillText = CanvasRenderingContext2D.prototype.fillText
    let texts: Array<{ text: string; font: string; fillStyle: string; alpha: number }> = []
    CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
      texts.push({ text: String(text), font: this.font, fillStyle: String(this.fillStyle), alpha: this.globalAlpha })
      return originalFillText.call(this, text, ...args)
    }
    const render = async (overrides: object, time = 12) => {
      texts = []
      const canvas = document.createElement('canvas')
      const settings = { ...base, ...overrides }
      const engine = await ElfoEngine.create(canvas, photos, settings, plan)
      engine.draw(time)
      return { frame: canvas.toDataURL(), labels: [...texts] }
    }
    let renders
    try {
      renders = {
        base: await render({}),
        monochrome: await render({ monochrome: true }),
        pixelated: await render({ pixelated: true }),
        errors: await render({ cameraErrors: true }),
        fallback: await render({ roomName: '' }),
        midnight: await render({ recordingDate: '2026-12-31' }, 60),
        english: await render({ language: 'en', roomName: '' }),
        englishErrors: await render({ language: 'en', cameraErrors: true }),
      }
    } finally {
      CanvasRenderingContext2D.prototype.fillText = originalFillText
    }
    return { renders }
  })

  const labels = result.renders
  const baseLabels = labels.base.labels
  const findText = (collection: typeof baseLabels, text: string) => collection.find((label) => label.text === text)
  expect(findText(baseLabels, '#ElfoCam')).toBeDefined()
  expect(findText(baseLabels, 'REC')).toBeDefined()
  expect(findText(baseLabels, 'B/W')).toBeDefined()
  expect(findText(baseLabels, 'HD')).toBeDefined()
  expect(findText(baseLabels, 'SD')).toBeUndefined()
  expect(findText(baseLabels, 'B/W')!.fillStyle).toBe('rgba(244, 246, 223, 0.5)')
  expect(findText(baseLabels, 'HD')!.fillStyle).toBe('#10261d')
  expect(baseLabels.some((label) => label.text.includes('SALÓN CASA MARTÍNEZ'))).toBe(true)
  expect(baseLabels.some((label) => label.text === '24 DIC  23:59:17')).toBe(true)
  expect(baseLabels.some((label) => label.text === 'elfocam.lualab.xyz')).toBe(false)
  expect(baseLabels.some((label) => label.text.includes('elfocam.lualab.xyz'))).toBe(false)
  expect(baseLabels.some((label) => label.text.includes('ELFOCAM  /  NIGHT'))).toBe(false)

  expect(labels.midnight.labels.some((label) => label.text === '01 ENE  00:00:05')).toBe(true)
  expect(labels.fallback.labels.some((label) => label.text.includes('GRABACIÓN 01'))).toBe(true)

  expect(findText(labels.monochrome.labels, 'B/W')!.fillStyle).toBe('#10261d')
  expect(findText(labels.pixelated.labels, 'SD')!.fillStyle).toBe('rgba(244, 246, 223, 0.5)')
  expect(findText(labels.pixelated.labels, 'HD')).toBeUndefined()
  expect(findText(labels.errors.labels, 'SIN SEÑAL')).toBeDefined()
  expect(findText(labels.englishErrors.labels, 'NO SIGNAL')).toBeDefined()

  expect(labels.monochrome.frame === labels.base.frame).toBe(false)
  expect(labels.pixelated.frame === labels.base.frame).toBe(false)
  expect(labels.errors.frame === labels.base.frame).toBe(false)
  expect(labels.monochrome.labels.map((label) => label.text)).toEqual(baseLabels.map((label) => label.text))
  expect(labels.errors.labels.map((label) => label.text)).not.toEqual(baseLabels.map((label) => label.text))
  expect(baseLabels.every((label) => label.alpha === 1 && label.fillStyle !== 'rgba(0, 0, 0, 0)')).toBe(true)
  expect(labels.english.labels.some((label) => label.text.includes('RECORDING 01'))).toBe(true)
  expect(labels.english.labels.some((label) => label.text === '24 DEC  23:59:17')).toBe(true)
})

test('test_FEAT0002_REQ42_closeup_appear_and_transition_keep_waist_crop_below_canvas', async ({ page }) => {
  await page.goto('./')
  const result = await page.evaluate(async () => {
    const { ElfoEngine } = await import('/api/proxy/ElfoCam/elfocam/src/lib/elfoEngine.ts')
    const { createVideoPlan } = await import('/api/proxy/ElfoCam/elfocam/src/lib/choreography.ts')
    const { loadSamplePhotos } = await import('/api/proxy/ElfoCam/elfocam/src/lib/photos.ts')
    const photos = await loadSamplePhotos()
    const settings = {
      roomName: '',
      recordingDate: '2026-12-24',
      recordingTime: '23:59:05',
      monochrome: false,
      pixelated: false,
      cameraErrors: false,
      language: 'es' as const,
    }
    const base = createVideoPlan({ mode: 'standard' }, 71)
    const closeupElf = {
      ...base.elves[0],
      id: 9001,
      start: 9,
      length: 1.2,
      action: 'appear' as const,
      appearStyle: 'closeup' as const,
      point: { x: 640, y: 432 },
      size: 225,
      phase: undefined,
      script: undefined,
    }
    const appearPlan = {
      ...base,
      actions: [...base.actions, closeupElf].sort((a, b) => a.start - b.start || a.id - b.id),
      elves: [...base.elves, closeupElf],
    }
    const transitionPlan = {
      ...base,
      transition: { ...base.transition, kind: 'closeup' as const },
    }
    const canvas = document.createElement('canvas')
    const engine = await ElfoEngine.create(canvas, photos, settings, appearPlan)
    let bounds: { top: number; bottom: number } | null = null
    let closeupDraws = 0
    const originalDrawImage = CanvasRenderingContext2D.prototype.drawImage
    CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
      if (image instanceof HTMLImageElement && image.src.includes('/sprites/closeups/') && args.length === 4) {
        closeupDraws += 1
        const [x, y, width, height] = args as [number, number, number, number]
        const matrix = this.getTransform()
        const points = [
          matrix.transformPoint({ x, y }),
          matrix.transformPoint({ x: x + width, y }),
          matrix.transformPoint({ x, y: y + height }),
          matrix.transformPoint({ x: x + width, y: y + height }),
        ]
        bounds = {
          top: Math.min(...points.map((point) => point.y)),
          bottom: Math.max(...points.map((point) => point.y)),
        }
      }
      return originalDrawImage.call(this, image, ...args)
    }
    try {
      engine.draw(closeupElf.start + closeupElf.length * 0.5)
      const appearBounds = bounds
      const transitionCanvas = document.createElement('canvas')
      const transitionEngine = await ElfoEngine.create(transitionCanvas, photos, settings, transitionPlan)
      bounds = null
      closeupDraws = 0
      transitionEngine.draw(transitionPlan.transition.start + (transitionPlan.transition.end - transitionPlan.transition.start) * 0.5)
      return {
        appearBounds,
        transitionBounds: bounds,
        transitionCloseupDraws: closeupDraws,
        transitionEnd: transitionPlan.transition.end,
        finalAt: transitionPlan.finalAt,
      }
    } finally {
      CanvasRenderingContext2D.prototype.drawImage = originalDrawImage
    }
  })
  expect(result.appearBounds).not.toBeNull()
  expect(result.appearBounds!.top).toBeGreaterThan(0)
  expect(result.appearBounds!.top).toBeLessThan(720)
  expect(result.appearBounds!.bottom).toBeGreaterThan(720)
  expect(result.transitionBounds).not.toBeNull()
  expect(result.transitionBounds!.top).toBeLessThan(720)
  expect(result.transitionBounds!.bottom).toBeGreaterThan(720)
  expect(result.transitionCloseupDraws).toBeGreaterThan(0)
  expect(result.transitionEnd).toBe(result.finalAt)
})

test('test_FEAT0002_REQ211_initial_laughing_closeups_hide_lower_crop_and_keep_sequence', async ({ page }) => {
  await page.goto('./')
  const result = await page.evaluate(async () => {
    const { ElfoEngine } = await import('/api/proxy/ElfoCam/elfocam/src/lib/elfoEngine.ts')
    const { createVideoPlan } = await import('/api/proxy/ElfoCam/elfocam/src/lib/choreography.ts')
    const { loadSamplePhotos } = await import('/api/proxy/ElfoCam/elfocam/src/lib/photos.ts')
    const photos = await loadSamplePhotos()
    const settings = {
      roomName: '',
      recordingDate: '2026-12-24',
      recordingTime: '23:59:05',
      monochrome: false,
      pixelated: false,
      cameraErrors: false,
      language: 'es' as const,
    }
    const base = createVideoPlan({ mode: 'standard' }, 71)
    const closeups = base.elves.filter((elf) => elf.phase === 'intro' && elf.appearStyle === 'closeup')
    const delivery = base.elves.find((elf) => elf.phase === 'intro' && elf.motion === 'dash')!
    const plan = { ...base, actions: closeups, props: [], elves: closeups }
    const canvas = document.createElement('canvas')
    const engine = await ElfoEngine.create(canvas, photos, settings, plan)
    const originalDrawImage = CanvasRenderingContext2D.prototype.drawImage
    let bounds: { top: number; bottom: number } | null = null
    let drawCount = 0
    CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
      if (image instanceof HTMLImageElement && image.src.includes('/sprites/closeups/') && args.length === 4) {
        const [x, y, width, height] = args as [number, number, number, number]
        const matrix = this.getTransform()
        const points = [
          matrix.transformPoint({ x, y }),
          matrix.transformPoint({ x: x + width, y }),
          matrix.transformPoint({ x, y: y + height }),
          matrix.transformPoint({ x: x + width, y: y + height }),
        ]
        bounds = {
          top: Math.min(...points.map((point) => point.y)),
          bottom: Math.max(...points.map((point) => point.y)),
        }
        drawCount += 1
      }
      return originalDrawImage.call(this, image, ...args)
    }
    try {
      const frames = closeups.map((elf) => {
        bounds = null
        drawCount = 0
        engine.draw(elf.start + elf.length * 0.55)
        return {
          gender: elf.gender,
          start: elf.start,
          length: elf.length,
          bounds,
          drawCount,
        }
      })
      return {
        frames,
        sharedAbsence: delivery.start - (closeups[1].start + closeups[1].length),
      }
    } finally {
      CanvasRenderingContext2D.prototype.drawImage = originalDrawImage
    }
  })

  expect(result.frames).toHaveLength(2)
  expect(result.frames[0].gender).toBe('boy')
  expect(result.frames[1].gender).toBe('girl')
  expect(result.frames[1].start).toBeGreaterThanOrEqual(result.frames[0].start + result.frames[0].length)
  expect(result.sharedAbsence).toBeCloseTo(1, 5)
  for (const frame of result.frames) {
    expect(frame.drawCount).toBe(1)
    expect(frame.bounds).not.toBeNull()
    expect(frame.bounds!.top).toBeGreaterThan(0)
    expect(frame.bounds!.top).toBeLessThan(720)
    expect(frame.bounds!.bottom - 720).toBeGreaterThan(40)
  }
})

test('test_FEAT0002_REQ210_opening_props_and_emerging_elves_are_static_after_entrance', async ({ page }) => {
  await page.goto('./')
  const result = await page.evaluate(async () => {
    const { ElfoEngine } = await import('/api/proxy/ElfoCam/elfocam/src/lib/elfoEngine.ts')
    const { createVideoPlan } = await import('/api/proxy/ElfoCam/elfocam/src/lib/choreography.ts')
    const { loadSamplePhotos } = await import('/api/proxy/ElfoCam/elfocam/src/lib/photos.ts')
    const photos = await loadSamplePhotos()
    const settings = {
      roomName: '',
      recordingDate: '2026-12-24',
      recordingTime: '23:59:05',
      monochrome: false,
      pixelated: false,
      cameraErrors: false,
      language: 'es' as const,
    }
    const base = createVideoPlan({ mode: 'standard' }, 71)
    const actions = base.actions.filter((action) =>
      (action.type === 'prop' && (action.asset === 'gift' || action.asset === 'cup')) ||
      (action.type === 'elf' && action.phase === 'intro' && action.motion === 'emerge'),
    )
    const plan = {
      ...base,
      actions,
      props: base.props.filter((prop) => prop.asset === 'gift' || prop.asset === 'cup'),
      elves: base.elves.filter((elf) => elf.phase === 'intro' && elf.motion === 'emerge'),
    }
    const canvas = document.createElement('canvas')
    const engine = await ElfoEngine.create(canvas, photos, settings, plan)
    const samples: Record<string, Array<{ time: number; matrix: number[]; alpha: number }>> = {}
    let now = 0
    const originalDrawImage = CanvasRenderingContext2D.prototype.drawImage
    CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
      if (image instanceof HTMLImageElement) {
        const key = image.src.includes('/sprites/props/prop-10.png') ? 'gift'
          : image.src.includes('/sprites/props/prop-11.png') ? 'cup'
            : image.src.includes('/sprites/elves/girl-07.png') ? 'girl'
              : image.src.includes('/sprites/elves/boy-09.png') ? 'boy'
                : null
        if (key) {
          const matrix = this.getTransform()
          ;(samples[key] ??= []).push({
            time: now,
            matrix: [matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f],
            alpha: this.globalAlpha,
          })
        }
      }
      return originalDrawImage.call(this, image, ...args)
    }
    try {
      for (const time of [5.3, 5.55, 5.8, 6.1, 6.4, 6.7, 6.95]) {
        now = time
        engine.draw(time)
      }
    } finally {
      CanvasRenderingContext2D.prototype.drawImage = originalDrawImage
    }
    return { samples }
  })

  const settledAfter: Record<string, number> = { gift: 5.2, cup: 5.3, girl: 5.8, boy: 6.1 }
  for (const [key, settledAt] of Object.entries(settledAfter)) {
    const resting = result.samples[key].filter((sample) => sample.time >= settledAt)
    expect(resting.length).toBeGreaterThanOrEqual(3)
    for (const sample of resting.slice(1)) {
      sample.matrix.forEach((value, index) => expect(value).toBeCloseTo(resting[0].matrix[index], 6))
    }
  }
  expect(result.samples.girl[0].matrix).not.toEqual(result.samples.girl.at(-1)!.matrix)
  expect(result.samples.boy[0].matrix).not.toEqual(result.samples.boy.at(-1)!.matrix)
  expect(result.samples.gift.at(-1)!.alpha).toBeLessThan(result.samples.gift[0].alpha)
  expect(result.samples.cup.at(-1)!.alpha).toBeLessThan(result.samples.cup[0].alpha)
})

test('test_FEAT0002_REQ34_every_blink_changes_photo_under_a_covering_elf_and_leaves_a_clean_hold', async ({ page }) => {
  await page.goto('./')
  const result = await page.evaluate(async () => {
    const { ElfoEngine } = await import('/api/proxy/ElfoCam/elfocam/src/lib/elfoEngine.ts')
    const { createVideoPlan } = await import('/api/proxy/ElfoCam/elfocam/src/lib/choreography.ts')
    const { loadSamplePhotos } = await import('/api/proxy/ElfoCam/elfocam/src/lib/photos.ts')
    const photos = await loadSamplePhotos()
    const settings = {
      roomName: '',
      recordingDate: '2026-12-24',
      recordingTime: '23:59:05',
      monochrome: false,
      pixelated: false,
      cameraErrors: false,
      language: 'es' as const,
    }
    const base = createVideoPlan({ mode: 'standard' }, 71)
    const prop = {
      ...base.props.find((item) => item.phase === 'gag')!,
      id: 7001,
      start: 8,
      length: 0.5,
      x: 640,
      y: 360,
      sprite: 1,
      asset: undefined,
      openAt: undefined,
      vanishAt: undefined,
      pushes: [],
    }
    const elf = {
      ...base.elves.find((item) => item.motion === 'dash')!,
      id: 7002,
      start: 25.45,
      length: 1.25,
      gender: 'boy' as const,
      action: 'cross' as const,
      motion: 'dash' as const,
      appearStyle: undefined,
      point: { x: 640, y: 360 },
      from: { x: 180, y: 310 },
      to: { x: 1100, y: 410 },
      arc: 0,
      sway: 0,
      pose: 4,
      rope: undefined,
      puffs: [],
    }
    const originalDrawImage = CanvasRenderingContext2D.prototype.drawImage
    const transitions = [
      { kind: 'roll', gender: 'boy' },
      { kind: 'car', gender: 'girl' },
      { kind: 'closeup', gender: 'boy' },
      { kind: 'powder', gender: 'girl' },
    ] as const
    const results = []

    try {
      for (const transition of transitions) {
        const plan = {
          ...base,
          actions: [prop, elf],
          props: [prop],
          elves: [elf],
          transition: { ...base.transition, ...transition },
        }
        const canvas = document.createElement('canvas')
        const engine = await ElfoEngine.create(canvas, photos, settings, plan)
        let roomSources: string[] = []
        let spriteDraws: Array<{
          src: string
          alpha: number
          center: { x: number; y: number }
          bounds: { left: number; right: number; top: number; bottom: number }
        }> = []
        CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
          if (image instanceof HTMLImageElement) {
            if (image.src === photos.before!.url) roomSources.push('before')
            if (image.src === photos.after!.url) roomSources.push('after')
            if (image.src.includes('/sprites/') && args.length === 4) {
              const [x, y, width, height] = args as [number, number, number, number]
              const matrix = this.getTransform()
              const points = [
                matrix.transformPoint({ x, y }),
                matrix.transformPoint({ x: x + width, y }),
                matrix.transformPoint({ x, y: y + height }),
                matrix.transformPoint({ x: x + width, y: y + height }),
              ]
              spriteDraws.push({
                src: image.src,
                alpha: this.globalAlpha,
                center: { x: matrix.e, y: matrix.f },
                bounds: {
                  left: Math.min(...points.map((point) => point.x)),
                  right: Math.max(...points.map((point) => point.x)),
                  top: Math.min(...points.map((point) => point.y)),
                  bottom: Math.max(...points.map((point) => point.y)),
                },
              })
            }
          }
          return originalDrawImage.call(this, image, ...args)
        }
        const drawAt = (time: number) => {
          roomSources = []
          spriteDraws = []
          engine.draw(time)
          return { roomSources: [...roomSources], sprites: [...spriteDraws] }
        }
        const centerOf = (frame: ReturnType<typeof drawAt>, source: string) =>
          frame.sprites.filter((draw) => draw.src.includes(source)).at(-1)!.center
        const start = drawAt(plan.transition.start)
        const during = drawAt(plan.transition.start + 0.25)
        const beforeCut = drawAt(plan.finalAt - 0.01)
        const atCut = drawAt(plan.finalAt)
        const cleanFrames = [plan.finalAt + 0.05, 28.5, 29.9].map(drawAt)
        const propStart = centerOf(start, '/sprites/props/prop-01.png')
        const propDuring = centerOf(during, '/sprites/props/prop-01.png')
        const elfStart = centerOf(start, '/sprites/elves/boy-05.png')
        const elfDuring = centerOf(during, '/sprites/elves/boy-05.png')
        results.push({
          kind: transition.kind,
          beforeCutUsesBefore: beforeCut.roomSources.includes('before') && !beforeCut.roomSources.includes('after'),
          cutUsesAfter: atCut.roomSources.includes('after') && !atCut.roomSources.includes('before'),
          foreground: atCut.sprites.at(-1),
          cleanSpriteCounts: cleanFrames.map((frame) => frame.sprites.length),
          cleanUsesAfter: cleanFrames.every((frame) => frame.roomSources.includes('after') && !frame.roomSources.includes('before')),
          propMovement: Math.hypot(propDuring.x - propStart.x, propDuring.y - propStart.y),
          elfMovement: Math.hypot(elfDuring.x - elfStart.x, elfDuring.y - elfStart.y),
        })
      }
    } finally {
      CanvasRenderingContext2D.prototype.drawImage = originalDrawImage
    }
    return results
  })

  expect(result.map((item) => item.kind)).toEqual(['roll', 'car', 'closeup', 'powder'])
  for (const item of result) {
    expect(item.beforeCutUsesBefore).toBe(true)
    expect(item.cutUsesAfter).toBe(true)
    expect(item.foreground).toBeDefined()
    expect(item.foreground!.alpha).toBe(1)
    expect(item.foreground!.bounds.left).toBeLessThanOrEqual(0)
    expect(item.foreground!.bounds.right).toBeGreaterThanOrEqual(1280)
    expect(item.foreground!.bounds.top).toBeLessThanOrEqual(0)
    expect(item.foreground!.bounds.bottom).toBeGreaterThanOrEqual(720)
    expect(item.propMovement).toBeGreaterThan(40)
    expect(item.elfMovement).toBeGreaterThan(40)
    expect(item.cleanUsesAfter).toBe(true)
    expect(item.cleanSpriteCounts).toEqual([0, 0, 0])
  }
})

test('test_FEAT0003_REQ35_REQ22_audio_is_local_synchronized_and_optional', async ({ page }) => {
  const effectRequests: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('/audio/effects/')) effectRequests.push(request.url())
  })
  await page.goto('./')
  const result = await page.evaluate(async () => {
    const { createAudioRig } = await import('/api/proxy/ElfoCam/elfocam/src/lib/audio.ts')
    const { createVideoPlan } = await import('/api/proxy/ElfoCam/elfocam/src/lib/choreography.ts')
    if (createAudioRig({ sound: false, musicTrack: 'none' }) !== null) return { error: 'El audio desactivado creó un rig.' }
    const rig = createAudioRig({ sound: true, musicTrack: 'none' })
    if (!rig) return { error: 'AudioContext no está disponible.' }

    let bufferStarts = 0
    let oscillatorStarts = 0
    const scheduled: number[] = []
    const createBufferSource = rig.context.createBufferSource.bind(rig.context)
    const createOscillator = rig.context.createOscillator.bind(rig.context)
    rig.context.createBufferSource = () => {
      const node = createBufferSource()
      const start = node.start.bind(node)
      node.start = (...args) => {
        bufferStarts += 1
        scheduled.push(args[0] ?? rig.context.currentTime)
        start(...args)
      }
      return node
    }
    rig.context.createOscillator = () => {
      const node = createOscillator()
      const start = node.start.bind(node)
      node.start = (...args) => {
        oscillatorStarts += 1
        scheduled.push(args[0] ?? rig.context.currentTime)
        start(...args)
      }
      return node
    }

    const plan = createVideoPlan({ mode: 'standard' }, 23)
    const elves = plan.actions.filter((action) => action.type === 'elf').length
    const props = plan.actions.filter((action) => action.type === 'prop').length

    try {
      await rig.start(plan)
      return {
        bufferStarts,
        oscillatorStarts,
        audioTracks: rig.stream.getAudioTracks().length,
        actionCount: plan.actions.length,
        elves,
        props,
        scheduledInFuture: scheduled.every((time) => time >= rig!.context.currentTime - 0.05),
      }
    } finally {
      await rig.close()
    }
  })

  expect(result).not.toHaveProperty('error')
  expect(result.audioTracks).toBe(1)
  expect(result.bufferStarts).toBeGreaterThanOrEqual(result.actionCount! + 2)
  expect(result.oscillatorStarts).toBeGreaterThanOrEqual(2)
  expect(result.props).toBeGreaterThan(10)
  expect(result.elves).toBeGreaterThan(8)
  expect(result.scheduledInFuture).toBe(true)
  expect(effectRequests.some((url) => url.includes('/giggle-1.wav'))).toBe(true)
  expect(effectRequests.some((url) => url.includes('/cartoon-pop.wav'))).toBe(true)
  expect(effectRequests.every((url) => url.startsWith('http://127.0.0.1:5174/api/proxy/ElfoCam/elfocam/'))).toBe(true)
})

test('test_FEAT0003_REQ23_music_starts_at_zero_and_ramps_with_the_plan_tempo', async ({ page }) => {
  await page.goto('./')
  const result = await page.evaluate(async () => {
    const audio = await import('/api/proxy/ElfoCam/elfocam/src/lib/audio.ts')
    const { createVideoPlan } = await import('/api/proxy/ElfoCam/elfocam/src/lib/choreography.ts')
    const totalPlan = createVideoPlan({ mode: 'total' }, 42)
    const standardPlan = createVideoPlan({ mode: 'standard' }, 42)
    const silent = audio.createAudioRig({ sound: false, musicTrack: 'none' }) === null

    const originalSet = AudioParam.prototype.setValueAtTime
    const originalRamp = AudioParam.prototype.linearRampToValueAtTime
    const events = new WeakMap<AudioParam, Array<{ type: string; value: number; time: number }>>()
    const record = (param: AudioParam, event: { type: string; value: number; time: number }) => {
      const list = events.get(param) ?? []
      list.push(event)
      events.set(param, list)
    }
    AudioParam.prototype.setValueAtTime = function (value, time) {
      record(this, { type: 'set', value, time })
      return originalSet.call(this, value, time)
    }
    AudioParam.prototype.linearRampToValueAtTime = function (value, time) {
      record(this, { type: 'ramp', value, time })
      return originalRamp.call(this, value, time)
    }

    const run = async (plan: ReturnType<typeof createVideoPlan>) => {
      const rig = audio.createAudioRig({ sound: false, musicTrack: 'up-on-a-housetop' })
      if (!rig) throw new Error('La música sin efectos no creó un rig de audio.')
      const context = rig.context
      let musicSource: AudioBufferSourceNode | null = null
      let musicGain: GainNode | null = null
      let sourceStart = 0
      let sourceOffset = -1
      let sourceStop = 0
      const originalCreateSource = context.createBufferSource.bind(context)
      context.createBufferSource = () => {
        const source = originalCreateSource()
        musicSource = source
        const start = source.start.bind(source)
        const stop = source.stop.bind(source)
        source.start = (...args: Parameters<AudioBufferSourceNode['start']>) => {
          sourceStart = args[0] ?? 0
          sourceOffset = args[1] ?? 0
          start(...args)
        }
        source.stop = (...args: Parameters<AudioBufferSourceNode['stop']>) => {
          sourceStop = args[0] ?? 0
          stop(...args)
        }
        return source
      }
      const originalCreateGain = context.createGain.bind(context)
      context.createGain = () => {
        const gain = originalCreateGain()
        musicGain = gain
        return gain
      }
      try {
        await rig.start(plan)
        const source = musicSource as AudioBufferSourceNode | null
        const gain = musicGain as GainNode | null
        const rawPlayback = events.get(source!.playbackRate) ?? []
        const rawGain = events.get(gain!.gain) ?? []
        const base = rawGain[0]?.time ?? 0
        return {
          sourceCount: 1,
          loop: source!.loop,
          duration: source!.buffer?.duration ?? 0,
          start: sourceStart - base,
          offset: sourceOffset,
          stop: sourceStop - base,
          playback: rawPlayback.map((event) => ({ type: event.type, value: event.value, offset: Number((event.time - base).toFixed(3)) })),
          gain: rawGain.map((event) => ({ type: event.type, value: event.value, offset: Number((event.time - base).toFixed(3)) })),
          audioTracks: rig.stream.getAudioTracks().length,
          closedAfter: false,
        }
      } finally {
        await rig.close()
      }
    }

    try {
      const total = await run(totalPlan)
      const standard = await run(standardPlan)
      return {
        silent,
        total,
        standard,
        totalPlan,
        standardPlan,
      }
    } finally {
      AudioParam.prototype.setValueAtTime = originalSet
      AudioParam.prototype.linearRampToValueAtTime = originalRamp
    }
  })

  expect(result.silent).toBe(true)
  expect(result.total.loop).toBe(true)
  expect(result.total.duration).toBeGreaterThan(60)
  expect(result.total.start).toBeCloseTo(result.totalPlan.music.enterAt, 3)
  expect(result.total.offset).toBe(0)
  expect(result.total.stop).toBeCloseTo(30.03, 1)
  expect(result.total.audioTracks).toBe(1)
  expect(result.standard.audioTracks).toBe(1)

  expect(result.total.playback).toEqual([
    { type: 'set', value: 1, offset: result.totalPlan.music.enterAt },
    { type: 'set', value: 1, offset: result.totalPlan.music.fastAt },
    { type: 'ramp', value: 1.5, offset: result.totalPlan.music.fastAt + 2 },
    { type: 'set', value: 1.5, offset: result.totalPlan.music.turboAt },
    { type: 'ramp', value: 2, offset: result.totalPlan.music.turboAt + 2 },
  ])
  expect(result.standard.playback).toEqual([
    { type: 'set', value: 1, offset: result.standardPlan.music.enterAt },
    { type: 'set', value: 1, offset: result.standardPlan.music.fastAt },
    { type: 'ramp', value: 1.5, offset: result.standardPlan.music.fastAt + 2 },
  ])
  expect(result.standard.playback.some((event: { value: number }) => event.value === 2)).toBe(false)

  for (const [run, plan] of [[result.total, result.totalPlan], [result.standard, result.standardPlan]] as const) {
    expect(run.gain[0]).toEqual({ type: 'set', value: 0, offset: 0 })
    expect(run.gain).toContainEqual({ type: 'set', value: 0, offset: plan.music.enterAt })
    expect(run.gain).toContainEqual({ type: 'ramp', value: 0.28, offset: Number((plan.music.enterAt + 0.12).toFixed(3)) })
    expect(run.gain).toContainEqual({ type: 'ramp', value: 0, offset: 30 })
  }
})

test('test_FEAT0003_REQ36_audio_errors_and_cancellation_clean_up', async ({ page }) => {
  await page.goto('./')
  await page.route('**/audio/effects/giggle-1.wav', (route) => route.fulfill({ status: 404, body: 'missing' }))
  const result = await page.evaluate(async () => {
    const audio = await import('/api/proxy/ElfoCam/elfocam/src/lib/audio.ts')
    const { createVideoPlan } = await import('/api/proxy/ElfoCam/elfocam/src/lib/choreography.ts')
    const plan = createVideoPlan({ mode: 'standard' }, 42)
    const failed = audio.createAudioRig({ sound: true, musicTrack: 'none' })
    let error = ''
    try {
      await failed.start(plan)
    } catch (reason) {
      error = reason instanceof Error ? reason.message : String(reason)
    } finally {
      await failed.close()
    }
    const controller = new AbortController()
    const cancelled = audio.createAudioRig({ sound: true, musicTrack: 'jingle-bells-3', signal: controller.signal })
    controller.abort()
    let cancellation = ''
    try {
      await cancelled.start(plan)
    } catch (reason) {
      cancellation = reason instanceof DOMException ? reason.name : String(reason)
    } finally {
      await cancelled.close()
    }
    return {
      error,
      failedState: failed.context.state,
      cancellation,
      cancelledState: cancelled.context.state,
    }
  })
  expect(result.error).toContain('No se pudieron preparar')
  expect(result.failedState).toBe('closed')
  expect(result.cancellation).toBe('AbortError')
  expect(result.cancelledState).toBe('closed')
})

test('test_FEAT0002_REQ42_video_text_uses_snapshot_language_and_keeps_brand_and_room_name', async ({ page }) => {
  await page.goto('./')
  const renders = await page.evaluate(async () => {
    const { ElfoEngine } = await import('/api/proxy/ElfoCam/elfocam/src/lib/elfoEngine.ts')
    const { createVideoPlan } = await import('/api/proxy/ElfoCam/elfocam/src/lib/choreography.ts')
    const { loadSamplePhotos } = await import('/api/proxy/ElfoCam/elfocam/src/lib/photos.ts')
    const photos = await loadSamplePhotos()
    const base = {
      recordingDate: '2026-12-24',
      recordingTime: '23:59:05',
      monochrome: false,
      pixelated: false,
      cameraErrors: false,
    }
    const originalFillText = CanvasRenderingContext2D.prototype.fillText
    let texts: string[] = []
    CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
      texts.push(String(text))
      return originalFillText.call(this, text, ...args)
    }
    const render = async (language: 'es' | 'en', roomName: string) => {
      const settings = { ...base, language, roomName }
      const plan = createVideoPlan({ mode: 'standard' }, 53)
      const canvas = document.createElement('canvas')
      const engine = await ElfoEngine.create(canvas, photos, settings, plan)
      const peek = plan.elves[0]
      const collect = (time: number) => {
        texts = []
        engine.draw(time)
        return [...new Set(texts)]
      }
      return {
        start: collect(0.2),
        peek: collect(peek.start + peek.length * 0.55),
        end: collect(plan.duration - 0.2),
      }
    }
    try {
      return {
        es: await render('es', ''),
        en: await render('en', ''),
        namedEs: await render('es', 'Salón Casa Martínez'),
        namedEn: await render('en', 'Salón Casa Martínez'),
      }
    } finally {
      CanvasRenderingContext2D.prototype.fillText = originalFillText
    }
  })

  expect(renders.es.start).toContain('24 DIC  23:59:05')
  expect(renders.es.start).toContain('#ElfoCam')
  expect(renders.es.start.some((text) => text.includes('GRABACIÓN 01'))).toBe(true)
  expect(renders.es.end).toContain('Graba tu elfo en la web elfocam.lualab.xyz')
  expect(renders.en.start).toContain('24 DEC  23:59:05')
  expect(renders.en.start).toContain('#ElfoCam')
  expect(renders.en.start.some((text) => text.includes('RECORDING 01'))).toBe(true)
  expect(renders.en.end).toContain('Make your elf video on the web elfocam.lualab.xyz')
  for (const render of [renders.es, renders.en, renders.namedEs, renders.namedEn]) {
    expect(render.start).toContain('#ElfoCam')
    expect(render.end).toContain('#ElfoCam')
    expect(render.end.some((text) => text.includes('elfocam.lualab.xyz'))).toBe(true)
    expect(render.start.every((text) => !text.includes('elfocam.lualab.xyz'))).toBe(true)
    expect(render.peek.every((text) => !text.includes('elfocam.lualab.xyz'))).toBe(true)
    for (const time of [render.start, render.peek, render.end]) {
      expect(time.some((text) => text.includes('JI'))).toBe(false)
      expect(time.some((text) => text.includes('HEE'))).toBe(false)
    }
  }
  expect(renders.es.start.every((text) => !text.includes('RECORDING 01'))).toBe(true)
  expect(renders.en.start.every((text) => !text.includes('GRABACIÓN 01'))).toBe(true)
  expect(renders.namedEs.start.some((text) => text.includes('SALÓN CASA MARTÍNEZ'))).toBe(true)
  expect(renders.namedEn.start.some((text) => text.includes('SALÓN CASA MARTÍNEZ'))).toBe(true)
})

test('test_FEAT0004_REQ15_REQ16_REQ31_REQ43_REQ44_REQ45_sandbox_physics_capture_actors_text_and_branded_png', async ({ page }) => {
  await page.goto('./')
  const result = await page.evaluate(async () => {
    const { SandboxEngine } = await import('/api/proxy/ElfoCam/elfocam/src/lib/sandboxEngine.ts')
    const { loadImage } = await import('/api/proxy/ElfoCam/elfocam/src/lib/sceneAssets.ts')
    const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
    const canvas = document.createElement('canvas')
    document.body.appendChild(canvas)
    const backgroundCanvas = document.createElement('canvas')
    backgroundCanvas.width = 320
    backgroundCanvas.height = 180
    const bgContext = backgroundCanvas.getContext('2d')!
    bgContext.fillStyle = '#123456'
    bgContext.fillRect(0, 0, 320, 180)
    const background = await loadImage(backgroundCanvas.toDataURL(), 'es')
    const engine = await SandboxEngine.create(canvas, { language: 'es', background })
    const internals = engine as unknown as {
      objects: Array<{ id: number; sprite: number; variant: number; x: number; y: number; size: number; vx: number; vy: number; rotation: number; spin: number; age: number; entrance: string; enterFromX: number; enterFromY: number }>
      elves: Array<{
        id: number; gender: string; action: string; age: number; duration: number; size: number
        motion: string; looping: boolean; loopDelay: number; mirror: boolean
        closedSprite: number | null; burstOpened: boolean
        point: { x: number; y: number }; from: { x: number; y: number }; to: { x: number; y: number }
      }>
      collideObjects: () => void
      update: (delta: number) => void
      draw: () => void
      elfPosition: (elf: unknown) => { x: number; y: number }
    }

    const frameDefault = engine.frameVisible
    engine.setFrameEnabled(false)
    const frameToggleWorks = engine.frameVisible === false
    engine.setFrameEnabled(true)
    await sleep(150)
    engine.spawn({ kind: 'prop', sprite: 3 }, { x: 0.5, y: 0.5 })
    await sleep(550)
    const spawned = internals.objects.map((object) => ({ ...object }))
    engine.spawn({ kind: 'elf', gender: 'boy', action: 'appear' }, { x: 0.7, y: 0.6 })
    const actorsBeforeCapture = engine.actorCount
    engine.setFrameEnabled(false)
    engine.startCapture()
    const liveCaptureLabels: string[] = []
    const originalEarlyFillText = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
      liveCaptureLabels.push(String(text))
      return originalEarlyFillText.call(this, text, ...args)
    }
    try {
      internals.draw()
    } finally {
      CanvasRenderingContext2D.prototype.fillText = originalEarlyFillText
    }
    const liveCaptureBranding = liveCaptureLabels.includes('#ElfoCam')
    const frozenSnapshot = canvas.toDataURL()
    await sleep(220)
    const frozenLater = canvas.toDataURL()
    const frozen = engine.isFrozen
    const objectsBeforeCapturePlacement = internals.objects.length
    engine.spawn({ kind: 'prop', sprite: 5 }, { x: 0.2, y: 0.2 })
    const capturePlacementAllowed = internals.objects.length === objectsBeforeCapturePlacement + 1
    engine.spawn({ kind: 'elf', gender: 'girl', action: 'fly' }, { x: 0.3, y: 0.5 })
    const preservedCaptureActors = engine.actorCount === actorsBeforeCapture + 2 && internals.elves.length === 1 && engine.poseList.length === 1
    engine.stopCapture()
    const framePersistsAfterCapture = engine.frameVisible === false
    engine.setFrameEnabled(true)
    const unfrozen = !engine.isFrozen

    engine.reset()
    engine.spawn({ kind: 'prop', sprite: 1 }, { x: 0.5, y: 0.5 })
    engine.spawn({ kind: 'prop', sprite: 2 })
    engine.spawn({ kind: 'elf', gender: 'boy', action: 'fly' }, { x: 0.5, y: 0.5 })
    engine.spawn({ kind: 'elf', gender: 'girl', action: 'appear' }, { x: 0.4, y: 0.6 })
    const accumulated = {
      objects: internals.objects.length,
      elves: internals.elves.length,
      entrances: internals.objects.map((object) => object.entrance),
      objectBounds: internals.objects.every((object) => object.size >= 112 && object.size <= 180),
    }
    const beforeDice = internals.objects.length + internals.elves.length
    engine.spawn({ kind: 'dice' })
    const diceAdded = internals.objects.length + internals.elves.length - beforeDice

    engine.reset()
    internals.objects = [{
      id: 1001, sprite: 1, x: 10, y: 300, size: 120, vx: -6, vy: 0, rotation: 0, spin: 0,
      age: 1, entrance: 'pop', enterFromX: 10, enterFromY: 300,
    }]
    internals.update(0.016)
    const edgeBounce = { x: internals.objects[0].x, vx: internals.objects[0].vx }

    internals.objects = [
      { id: 1002, sprite: 1, x: 500, y: 360, size: 120, vx: 0, vy: 0, rotation: 0, spin: 0, age: 1, entrance: 'pop', enterFromX: 500, enterFromY: 360 },
      { id: 1003, sprite: 2, x: 510, y: 360, size: 120, vx: 0, vy: 0, rotation: 0, spin: 0, age: 1, entrance: 'pop', enterFromX: 510, enterFromY: 360 },
    ]
    const beforeDistance = 10
    internals.update(0.016)
    const collision = {
      distance: Math.hypot(internals.objects[1].x - internals.objects[0].x, internals.objects[1].y - internals.objects[0].y),
      vxSum: internals.objects[0].vx + internals.objects[1].vx,
      spinA: internals.objects[0].spin,
      spinB: internals.objects[1].spin,
    }
    for (let step = 0; step < 260; step += 1) internals.update(0.016)
    const collisionSpinStopped = {
      spinA: internals.objects[0].spin,
      spinB: internals.objects[1].spin,
      rotationA: internals.objects[0].rotation,
    }
    for (let step = 0; step < 120; step += 1) internals.update(0.016)
    const collisionRotationSettled = internals.objects[0].rotation === collisionSpinStopped.rotationA

    internals.objects = [
      { id: 1004, sprite: 1, x: 640, y: 350, size: 112, vx: 0, vy: 0, rotation: 0, spin: 0, age: 1, entrance: 'pop', enterFromX: 640, enterFromY: 350 },
    ]
    engine.spawn({ kind: 'elf', gender: 'boy', action: 'fly' }, { x: 0.5, y: 0.5 })
    for (let step = 0; step < 25; step += 1) internals.update(0.03)
    const elfPush = { vx: internals.objects[0].vx, vy: internals.objects[0].vy, spin: internals.objects[0].spin }

    engine.reset()
    engine.setGravityEnabled(true)
    const gravityOn = engine.gravityOn
    internals.objects = [
      { id: 1005, sprite: 1, x: 640, y: 100, size: 120, vx: 0, vy: 0, rotation: 0, spin: 0.8, age: 1, entrance: 'pop', enterFromX: 640, enterFromY: 100 },
    ]
    internals.update(0.016)
    const gravityPull = { y: internals.objects[0].y, vy: internals.objects[0].vy, spin: internals.objects[0].spin }
    for (let step = 0; step < 400; step += 1) internals.update(0.016)
    const gravityRest = {
      y: internals.objects[0].y,
      vy: internals.objects[0].vy,
      spin: internals.objects[0].spin,
      rotation: internals.objects[0].rotation,
    }
    engine.setGravityEnabled(false)
    const gravityOff = !engine.gravityOn

    engine.reset()
    const originalRandom = Math.random
    let appear2x!: { size: number; fromY: number; toY: number; height: number; width: number; mirror: boolean }
    let loopReset!: { age: number; size: number; elves: number; motion: string; mirror: boolean }
    let appearMirrorApplied = false
    let appearRestY = 0
    let appearExitY = 0
    let appearRetractY = 0
    let appearDuration = 0
    try {
      Math.random = () => 0
      engine.setOrientation('vertical')
      engine.spawn({ kind: 'elf', gender: 'boy', action: 'appear' }, { x: 0.5, y: 0.9 })
      const elf = internals.elves[0]
      const dimensions = engine.dimensions
      appearDuration = elf.duration
      appear2x = { size: elf.size, fromY: elf.from.y, toY: elf.to.y, height: dimensions.height, width: dimensions.width, mirror: elf.mirror }
      elf.age = 0.5
      const restPosition = internals.elfPosition(elf)
      appearRestY = restPosition.y
      elf.age = elf.duration - 0.1
      appearExitY = internals.elfPosition(elf).y
      elf.age = elf.duration
      appearRetractY = internals.elfPosition(elf).y
      elf.age = 0.5
      elf.mirror = true
      internals.draw()
      const mirroredPng = canvas.toDataURL()
      elf.mirror = false
      internals.draw()
      const plainPng = canvas.toDataURL()
      appearMirrorApplied = mirroredPng !== plainPng
      Math.random = () => 0.9
      elf.age = elf.duration + 2
      internals.update(0.016)
      loopReset = { age: elf.age, size: elf.size, elves: internals.elves.length, motion: elf.motion, mirror: elf.mirror }
    } finally {
      Math.random = originalRandom
      engine.setOrientation('horizontal')
    }

    let soundLoop = { spawnPlayed: false, resetReplayed: false }
    const originalAudio = window.Audio
    try {
      let plays = 0
      class CountingAudio {
        volume = 1
        playbackRate = 1
        constructor(_source: string) {}
        play() {
          plays += 1
          return Promise.resolve()
        }
      }
      window.Audio = CountingAudio as unknown as typeof Audio
      engine.reset()
      engine.spawn({ kind: 'elf', gender: 'boy', action: 'fly' }, { x: 0.5, y: 0.7 })
      const soundElf = internals.elves[0]
      const afterSpawn = plays
      soundElf.age = soundElf.duration + 3
      internals.update(0.016)
      soundLoop = { spawnPlayed: afterSpawn > 0, resetReplayed: plays > afterSpawn }
    } finally {
      window.Audio = originalAudio
    }

    const drawSourcesDuring = (action: () => void) => {
      const sources: string[] = []
      const originalDrawImage = CanvasRenderingContext2D.prototype.drawImage
      CanvasRenderingContext2D.prototype.drawImage = function (image: CanvasImageSource, dx: number, dy: number, dw?: number, dh?: number) {
        if (image instanceof HTMLImageElement) sources.push(image.src)
        if (dw !== undefined && dh !== undefined) return originalDrawImage.call(this, image, dx, dy, dw, dh)
        return originalDrawImage.call(this, image, dx, dy)
      }
      try {
        action()
      } finally {
        CanvasRenderingContext2D.prototype.drawImage = originalDrawImage
      }
      return sources
    }

    engine.reset()
    engine.spawn({ kind: 'elf', gender: 'boy', action: 'cross', pose: 9 }, { x: 0.5, y: 0.5 })
    const cupElf = internals.elves[0]
    const cupInitial = { motion: cupElf.motion, closedSprite: cupElf.closedSprite, age: cupElf.age, burstOpened: cupElf.burstOpened }
    const cupClosedSources = drawSourcesDuring(() => {
      cupElf.age = 0.15
      internals.draw()
    })
    cupElf.age = 0.6
    internals.draw()
    const cupVibrateA = canvas.toDataURL()
    cupElf.age = 0.64
    internals.draw()
    const cupVibrateB = canvas.toDataURL()
    const cupClosedVibration = cupVibrateA !== cupVibrateB
    let cupOpenSources: string[] = []
    cupElf.age = 1.2
    cupOpenSources = drawSourcesDuring(() => internals.draw())
    engine.spawn({ kind: 'elf', gender: 'girl', action: 'cross', pose: 7 }, { x: 0.62, y: 0.5 })
    const giftElf = internals.elves[1]
    const giftMotion = { motion: giftElf.motion, closedSprite: giftElf.closedSprite }
    const giftClosedSources = drawSourcesDuring(() => {
      giftElf.age = 0.15
      internals.draw()
    })
    giftElf.age = 1.2
    const giftOpenSources = drawSourcesDuring(() => internals.draw())

    let burstOpenSoundPlayed = false
    try {
      let burstPlays = 0
      class BurstAudio {
        volume = 1
        playbackRate = 1
        constructor(_source: string) {}
        play() {
          burstPlays += 1
          return Promise.resolve()
        }
      }
      window.Audio = BurstAudio as unknown as typeof Audio
      engine.reset()
      engine.spawn({ kind: 'elf', gender: 'boy', action: 'cross', pose: 9 }, { x: 0.5, y: 0.5 })
      const burstElf = internals.elves[0]
      const beforeBurst = burstPlays
      for (let step = 0; step < 20; step += 1) internals.update(0.05)
      burstOpenSoundPlayed = burstPlays > beforeBurst
    } finally {
      window.Audio = originalAudio
    }

    engine.reset()
    engine.startCapture()
    engine.spawn({ kind: 'prop', sprite: 7 }, { x: 0.8, y: 0.7 })
    const propId = internals.objects[0].id
    engine.spawn({ kind: 'elf', gender: 'boy', action: 'fly' }, { x: 0.35, y: 0.55 })
    const elfId = engine.poseList[0].id
    engine.addText('¡Feliz Navidad!', { x: 0.5, y: 0.25 }, { rotation: 35 })
    const textId = engine.textList[0].id
    const textRotationInitial = engine.textList[0].rotation
    engine.updateText(textId, { rotation: -25 })
    const textRotationUpdated = engine.textList[0].rotation
    const captureActorCount = engine.actorCount
    const hitProp = engine.hitActor({ x: 0.8, y: 0.7 })
    engine.moveActor(hitProp!, { x: 0.75, y: 0.65 })
    const movedPropHit = engine.hitActor({ x: 0.75, y: 0.65 })
    const hitElf = engine.hitActor({ x: 0.35, y: 0.55 })
    engine.moveActor(hitElf!, { x: 0.3, y: 0.5 })
    const movedElfHit = engine.hitActor({ x: 0.3, y: 0.5 })
    const hitText = engine.hitActor({ x: 0.5, y: 0.25 })
    engine.moveActor(hitText!, { x: 0.5, y: 0.3 })
    const movedTextHit = engine.hitActor({ x: 0.5, y: 0.3 })
    const erasedText = engine.eraseAt({ x: 0.5, y: 0.3 })
    const countAfterErase = engine.actorCount
    const eraseEmpty = engine.eraseAt({ x: 0.05, y: 0.05 })
    engine.spawn({ kind: 'elf', gender: 'girl', action: 'cross' }, { x: 0.62, y: 0.55 })
    engine.addText('#Navidad', { x: 0.5, y: 0.25 })
    const captureTexts = engine.textList.map((text) => text.text)

    const poseSnapshotsBeforeStop = engine.poseList.map((elf) => ({
      id: elf.id,
      mirror: elf.mirror,
      size: elf.size,
      pose: elf.pose,
      gender: elf.gender,
    }))
    const actorsBeforeStop = engine.actorCount
    engine.stopCapture()
    const convertedElves = poseSnapshotsBeforeStop.map((snapshot) =>
      internals.elves.find((elf) => elf.id === snapshot.id),
    )
    const posePersistedAfterStop = engine.poseList.length === 0
      && convertedElves.every((elf, index) =>
        elf
        && elf.looping
        && elf.mirror === poseSnapshotsBeforeStop[index].mirror
        && elf.size === poseSnapshotsBeforeStop[index].size,
      )
      && engine.actorCount === actorsBeforeStop
    const pausedRandom = Math.random
    let pausedLaughLarge: { size: number; mirror: boolean } | null = null
    let pausedLaughSmall: { size: number; mirror: boolean } | null = null
    let pausedRegular: { size: number; mirror: boolean } | null = null
    let largestVariant = -1
    try {
      Math.random = () => 0
      engine.startCapture()
      engine.spawn({ kind: 'elf', gender: 'girl', action: 'appear', pose: 10 }, { x: 0.4, y: 0.5 })
      pausedLaughLarge = { ...engine.poseList.at(-1)! }
      Math.random = () => 0.999999
      engine.spawn({ kind: 'elf', gender: 'boy', action: 'appear', pose: 10 }, { x: 0.6, y: 0.5 })
      pausedLaughSmall = { ...engine.poseList.at(-1)! }
      engine.spawn({ kind: 'elf', gender: 'boy', action: 'fly', pose: 1 }, { x: 0.7, y: 0.4 })
      pausedRegular = { ...engine.poseList.at(-1)! }
      engine.spawn({ kind: 'prop', sprite: 2 }, { x: 0.5, y: 0.5 })
      largestVariant = internals.objects.at(-1)!.variant
      engine.stopCapture()
    } finally {
      Math.random = pausedRandom
    }
    engine.reset()
    engine.spawn({ kind: 'prop', sprite: 4 }, { x: 0.5, y: 0.5 })
    engine.spawn({ kind: 'elf', gender: 'boy', action: 'appear' }, { x: 0.3, y: 0.58 })
    await sleep(50)
    engine.startCapture()
    engine.spawn({ kind: 'elf', gender: 'girl', action: 'fly' }, { x: 0.65, y: 0.58 })
    engine.addText('¡Feliz Navidad!', { x: 0.5, y: 0.25 })

    const originalFillText = CanvasRenderingContext2D.prototype.fillText
    let exportTextCalls = 0
    let exportTexts: string[] = []
    CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
      exportTextCalls += 1
      exportTexts.push(String(text))
      return originalFillText.call(this, text, ...args)
    }
    const dimensionsOf = async (source: string) => new Promise<{ width: number; height: number }>((resolve, reject) => {
      const image = new Image()
      image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight })
      image.onerror = () => reject(new Error('PNG decode failed'))
      image.src = source
    })
    let png = ''
    let englishPng = ''
    let verticalPng = ''
    let monochromePng = ''
    let colorizedPng = ''
    let restoredPng = ''
    let exportDetails!: {
      horizontalDimensions: { width: number; height: number }
      verticalDimensions: { width: number; height: number }
      spanishTexts: string[]
      englishTexts: string[]
    }
    try {
      png = engine.exportPng()
      const horizontalDimensions = await dimensionsOf(png)
      const spanishTexts = [...exportTexts]
      engine.setFilter({ mode: 'color', saturation: 0, hue: 0 })
      monochromePng = engine.exportPng()
      engine.setFilter({ mode: 'color', saturation: 2, hue: 120 })
      colorizedPng = engine.exportPng()
      engine.setFilter({ mode: 'normal' })
      restoredPng = engine.exportPng()
      exportTexts = []
      engine.setLanguage('en')
      englishPng = engine.exportPng()
      const englishTexts = [...exportTexts]
      engine.setOrientation('vertical')
      exportTexts = []
      verticalPng = engine.exportPng()
      exportDetails = {
        horizontalDimensions,
        verticalDimensions: await dimensionsOf(verticalPng),
        spanishTexts,
        englishTexts,
      }
    } finally {
      CanvasRenderingContext2D.prototype.fillText = originalFillText
    }
    engine.setBackground(null)
    const gradientPng = engine.exportPng()
    canvas.remove()

    return {
      spawned,
      frameDefault,
      frameToggleWorks,
      liveCaptureBranding,
      framePersistsAfterCapture,
      frozen,
      frozenStable: frozenSnapshot === frozenLater,
      capturePlacementAllowed,
      preservedCaptureActors,
      unfrozen,
      accumulated,
      diceAdded,
      edgeBounce,
      beforeDistance,
      collision,
      collisionSpinStopped,
      collisionRotationSettled,
      elfPush,
      gravityOn,
      gravityPull,
      gravityRest,
      gravityOff,
      appear2x,
      loopReset,
      appearMirrorApplied,
      appearRestY,
      appearExitY,
      appearRetractY,
      appearDuration,
      soundLoop,
      burst: {
        cupInitial,
        cupClosedProp: cupClosedSources.some((src) => src.includes('prop-11.png')),
        cupVibratesWhileClosed: cupClosedVibration,
        cupOpenElf: cupOpenSources.some((src) => src.includes('boy-09.png')),
        giftMotion,
        giftClosedProp: giftClosedSources.some((src) => src.includes('prop-10.png')),
        giftOpenElf: giftOpenSources.some((src) => src.includes('girl-07.png')),
        openSoundPlayed: burstOpenSoundPlayed,
      },
      posePersistedAfterStop,
      pausedLaughLarge,
      pausedLaughSmall,
      pausedRegular,
      largestVariant,
      capture: {
        captureActorCount,
        textRotationInitial,
        textRotationUpdated,
        hitProp: hitProp?.kind,
        movedPropHit: movedPropHit?.id,
        propId,
        hitElf: hitElf?.kind,
        movedElfHit: movedElfHit?.id,
        elfId,
        hitText: hitText?.kind,
        movedTextHit: movedTextHit?.id,
        textId,
        erasedText,
        countAfterErase,
        eraseEmpty,
        texts: captureTexts,
      },
      export: {
        exportTextCalls,
        signature: png.slice(0, 22),
        differsWithBackground: png !== gradientPng,
        pngLength: png.length,
        englishPngLength: englishPng.length,
        verticalPngLength: verticalPng.length,
        gradientLength: gradientPng.length,
        monochromeDiffers: monochromePng !== png && monochromePng.length > 2000,
        colorizedDiffers: colorizedPng !== png && colorizedPng !== monochromePng && colorizedPng.length > 2000,
        normalRestores: restoredPng === png,
        ...exportDetails,
      },
    }
  })

  expect(result.spawned).toHaveLength(1)
  expect(result.frameDefault).toBe(true)
  expect(result.frameToggleWorks).toBe(true)
  expect(result.liveCaptureBranding).toBe(true)
  expect(result.framePersistsAfterCapture).toBe(true)
  expect(['fall', 'spin', 'slide', 'pop']).toContain(result.spawned[0].entrance)
  expect(result.spawned[0].sprite).toBe(3)
  expect(result.frozen).toBe(true)
  expect(result.frozenStable).toBe(true)
  expect(result.capturePlacementAllowed).toBe(true)
  expect(result.preservedCaptureActors).toBe(true)
  expect(result.unfrozen).toBe(true)
  expect(result.accumulated.objects).toBe(2)
  expect(result.accumulated.elves).toBe(2)
  expect(result.accumulated.objectBounds).toBe(true)
  expect(result.diceAdded).toBe(1)
  for (const entrance of result.accumulated.entrances) expect(['fall', 'spin', 'slide', 'pop']).toContain(entrance)
  expect(result.edgeBounce.x).toBeGreaterThanOrEqual(50)
  expect(result.edgeBounce.vx).toBeGreaterThan(0)
  expect(result.collision.distance).toBeGreaterThan(result.beforeDistance)
  expect(Math.abs(result.collision.vxSum)).toBeLessThan(1e-6)
  expect(Math.abs(result.collision.spinA)).toBeGreaterThan(0.05)
  expect(Math.abs(result.collision.spinB)).toBeGreaterThan(0.05)
  expect(result.collision.spinA * result.collision.spinB).toBeLessThan(0)
  expect(result.collisionSpinStopped.spinA).toBe(0)
  expect(result.collisionSpinStopped.spinB).toBe(0)
  expect(result.collisionRotationSettled).toBe(true)
  expect(Math.hypot(result.elfPush.vx, result.elfPush.vy)).toBeGreaterThan(0.05)
  expect(Math.abs(result.elfPush.spin)).toBeGreaterThan(0.05)
  expect(result.gravityOn).toBe(true)
  expect(result.gravityOff).toBe(true)
  expect(result.gravityPull.y).toBeGreaterThan(100)
  expect(result.gravityPull.vy).toBeGreaterThan(0)
  expect(result.gravityPull.spin).toBeLessThan(0.8)
  expect(result.gravityRest.spin).toBe(0)
  expect(result.gravityRest.vy).toBe(0)
  expect(result.gravityRest.y).toBeCloseTo(720 - 120 * 0.42, 0)
  expect(result.appear2x.size).toBe(920)
  expect(result.appear2x.width).toBe(720)
  expect(result.appear2x.height).toBe(1280)
  expect(result.appear2x.fromY).toBeLessThanOrEqual(result.appear2x.height + 240)
  expect(result.appear2x.toY).toBeLessThan(result.appear2x.height)
  expect(result.appear2x.toY).toBeCloseTo(result.appear2x.height - 920 * 0.42, 0)
  expect(result.appear2x.mirror).toBe(true)
  expect(result.appearMirrorApplied).toBe(true)
  expect(result.appearRestY).toBeCloseTo(result.appear2x.toY, 0)
  expect(result.appearExitY).toBeGreaterThan(result.appearRestY)
  expect(result.appearRetractY).toBeCloseTo(result.appear2x.fromY, 0)
  expect(result.appearDuration).toBeGreaterThan(1)
  expect(result.loopReset.age).toBeLessThan(0.05)
  expect(result.loopReset.size).toBe(920)
  expect(result.loopReset.elves).toBe(1)
  expect(result.loopReset.motion).toBe('appear')
  expect(result.loopReset.mirror).toBe(false)
  expect(result.soundLoop.spawnPlayed).toBe(true)
  expect(result.soundLoop.resetReplayed).toBe(true)
  expect(result.burst.cupInitial.motion).toBe('burst')
  expect(result.burst.cupInitial.closedSprite).toBe(11)
  expect(result.burst.cupInitial.age).toBe(0)
  expect(result.burst.cupInitial.burstOpened).toBe(false)
  expect(result.burst.cupClosedProp).toBe(true)
  expect(result.burst.cupVibratesWhileClosed).toBe(true)
  expect(result.burst.cupOpenElf).toBe(true)
  expect(result.burst.giftMotion.motion).toBe('burst')
  expect(result.burst.giftMotion.closedSprite).toBe(10)
  expect(result.burst.giftClosedProp).toBe(true)
  expect(result.burst.giftOpenElf).toBe(true)
  expect(result.burst.openSoundPlayed).toBe(true)
  expect(result.posePersistedAfterStop).toBe(true)
  expect(result.pausedLaughLarge).toMatchObject({ size: 920, mirror: true })
  expect(result.pausedLaughSmall).toMatchObject({ size: 115, mirror: false })
  expect(result.pausedRegular).toMatchObject({ size: 205, mirror: false })
  expect(result.largestVariant).toBe(2)
  expect(result.capture.captureActorCount).toBe(3)
  expect(result.capture.textRotationInitial).toBe(35)
  expect(result.capture.textRotationUpdated).toBe(-25)
  expect(result.capture.hitProp).toBe('object')
  expect(result.capture.movedPropHit).toBe(result.capture.propId)
  expect(result.capture.hitElf).toBe('elf')
  expect(result.capture.movedElfHit).toBe(result.capture.elfId)
  expect(result.capture.hitText).toBe('text')
  expect(result.capture.movedTextHit).toBe(result.capture.textId)
  expect(result.capture.erasedText).toBe(true)
  expect(result.capture.countAfterErase).toBe(2)
  expect(result.capture.eraseEmpty).toBe(false)
  expect(result.capture.texts).toEqual(['#Navidad'])
  expect(result.export.exportTextCalls).toBeGreaterThan(0)
  expect(result.export.signature).toContain('data:image/png;base64,')
  expect(result.export.horizontalDimensions).toEqual({ width: 1280, height: 720 })
  expect(result.export.verticalDimensions).toEqual({ width: 720, height: 1280 })
  expect(result.export.spanishTexts).toContain('#ElfoCam')
  expect(result.export.spanishTexts).toContain('Juega y captura tus elfos en')
  expect(result.export.spanishTexts).toContain('elfocam.lualab.xyz')
  expect(result.export.spanishTexts).toContain('¡Feliz Navidad!')
  expect(result.export.englishTexts).toContain('#ElfoCam')
  expect(result.export.englishTexts).toContain('Play and capture your elves at')
  expect(result.export.englishTexts).toContain('elfocam.lualab.xyz')
  expect(result.export.differsWithBackground).toBe(true)
  expect(result.export.pngLength).toBeGreaterThan(2000)
  expect(result.export.englishPngLength).toBeGreaterThan(2000)
  expect(result.export.verticalPngLength).toBeGreaterThan(2000)
  expect(result.export.gradientLength).toBeGreaterThan(2000)
  expect(result.export.monochromeDiffers).toBe(true)
  expect(result.export.colorizedDiffers).toBe(true)
  expect(result.export.normalRestores).toBe(true)
})

test('test_FEAT0004_REQ15_sandbox_lateral_appear_mirror_keeps_head_inward', async ({ page }) => {
  await page.goto('./')
  const result = await page.evaluate(async () => {
    const { SandboxEngine } = await import('/api/proxy/ElfoCam/elfocam/src/lib/sandboxEngine.ts')
    const canvas = document.createElement('canvas')
    document.body.appendChild(canvas)
    const engine = await SandboxEngine.create(canvas, { language: 'es' })
    const internals = engine as unknown as {
      elves: Array<{ edge?: string; mirror: boolean; age: number; duration: number }>
      draw: () => void
    }
    const originalRandom = Math.random
    const originalDrawImage = CanvasRenderingContext2D.prototype.drawImage
    const samples: Array<{ edge?: string; mirrored: boolean; headX: number; headY: number; sideY: number }> = []
    Math.random = () => 0
    try {
      for (const spawnPoint of [{ x: 0.01, y: 0.5 }, { x: 0.99, y: 0.5 }]) {
        engine.reset()
        engine.spawn({ kind: 'elf', gender: 'boy', action: 'appear' }, spawnPoint)
        const elf = internals.elves[0]
        elf.age = Math.min(0.5, elf.duration * 0.5)
        for (const mirror of [false, true]) {
          elf.mirror = mirror
          CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
            if (image instanceof HTMLImageElement && image.src.includes('/sprites/closeups/')) {
              const matrix = this.getTransform()
              samples.push({
                edge: elf.edge,
                mirrored: mirror,
                headX: -matrix.c,
                headY: -matrix.d,
                sideY: matrix.b,
              })
            }
            return originalDrawImage.call(this, image, ...args)
          }
          try {
            internals.draw()
          } finally {
            CanvasRenderingContext2D.prototype.drawImage = originalDrawImage
          }
        }
      }
    } finally {
      Math.random = originalRandom
      CanvasRenderingContext2D.prototype.drawImage = originalDrawImage
      canvas.remove()
    }
    return samples
  })
  expect(result).toHaveLength(4)
  const left = result.filter((sample) => sample.edge === 'left')
  const right = result.filter((sample) => sample.edge === 'right')
  expect(left).toHaveLength(2)
  expect(right).toHaveLength(2)
  expect(left.every((sample) => sample.headX > 0 && Math.abs(sample.headY) < 0.001)).toBe(true)
  expect(right.every((sample) => sample.headX < 0 && Math.abs(sample.headY) < 0.001)).toBe(true)
  expect(left[0].sideY).toBeCloseTo(-left[1].sideY, 5)
  expect(right[0].sideY).toBeCloseTo(-right[1].sideY, 5)
})

test('test_FEAT0004_REQ15_sandbox_paused_laugh_anchors_to_edges', async ({ page }) => {
  await page.goto('./')
  const result = await page.evaluate(async () => {
    const { SandboxEngine } = await import('/api/proxy/ElfoCam/elfocam/src/lib/sandboxEngine.ts')
    const canvas = document.createElement('canvas')
    document.body.appendChild(canvas)
    const engine = await SandboxEngine.create(canvas, { language: 'es' })
    const internals = engine as unknown as {
      poseElves: Array<{ id: number; x: number; y: number; pose: number; size: number; mirror: boolean; edge?: string }>
      elves: Array<{ id: number; motion: string; edge?: string; to: { x: number; y: number } }>
      draw: () => void
    }
    const originalRandom = Math.random
    const originalDrawImage = CanvasRenderingContext2D.prototype.drawImage
    const points = {
      left: { x: 0.01, y: 0.5 },
      right: { x: 0.99, y: 0.5 },
      top: { x: 0.5, y: 0.01 },
      bottom: { x: 0.5, y: 0.99 },
    } as const
    const placements: Record<string, { x: number; y: number; size: number; edge?: string }> = {}
    const transforms: Array<{ edge?: string; mirrored: boolean; headX: number; headY: number }> = []
    let dragged: { x: number; y: number; edge?: string } | null = null
    let converted: { motion: string; edge?: string; toX: number; toY: number } | null = null
    Math.random = () => 0.8
    try {
      engine.startCapture()
      for (const [edge, point] of Object.entries(points)) {
        engine.spawn({ kind: 'elf', gender: 'boy', action: 'appear', pose: 10 }, point)
        const pose = internals.poseElves.at(-1)!
        placements[edge] = { x: pose.x, y: pose.y, size: pose.size, edge: pose.edge }
      }
      for (const edge of ['left', 'right', 'top', 'bottom'] as const) {
        engine.clearPoseElves()
        engine.spawn({ kind: 'elf', gender: 'girl', action: 'appear', pose: 10 }, points[edge])
        const pose = internals.poseElves[0]
        for (const mirror of [false, true]) {
          pose.mirror = mirror
          CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
            if (image instanceof HTMLImageElement && image.src.includes('/sprites/closeups/')) {
              const matrix = this.getTransform()
              transforms.push({
                edge: pose.edge,
                mirrored: mirror,
                headX: -matrix.c,
                headY: -matrix.d,
              })
            }
            return originalDrawImage.call(this, image, ...args)
          }
          try {
            internals.draw()
          } finally {
            CanvasRenderingContext2D.prototype.drawImage = originalDrawImage
          }
        }
      }
      engine.clearPoseElves()
      const id = engine.addPoseElf('boy', points.left, 10)
      engine.movePoseElf(id, { x: 0.99, y: 0.5 })
      const moved = internals.poseElves.find((pose) => pose.id === id)!
      dragged = { x: moved.x, y: moved.y, edge: moved.edge }
      engine.stopCapture()
      const elf = internals.elves.find((item) => item.id === id)!
      converted = { motion: elf.motion, edge: elf.edge, toX: elf.to.x, toY: elf.to.y }
    } finally {
      Math.random = originalRandom
      CanvasRenderingContext2D.prototype.drawImage = originalDrawImage
      canvas.remove()
    }
    return { placements, transforms, dragged, converted }
  })
  const size = result.placements.left.size
  const inset = size * 0.42
  expect(result.placements.left).toMatchObject({ edge: 'left', x: inset, y: 360 })
  expect(result.placements.right).toMatchObject({ edge: 'right', x: 1280 - inset, y: 360 })
  expect(result.placements.top).toMatchObject({ edge: 'top', x: 640, y: inset })
  expect(result.placements.bottom).toMatchObject({ edge: 'bottom', x: 640, y: 720 - inset })
  expect(result.transforms).toHaveLength(8)
  for (const edge of ['left', 'right', 'top', 'bottom'] as const) {
    const samples = result.transforms.filter((sample) => sample.edge === edge)
    expect(samples).toHaveLength(2)
    for (const sample of samples) {
      if (edge === 'left') expect(sample.headX).toBeCloseTo(1, 5)
      if (edge === 'right') expect(sample.headX).toBeCloseTo(-1, 5)
      if (edge === 'top') expect(sample.headY).toBeCloseTo(1, 5)
      if (edge === 'bottom') expect(sample.headY).toBeCloseTo(-1, 5)
      if (edge === 'left' || edge === 'right') expect(Math.abs(sample.headY)).toBeLessThan(0.001)
      else expect(Math.abs(sample.headX)).toBeLessThan(0.001)
    }
  }
  expect(result.dragged).toMatchObject({ edge: 'right', x: 1280 - inset, y: 360 })
  expect(result.converted).toMatchObject({ motion: 'appear', edge: 'right', toX: 1280 - inset, toY: 360 })
})

test('test_FEAT0004_REQ15_sandbox_closeups_render_on_top_and_larger_last', async ({ page }) => {
  await page.goto('./')
  const result = await page.evaluate(async () => {
    const { SandboxEngine } = await import('/api/proxy/ElfoCam/elfocam/src/lib/sandboxEngine.ts')
    const canvas = document.createElement('canvas')
    document.body.appendChild(canvas)
    const engine = await SandboxEngine.create(canvas, { language: 'es' })
    const internals = engine as unknown as {
      elves: Array<{ motion: string; pinned: boolean; size: number; age: number; mirror: boolean }>
      draw: () => void
    }
    const calls: Array<{ source: string; width: number }> = []
    const originalDrawImage = CanvasRenderingContext2D.prototype.drawImage
    try {
      engine.reset()
      engine.spawn({ kind: 'prop', sprite: 1 }, { x: 0.2, y: 0.5 })
      engine.spawn({ kind: 'elf', gender: 'boy', action: 'fly', pose: 3 }, { x: 0.65, y: 0.5 })
      engine.spawn({ kind: 'elf', gender: 'boy', action: 'appear' }, { x: 0.35, y: 0.5 })
      engine.spawn({ kind: 'elf', gender: 'girl', action: 'appear' }, { x: 0.65, y: 0.5 })
      const fly = internals.elves.find((elf) => elf.motion === 'fly')
      if (fly) fly.age = 0.5
      const appears = internals.elves.filter((elf) => elf.motion === 'appear')
      appears[0].pinned = true
      appears[0].size = 180
      appears[0].age = 0.5
      appears[1].pinned = true
      appears[1].size = 720
      appears[1].age = 0.5
      CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
        if (image instanceof HTMLImageElement) {
          const match = image.src.match(/\/((?:props\/prop-\d+|elves\/(?:boy|girl)-\d+|closeups\/(?:boy|girl)-\d+)\.png)/)
          if (match) calls.push({ source: match[1], width: Number(args[2]) })
        }
        return originalDrawImage.call(this, image, ...args)
      }
      internals.draw()
    } finally {
      CanvasRenderingContext2D.prototype.drawImage = originalDrawImage
      canvas.remove()
    }
    return calls
  })
  const closeupIndexes = result
    .map((call, index) => (call.source.startsWith('closeups/') ? index : -1))
    .filter((index) => index >= 0)
  expect(closeupIndexes).toHaveLength(2)
  expect(closeupIndexes).toEqual([result.length - 2, result.length - 1])
  expect(result.slice(0, closeupIndexes[0]).some((call) => call.source.startsWith('props/'))).toBe(true)
  expect(result.slice(0, closeupIndexes[0]).some((call) => call.source.startsWith('elves/'))).toBe(true)
  expect(result[closeupIndexes[0]].source).toBe('closeups/boy-02.png')
  expect(result[closeupIndexes[1]].source).toBe('closeups/girl-02.png')
  expect(result[closeupIndexes[0]].width).toBeLessThan(result[closeupIndexes[1]].width)
})

test('test_FEAT0004_REQ16_sandbox_burst_closed_prop_scales_075_and_open_anchors_bottom', async ({ page }) => {
  await page.goto('./')
  const result = await page.evaluate(async () => {
    const { SandboxEngine } = await import('/api/proxy/ElfoCam/elfocam/src/lib/sandboxEngine.ts')
    const canvas = document.createElement('canvas')
    document.body.appendChild(canvas)
    const engine = await SandboxEngine.create(canvas, { language: 'es' })
    const internals = engine as unknown as {
      elves: Array<{ age: number; size: number; motion: string; closedSprite: number | null }>
      draw: () => void
    }
    const originalDrawImage = CanvasRenderingContext2D.prototype.drawImage
    const captureAt = (age: number) => {
      const elf = internals.elves[0]
      elf.age = age
      let capture: { source: string; height: number; bottom: number } | null = null
      CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
        if (
          image instanceof HTMLImageElement
          && (image.src.includes('/sprites/props/prop-11.png') || image.src.includes('/sprites/elves/boy-09.png'))
        ) {
          const matrix = this.getTransform()
          capture = {
            source: image.src,
            height: Number(args[3]) * Math.abs(matrix.d),
            bottom: matrix.f + (Number(args[3]) * matrix.d) / 2,
          }
        }
        return originalDrawImage.call(this, image, ...args)
      }
      try {
        internals.draw()
      } finally {
        CanvasRenderingContext2D.prototype.drawImage = originalDrawImage
      }
      if (!capture) throw new Error('Expected burst sprite to be drawn')
      return capture
    }
    try {
      engine.reset()
      engine.spawn({ kind: 'elf', gender: 'boy', action: 'fly', pose: 9 }, { x: 0.5, y: 0.5 })
      const elf = internals.elves[0]
      const closed = captureAt(0.16)
      const open = captureAt(0.85 + 0.28)
      return {
        size: elf.size,
        motion: elf.motion,
        closedSprite: elf.closedSprite,
        closed,
        open,
      }
    } finally {
      canvas.remove()
    }
  })
  expect(result.motion).toBe('burst')
  expect(result.closedSprite).toBe(11)
  expect(result.closed.source).toContain('/sprites/props/prop-11.png')
  expect(result.open.source).toContain('/sprites/elves/boy-09.png')
  expect(result.closed.height).toBeCloseTo(result.size * 0.75, 1)
  expect(result.closed.bottom).toBeCloseTo(result.open.bottom, 1)
  expect(result.open.bottom).toBeCloseTo(360 + result.size / 2, 1)
})

test('test_FEAT0004_REQ47_sandbox_color_filter_renders_scene_offscreen_once', async ({ page }) => {
  await page.goto('./')
  const result = await page.evaluate(async () => {
    const { SandboxEngine } = await import('/api/proxy/ElfoCam/elfocam/src/lib/sandboxEngine.ts')
    const canvas = document.createElement('canvas')
    document.body.appendChild(canvas)
    const engine = await SandboxEngine.create(canvas, { language: 'es' })
    const internals = engine as unknown as { draw: () => void }
    const background = new Image()
    background.src = `data:image/svg+xml,${encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="90"><rect width="160" height="90" fill="#cc3344"/></svg>',
    )}`
    await new Promise<void>((resolve, reject) => {
      background.onload = () => resolve()
      background.onerror = () => reject(new Error('Failed to load SVG background'))
    })
    const calls: Array<{ stage: string; filter: string }> = []
    const originalDrawImage = CanvasRenderingContext2D.prototype.drawImage
    try {
      engine.setBackground(background)
      engine.setFilter({ mode: 'color', saturation: 1.4, hue: 30 })
      CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
        if (image === background) {
          calls.push({
            stage: this.canvas === canvas ? 'main-background' : 'buffer-background',
            filter: this.filter,
          })
        } else if (image instanceof HTMLCanvasElement && this.canvas === canvas) {
          calls.push({ stage: 'main-buffer', filter: this.filter })
        }
        return originalDrawImage.call(this, image, ...args)
      }
      internals.draw()
    } finally {
      CanvasRenderingContext2D.prototype.drawImage = originalDrawImage
      canvas.remove()
    }
    return calls
  })
  const bufferBackgrounds = result.filter((call) => call.stage === 'buffer-background')
  const mainBackgrounds = result.filter((call) => call.stage === 'main-background')
  const mainBuffers = result.filter((call) => call.stage === 'main-buffer')
  expect(bufferBackgrounds).toHaveLength(1)
  expect(bufferBackgrounds[0].filter).toBe('none')
  expect(mainBackgrounds).toHaveLength(0)
  expect(mainBuffers).toHaveLength(1)
  expect(mainBuffers[0].filter).toContain('saturate')
  expect(mainBuffers[0].filter).toContain('hue-rotate(30deg)')
})

test('test_FEAT0005_REQ23_sandbox_export_branding_aligns_logo_and_two_line_cta', async ({ page }) => {
  await page.goto('./')
  const result = await page.evaluate(async () => {
    const { SandboxEngine } = await import('/api/proxy/ElfoCam/elfocam/src/lib/sandboxEngine.ts')
    const canvas = document.createElement('canvas')
    document.body.appendChild(canvas)
    const engine = await SandboxEngine.create(canvas, { language: 'es' })
    const texts: Array<{ text: string; x: number; y: number; align: string; font: string }> = []
    const logos: Array<{ centerX: number; centerY: number; radius: number }> = []
    const originalFillText = CanvasRenderingContext2D.prototype.fillText
    const originalArc = CanvasRenderingContext2D.prototype.arc
    try {
      CanvasRenderingContext2D.prototype.fillText = function (text, x, y, ...args) {
        texts.push({ text: String(text), x, y, align: this.textAlign, font: this.font })
        return originalFillText.call(this, text, x, y, ...args)
      }
      CanvasRenderingContext2D.prototype.arc = function (x, y, radius, ...args) {
        if (radius === 60) {
          const matrix = this.getTransform()
          logos.push({
            centerX: matrix.a * x + matrix.c * y + matrix.e,
            centerY: matrix.b * x + matrix.d * y + matrix.f,
            radius: radius * Math.hypot(matrix.a, matrix.b),
          })
        }
        return originalArc.call(this, x, y, radius, ...args)
      }
      engine.exportPng()
      const exported = { texts: texts.splice(0), logos: logos.splice(0) }
      engine.setVideoBranding(true)
      const video = { texts: texts.splice(0), logos: logos.splice(0) }
      engine.setVideoBranding(false)
      const stopped = { texts: texts.splice(0), logos: logos.splice(0) }
      engine.dispose()
      return { exported, video, stopped }
    } finally {
      CanvasRenderingContext2D.prototype.fillText = originalFillText
      CanvasRenderingContext2D.prototype.arc = originalArc
      canvas.remove()
    }
  })
  expect(result.exported.logos).toHaveLength(1)
  const logo = result.exported.logos[0]
  const brand = result.exported.texts.find((item) => item.text === '#ElfoCam')
  const cta = result.exported.texts.find((item) => item.text === 'Juega y captura tus elfos en')
  const url = result.exported.texts.find((item) => item.text === 'elfocam.lualab.xyz')
  expect(brand).toBeDefined()
  expect(cta).toBeDefined()
  expect(url).toBeDefined()
  expect(logo.centerX - logo.radius).toBeGreaterThanOrEqual(30)
  expect(logo.centerX - logo.radius).toBeLessThan(40)
  expect(brand!.align).toBe('left')
  expect(brand!.x - (logo.centerX + logo.radius)).toBeGreaterThan(5)
  expect(brand!.x - (logo.centerX + logo.radius)).toBeLessThan(20)
  expect(cta!.align).toBe('right')
  expect(url!.align).toBe('right')
  expect(cta!.x).toBeCloseTo(1280 - 34, 1)
  expect(url!.x).toBeCloseTo(cta!.x, 1)
  expect(cta!.y).toBeLessThan(url!.y)
  expect(url!.y).toBeLessThan(720)
  expect(url!.font).toMatch(/bold|700/)
  expect(result.video.logos).toHaveLength(1)
  expect(result.video.texts.find((item) => item.text === '#ElfoCam')).toBeDefined()
  expect(result.video.texts.find((item) => item.text === 'Juega y captura tus elfos en')).toBeDefined()
  expect(result.video.texts.find((item) => item.text === 'elfocam.lualab.xyz')).toBeDefined()
  expect(result.stopped.logos).toHaveLength(0)
  expect(result.stopped.texts.some((item) => item.text === '#ElfoCam')).toBe(false)
})

test('test_FEAT0014_random_sample_photos_pick_any_of_three_pairs', async ({ page }) => {
  await page.goto('./')
  const pairs = await page.evaluate(async () => {
    const { loadRandomSamplePhotos } = await import('/api/proxy/ElfoCam/elfocam/src/lib/photos.ts')
    const originalRandom = Math.random
    const names: Array<[string, string]> = []
    try {
      for (const value of [0, 0.34, 0.7]) {
        Math.random = () => value
        const photos = await loadRandomSamplePhotos()
        names.push([photos.before?.name ?? '', photos.after?.name ?? ''])
      }
    } finally {
      Math.random = originalRandom
    }
    return names
  })
  expect(pairs).toEqual([
    ['salon-papel-ordenado.jpeg', 'salon-papel-trastada.jpeg'],
    ['salon-cojines-ordenado.jpeg', 'salon-cojines-trastada.jpeg'],
    ['entrada-cintas-ordenado.jpeg', 'entrada-cintas-trastada.jpeg'],
  ])
})

test('test_FEAT0014_gravity_crowd_stays_bounded_and_settles_spin', async ({ page }) => {
  await page.goto('./')
  const result = await page.evaluate(async () => {
    const { SandboxEngine } = await import('/api/proxy/ElfoCam/elfocam/src/lib/sandboxEngine.ts')
    const canvas = document.createElement('canvas')
    document.body.appendChild(canvas)
    const engine = await SandboxEngine.create(canvas, { language: 'es' })
    const internals = engine as unknown as {
      objects: Array<{ id: number; sprite: number; variant: number; x: number; y: number; size: number; vx: number; vy: number; rotation: number; spin: number; age: number; entrance: string; enterFromX: number; enterFromY: number }>
      update: (delta: number) => void
    }
    engine.setGravityEnabled(true)
    const objects = []
    for (let row = 0; row < 6; row += 1) {
      for (let col = 0; col < 6; col += 1) {
        const size = 112 + ((row * 6 + col) % 4) * 18
        const x = 120 + col * 205
        const y = 70 + row * 105
        objects.push({
          id: 2000 + row * 6 + col, sprite: (col % 9) + 1, x, y, size,
          vx: (col % 3 - 1) * 1.5, vy: (row % 2) * 1.2, rotation: 0, spin: ((col % 5) - 2) * 0.8,
          age: 1, entrance: 'pop', enterFromX: x, enterFromY: y,
        })
      }
    }
    internals.objects = objects
    for (let step = 0; step < 960; step += 1) internals.update(1 / 60)
    const finite = internals.objects.every((object) =>
      [object.x, object.y, object.vx, object.vy, object.rotation, object.spin].every(Number.isFinite)
    )
    const bounded = internals.objects.every((object) => {
      const half = object.size * 0.42
      return object.x >= half - 1 && object.x <= 1280 - half + 1 && object.y >= half - 1 && object.y <= 720 - half + 1
    })
    const onFloor = internals.objects.filter((object) => object.y >= 720 - object.size * 0.42 - 2)
    const maxFloorSpin = Math.max(0, ...onFloor.map((object) => Math.abs(object.spin)))
    const avgFloorSpeed = onFloor.reduce((sum, object) => sum + Math.hypot(object.vx, object.vy), 0) / Math.max(1, onFloor.length)
    canvas.remove()
    return { count: internals.objects.length, finite, bounded, floorCount: onFloor.length, maxFloorSpin, avgFloorSpeed }
  })
  expect(result.count).toBe(36)
  expect(result.finite).toBe(true)
  expect(result.bounded).toBe(true)
  expect(result.floorCount).toBeGreaterThan(8)
  expect(result.maxFloorSpin).toBeLessThan(1.5)
  expect(result.avgFloorSpeed).toBeLessThan(1.5)
})

test('test_FEAT0003_REQ37_sandbox_limits_simultaneous_sound_effects_to_ten', async ({ page }) => {
  await page.goto('./')
  const result = await page.evaluate(async () => {
    const { SandboxEngine } = await import('/api/proxy/ElfoCam/elfocam/src/lib/sandboxEngine.ts')
    const canvas = document.createElement('canvas')
    document.body.appendChild(canvas)
    const engine = await SandboxEngine.create(canvas, { language: 'es' })
    const originalAudio = window.Audio
    const originalRandom = Math.random
    const instances: FakeAudio[] = []
    let rejectNext = false
    class FakeAudio {
      volume = 1
      playbackRate = 1
      plays = 0
      onended: (() => void) | null = null
      onerror: (() => void) | null = null
      private endedListeners: Array<() => void> = []
      private errorListeners: Array<() => void> = []
      constructor(public src: string) {
        instances.push(this)
      }
      addEventListener(type: string, listener: () => void) {
        if (type === 'ended') this.endedListeners.push(listener)
        if (type === 'error') this.errorListeners.push(listener)
      }
      play() {
        this.plays += 1
        if (rejectNext) {
          rejectNext = false
          return Promise.reject(new Error('blocked'))
        }
        return Promise.resolve()
      }
      pause() {}
      finish() {
        const listeners = this.endedListeners
        this.endedListeners = []
        listeners.forEach((listener) => listener())
      }
      fail() {
        const listeners = this.errorListeners
        this.errorListeners = []
        listeners.forEach((listener) => listener())
      }
    }
    const snapshot = () => ({
      created: instances.length,
      plays: instances.reduce((sum, instance) => sum + instance.plays, 0),
    })
    try {
      Math.random = () => 0.5
      window.Audio = FakeAudio as unknown as typeof Audio
      engine.reset()
      const spawnProp = () => engine.spawn({ kind: 'prop', sprite: 1 }, { x: 0.5, y: 0.5 })
      for (let index = 0; index < 10; index += 1) spawnProp()
      const afterTen = snapshot()
      spawnProp()
      const afterEleventh = snapshot()
      instances[0].finish()
      spawnProp()
      const afterOneEnded = snapshot()
      spawnProp()
      const afterExtraWhileFull = snapshot()
      instances[1].finish()
      instances[2].finish()
      spawnProp()
      spawnProp()
      const afterTwoEnded = snapshot()
      spawnProp()
      const afterExtraAgain = snapshot()
      instances[3].fail()
      spawnProp()
      const afterError = snapshot()
      instances[4].finish()
      rejectNext = true
      spawnProp()
      await Promise.resolve()
      await Promise.resolve()
      spawnProp()
      const afterRejected = snapshot()
      return {
        afterTen,
        afterEleventh,
        afterOneEnded,
        afterExtraWhileFull,
        afterTwoEnded,
        afterExtraAgain,
        afterError,
        afterRejected,
      }
    } finally {
      window.Audio = originalAudio
      Math.random = originalRandom
      canvas.remove()
    }
  })
  expect(result.afterTen).toEqual({ created: 10, plays: 10 })
  expect(result.afterEleventh).toEqual({ created: 10, plays: 10 })
  expect(result.afterOneEnded).toEqual({ created: 11, plays: 11 })
  expect(result.afterExtraWhileFull).toEqual({ created: 11, plays: 11 })
  expect(result.afterTwoEnded).toEqual({ created: 13, plays: 13 })
  expect(result.afterExtraAgain).toEqual({ created: 13, plays: 13 })
  expect(result.afterError).toEqual({ created: 14, plays: 14 })
  expect(result.afterRejected).toEqual({ created: 16, plays: 16 })
})

test('test_FEAT0014_sandbox_prop_variants_render_in_game_and_paused_and_snow_globe_draws', async ({ page }) => {
  await page.goto('./')
  const result = await page.evaluate(async () => {
    const { SandboxEngine } = await import('/api/proxy/ElfoCam/elfocam/src/lib/sandboxEngine.ts')
    const canvas = document.createElement('canvas')
    document.body.appendChild(canvas)
    const engine = await SandboxEngine.create(canvas, { language: 'es' })
    const internals = engine as unknown as {
      objects: Array<{ sprite: number; variant: number }>
      draw: () => void
    }
    const originalDrawImage = CanvasRenderingContext2D.prototype.drawImage
    const originalRandom = Math.random
    const drawSources = () => {
      const sources: string[] = []
      CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
        if (image instanceof HTMLImageElement) sources.push(image.src)
        return originalDrawImage.call(this, image, ...args)
      }
      try {
        internals.draw()
      } finally {
        CanvasRenderingContext2D.prototype.drawImage = originalDrawImage
      }
      return sources
    }
    try {
      Math.random = () => 0.999999
      engine.reset()
      engine.spawn({ kind: 'prop', sprite: 5 }, { x: 0.5, y: 0.5 })
      const gameVariant = internals.objects[0].variant
      const gameSources = drawSources()
      engine.startCapture()
      Math.random = () => 0.999999
      engine.spawn({ kind: 'prop', sprite: 2 }, { x: 0.4, y: 0.5 })
      const pausedVariant = internals.objects.at(-1)!.variant
      const pausedSources = drawSources()
      engine.stopCapture()
      engine.reset()
      engine.spawn({ kind: 'prop', sprite: 11 }, { x: 0.6, y: 0.5 })
      const globeVariant = internals.objects[0].variant
      const globeSources = drawSources()
      return { gameVariant, gameSources, pausedVariant, pausedSources, globeVariant, globeSources }
    } finally {
      Math.random = originalRandom
      CanvasRenderingContext2D.prototype.drawImage = originalDrawImage
      canvas.remove()
    }
  })
  expect(result.gameVariant).toBe(4)
  expect(result.gameSources.some((src) => src.includes('/sprites/props/prop-05-v5.png'))).toBe(true)
  expect(result.gameSources.some((src) => src.endsWith('/sprites/props/prop-05.png'))).toBe(false)
  expect(result.pausedVariant).toBe(2)
  expect(result.pausedSources.some((src) => src.includes('/sprites/props/prop-02-v3.png'))).toBe(true)
  expect(result.pausedSources.some((src) => src.endsWith('/sprites/props/prop-02.png'))).toBe(false)
  expect(result.globeVariant).toBe(0)
  expect(result.globeSources.some((src) => src.includes('/sprites/props/prop-globe.png'))).toBe(true)
})

test('test_FEAT0014_video_renderer_draws_selected_prop_variant', async ({ page }) => {
  await page.goto('./')
  const result = await page.evaluate(async () => {
    const { ElfoEngine } = await import('/api/proxy/ElfoCam/elfocam/src/lib/elfoEngine.ts')
    const { createVideoPlan } = await import('/api/proxy/ElfoCam/elfocam/src/lib/choreography.ts')
    const { loadSamplePhotos } = await import('/api/proxy/ElfoCam/elfocam/src/lib/photos.ts')
    const photos = await loadSamplePhotos()
    const settings = {
      roomName: '',
      recordingDate: '2026-12-24',
      recordingTime: '23:59:05',
      monochrome: false,
      pixelated: false,
      cameraErrors: false,
      language: 'es' as const,
    }
    const base = createVideoPlan({ mode: 'standard' }, 71)
    const prop = {
      ...base.props[0],
      id: 7123,
      start: 8,
      length: 0.5,
      x: 640,
      y: 360,
      sprite: 2,
      variant: 2,
      asset: undefined,
      openAt: undefined,
      vanishAt: undefined,
      pushes: [],
    }
    const plan = { ...base, actions: [prop], props: [prop], elves: [] }
    const canvas = document.createElement('canvas')
    const engine = await ElfoEngine.create(canvas, photos, settings, plan)
    const sources: string[] = []
    const originalDrawImage = CanvasRenderingContext2D.prototype.drawImage
    CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
      if (image instanceof HTMLImageElement) sources.push(image.src)
      return originalDrawImage.call(this, image, ...args)
    }
    try {
      engine.draw(9)
    } finally {
      CanvasRenderingContext2D.prototype.drawImage = originalDrawImage
    }
    return sources
  })
  expect(result.some((src) => src.includes('/sprites/props/prop-02-v3.png'))).toBe(true)
  expect(result.some((src) => src.endsWith('/sprites/props/prop-02.png'))).toBe(false)
})
