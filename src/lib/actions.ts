import type { ActionPoint, ActionRequest, ActionTool, ElfActionKind, ElfGender, ElfPose, SandboxTool } from '../types'
import { ELF_ACTIONS, ELF_GENDERS } from '../types'
import { DICE_PROP_COUNT, PALETTE_PROP_COUNT } from './props'

export const PROP_COUNT = PALETTE_PROP_COUNT
export { DICE_PROP_COUNT }

export function elfActionForPose(pose: ElfPose): ElfActionKind {
  if (pose === 10) return 'appear'
  return pose <= 3 ? 'fly' : 'cross'
}

type ResolvedTool = Exclude<ActionTool, { kind: 'dice' }>

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

export function randomUnit(random: () => number = Math.random) {
  return clamp(random(), 0, 0.999999)
}

export function randomPointForTool(tool: ResolvedTool, random: () => number = Math.random): ActionPoint {
  if (tool.kind === 'elf' && tool.action === 'appear') {
    return {
      x: 0.24 + randomUnit(random) * 0.52,
      y: 0.44 + randomUnit(random) * 0.22,
    }
  }
  if (tool.kind === 'elf') {
    return {
      x: 0.16 + randomUnit(random) * 0.68,
      y: 0.26 + randomUnit(random) * 0.42,
    }
  }
  return {
    x: 0.14 + randomUnit(random) * 0.72,
    y: 0.24 + randomUnit(random) * 0.54,
  }
}

export function resolveTool(tool: ActionTool, random: () => number = Math.random): ResolvedTool {
  if (tool.kind !== 'dice') return tool
  const total = DICE_PROP_COUNT + ELF_GENDERS.length * ELF_ACTIONS.length
  const index = Math.floor(randomUnit(random) * total)
  if (index < DICE_PROP_COUNT) {
    return { kind: 'prop', sprite: index + 1 }
  }
  const elfIndex = index - DICE_PROP_COUNT
  const gender: ElfGender = ELF_GENDERS[Math.floor(elfIndex / ELF_ACTIONS.length)]
  const action: ElfActionKind = ELF_ACTIONS[elfIndex % ELF_ACTIONS.length]
  return { kind: 'elf', gender, action }
}

export function createActionRequest(
  tool: ActionTool,
  gapMs: number,
  point?: ActionPoint,
  random: () => number = Math.random,
): ActionRequest {
  const resolved = resolveTool(tool, random)
  const resolvedPoint = point ?? randomPointForTool(resolved, random)
  if (resolved.kind === 'prop') {
    return {
      kind: 'prop',
      sprite: resolved.sprite,
      point: {
        x: clamp(resolvedPoint.x, 0.05, 0.95),
        y: clamp(resolvedPoint.y, 0.1, 0.86),
      },
      gapMs: Math.max(0, gapMs),
    }
  }
  return {
    kind: 'elf',
    gender: resolved.gender,
    action: resolved.action,
    ...(resolved.pose ? { pose: resolved.pose } : {}),
    point: {
      x: clamp(resolvedPoint.x, 0.05, 0.95),
      y: clamp(resolvedPoint.y, 0.12, 0.86),
    },
    gapMs: Math.max(0, gapMs),
  }
}

export function sameTool(a: SandboxTool | null, b: SandboxTool | null) {
  if (!a || !b || a.kind !== b.kind) return false
  if (a.kind === 'dice' || a.kind === 'eraser' || a.kind === 'text' || a.kind === 'select') return true
  if (a.kind === 'prop' && b.kind === 'prop') return a.sprite === b.sprite
  if (a.kind === 'elf' && b.kind === 'elf') {
    return a.gender === b.gender && a.action === b.action && (a.pose ?? null) === (b.pose ?? null)
  }
  return false
}

export function toolKey(tool: SandboxTool | null) {
  if (!tool) return 'none'
  if (tool.kind === 'dice' || tool.kind === 'eraser' || tool.kind === 'text' || tool.kind === 'select') return tool.kind
  if (tool.kind === 'prop') return `prop-${tool.sprite}`
  return tool.pose ? `elf-${tool.gender}-${tool.pose}` : `elf-${tool.gender}-${tool.action}`
}
