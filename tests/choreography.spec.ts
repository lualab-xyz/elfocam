import { expect, test } from '@playwright/test'
import {
  FINAL_PHOTO_SECONDS,
  MINI_SCRIPTS,
  MUSIC_ENTRY_TIME,
  SCENE_HEIGHT,
  SCENE_WIDTH,
  SCRIPTS,
  STANDARD_ACTION_TARGET,
  TOTAL_ACTION_TARGET,
  TRANSITION_DURATION,
  TRANSITION_KINDS,
  VIDEO_DURATION,
  createVideoPlan,
  randomGenerator,
} from '../src/lib/choreography'
import { propVariantCount } from '../src/lib/props'
import type { VideoAction } from '../src/lib/choreography'

function gagOrder(actions: VideoAction[]) {
  const order: string[] = []
  for (const action of actions) {
    if (action.type !== 'elf' || action.phase !== 'gag' || !action.script || action.script === 'intro') continue
    order.push(action.script)
  }
  return order
}

test('test_FEAT0002_REQ110_REQ111_REQ112_seeded_standard_and_total_plans_keep_the_30s_recipe', () => {
  const first = createVideoPlan({ mode: 'standard' }, 1234)
  const repeated = createVideoPlan({ mode: 'standard' }, 1234)
  const other = createVideoPlan({ mode: 'standard' }, 5678)
  expect(first).toEqual(repeated)
  expect(first).not.toEqual(other)

  for (const mode of ['standard', 'total'] as const) {
    for (let seed = 0; seed < 6; seed += 1) {
      const plan = createVideoPlan({ mode }, seed)
      expect(plan.mode).toBe(mode)
      expect(plan.seed).toBe(seed)
      expect(SCRIPTS).toContain(plan.script)
      expect(plan.duration).toBe(VIDEO_DURATION)
      expect(plan.duration).toBe(30)
      expect(plan.finalAt).toBe(plan.duration - FINAL_PHOTO_SECONDS)
      expect(plan.finalAt).toBe(27)
      expect(plan.transition.end).toBe(plan.finalAt)
      expect(plan.transition.start).toBeCloseTo(plan.finalAt - TRANSITION_DURATION, 5)
      expect(plan.transition.start).toBeCloseTo(25.9, 5)
      expect(plan.transition.at).toBe(plan.finalAt)
      expect(TRANSITION_KINDS).toContain(plan.transition.kind)
      if (plan.transition.kind === 'roll') expect(plan.transition.gender).toBe('boy')
      if (plan.transition.kind === 'car') expect(plan.transition.gender).toBe('girl')

      for (const action of plan.actions) {
        expect(Number.isFinite(action.start)).toBe(true)
        expect(action.start).toBeGreaterThanOrEqual(0.25)
        expect(action.start).toBeLessThan(plan.finalAt)
        expect(action.start + action.length).toBeLessThanOrEqual(plan.finalAt + 0.001)
      }
      expect(plan.props).toHaveLength(plan.actions.filter((action) => action.type === 'prop').length)
      expect(plan.elves).toHaveLength(plan.actions.filter((action) => action.type === 'elf').length)
      for (const item of plan.props) {
        expect(Number.isInteger(item.sprite)).toBe(true)
        expect(item.sprite).toBeGreaterThanOrEqual(1)
        expect(item.sprite).toBeLessThanOrEqual(11)
        expect(Number.isInteger(item.variant)).toBe(true)
        expect(item.variant).toBeGreaterThanOrEqual(0)
        expect(item.variant).toBeLessThan(propVariantCount(item.sprite))
        expect(['fall', 'spin', 'slide', 'pop']).toContain(item.entrance)
        expect(item.x).toBeGreaterThan(0)
        expect(item.x).toBeLessThan(SCENE_WIDTH)
        expect(item.y).toBeGreaterThan(0)
        expect(item.y).toBeLessThan(SCENE_HEIGHT)
        expect(item.size).toBeGreaterThan(0)
      }
      for (const item of plan.elves) {
        expect(['fly', 'cross', 'appear']).toContain(item.action)
        expect(['boy', 'girl']).toContain(item.gender)
        expect(Number.isInteger(item.pose)).toBe(true)
        expect(item.pose).toBeGreaterThanOrEqual(0)
        expect(item.pose).toBeLessThan(9)
        expect(item.puffs.length).toBeGreaterThan(0)
      }
      const sorted = [...plan.actions].sort((a, b) => a.start - b.start || a.id - b.id)
      expect(plan.actions.map((item) => item.id)).toEqual(sorted.map((item) => item.id))

      const intro = plan.actions.filter((action) => action.phase === 'intro')
      expect(intro.length).toBeGreaterThanOrEqual(10)
      expect(intro.every((action) => action.script === 'intro')).toBe(true)
      const introElves = plan.elves.filter((action) => action.phase === 'intro')
      expect(introElves.some((action) => action.appearStyle === 'closeup' && action.motion === 'peek' && action.gender === 'boy')).toBe(true)
      expect(introElves.some((action) => action.appearStyle === 'closeup' && action.motion === 'corner' && action.gender === 'girl')).toBe(true)
      expect(introElves.filter((action) => action.appearStyle === 'emerge')).toHaveLength(2)

      const gags = gagOrder(plan.actions)
      expect(gags).toHaveLength(mode === 'standard' ? 26 : 36)
      for (const gag of gags) expect(MINI_SCRIPTS).toContain(gag)
      for (let index = 1; index < gags.length; index += 1) {
        expect(gags[index]).not.toBe(gags[index - 1])
      }
    }
  }

  const standard = createVideoPlan({ mode: 'standard' }, 17)
  const total = createVideoPlan({ mode: 'total' }, 17)
  expect(standard.actions.length).toBeGreaterThanOrEqual(STANDARD_ACTION_TARGET - 6)
  expect(standard.actions.length).toBeLessThanOrEqual(STANDARD_ACTION_TARGET + 6)
  expect(total.actions.length).toBeGreaterThanOrEqual(TOTAL_ACTION_TARGET - 8)
  expect(total.actions.length).toBeLessThanOrEqual(TOTAL_ACTION_TARGET + 8)
  expect(total.actions.length).toBeGreaterThan(standard.actions.length + 15)
  expect(total.props.length).toBeGreaterThan(standard.props.length + 10)
})

