export const PALETTE_PROP_COUNT = 10
export const SNOW_GLOBE_SPRITE = 11
export const DICE_PROP_COUNT = 11

const PROP_VARIANTS: Record<number, readonly string[]> = {
  1: ['prop-01.png'],
  2: ['prop-02.png', 'prop-02-v2.png', 'prop-02-v3.png'],
  3: ['prop-03.png'],
  4: ['prop-04.png', 'prop-04-v2.png', 'prop-04-v3.png', 'prop-04-v4.png'],
  5: ['prop-05.png', 'prop-05-v2.png', 'prop-05-v3.png', 'prop-05-v4.png', 'prop-05-v5.png'],
  6: ['prop-06.png', 'prop-06-v2.png'],
  7: ['prop-07.png', 'prop-07-v2.png'],
  8: ['prop-08.png', 'prop-08-v2.png', 'prop-08-v3.png'],
  9: ['prop-09.png', 'prop-09-v2.png', 'prop-09-v3.png'],
  10: ['prop-10.png', 'prop-10-v2.png', 'prop-10-v3.png'],
  [SNOW_GLOBE_SPRITE]: ['prop-globe.png'],
}

export const PROP_FILES = Object.values(PROP_VARIANTS).flat()
export const PROP_LOAD_FILES = [...PROP_FILES, 'prop-11.png']

export function propVariants(sprite: number) {
  return PROP_VARIANTS[sprite] ?? PROP_VARIANTS[1]
}

export function propVariantCount(sprite: number) {
  return propVariants(sprite).length
}

export function propFile(sprite: number, variant = 0) {
  const files = propVariants(sprite)
  const index = ((Math.floor(variant) % files.length) + files.length) % files.length
  return files[index]
}

export function propAssetPath(sprite: number, variant = 0) {
  return `sprites/props/${propFile(sprite, variant)}`
}
