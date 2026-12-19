const EBML_ID = 0x1a45dfa3
const SEGMENT_ID = 0x18538067
const INFO_ID = 0x1549a966
const DURATION_ID = 0x4489
const TIMECODE_SCALE_ID = 0x2ad7b1
const DEFAULT_TIMECODE_SCALE = 1_000_000

interface EbmlElement {
  id: number
  idLength: number
  idStart: number
  dataStart: number
  dataEnd: number
  unknown: boolean
}

function readId(bytes: Uint8Array, offset: number) {
  if (offset >= bytes.length) throw new Error('Unexpected end of WebM')
  const first = bytes[offset]
  let length = 1
  while (length <= 4 && (first & (0x80 >> (length - 1))) === 0) length += 1
  if (length > 4 || offset + length > bytes.length) throw new Error('Invalid WebM id')
  let value = 0
  for (let index = 0; index < length; index += 1) {
    value = value * 256 + bytes[offset + index]
  }
  return { value, length }
}

function readSize(bytes: Uint8Array, offset: number) {
  if (offset >= bytes.length) throw new Error('Unexpected end of WebM')
  const first = bytes[offset]
  let length = 1
  let marker = 0x80
  while (length <= 8 && (first & marker) === 0) {
    marker >>= 1
    length += 1
  }
  if (length > 8 || offset + length > bytes.length) throw new Error('Invalid WebM size')
  const valueBits = first & (marker - 1)
  let value = valueBits
  let allOnes = valueBits === marker - 1
  for (let index = 1; index < length; index += 1) {
    const byte = bytes[offset + index]
    value = value * 256 + byte
    allOnes = allOnes && byte === 0xff
  }
  return { value, length, unknown: allOnes }
}

function encodeSize(value: number) {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error('Invalid WebM size')
  let length = 1
  while (length < 8 && value >= 2 ** (7 * length) - 1) length += 1
  const encoded = new Uint8Array(length)
  let remaining = value
  for (let index = length - 1; index >= 0; index -= 1) {
    encoded[index] = remaining % 256
    remaining = Math.floor(remaining / 256)
  }
  encoded[0] += 1 << (8 - length)
  return encoded
}

function readElement(bytes: Uint8Array, offset: number): EbmlElement {
  const id = readId(bytes, offset)
  const size = readSize(bytes, offset + id.length)
  const dataStart = offset + id.length + size.length
  if (size.unknown) {
    return {
      id: id.value,
      idLength: id.length,
      idStart: offset,
      dataStart,
      dataEnd: bytes.length,
      unknown: true,
    }
  }
  const dataEnd = dataStart + size.value
  if (!Number.isSafeInteger(dataEnd) || dataEnd < dataStart || dataEnd > bytes.length) {
    throw new Error('Invalid WebM element size')
  }
  return {
    id: id.value,
    idLength: id.length,
    idStart: offset,
    dataStart,
    dataEnd,
    unknown: false,
  }
}

export async function fixWebmDuration(blob: Blob, durationMs: number): Promise<Blob> {
  if (!Number.isFinite(durationMs) || durationMs <= 0) return blob

  try {
    const bytes = new Uint8Array(await blob.arrayBuffer())
    const ebml = readElement(bytes, 0)
    if (ebml.id !== EBML_ID || ebml.unknown) return blob
    const segment = readElement(bytes, ebml.dataEnd)
    if (segment.id !== SEGMENT_ID) return blob

    const segmentLimit = segment.unknown ? bytes.length : segment.dataEnd
    let info: EbmlElement | null = null
    let cursor = segment.dataStart
    while (cursor < segmentLimit) {
      const element = readElement(bytes, cursor)
      if (element.id === INFO_ID) {
        info = element
        break
      }
      if (element.unknown || element.dataEnd > segmentLimit) return blob
      cursor = element.dataEnd
    }
    if (!info || info.unknown) return blob

    const infoChildren: Uint8Array<ArrayBuffer>[] = []
    let timecodeScale = DEFAULT_TIMECODE_SCALE
    let childCursor = info.dataStart
    while (childCursor < info.dataEnd) {
      const child = readElement(bytes, childCursor)
      if (child.unknown || child.dataEnd > info.dataEnd) return blob
      if (child.id === TIMECODE_SCALE_ID) {
        let scale = 0
        for (let index = child.dataStart; index < child.dataEnd; index += 1) {
          scale = scale * 256 + bytes[index]
        }
        if (scale > 0) timecodeScale = scale
      }
      if (child.id !== DURATION_ID) {
        infoChildren.push(bytes.slice(childCursor, child.dataEnd))
      }
      childCursor = child.dataEnd
    }

    const durationUnits = (durationMs * 1_000_000) / timecodeScale
    if (!Number.isFinite(durationUnits) || durationUnits <= 0) return blob

    const durationElement = new Uint8Array(11)
    durationElement.set([0x44, 0x89, 0x88])
    new DataView(durationElement.buffer).setFloat64(3, durationUnits, false)

    const infoPayloadLength = infoChildren.reduce((sum, child) => sum + child.length, 0) + durationElement.length
    const infoId = bytes.slice(info.idStart, info.idStart + info.idLength)
    const infoSize = encodeSize(infoPayloadLength)
    const newInfoLength = infoId.length + infoSize.length + infoPayloadLength

    const segmentHeader: Uint8Array<ArrayBuffer>[] = []
    if (segment.unknown) {
      segmentHeader.push(bytes.slice(segment.idStart, segment.dataStart))
    } else {
      const segmentId = bytes.slice(segment.idStart, segment.idStart + segment.idLength)
      const oldInfoLength = info.dataEnd - info.idStart
      const newSegmentSize = (segment.dataEnd - segment.dataStart) + newInfoLength - oldInfoLength
      segmentHeader.push(segmentId, encodeSize(newSegmentSize))
    }

    return new Blob(
      [
        bytes.slice(0, segment.idStart),
        ...segmentHeader,
        bytes.slice(segment.dataStart, info.idStart),
        infoId,
        infoSize,
        ...infoChildren,
        durationElement,
        bytes.slice(info.dataEnd),
      ],
      { type: blob.type },
    )
  } catch {
    return blob
  }
}