test('test_FEAT0002_REQ27_REQ28_intro_uses_container_sprites_and_sequential_closeups', () => {
  for (let seed = 0; seed < 5; seed += 1) {
    const plan = createVideoPlan({ mode: 'standard' }, seed)
    const intro = plan.actions.filter((action) => action.phase === 'intro')
    const boyPeek = intro.find((action) => action.type === 'elf' && action.motion === 'peek')
    const girlCorner = intro.find((action) => action.type === 'elf' && action.motion === 'corner')
    const dash = intro.find((action) => action.type === 'elf' && action.motion === 'dash')
    const gift = intro.find((action) => action.type === 'prop' && action.asset === 'gift')
    const cup = intro.find((action) => action.type === 'prop' && action.asset === 'cup')
    const emerge = intro.filter((action) => action.type === 'elf' && action.motion === 'emerge')
    expect(boyPeek).toBeDefined()
    expect(girlCorner).toBeDefined()
    expect(dash).toBeDefined()
    expect(gift).toBeDefined()
    expect(cup).toBeDefined()
    expect(emerge).toHaveLength(2)
    expect(boyPeek!.appearStyle).toBe('closeup')
    expect(girlCorner!.appearStyle).toBe('closeup')
    expect(girlCorner!.start).toBeGreaterThanOrEqual(boyPeek!.start + boyPeek!.length)
    expect(dash!.start - (girlCorner!.start + girlCorner!.length)).toBeCloseTo(1, 5)
    expect(dash!.start).toBeLessThan(gift!.start)
    expect(gift!.openAt).toBeCloseTo(MUSIC_ENTRY_TIME, 5)
    expect(cup!.openAt!).toBeGreaterThan(gift!.openAt!)
    expect(emerge[0].start).toBeGreaterThanOrEqual(MUSIC_ENTRY_TIME)
    expect(emerge[0].start).toBeLessThan(MUSIC_ENTRY_TIME + 0.1)
    expect(emerge[0].gender).toBe('girl')
    expect(emerge[0].pose).toBe(6)
    expect(emerge[1].start).toBeGreaterThan(cup!.openAt! - 0.1)
    expect(emerge[1].start).toBeLessThan(cup!.openAt! + 0.1)
    expect(emerge[1].gender).toBe('boy')
    expect(emerge[1].pose).toBe(8)
    expect(gift!.vanishAt).toBeDefined()
    expect(cup!.vanishAt).toBeDefined()
    expect(gift!.vanishAt!).toBeGreaterThan(gift!.openAt!)
    const trailProps = intro.filter((action) => action.type === 'prop' && !action.asset)
    expect(trailProps).toHaveLength(4)
    expect(trailProps.every((action) => action.start >= 7 && action.vanishAt === undefined)).toBe(true)
    expect(plan.music.enterAt).toBe(MUSIC_ENTRY_TIME)
  }
})

