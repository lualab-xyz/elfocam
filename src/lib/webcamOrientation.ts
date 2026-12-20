const FRONT_LABEL = /front|user|selfie|frontal|delantera|frente|facetime|\bface\b/i
const REAR_LABEL = /back|rear|environment|trasera|trasero/i

type FacingCapabilities = MediaTrackCapabilities & { facingMode?: string[] }

export function isFrontFacingCameraTrack(track: MediaStreamTrack | null | undefined): boolean {
  if (!track) return false
  const facingMode = track.getSettings?.().facingMode
  if (facingMode === 'user') return true
  if (facingMode === 'environment') return false
  const capabilities = track.getCapabilities?.() as FacingCapabilities | undefined
  const modes = capabilities?.facingMode
  if (Array.isArray(modes) && modes.length > 0) {
    if (modes.includes('user') && !modes.includes('environment')) return true
    if (modes.includes('environment') && !modes.includes('user')) return false
  }
  const label = track.label ?? ''
  if (FRONT_LABEL.test(label)) return true
  if (REAR_LABEL.test(label)) return false
  return false
}
