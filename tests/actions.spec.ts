import { expect, test } from '@playwright/test'
import {
  DICE_PROP_COUNT,
  PROP_COUNT,
  elfActionForPose,
  createActionRequest,
  randomPointForTool,
  randomUnit,
  resolveTool,
  sameTool,
  toolKey,
} from '../src/lib/actions'
import type { ActionTool } from '../src/types'
import { ELF_ACTIONS, ELF_GENDERS, ELF_POSES } from '../src/types'

test('test_FEAT0004_REQ11_palette_has_ten_props_six_elf_actions_and_a_dice_tool', () => {
  expect(PROP_COUNT).toBe(10)
  expect(ELF_GENDERS).toEqual(['boy', 'girl'])
  expect(ELF_ACTIONS).toEqual(['fly', 'cross', 'appear'])
  expect(DICE_PROP_COUNT + ELF_GENDERS.length * ELF_ACTIONS.length).toBe(17)

  const tools: ActionTool[] = [
    ...Array.from({ length: PROP_COUNT }, (_, index) => ({ kind: 'prop' as const, sprite: index + 1 })),
    ...ELF_GENDERS.flatMap((gender) => ELF_ACTIONS.map((action) => ({ kind: 'elf' as const, gender, action }))),
  ]
  expect(new Set(tools.map(toolKey)).size).toBe(16)
  for (const tool of tools) {
    expect(toolKey(tool)).not.toBe('none')
    expect(sameTool(tool, { ...tool })).toBe(true)
    expect(sameTool(tool, tool)).toBe(true)
  }
  expect(toolKey({ kind: 'dice' })).toBe('dice')
  expect(toolKey(null)).toBe('none')
  expect(sameTool({ kind: 'dice' }, { kind: 'dice' })).toBe(true)
  expect(sameTool(null, null)).toBe(false)
  expect(sameTool({ kind: 'prop', sprite: 1 }, { kind: 'prop', sprite: 2 })).toBe(false)
  expect(sameTool({ kind: 'elf', gender: 'boy', action: 'fly' }, { kind: 'elf', gender: 'girl', action: 'fly' })).toBe(false)
})

test('test_FEAT0004_REQ12_dice_resolves_to_every_prop_and_elf_action_deterministically', () => {
  const resolved = Array.from({ length: 17 }, (_, index) =>
    resolveTool({ kind: 'dice' }, () => (index + 0.01) / 17),
  )
  const props = resolved.filter((tool) => tool.kind === 'prop')
  const elves = resolved.filter((tool) => tool.kind === 'elf')
  expect(props.map((tool) => tool.sprite)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
  expect(elves.map((tool) => `${tool.gender}-${tool.action}`)).toEqual([
    'boy-fly', 'boy-cross', 'boy-appear', 'girl-fly', 'girl-cross', 'girl-appear',
  ])
  expect(resolveTool({ kind: 'dice' }, () => 0)).toEqual({ kind: 'prop', sprite: 1 })
  expect(resolveTool({ kind: 'dice' }, () => 0.999999)).toEqual({ kind: 'elf', gender: 'girl', action: 'appear' })
  const explicit: ActionTool = { kind: 'elf', gender: 'girl', action: 'cross' }
  expect(resolveTool(explicit, () => 0)).toEqual(explicit)
})

test('test_FEAT0004_REQ11_action_requests_clamp_points_and_gaps_and_keep_random_points_bounded', () => {
  for (const tool of [
    { kind: 'prop', sprite: 4 },
    { kind: 'elf', gender: 'boy', action: 'fly' },
    { kind: 'elf', gender: 'girl', action: 'cross' },
    { kind: 'elf', gender: 'girl', action: 'appear' },
  ] as const) {
    const low = createActionRequest(tool, -50, { x: -4, y: -2 }, () => 0.2)
    expect(low.gapMs).toBe(0)
    expect(low.point!.x).toBeGreaterThanOrEqual(0.05)
    expect(low.point!.x).toBeLessThanOrEqual(0.95)
    expect(low.point!.y).toBeGreaterThanOrEqual(0.1)
    expect(low.point!.y).toBeLessThanOrEqual(0.86)
    const high = createActionRequest(tool, 250, { x: 4, y: 9 }, () => 0.8)
    expect(high.gapMs).toBe(250)
    expect(high.point!.x).toBeLessThanOrEqual(0.95)
    expect(high.point!.y).toBeLessThanOrEqual(0.86)
    for (let index = 0; index < 20; index += 1) {
      const point = randomPointForTool(tool, () => index / 20)
      expect(point.x).toBeGreaterThan(0.1)
      expect(point.x).toBeLessThan(0.9)
      expect(point.y).toBeGreaterThan(0.2)
      expect(point.y).toBeLessThan(0.8)
    }
  }
  const first = createActionRequest({ kind: 'dice' }, 12, undefined, () => 0.4)
  const second = createActionRequest({ kind: 'dice' }, 12, undefined, () => 0.4)
  expect(first).toEqual(second)
  expect(first.kind === 'prop' || first.kind === 'elf').toBe(true)
  expect(randomUnit(() => -1)).toBe(0)
  expect(randomUnit(() => 4)).toBeLessThan(1)
})


test('test_FEAT0004_REQ17_elf_pose_tools_keep_individual_identity_and_action_mapping', () => {
  expect(ELF_POSES).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  expect(ELF_POSES.map(elfActionForPose)).toEqual(['fly', 'fly', 'fly', 'cross', 'cross', 'cross', 'cross', 'cross', 'cross', 'appear'])
  const first = { kind: 'elf', gender: 'boy', action: 'fly', pose: 1 } as const
  const second = { kind: 'elf', gender: 'boy', action: 'fly', pose: 2 } as const
  const legacy = { kind: 'elf', gender: 'boy', action: 'fly' } as const
  expect(toolKey(first)).toBe('elf-boy-1')
  expect(sameTool(first, { ...first })).toBe(true)
  expect(sameTool(first, second)).toBe(false)
  expect(sameTool(first, legacy)).toBe(false)
  expect(toolKey({ kind: 'elf', gender: 'girl', action: 'appear', pose: 8 })).toBe('elf-girl-8')
  const laugh = { kind: 'elf', gender: 'girl', action: 'appear', pose: 10 } as const
  expect(toolKey(laugh)).toBe('elf-girl-10')
  expect(sameTool(laugh, { ...laugh })).toBe(true)
  expect(createActionRequest(first, 0, { x: 0.5, y: 0.5 })).toMatchObject({ kind: 'elf', gender: 'boy', action: 'fly', pose: 1 })
  expect(createActionRequest(laugh, 0, { x: 0.5, y: 0.5 })).toMatchObject({ kind: 'elf', gender: 'girl', action: 'appear', pose: 10 })
})