test('test_FEAT0002_REQ27_REQ112_semantic_poses_and_final_density_stay_consistent', () => {
  for (const mode of ['standard', 'total'] as const) {
    for (let seed = 0; seed < 6; seed += 1) {
      const plan = createVideoPlan({ mode }, seed)
      const hanging = plan.elves.filter((elf) => elf.script === 'hangDrop')
      expect(hanging.length).toBeGreaterThan(0)
      expect(hanging.every((elf) => elf.gender === 'boy' && elf.pose === 5 && elf.rope)).toBe(true)
      expect(plan.elves.filter((elf) => elf.script === 'gigglePeek').every((elf) => elf.appearStyle === 'closeup')).toBe(true)

      let largestGap = 0
      let inactiveFor = 0
      for (let time = plan.transition.start - 10; time < plan.transition.start; time += 0.1) {
        const active = plan.actions.some((action) => time >= action.start && time <= action.start + action.length)
        inactiveFor = active ? 0 : inactiveFor + 0.1
        largestGap = Math.max(largestGap, inactiveFor)
      }
      expect(largestGap).toBeLessThanOrEqual(mode === 'standard' ? 0.8 : 0.5)

      const earlyStarts = plan.actions.filter((action) => action.start >= 8 && action.start < 14).length
      const lateStarts = plan.actions.filter((action) => action.start >= 19 && action.start < plan.transition.start).length
      expect(lateStarts).toBeGreaterThan(earlyStarts)
      const overlaps = plan.elves.some((elf) => plan.elves.some((other) =>
        other.id !== elf.id && other.start < elf.start + elf.length && other.start + other.length > elf.start,
      ))
      expect(overlaps).toBe(true)
    }
  }
})

test('test_FEAT0002_REQ29_resting_props_use_the_full_scene_without_losing_sprite_bounds', () => {
  for (const mode of ['standard', 'total'] as const) {
    for (let seed = 0; seed < 8; seed += 1) {
      const plan = createVideoPlan({ mode }, seed)
      const props = plan.props.filter((prop) => prop.phase === 'gag')
      const xs = props.map((prop) => prop.x)
      const ys = props.map((prop) => prop.y)
      const meanX = xs.reduce((sum, value) => sum + value, 0) / xs.length
      const meanY = ys.reduce((sum, value) => sum + value, 0) / ys.length
      const spreadX = Math.sqrt(xs.reduce((sum, value) => sum + (value - meanX) ** 2, 0) / xs.length)
      const spreadY = Math.sqrt(ys.reduce((sum, value) => sum + (value - meanY) ** 2, 0) / ys.length)
      const outerQuarterShare = xs.filter((x) => x < SCENE_WIDTH * 0.25 || x > SCENE_WIDTH * 0.75).length / xs.length
      const centralShare = xs.filter((x) => x > SCENE_WIDTH * 0.35 && x < SCENE_WIDTH * 0.65).length / xs.length

      expect(Math.min(...xs)).toBeLessThan(200)
      expect(Math.max(...xs)).toBeGreaterThan(SCENE_WIDTH - 200)
      expect(Math.min(...ys)).toBeLessThan(180)
      expect(Math.max(...ys)).toBeGreaterThan(SCENE_HEIGHT - 170)
      expect(spreadX).toBeGreaterThan(220)
      expect(spreadY).toBeGreaterThan(90)
      expect(outerQuarterShare).toBeGreaterThan(0.34)
      expect(centralShare).toBeLessThan(0.46)
      expect(props.every((prop) => prop.x >= 60 && prop.x <= SCENE_WIDTH - 60)).toBe(true)
      expect(props.every((prop) => prop.y >= 70 && prop.y <= SCENE_HEIGHT - 80)).toBe(true)
    }
  }
})

test('test_FEAT0002_REQ110_REQ111_music_cues_follow_the_mode_and_level', () => {
  for (let seed = 0; seed < 10; seed += 1) {
    const standard = createVideoPlan({ mode: 'standard' }, seed)
    expect(standard.music.enterAt).toBe(MUSIC_ENTRY_TIME)
    expect(standard.music.fastAt).toBeGreaterThan(standard.music.enterAt)
    expect(standard.music.fastAt).toBeLessThan(standard.transition.start)
    expect(standard.music.turboAt).toBeUndefined()

    const total = createVideoPlan({ mode: 'total' }, seed)
    expect(total.music.enterAt).toBe(MUSIC_ENTRY_TIME)
    expect(total.music.fastAt).toBeLessThan(standard.music.fastAt)
    expect(total.music.turboAt).toBeDefined()
    expect(total.music.turboAt!).toBeGreaterThan(total.music.fastAt)
    expect(total.music.turboAt!).toBeLessThan(total.transition.start)
  }
})

