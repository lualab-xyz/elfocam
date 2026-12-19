import { mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = new URL('../', import.meta.url)
const sourceDirectory = new URL('art/source/', root)
const outputDirectory = new URL('public/sprites/', root)
const generatedGroups = ['elves', 'closeups', 'props']
const jobs = []

const sourcePath = (name) => fileURLToPath(new URL(name, sourceDirectory))
const outputPath = (group, name) => fileURLToPath(new URL(`${group}/${name}.png`, outputDirectory))
const addJob = (job) => jobs.push({
  maxWidth: 360,
  maxHeight: 390,
  ...job,
})

for (const [gender, source] of [
  ['boy', 'Elfo_chico_cuadricula.png'],
  ['girl', 'Elfa_chica_cuadricula.png'],
]) {
  for (let index = 0; index < 9; index += 1) {
    const name = `${gender}-${String(index + 1).padStart(2, '0')}`
    addJob({
      name,
      group: 'elves',
      source,
      output: outputPath('elves', name),
      cell: { left: (index % 3) * 288, top: Math.floor(index / 3) * 384, width: 288, height: 384 },
    })
  }
}

for (const [gender, source] of [
  ['boy', 'Elfo_chico_cerca_normal_y_risa.png'],
  ['girl', 'Elfa_chica_cerca_normal_y_risa.png'],
]) {
  for (let index = 0; index < 2; index += 1) {
    const name = `${gender}-${String(index + 1).padStart(2, '0')}`
    addJob({
      name,
      group: 'closeups',
      source,
      output: outputPath('closeups', name),
      maxWidth: 620,
      maxHeight: 700,
      flip: gender === 'girl' && index === 1,
      cell: { left: index * 704, top: 0, width: 704, height: 704 },
    })
  }
}

for (let index = 0; index < 9; index += 1) {
  const name = `prop-${String(index + 1).padStart(2, '0')}`
  addJob({
    name,
    group: 'props',
    source: 'Cuadricula_objetos.png',
    output: outputPath('props', name),
    maxWidth: 360,
    maxHeight: 360,
    cell: { left: (index % 3) * 288, top: Math.floor(index / 3) * 384, width: 288, height: 384 },
  })
}
addJob({ name: 'prop-10', group: 'props', source: 'Caja_regalos_cerrada.png', output: outputPath('props', 'prop-10') })
addJob({ name: 'prop-11', group: 'props', source: 'Taza_elfo_escondido.png', output: outputPath('props', 'prop-11') })

const variantCells = [
  ['Cuadricula_objetos_B.png', 'prop-06-v2', 0, 0],
  ['Cuadricula_objetos_B.png', 'prop-07-v2', 0, 1],
  ['Cuadricula_objetos_B.png', 'prop-08-v2', 0, 2],
  ['Cuadricula_objetos_B.png', 'prop-08-v3', 1, 0],
  ['Cuadricula_objetos_B.png', 'prop-09-v2', 1, 1],
  ['Cuadricula_objetos_B.png', 'prop-09-v3', 1, 2],
  ['Cuadricula_objetos_B.png', 'prop-10-v2', 2, 0],
  ['Cuadricula_objetos_B.png', 'prop-10-v3', 2, 1],
  ['Cuadricula_objetos_B.png', 'prop-globe', 2, 2],
  ['Cuadricula_objetos_C.png', 'prop-05-v2', 0, 0],
  ['Cuadricula_objetos_C.png', 'prop-05-v3', 0, 1],
  ['Cuadricula_objetos_C.png', 'prop-05-v4', 0, 2],
  ['Cuadricula_objetos_C.png', 'prop-05-v5', 1, 0],
  ['Cuadricula_objetos_C.png', 'prop-02-v2', 1, 1],
  ['Cuadricula_objetos_C.png', 'prop-02-v3', 1, 2],
  ['Cuadricula_objetos_C.png', 'prop-04-v2', 2, 0],
  ['Cuadricula_objetos_C.png', 'prop-04-v3', 2, 1],
  ['Cuadricula_objetos_C.png', 'prop-04-v4', 2, 2],
]

for (const [source, name, row, col] of variantCells) {
  addJob({
    name,
    group: 'props',
    source,
    output: outputPath('props', name),
    maxWidth: 360,
    maxHeight: 360,
    cell: { left: col * 288, top: row * 384, width: 288, height: 384 },
  })
}

await Promise.all(generatedGroups.map(async (group) => {
  const directory = new URL(`${group}/`, outputDirectory)
  await rm(directory, { recursive: true, force: true })
  await mkdir(directory, { recursive: true })
}))

const manifest = []
for (const job of jobs) {
  const input = job.cell
    ? await sharp(sourcePath(job.source), { animated: false }).extract(job.cell).png().toBuffer()
    : sourcePath(job.source)
  let pipeline = sharp(input)
    .ensureAlpha()
    .trim({ threshold: 8 })
    .resize({
      width: job.maxWidth,
      height: job.maxHeight,
      fit: 'inside',
      withoutEnlargement: true,
    })
  if (job.flip) pipeline = pipeline.flop()
  const info = await pipeline
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toFile(job.output)

  const metadata = await sharp(job.output).metadata()
  const stats = await sharp(job.output).stats()
  if (!metadata.hasAlpha || stats.channels[3].min !== 0 || stats.channels[3].max !== 255) {
    throw new Error(`Transparencia inválida en ${job.name}`)
  }
  manifest.push({
    name: job.name,
    group: job.group,
    source: job.source,
    cell: job.cell ?? null,
    width: info.width,
    height: info.height,
    bytes: info.size,
  })
}

const generatedFiles = (await Promise.all(generatedGroups.map(async (group) => {
  const directory = new URL(`${group}/`, outputDirectory)
  return (await readdir(directory)).filter((file) => file.endsWith('.png'))
}))).flat()
if (manifest.length !== 51 || generatedFiles.length !== 51) {
  throw new Error(`Inventario incorrecto: ${generatedFiles.length} PNG generados`)
}

await writeFile(
  new URL('manifest.json', new URL('art/', root)),
  `${JSON.stringify({ version: 1, count: manifest.length, sprites: manifest }, null, 2)}\n`,
)
const totalBytes = manifest.reduce((total, item) => total + item.bytes, 0)
console.log(`51 PNG transparentes generados (${(totalBytes / 1024 / 1024).toFixed(2)} MB).`)
for (const group of generatedGroups) {
  const items = manifest.filter((item) => item.group === group)
  const largest = items.reduce((current, item) => Math.max(current, item.width, item.height), 0)
  console.log(`${group}: ${items.length} archivos; dimensión máxima ${largest}px`)
}
console.log(`Manifiesto: ${path.relative(fileURLToPath(root), fileURLToPath(new URL('manifest.json', new URL('art/', root))))}`)