test('test_FEAT0002_REQ16_gags_accumulate_props_that_stay_until_the_final_clean_photo', () => {
  const plan = createVideoPlan({ mode: 'total' }, 5)
  const gags = plan.props.filter((action) => action.phase === 'gag')
  expect(gags.length).toBeGreaterThan(20)
  expect(gags.every((action) => action.vanishAt === undefined)).toBe(true)
  expect(gags.every((action) => action.openAt === undefined)).toBe(true)
  const vanishProps = plan.props.filter((action) => action.vanishAt !== undefined)
  expect(vanishProps).toHaveLength(2)
  expect(vanishProps.every((action) => action.phase === 'intro')).toBe(true)
  expect(vanishProps.every((action) => action.vanishAt! < 8)).toBe(true)
})

test('test_FEAT0002_REQ15_all_transition_kinds_are_seeded_and_end_at_the_final_photo', () => {
  const seen = new Set<string>()
  for (let seed = 0; seed < 80; seed += 1) {
    const plan = createVideoPlan({ mode: 'standard' }, seed)
    seen.add(plan.transition.kind)
    expect(plan.transition.end).toBe(plan.finalAt)
    expect(plan.transition.start).toBeCloseTo(plan.finalAt - TRANSITION_DURATION, 5)
  }
  expect(seen).toEqual(new Set(TRANSITION_KINDS))
})

test('test_FEAT0002_REQ112_REQ29_collisions_add_light_pushes_between_props_and_passing_elves', () => {
  let propsWithPushes = 0
  let elfDrivenPushes = 0
  let checked = 0
  for (let seed = 0; seed < 20; seed += 1) {
    const plan = createVideoPlan({ mode: 'total' }, seed)
    const pushes = plan.props.flatMap((item) => item.pushes.map((push) => ({ item, push })))
    if (pushes.length > 0) propsWithPushes += 1
    for (const { push } of pushes) {
      checked += 1
      expect(Number.isFinite(push.at)).toBe(true)
      expect(Number.isFinite(push.dx)).toBe(true)
      expect(Number.isFinite(push.dy)).toBe(true)
      expect(push.at).toBeLessThan(plan.finalAt)
      expect(Math.hypot(push.dx, push.dy)).toBeGreaterThan(0)
      expect(Math.hypot(push.dx, push.dy)).toBeLessThan(70)
    }
    for (const elf of plan.elves) {
      if (elf.action === 'appear') continue
      const driven = plan.props.some((item) => item.pushes.some((push) => push.at >= elf.start && push.at <= elf.start + elf.length))
      if (driven) elfDrivenPushes += 1
    }
  }
  expect(checked).toBeGreaterThan(20)
  expect(propsWithPushes).toBeGreaterThan(0)
  expect(elfDrivenPushes).toBeGreaterThan(0)
})

test('test_FEAT0002_REQ11_seeded_random_generator_is_repeatable_and_bounded', () => {
  const first = randomGenerator(42)
  const second = randomGenerator(42)
  for (let index = 0; index < 100; index += 1) {
    const value = first()
    expect(value).toBe(second())
    expect(value).toBeGreaterThanOrEqual(0)
    expect(value).toBeLessThan(1)
  }
})

test('test_FEAT0014_video_plans_include_snow_globe_and_keep_variants_seeded', () => {
  const plans = Array.from({ length: 10 }, (_, index) => createVideoPlan({ mode: 'standard' }, 100 + index))
  const props = plans.flatMap((plan) => plan.props)
  expect(props.some((prop) => prop.sprite === 11)).toBe(true)
  expect(props.some((prop) => propVariantCount(prop.sprite) > 1 && prop.variant > 0)).toBe(true)
  const first = createVideoPlan({ mode: 'standard' }, 42)
  const second = createVideoPlan({ mode: 'standard' }, 42)
  expect(first.props.map((prop) => [prop.sprite, prop.variant])).toEqual(
    second.props.map((prop) => [prop.sprite, prop.variant]),
  )
  for (const prop of props) {
    expect(Number.isInteger(prop.variant)).toBe(true)
    expect(prop.variant).toBeGreaterThanOrEqual(0)
    expect(prop.variant).toBeLessThan(propVariantCount(prop.sprite))
  }
})
